// SOVEREIGN OS — conversational onboarding domain logic.
//
// Pure, side-effect-free functions only. The stateful session store and the
// public endpoints live in mixins/onboarding-api.mo.
//
// Design rules this module encodes:
//   * Onboarding is a conversation that asks one meaningful question at a
//     time. It never replaces the launcher or the Constitution Builder — it
//     drives them. A step that needs real execution carries the existing
//     capability key it hands off to.
//   * Every optional step can be skipped or deferred. A declined optional
//     question is remembered so it is never asked again.
//   * Mandatory security, verification, consent and governance steps may be
//     deferred but never bypassed: a deferred mandatory step stays
//     outstanding and blocks only the action it protects.
//   * A suggested default is stored as a suggestion until the caller
//     explicitly accepts it; accepting it still goes through the existing
//     constitution validation and approval path.
//   * AI never grants permissions or infers authority from a learned
//     preference.
import Engine "../types/engine";
import Sovereign "../types/sovereign";
import SovereignLib "../lib/sovereign";

module {
  // ---------------------------------------------------------------------
  // Step catalogue
  // ---------------------------------------------------------------------

  // One catalogue entry: the stable step key, its plain-language title, the
  // single question it asks, whether it is mandatory, and the existing
  // capability it hands off to (empty when the step only records an answer).
  public type StepSpec = {
    stepKey : Text;
    title : Text;
    question : Text;
    mandatory : Bool;
    // The existing capability key this step drives, or "" for a pure
    // conversational step.
    handoffCapability : Text;
  };

  // The conversational control words, as first-class operations.
  public type ControlWord = {
    // Move past the current step without answering it.
    #skip;
    // Decline an optional question; it is never asked again.
    #notNow;
    // Advance to the next step.
    #next;
    // Return to the previous step.
    #goBack;
    // Defer the current step; it stays outstanding.
    #decideLater;
    // Save the session and stop for now.
    #saveForLater;
    // Stop the conversation.
    #stop;
    // Report where the caller left off.
    #whereWereWe;
    // Leave onboarding and use the app.
    #letsDoSomethingElse;
  };

  // ---------------------------------------------------------------------
  // Kind and path helpers
  // ---------------------------------------------------------------------

  public func kindKey(kind : Engine.OnboardingKind) : Text {
    switch (kind) {
      case (#individual) "individual";
      case (#nation) "nation";
      case (#business) "business";
      case (#nonprofit) "nonprofit";
      case (#cooperative) "cooperative";
      case (#team) "team";
      case (#community) "community";
    };
  };

  public func kindLabel(kind : Engine.OnboardingKind) : Text {
    switch (kind) {
      case (#individual) "Individual";
      case (#nation) "Indigenous Nation";
      case (#business) "Business";
      case (#nonprofit) "Nonprofit";
      case (#cooperative) "Cooperative";
      case (#team) "Team";
      case (#community) "Community";
    };
  };

  public func pathKey(path : Engine.OnboardingPath) : Text {
    switch (path) {
      case (#personalWorkspace) "personalWorkspace";
      case (#joinOrganization) "joinOrganization";
      case (#establishOwn) "establishOwn";
    };
  };

  public func pathLabel(path : Engine.OnboardingPath) : Text {
    switch (path) {
      case (#personalWorkspace) "Set up a personal workspace";
      case (#joinOrganization) "Join an existing organization";
      case (#establishOwn) "Establish your own organization";
    };
  };

  // The governance template key the existing Constitution Builder uses for a
  // given organization kind. `individual` and `team` have no dedicated
  // template, so they start from the neutral custom rule set.
  public func templateKeyForKind(kind : Engine.OnboardingKind) : Text {
    switch (kind) {
      case (#nation) "indigenousNation";
      case (#nonprofit) "nonprofit";
      case (#cooperative) "cooperative";
      case (#business) "business";
      case (#community) "community";
      case (#individual) "custom";
      case (#team) "custom";
    };
  };

  // ---------------------------------------------------------------------
  // Step lists per path
  //
  // Every path begins with the same two conversational questions (what kind
  // of organization, and which path), then diverges. Mandatory steps are the
  // security, verification, consent and governance requirements; everything
  // else is optional and skippable.
  // ---------------------------------------------------------------------

  func introSteps() : [StepSpec] {
    [
      {
        stepKey = "organizationKind";
        title = "What are you setting up?";
        question = "Is this for you personally, or for an organization? If an organization, what kind?";
        mandatory = false;
        handoffCapability = "";
      },
      {
        stepKey = "choosePath";
        title = "How would you like to begin?";
        question = "Would you like a personal workspace, to join an existing organization, or to establish your own?";
        mandatory = false;
        handoffCapability = "";
      },
    ];
  };

  func personalSteps() : [StepSpec] {
    [
      {
        stepKey = "identityExplained";
        title = "Your identity";
        question = "Your personal identity is separate from any organization's authority. Would you like to see how that works?";
        mandatory = false;
        handoffCapability = "";
      },
      {
        stepKey = "interests";
        title = "What interests you?";
        question = "What topics, skills or goals would you like your workspace to remember?";
        mandatory = false;
        handoffCapability = "";
      },
      {
        stepKey = "preferences";
        title = "Your preferences";
        question = "Any preferences for how your workspace looks and behaves?";
        mandatory = false;
        handoffCapability = "";
      },
      {
        stepKey = "securityConsent";
        title = "Security and consent";
        question = "Please review how your data is protected and confirm your consent.";
        mandatory = true;
        handoffCapability = "";
      },
    ];
  };

  func joinSteps() : [StepSpec] {
    [
      {
        stepKey = "identityExplained";
        title = "Your identity";
        question = "Your personal identity stays yours; membership in an organization is separate. Would you like to see how that works?";
        mandatory = false;
        handoffCapability = "";
      },
      {
        stepKey = "findOrganization";
        title = "Find the organization";
        question = "Which organization would you like to join?";
        mandatory = false;
        handoffCapability = "";
      },
      {
        stepKey = "membershipRequest";
        title = "Request membership";
        question = "Ready to send your membership request? The organization reviews and approves it.";
        mandatory = true;
        handoffCapability = "membership.joinRequest";
      },
      {
        stepKey = "rolesExplained";
        title = "Roles and permissions";
        question = "Would you like to understand what roles and permissions mean here?";
        mandatory = false;
        handoffCapability = "";
      },
    ];
  };

  func establishSteps() : [StepSpec] {
    [
      {
        stepKey = "identityExplained";
        title = "Your identity";
        question = "Your personal identity is distinct from the authority of the organization you create. Would you like to see how that works?";
        mandatory = false;
        handoffCapability = "";
      },
      {
        stepKey = "organizationDetails";
        title = "Name your organization";
        question = "What is your organization called, and where is it based?";
        mandatory = false;
        handoffCapability = "";
      },
      {
        stepKey = "governanceModel";
        title = "How will you make decisions?";
        question = "Pick a starting governance model. It is a suggestion you can change before activation.";
        mandatory = false;
        handoffCapability = "";
      },
      {
        stepKey = "membershipVoting";
        title = "Membership and voting";
        question = "How should people join, and how should votes be counted?";
        mandatory = false;
        handoffCapability = "";
      },
      {
        stepKey = "constitutionReview";
        title = "Review your rules";
        question = "Review the suggested rules. Nothing is activated until you accept them and they pass the existing validation and approval path.";
        mandatory = true;
        handoffCapability = "constitution.save";
      },
      {
        stepKey = "foundingAuthorities";
        title = "Founding authorities";
        question = "Appoint the other founding authorities. Each accepts independently with Internet Identity.";
        mandatory = true;
        handoffCapability = "constitution.founding";
      },
      {
        stepKey = "launch";
        title = "Launch";
        question = "Ready to launch? Your organization stays Pending Activation until every founding requirement is met.";
        mandatory = true;
        handoffCapability = "nation.launch";
      },
    ];
  };

  // The ordered step specs for a path.
  public func stepSpecs(path : Engine.OnboardingPath) : [StepSpec] {
    let tail = switch (path) {
      case (#personalWorkspace) personalSteps();
      case (#joinOrganization) joinSteps();
      case (#establishOwn) establishSteps();
    };
    introSteps().concat(tail);
  };

  // Build the stored step list for a path, every step starting `#pending`.
  public func buildSteps(path : Engine.OnboardingPath) : [Engine.OnboardingStep] {
    stepSpecs(path).map(func(spec) = {
      stepKey = spec.stepKey;
      title = spec.title;
      status = #pending;
    });
  };

  // The catalogue entry for a step key on a path, if any.
  public func findSpec(path : Engine.OnboardingPath, stepKey : Text) : ?StepSpec {
    stepSpecs(path).find(func(spec) = spec.stepKey == stepKey);
  };

  // Whether a step key is mandatory on a path.
  public func isMandatory(path : Engine.OnboardingPath, stepKey : Text) : Bool {
    switch (findSpec(path, stepKey)) {
      case (?spec) spec.mandatory;
      case null false;
    };
  };

  // ---------------------------------------------------------------------
  // Step status helpers
  // ---------------------------------------------------------------------

  public func statusKey(status : Engine.OnboardingStepStatus) : Text {
    switch (status) {
      case (#pending) "pending";
      case (#completed) "completed";
      case (#skipped) "skipped";
      case (#deferred) "deferred";
    };
  };

  // A step is settled once it is completed, skipped or deferred; only a
  // pending step is still waiting on the caller.
  public func isSettled(status : Engine.OnboardingStepStatus) : Bool {
    switch (status) {
      case (#pending) false;
      case (_) true;
    };
  };

  // ---------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------

  // The index of the first pending step at or after `from`, or the step count
  // when every step is settled.
  public func firstPendingFrom(steps : [Engine.OnboardingStep], from : Nat) : Nat {
    var i = from;
    while (i < steps.size()) {
      if (steps[i].status == #pending) { return i };
      i += 1;
    };
    steps.size();
  };

  // The index of the first pending step in the whole list, or the step count.
  public func firstPending(steps : [Engine.OnboardingStep]) : Nat {
    firstPendingFrom(steps, 0);
  };

  // The index of the last settled step before `from`, or 0 when there is none.
  public func previousSettled(steps : [Engine.OnboardingStep], from : Nat) : Nat {
    var i = from;
    while (i > 0) {
      i -= 1;
      if (isSettled(steps[i].status)) { return i };
    };
    0;
  };

  // Whether every step is settled.
  public func isComplete(steps : [Engine.OnboardingStep]) : Bool {
    firstPending(steps) >= steps.size();
  };

  // The step keys still outstanding (pending or deferred) on a path.
  public func outstandingKeys(steps : [Engine.OnboardingStep]) : [Text] {
    steps.filter(func(s) = s.status == #pending or s.status == #deferred).map(func(s) = s.stepKey);
  };

  // The mandatory step keys still outstanding on a path. These block only the
  // action they protect; they never block unrelated capabilities.
  public func outstandingMandatoryKeys(path : Engine.OnboardingPath, steps : [Engine.OnboardingStep]) : [Text] {
    steps.filter(func(s) =
      (s.status == #pending or s.status == #deferred) and isMandatory(path, s.stepKey)
    ).map(func(s) = s.stepKey);
  };

  // ---------------------------------------------------------------------
  // Applying a control word
  //
  // Returns the new step list and the new current-step index. Pure: the
  // caller stores the result. `#whereWereWe` and `#saveForLater` and `#stop`
  // and `#letsDoSomethingElse` do not change the step list; they only move
  // the pointer (or leave it) so the caller can report where they left off.
  // ---------------------------------------------------------------------

  public type ControlOutcome = {
    steps : [Engine.OnboardingStep];
    currentStep : Nat;
    // A plain-language message describing what the control word did.
    message : Text;
  };

  func setStatus(steps : [Engine.OnboardingStep], index : Nat, status : Engine.OnboardingStepStatus) : [Engine.OnboardingStep] {
    var i = 0;
    steps.map(func(s) {
      let updated = if (i == index) { { s with status } } else { s };
      i += 1;
      updated;
    });
  };

  public func applyControl(
    path : Engine.OnboardingPath,
    steps : [Engine.OnboardingStep],
    currentStep : Nat,
    control : ControlWord,
  ) : ControlOutcome {
    let count = steps.size();
    let at = if (currentStep < count) currentStep else count;
    switch (control) {
      case (#skip) {
        if (at >= count) {
          return { steps; currentStep = at; message = "There is nothing left to skip." };
        };
        let next = setStatus(steps, at, #skipped);
        { steps = next; currentStep = firstPendingFrom(next, at + 1); message = "Skipped. You can come back to this any time." };
      };
      case (#notNow) {
        if (at >= count) {
          return { steps; currentStep = at; message = "There is nothing left to decline." };
        };
        if (isMandatory(path, steps[at].stepKey)) {
          // A mandatory step may be deferred but never declined away.
          let next = setStatus(steps, at, #deferred);
          return {
            steps = next;
            currentStep = firstPendingFrom(next, at + 1);
            message = "This step is required before the action it protects. It stays outstanding until you complete it.";
          };
        };
        let next = setStatus(steps, at, #skipped);
        { steps = next; currentStep = firstPendingFrom(next, at + 1); message = "Noted. We will not ask this again." };
      };
      case (#next) {
        if (at >= count) {
          return { steps; currentStep = at; message = "You are at the end of onboarding." };
        };
        let next = setStatus(steps, at, #completed);
        { steps = next; currentStep = firstPendingFrom(next, at + 1); message = "Saved." };
      };
      case (#goBack) {
        let prev = previousSettled(steps, at);
        { steps; currentStep = prev; message = "Went back one step." };
      };
      case (#decideLater) {
        if (at >= count) {
          return { steps; currentStep = at; message = "There is nothing left to defer." };
        };
        let next = setStatus(steps, at, #deferred);
        { steps = next; currentStep = firstPendingFrom(next, at + 1); message = "Deferred. It stays outstanding and you can return to it." };
      };
      case (#saveForLater) {
        { steps; currentStep = at; message = "Progress saved. You can pick up exactly here later." };
      };
      case (#stop) {
        { steps; currentStep = at; message = "Stopped. Your progress is saved." };
      };
      case (#whereWereWe) {
        { steps; currentStep = at; message = "Here is where you left off." };
      };
      case (#letsDoSomethingElse) {
        { steps; currentStep = at; message = "You can use everything your permissions allow. Onboarding will wait for you." };
      };
    };
  };

  // ---------------------------------------------------------------------
  // Suggested defaults
  //
  // A suggestion is never activated. These build the editable starting values
  // the caller may accept; accepting still goes through the existing
  // constitution validation and approval path.
  // ---------------------------------------------------------------------

  public type SuggestedDefaults = {
    templateKey : Text;
    governanceModelKey : Text;
    membershipVoting : Sovereign.MembershipVotingConfig;
    theme : Sovereign.NationTheme;
    selectedApps : [Sovereign.SelectedApp];
    // The suggested rule set, as a suggestion only.
    rules : Sovereign.GovernanceRuleSet;
  };

  public func suggestedDefaults(kind : Engine.OnboardingKind) : SuggestedDefaults {
    let templateKey = templateKeyForKind(kind);
    {
      templateKey;
      governanceModelKey = templateKey;
      membershipVoting = SovereignLib.defaultMembershipVotingConfig();
      theme = SovereignLib.defaultNationTheme();
      selectedApps = SovereignLib.defaultSelectedApps();
      rules = SovereignLib.defaultRuleSet(templateKey);
    };
  };

  // ---------------------------------------------------------------------
  // Plain-language explanations
  //
  // Identity, membership, roles and permissions explained without jargon, and
  // with personal identity kept clearly distinct from verified organizational
  // or Nation authority. A digital workspace never establishes legal
  // recognition or authority over a Nation.
  // ---------------------------------------------------------------------

  public type Explanation = {
    topicKey : Text;
    title : Text;
    body : Text;
  };

  public func explanations() : [Explanation] {
    [
      {
        topicKey = "identity";
        title = "Your identity";
        body = "Your identity is you. Signing in proves it is you, and nothing more. It does not make you a member of any organization and does not give you any authority.";
      },
      {
        topicKey = "membership";
        title = "Membership";
        body = "Membership means an organization has accepted you as part of it. It is separate from your identity, and an organization decides its own membership.";
      },
      {
        topicKey = "roles";
        title = "Roles";
        body = "A role is a job inside an organization, such as reviewer or steward. A role is given by the organization, never assumed from your identity or your interests.";
      },
      {
        topicKey = "permissions";
        title = "Permissions";
        body = "A permission is one specific thing a role may do. You only get the permissions your role grants, and the organization can change them.";
      },
      {
        topicKey = "authority";
        title = "Organizational and Nation authority";
        body = "Authority over an organization or a Nation comes only from that organization's own verified process. A digital workspace never establishes legal recognition, and never gives anyone authority over a Nation.";
      },
      {
        topicKey = "ai";
        title = "What the assistant can and cannot do";
        body = "The assistant can explain, suggest and help you find things. It never grants permissions, never infers authority and never acts on your behalf without your confirmation.";
      },
    ];
  };

  // ---------------------------------------------------------------------
  // Resume token
  // ---------------------------------------------------------------------

  // A deterministic, opaque resume token for a session. Built from the
  // session id and owner so it is stable across reads and never reveals
  // anything beyond the session it names.
  public func resumeToken(sessionId : Nat, owner : Principal) : Text {
    "onb-" # sessionId.toText() # "-" # owner.toText();
  };
};
