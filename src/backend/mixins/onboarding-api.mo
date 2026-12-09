// SOVEREIGN OS — conversational onboarding public API.
//
// Onboarding is a step-by-step conversation that asks one meaningful question
// at a time and replaces setup navigation. It never replaces the launcher or
// the Constitution Builder: a step that needs real execution carries the
// existing capability key it hands off to, and the caller drives that existing
// path. The pure step catalogue, navigation and suggestion logic lives in
// domains/onboarding.mo.
//
// Guarantees enforced here:
//   * No forced onboarding. A caller with no session, a skipped session or a
//     deferred session can still use every capability their permissions allow;
//     nothing in this mixin gates any other endpoint.
//   * No loss of progress. Every session is stored and resumable by its owner.
//   * A declined optional question is never asked again: a skipped step stays
//     skipped across sessions.
//   * A deferred mandatory step stays outstanding and is reported plainly; it
//     blocks only the action it protects.
//   * A suggested default is stored as a suggestion until the caller accepts
//     it; accepting it still goes through the existing constitution validation
//     and approval path.
//   * AI never grants permissions or infers authority from a learned
//     preference.
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Engine "../types/engine";
import Sovereign "../types/sovereign";
import Intelligence "../types/intelligence";
import OnboardingLib "../domains/onboarding";

