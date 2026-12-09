import List "mo:core/List";
import Principal "mo:core/Principal";
import SovereignIntelligence "../types/sovereign-intelligence";
import CapabilityEngine "capability-engine";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Exhibition Mode domain logic.
//
// Exhibition Mode is a contextual state of the existing Living Intelligence,
// not a separate application. The administrator opens a session describing
// where they are and why; visitors converse temporarily inside it. This module
// is pure: it builds and transitions exhibition values and answers the
// backend-enforced visitor capability question. The mixin owns the stable
// maps, the id counters and the authorization checks.
//
// Guarantees encoded here:
//   * Each visitor is a distinct transition sequence entry inside a session.
//     Starting a new visitor closes the previous transition, so one visitor's
//     information is never readable through another visitor's transition.
//   * A visitor profile is persisted only after the visitor grants consent.
//     Suggested facts are advisory only; only confirmed facts are confirmed.
//   * A visitor session may reach only the capability keys in the
//     administrator's visitor capability boundary. Every other capability is
//     refused here, independently of any model instruction.
// ---------------------------------------------------------------------

module {
  // The conversation context a realtime exchange belongs to. Only `#personal`
  // exchanges may enter the caller's personal history.
  public type ConversationContext = {
    #personal;
    #projection;
    #exhibition;
    #visitor;
  };
  // The result of an exhibition or visitor-profile operation.
  public type ExhibitionResult = SovereignIntelligence.ExhibitionResult;

  // The outcome of recording the administrator's pre-Exhibition personal
  // conversation id, restored on exit. Visitor conversations never use it.
  public type ReturnConversationResult = {
    #recorded : ?Nat;
    #notFound;
    #notOwned;
    #permissionDenied : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Sessions
  // ---------------------------------------------------------------------

  // A new open exhibition session owned by `owner`.
  public func newSession(
    id : SovereignIntelligence.ExhibitionSessionId,
    owner : Principal,
    context : Text,
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.ExhibitionSession {
    {
      id;
      owner;
      context;
      state = #open;
      activeVisitor = null;
      startedAt = now;
      endedAt = null;
    };
  };

  // Whether the caller owns the session.
  public func isSessionOwnedBy(
    session : SovereignIntelligence.ExhibitionSession,
    caller : Principal,
  ) : Bool {
    Principal.equal(session.owner, caller);
  };

  // Pause an open session. A paused or closed session is not paused again.
  public func pauseSession(
    session : SovereignIntelligence.ExhibitionSession,
  ) : ExhibitionResult {
    switch (session.state) {
      case (#open) {
        #success({ message = "Exhibition session #" # session.id.toText() # " paused." });
      };
      case (#paused) {
        #invalid({ message = "This exhibition session is already paused." });
      };
      case (#closed) {
        #invalid({ message = "This exhibition session is closed and cannot be paused." });
      };
    };
  };

  // Resume a paused session.
  public func resumeSession(
    session : SovereignIntelligence.ExhibitionSession,
  ) : ExhibitionResult {
    switch (session.state) {
      case (#paused) {
        #success({ message = "Exhibition session #" # session.id.toText() # " resumed." });
      };
      case (#open) {
        #invalid({ message = "This exhibition session is already open." });
      };
      case (#closed) {
        #invalid({ message = "This exhibition session is closed and cannot be resumed." });
      };
    };
  };

  // Close a session. Closing also ends the active visitor transition, if any.
  public func closeSession(
    session : SovereignIntelligence.ExhibitionSession,
  ) : ExhibitionResult {
    switch (session.state) {
      case (#closed) {
        #invalid({ message = "This exhibition session is already closed." });
      };
      case (_) {
        #success({ message = "Exhibition session #" # session.id.toText() # " closed." });
      };
    };
  };

  // ---------------------------------------------------------------------
  // Visitor transitions
  // ---------------------------------------------------------------------

  // The next visitor sequence number for a session: one more than the highest
  // sequence already recorded in that session.
  public func nextSequence(
    transitions : [SovereignIntelligence.VisitorTransition],
    sessionId : SovereignIntelligence.ExhibitionSessionId,
  ) : Nat {
    var highest = 0;
    for (t in transitions.values()) {
      if (t.sessionId == sessionId and t.sequence > highest) {
        highest := t.sequence;
      };
    };
    highest + 1;
  };

  // A new visitor transition marker.
  public func newTransition(
    id : SovereignIntelligence.VisitorTransitionId,
    sessionId : SovereignIntelligence.ExhibitionSessionId,
    sequence : Nat,
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.VisitorTransition {
    {
      id;
      sessionId;
      sequence;
      startedAt = now;
      endedAt = null;
    };
  };

  // ---------------------------------------------------------------------
  // Visitor profiles
  // ---------------------------------------------------------------------

  // A new visitor profile in the `#notAsked` consent state. Nothing is
  // persisted until consent is granted.
  public func newProfile(
    id : SovereignIntelligence.VisitorProfileId,
    sessionId : SovereignIntelligence.ExhibitionSessionId,
    transitionId : SovereignIntelligence.VisitorTransitionId,
    owner : Principal,
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.VisitorProfile {
    {
      id;
      sessionId;
      transitionId;
      owner;
      displayName = null;
      confirmedFacts = [];
      suggestedFacts = [];
      consent = #notAsked;
      createdAt = now;
      updatedAt = now;
    };
  };

  // Whether the caller owns the profile.
  public func isProfileOwnedBy(
    profile : SovereignIntelligence.VisitorProfile,
    caller : Principal,
  ) : Bool {
    Principal.equal(profile.owner, caller);
  };

  // Whether a profile may be persisted as a confirmed record: only a profile
  // whose visitor granted consent.
  public func isPersistable(
    profile : SovereignIntelligence.VisitorProfile,
  ) : Bool {
    switch (profile.consent) {
      case (#granted) { true };
      case (_) { false };
    };
  };

  // Merge suggested facts into a profile. Suggested facts are advisory only
  // and never become confirmed facts here.
  public func addSuggestedFacts(
    profile : SovereignIntelligence.VisitorProfile,
    facts : [(Text, Text)],
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.VisitorProfile {
    {
      profile with
      suggestedFacts = mergeFacts(profile.suggestedFacts, facts);
      updatedAt = now;
    };
  };

  // Confirm facts the visitor explicitly confirmed. A confirmed fact is
  // removed from the suggested list so it is never presented as merely
  // suggested, and appended to the confirmed list.
  public func confirmFacts(
    profile : SovereignIntelligence.VisitorProfile,
    facts : [(Text, Text)],
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.VisitorProfile {
    let confirmed = mergeFacts(profile.confirmedFacts, facts);
    let remaining = profile.suggestedFacts.filter(func((k, _)) =
      not facts.any(func((fk, _)) = fk == k)
    );
    {
      profile with
      confirmedFacts = confirmed;
      suggestedFacts = remaining;
      updatedAt = now;
    };
  };

  // Merge a fact list into an existing list: an existing key is replaced in
  // place, a new key is appended.
  public func mergeFacts(
    existing : [(Text, Text)],
    updates : [(Text, Text)],
  ) : [(Text, Text)] {
    let result = List.empty<(Text, Text)>();
    for ((k, v) in existing.values()) {
      switch (updates.find(func((uk, _)) = uk == k)) {
        case (?((_, nv))) { result.add((k, nv)) };
        case null { result.add((k, v)) };
      };
    };
    for ((uk, uv) in updates.values()) {
      if (not existing.any(func((k, _)) = k == uk)) {
        result.add((uk, uv));
      };
    };
    result.toArray();
  };

  // ---------------------------------------------------------------------
  // Restricted visitor capability boundary
  // ---------------------------------------------------------------------

  // Decide whether a visitor session may reach `capabilityKey`, given the
  // administrator's boundary. The decision is made here, in the backend,
  // independently of any model instruction:
  //   * an unknown capability is refused;
  //   * a boundary that is not enforced refuses every capability;
  //   * a capability not in the boundary's allowed keys is refused;
  //   * otherwise the capability is allowed.
  public func decideVisitorCapability(
    boundary : ?SovereignIntelligence.VisitorCapabilityBoundary,
    capabilityKey : Text,
  ) : SovereignIntelligence.VisitorCapabilityDecision {
    if (not CapabilityEngine.isKnownCapability(capabilityKey)) {
      return {
        allowed = false;
        reason = "That capability does not exist, so a visitor session cannot reach it.";
      };
    };
    switch (boundary) {
      case (null) {
        {
          allowed = false;
          reason = "No visitor capability boundary is configured, so a visitor session may reach no capability.";
        };
      };
      case (?b) {
        if (not b.enforced) {
          return {
            allowed = false;
            reason = "The visitor capability boundary is not enforced, so a visitor session may reach no capability.";
          };
        };
        if (b.allowedKeys.any(func(k) = k == capabilityKey)) {
          {
            allowed = true;
            reason = "This capability is within the administrator's visitor capability boundary.";
          };
        } else {
          {
            allowed = false;
            reason = "This capability is outside the administrator's visitor capability boundary, so a visitor session may not reach it.";
          };
        };
      };
    };
  };

  // The capability keys a visitor session may reach, given the boundary. An
  // unenforced or missing boundary yields no keys.
  public func allowedVisitorKeys(
    boundary : ?SovereignIntelligence.VisitorCapabilityBoundary,
  ) : [Text] {
    switch (boundary) {
      case (null) { [] };
      case (?b) {
        if (not b.enforced) { [] } else {
          b.allowedKeys.filter(func(k) = CapabilityEngine.isKnownCapability(k));
        };
      };
    };
  };
};