mixin (
  accessControlState : AccessControl.AccessControlState,
  onboardingSessions : Map.Map<Engine.OnboardingSessionId, Engine.OnboardingSession>,
  onboardingAnswers : Map.Map<Engine.OnboardingAnswerId, Engine.OnboardingAnswer>,
  // Read-only handoff state: the caller's own Nations and join requests, so
  // onboarding can report the real status of the existing execution paths.
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  joinRequests : Map.Map<Sovereign.JoinRequestId, Sovereign.JoinRequest>,
  counters : {
    var nextOnboardingSessionId : Nat;
    var nextOnboardingAnswerId : Nat;
  },
) {
  // Whether the caller is a registered member (or admin).
  func isOnboardingMember(caller : Principal) : Bool {
    AccessControl.hasPermission(accessControlState, caller, #user);
  };

  // The caller's most recent session, if any.
  func latestSessionFor(caller : Principal) : ?Engine.OnboardingSession {
    var best : ?Engine.OnboardingSession = null;
    for (s in onboardingSessions.values()) {
      if (Principal.equal(s.owner, caller)) {
        switch (best) {
          case (?b) { if (s.id > b.id) { best := ?s } };
          case null { best := ?s };
        };
      };
    };
    best;
  };

  // The caller's session with the given id, if it belongs to them.
  func ownedSession(caller : Principal, sessionId : Engine.OnboardingSessionId) : ?Engine.OnboardingSession {
    switch (onboardingSessions.get(sessionId)) {
      case (?s) { if (Principal.equal(s.owner, caller)) { ?s } else { null } };
      case null { null };
    };
  };

  // The answers recorded for one session, ordered by id.
  func answersFor(sessionId : Engine.OnboardingSessionId) : [Engine.OnboardingAnswer] {
    let rows = onboardingAnswers.values().toArray().filter(func(a) = a.session == sessionId);
    rows.sort(func(a, b) = Nat.compare(a.id, b.id));
  };

  // The answer recorded for one step of a session, if any.
  func answerFor(sessionId : Engine.OnboardingSessionId, stepKey : Text) : ?Engine.OnboardingAnswer {
    onboardingAnswers.values().find(func(a) = a.session == sessionId and a.stepKey == stepKey);
  };

  // Record (or replace) the answer for one step of a session. Replacing keeps
  // a single answer per step so a correction never duplicates.
  func recordAnswer(sessionId : Engine.OnboardingSessionId, stepKey : Text, answerValue : Text) {
    let now = Time.now();
    switch (answerFor(sessionId, stepKey)) {
      case (?existing) {
        onboardingAnswers.add(existing.id, { existing with answerValue; timestamp = now });
      };
      case null {
        let id = counters.nextOnboardingAnswerId;
        counters.nextOnboardingAnswerId += 1;
        onboardingAnswers.add(id, {
          id;
          session = sessionId;
          stepKey;
          answerValue;
          timestamp = now;
        });
      };
    };
  };

  // Persist a session's step list and current step.
  func storeSession(session : Engine.OnboardingSession, steps : [Engine.OnboardingStep], currentStep : Nat) {
    onboardingSessions.add(session.id, { session with steps; currentStep; timestamp = Time.now() });
  };

  // ---------------------------------------------------------------------
  // Session lifecycle
  // ---------------------------------------------------------------------

  // Start a new onboarding session for the caller. `kind` is the organization
  // kind and `path` the chosen route. The step list for the path is built with
  // every step pending. Starting a session never forces anything: the caller
  // may stop at any time and still use every capability their permissions
  // allow.
  public shared ({ caller }) func startOnboarding(
    kind : Engine.OnboardingKind,
    path : Engine.OnboardingPath,
  ) : async Engine.OnboardingResult {
    if (not isOnboardingMember(caller)) {
      return #permissionDenied({ message = "Sign in to start onboarding." });
    };
    let id = counters.nextOnboardingSessionId;
    counters.nextOnboardingSessionId += 1;
    let steps = OnboardingLib.buildSteps(path);
    let session : Engine.OnboardingSession = {
      id;
      owner = caller;
      kind;
      path;
      steps;
      currentStep = 0;
      resumeToken = OnboardingLib.resumeToken(id, caller);
      timestamp = Time.now();
    };
    onboardingSessions.add(id, session);
    #success({ message = "Let's begin. " # OnboardingLib.pathLabel(path) # "." });
  };

  // The caller's most recent session, or null when they have none. A caller
  // with no session is not blocked from anything.
  public query ({ caller }) func getOnboardingSession() : async ?Engine.OnboardingSession {
    if (not isOnboardingMember(caller)) { return null };
    latestSessionFor(caller);
  };

  // One of the caller's sessions by id, or null when it is not theirs.
  public query ({ caller }) func getOnboardingSessionById(
    sessionId : Engine.OnboardingSessionId,
  ) : async ?Engine.OnboardingSession {
    if (not isOnboardingMember(caller)) { return null };
    ownedSession(caller, sessionId);
  };

  // Where the caller left off: the current step, its question, the steps still
  // outstanding and the mandatory steps still outstanding. Null when the
  // caller has no session.
  public query ({ caller }) func getOnboardingProgress() : async ?{
    session : Engine.OnboardingSession;
    currentStepKey : Text;
    currentQuestion : Text;
    outstanding : [Text];
    outstandingMandatory : [Text];
    complete : Bool;
  } {
    if (not isOnboardingMember(caller)) { return null };
    switch (latestSessionFor(caller)) {
      case null { null };
      case (?s) {
        let at = if (s.currentStep < s.steps.size()) s.currentStep else s.steps.size();
        let currentStepKey = if (at < s.steps.size()) s.steps[at].stepKey else "";
        let currentQuestion = switch (OnboardingLib.findSpec(s.path, currentStepKey)) {
          case (?spec) spec.question;
          case null "You have reached the end of onboarding.";
        };
        ?{
          session = s;
          currentStepKey;
          currentQuestion;
          outstanding = OnboardingLib.outstandingKeys(s.steps);
          outstandingMandatory = OnboardingLib.outstandingMandatoryKeys(s.path, s.steps);
          complete = OnboardingLib.isComplete(s.steps);
        };
      };
    };
  };

  // ---------------------------------------------------------------------
  // Answering and control words
  // ---------------------------------------------------------------------

  // Answer the current step and advance. The answer is stored as an editable
  // answer for that step. A step that hands off to an existing capability
  // returns that capability key so the caller drives the real path; this
  // endpoint never performs the handoff itself.
  public shared ({ caller }) func answerOnboardingStep(
    sessionId : Engine.OnboardingSessionId,
    stepKey : Text,
    answerValue : Text,
  ) : async Engine.OnboardingResult {
    if (not isOnboardingMember(caller)) {
      return #permissionDenied({ message = "Sign in to continue onboarding." });
    };
    let session = switch (ownedSession(caller, sessionId)) {
      case (?s) { s };
      case null { return #failure({ message = "That onboarding session was not found." }) };
    };
    let index = switch (session.steps.findIndex(func(s) = s.stepKey == stepKey)) {
      case (?i) { i };
      case null { return #needsClarification({ message = "That step is not part of this onboarding." }) };
    };
    recordAnswer(sessionId, stepKey, answerValue);
    let outcome = OnboardingLib.applyControl(session.path, session.steps, index, #next);
    storeSession(session, outcome.steps, outcome.currentStep);
    switch (OnboardingLib.findSpec(session.path, stepKey)) {
      case (?spec) {
        if (spec.handoffCapability.size() > 0) {
          return #success({
            message = "Saved. Continue with " # spec.handoffCapability # " to complete this step.";
          });
        };
      };
      case null {};
    };
    #success({ message = outcome.message });
  };

  // Apply a conversational control word to the caller's session: Skip, Not
  // now, Next, Go back, Decide later, Save for later, Stop, Where were we? or
  // Let's do something else. Returns the updated session and a plain-language
  // message.
  public shared ({ caller }) func applyOnboardingControl(
    sessionId : Engine.OnboardingSessionId,
    control : OnboardingLib.ControlWord,
  ) : async Engine.OnboardingResult {
    if (not isOnboardingMember(caller)) {
      return #permissionDenied({ message = "Sign in to continue onboarding." });
    };
    let session = switch (ownedSession(caller, sessionId)) {
      case (?s) { s };
      case null { return #failure({ message = "That onboarding session was not found." }) };
    };
    let outcome = OnboardingLib.applyControl(session.path, session.steps, session.currentStep, control);
    storeSession(session, outcome.steps, outcome.currentStep);
    #success({ message = outcome.message });
  };

  // ---------------------------------------------------------------------
  // Learned preferences
  //
  // Interests, expertise, objectives and preferences are learned naturally
  // over time as editable answers. They are never authority: nothing here
  // grants a permission or infers authority.
  // ---------------------------------------------------------------------

  // Record or correct one learned answer for the caller's session. The answer
  // is editable and never changes any permission.
  public shared ({ caller }) func saveOnboardingAnswer(
    sessionId : Engine.OnboardingSessionId,
    stepKey : Text,
    answerValue : Text,
  ) : async Engine.OnboardingResult {
    if (not isOnboardingMember(caller)) {
      return #permissionDenied({ message = "Sign in to save your preferences." });
    };
    switch (ownedSession(caller, sessionId)) {
      case null { return #failure({ message = "That onboarding session was not found." }) };
      case (?_) {};
    };
    recordAnswer(sessionId, stepKey, answerValue);
    #success({ message = "Saved. You can change this any time." });
  };

  // Every learned answer for the caller's session, so they can read and
  // correct them.
  public query ({ caller }) func listOnboardingAnswers(
    sessionId : Engine.OnboardingSessionId,
  ) : async [Engine.OnboardingAnswer] {
    if (not isOnboardingMember(caller)) { return [] };
    switch (ownedSession(caller, sessionId)) {
      case null { [] };
      case (?_) { answersFor(sessionId) };
    };
  };

  // ---------------------------------------------------------------------
  // Suggested defaults
  // ---------------------------------------------------------------------

  // The editable suggested defaults for an organization kind. These are
  // suggestions only: nothing is activated, and accepting them still goes
  // through the existing constitution validation and approval path.
  public query func getOnboardingSuggestions(
    kind : Engine.OnboardingKind,
  ) : async OnboardingLib.SuggestedDefaults {
    OnboardingLib.suggestedDefaults(kind);
  };

  // ---------------------------------------------------------------------
  // Explanations
  // ---------------------------------------------------------------------

  // Plain-language explanations of identity, membership, roles, permissions,
  // authority and what the assistant can and cannot do. Public: no sign-in
  // required, so a visitor can understand the model before joining.
  public query func getOnboardingExplanations() : async [OnboardingLib.Explanation] {
    OnboardingLib.explanations();
  };

  // ---------------------------------------------------------------------
  // Public exploration
  //
  // The organization kinds and paths a visitor may explore without signing in.
  // ---------------------------------------------------------------------

  public query func listOnboardingKinds() : async [{
    kindKey : Text;
    labelText : Text;
    templateKey : Text;
  }] {
    [
      #individual, #nation, #business, #nonprofit, #cooperative, #team, #community,
    ].map(func(kind) = {
      kindKey = OnboardingLib.kindKey(kind);
      labelText = OnboardingLib.kindLabel(kind);
      templateKey = OnboardingLib.templateKeyForKind(kind);
    });
  };

  public query func listOnboardingPaths() : async [{
    pathKey : Text;
    labelText : Text;
  }] {
    [
      #personalWorkspace, #joinOrganization, #establishOwn,
    ].map(func(path) = {
      pathKey = OnboardingLib.pathKey(path);
      labelText = OnboardingLib.pathLabel(path);
    });
  };

  // The conversational onboarding plan for one kind and path: the ordered
  // step requirements, each marked optional or mandatory, plus the
  // plain-language prompt that starts it. A mandatory security or governance
  // step is never skippable; an optional step is. This is a pure catalogue
  // read and never creates a session.
  public query func getConversationalOnboardingPlan(
    kind : Engine.OnboardingKind,
    path : Engine.OnboardingPath,
  ) : async Intelligence.ConversationalOnboardingPlan {
    let steps = OnboardingLib.stepSpecs(path).map(func(spec) = {
      stepKey = spec.stepKey;
      title = spec.title;
      optional = not spec.mandatory;
      mandatory = spec.mandatory;
    });
    {
      kind;
      path;
      steps;
      prompt = "Let's get you set up as a " # OnboardingLib.kindLabel(kind) # ". I'll ask one question at a time, and you can skip anything optional, save and come back, or decide later.";
    };
  };

  // ---------------------------------------------------------------------
  // Handoff to the existing execution paths
  //
  // These read the real state of the existing launcher, constitution and
  // membership flows so onboarding can show honest progress. They never
  // perform the handoff themselves.
  // ---------------------------------------------------------------------

  // The caller's own Nations, so an "establish your own" session can point at
  // the real launcher-created Nation.
  public query ({ caller }) func listMyOnboardingNations() : async [Sovereign.Nation] {
    if (not isOnboardingMember(caller)) { return [] };
    let owned = nationOwners.values().toArray().filter(func(o) = Principal.equal(o.creator, caller));
    let ids = owned.map(func(o) = o.nation);
    nations.values().toArray().filter(func(n) = ids.contains(n.id));
  };

  // The caller's own join requests, so a "join an existing organization"
  // session can show the real review status.
  public query ({ caller }) func listMyJoinRequests() : async [Sovereign.JoinRequest] {
    if (not isOnboardingMember(caller)) { return [] };
    let rows = joinRequests.values().toArray().filter(func(r) = Principal.equal(r.applicant, caller));
    rows.sort(func(a, b) = Nat.compare(a.id, b.id));
  };
};
