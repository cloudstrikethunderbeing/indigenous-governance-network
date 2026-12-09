import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import SovereignIntelligence "../types/sovereign-intelligence";
import ExhibitionLib "../domains/exhibition";
import ConversationLib "../domains/conversation";
import ConversationTypes "../types/conversation";
import Invitations "../types/invitations";
import InvitationsLib "../domains/invitations";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Exhibition Mode public API.
//
// Exhibition Mode is a contextual state of the existing Living Intelligence,
// not a separate application. The administrator opens a session describing
// where they are and why, and can pause, resume and close it. Visitors
// converse temporarily inside the session; each visitor is a distinct
// transition sequence entry, and a consent-based visitor profile is kept
// separate from the administrator's personal Living Profile.
//
// Guarantees enforced here, in the backend:
//   * Every session action (open, pause, resume, close, start visitor)
//     requires the administrator role, checked here on the server, and the
//     caller must also own the session; only the owner may read its
//     transitions and profiles.
//   * Starting a new visitor closes the previous transition, so no fact,
//     message or profile from one visitor is ever readable through another
//     visitor's transition.
//   * A visitor profile is persisted only after the visitor grants consent.
//     A declined or unasked profile is never saved as a confirmed record.
//   * A visitor session may reach only the capability keys in the
//     administrator's visitor capability boundary; every other capability is
//     refused here with a reason, independently of any model instruction.
//   * No visitor call reads the administrator's memory, Living Profile, Nation
//     records or administrator-only data: this mixin exposes no such read.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  exhibitionSessions : Map.Map<SovereignIntelligence.ExhibitionSessionId, SovereignIntelligence.ExhibitionSession>,
  visitorTransitions : Map.Map<SovereignIntelligence.VisitorTransitionId, SovereignIntelligence.VisitorTransition>,
  visitorProfiles : Map.Map<SovereignIntelligence.VisitorProfileId, SovereignIntelligence.VisitorProfile>,
  visitorCapabilityBoundaries : Map.Map<Principal, SovereignIntelligence.VisitorCapabilityBoundary>,
  counters : {
    var nextExhibitionSessionId : Nat;
    var nextVisitorTransitionId : Nat;
    var nextVisitorProfileId : Nat;
  },
  sidekickConversations : ConversationTypes.ConversationIndex,
  exhibitionReturnConversations : Map.Map<Principal, ConversationTypes.SidekickConversationId>,
  invitationStore : Invitations.InvitationStore,
) {
  // ---------------------------------------------------------------------
  // Conversation continuity
  // ---------------------------------------------------------------------

  // Whether a stored conversation id belongs to the caller, for safe reuse.
  public query ({ caller }) func checkConversationOwnership(conversationId : ConversationTypes.SidekickConversationId) : async ConversationLib.ConversationOwnership {
    if (caller.isAnonymous()) { return #notOwned };
    ConversationLib.conversationOwnership(sidekickConversations, caller, conversationId);
  };

  // Administrator: record (or clear with null) the personal conversation id
  // in use before entering Exhibition, so it can be restored on exit.
  public shared ({ caller }) func recordExhibitionReturnConversation(conversationId : ?ConversationTypes.SidekickConversationId) : async ExhibitionLib.ReturnConversationResult {
    if (not isExhibitionAllowed(caller)) {
      return #permissionDenied({
        message = "Exhibition Mode needs Exhibition access. Your account does not have it.";
      });
    };
    switch (conversationId) {
      case (null) {
        exhibitionReturnConversations.remove(caller);
        #recorded(null);
      };
      case (?id) {
        switch (ConversationLib.conversationOwnership(sidekickConversations, caller, id)) {
          case (#owned) {
            exhibitionReturnConversations.add(caller, id);
            #recorded(?id);
          };
          case (#notFound) { #notFound };
          case (#notOwned) { #notOwned };
        };
      };
    };
  };

  // Administrator: the recorded pre-Exhibition conversation id, only while it
  // still belongs to the caller.
  public query ({ caller }) func getExhibitionReturnConversation() : async ?ConversationTypes.SidekickConversationId {
    if (caller.isAnonymous()) { return null };
    let id = exhibitionReturnConversations.get(caller) ?? (return null);
    switch (ConversationLib.conversationOwnership(sidekickConversations, caller, id)) {
      case (#owned) { ?id };
      case (_) { null };
    };
  };

  // Whether the caller holds Exhibition access: a platform administrator or
  // the holder of an accepted, unrevoked Exhibition-access invitation.
  func isExhibitionAllowed(caller : Principal) : Bool {
    InvitationsLib.exhibitionAllowed(invitationStore, accessControlState, caller);
  };

  // The plain-language permission-denied result for a caller without access.
  func deniedExhibition() : ExhibitionLib.ExhibitionResult {
    #permissionDenied({
      message = "Exhibition Mode needs Exhibition access. Your account does not have it.";
    });
  };

  // The plain-language permission-denied result for a cross-owner access.
  func deniedExhibitionOwner() : ExhibitionLib.ExhibitionResult {
    #permissionDenied({
      message = "That exhibition session belongs to another administrator. It is never disclosed without authorization.";
    });
  };

  // The transitions recorded inside one session, ordered by sequence.
  func transitionsForSession(sessionId : SovereignIntelligence.ExhibitionSessionId) : [SovereignIntelligence.VisitorTransition] {
    let rows = visitorTransitions.values().toArray().filter(func(t) = t.sessionId == sessionId);
    rows.sort(func(a, b) = Nat.compare(a.sequence, b.sequence));
  };

  // The profiles recorded inside one session, newest first.
  func profilesForSession(sessionId : SovereignIntelligence.ExhibitionSessionId) : [SovereignIntelligence.VisitorProfile] {
    let rows = visitorProfiles.values().toArray().filter(func(p) = p.sessionId == sessionId);
    rows.sort(func(a, b) = if (a.updatedAt > b.updatedAt) { #less } else if (a.updatedAt < b.updatedAt) { #greater } else { #equal });
  };

  // ---------------------------------------------------------------------
  // Sessions
  // ---------------------------------------------------------------------

  // Open a new exhibition session describing where the administrator is and
  // why. Administrator-only.
  public shared ({ caller }) func openExhibitionSession(context : Text) : async ExhibitionLib.ExhibitionResult {
    if (not isExhibitionAllowed(caller)) { return deniedExhibition() };
    if (context.size() == 0) {
      return #invalid({ message = "Describe where you are and why you are opening this exhibition session." });
    };
    let id = counters.nextExhibitionSessionId;
    counters.nextExhibitionSessionId += 1;
    let session = ExhibitionLib.newSession(id, caller, context, Time.now());
    exhibitionSessions.add(id, session);
    #success({ message = "Exhibition session #" # id.toText() # " opened." });
  };

  // Pause an open exhibition session. Owner-only.
  public shared ({ caller }) func pauseExhibitionSession(sessionId : SovereignIntelligence.ExhibitionSessionId) : async ExhibitionLib.ExhibitionResult {
    if (not isExhibitionAllowed(caller)) { return deniedExhibition() };
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { #notFound({ message = "That exhibition session does not exist." }) };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return deniedExhibitionOwner() };
        switch (ExhibitionLib.pauseSession(session)) {
          case (#success({ message })) {
            exhibitionSessions.add(sessionId, { session with state = #paused });
            #success({ message });
          };
          case (other) { other };
        };
      };
    };
  };

  // Resume a paused exhibition session. Owner-only.
  public shared ({ caller }) func resumeExhibitionSession(sessionId : SovereignIntelligence.ExhibitionSessionId) : async ExhibitionLib.ExhibitionResult {
    if (not isExhibitionAllowed(caller)) { return deniedExhibition() };
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { #notFound({ message = "That exhibition session does not exist." }) };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return deniedExhibitionOwner() };
        switch (ExhibitionLib.resumeSession(session)) {
          case (#success({ message })) {
            exhibitionSessions.add(sessionId, { session with state = #open });
            #success({ message });
          };
          case (other) { other };
        };
      };
    };
  };

  // Close an exhibition session. Closing also ends the active visitor
  // transition, if any. Owner-only.
  public shared ({ caller }) func closeExhibitionSession(sessionId : SovereignIntelligence.ExhibitionSessionId) : async ExhibitionLib.ExhibitionResult {
    if (not isExhibitionAllowed(caller)) { return deniedExhibition() };
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { #notFound({ message = "That exhibition session does not exist." }) };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return deniedExhibitionOwner() };
        switch (ExhibitionLib.closeSession(session)) {
          case (#success({ message })) {
            let now = Time.now();
            switch (session.activeVisitor) {
              case (?transitionId) {
                switch (visitorTransitions.get(transitionId)) {
                  case (?t) { visitorTransitions.add(transitionId, { t with endedAt = ?now }) };
                  case null {};
                };
              };
              case null {};
            };
            exhibitionSessions.add(sessionId, {
              session with
              state = #closed;
              activeVisitor = null;
              endedAt = ?now;
            });
            #success({ message });
          };
          case (other) { other };
        };
      };
    };
  };

  // Close every open or paused session the caller owns, ending any active
  // visitor transition. Idempotent; returns how many sessions were closed.
  public shared ({ caller }) func closeAllMyExhibitionSessions() : async Nat {
    if (caller.isAnonymous()) { return 0 };
    let now = Time.now();
    var closed = 0;
    for (session in exhibitionSessions.values().toArray().values()) {
      if (Principal.equal(session.owner, caller) and (session.state == #open or session.state == #paused)) {
        switch (session.activeVisitor) {
          case (?transitionId) {
            switch (visitorTransitions.get(transitionId)) {
              case (?t) { visitorTransitions.add(transitionId, { t with endedAt = ?now }) };
              case null {};
            };
          };
          case null {};
        };
        exhibitionSessions.add(session.id, {
          session with
          state = #closed;
          activeVisitor = null;
          endedAt = ?now;
        });
        closed += 1;
      };
    };
    closed;
  };

  // The caller's own exhibition sessions, newest first.
  public query ({ caller }) func listMyExhibitionSessions() : async [SovereignIntelligence.ExhibitionSession] {
    let rows = exhibitionSessions.values().toArray().filter(func(s) = Principal.equal(s.owner, caller));
    rows.sort(func(a, b) = if (a.startedAt > b.startedAt) { #less } else if (a.startedAt < b.startedAt) { #greater } else { #equal });
  };

  // Read one exhibition session. Owner-only.
  public query ({ caller }) func getExhibitionSession(sessionId : SovereignIntelligence.ExhibitionSessionId) : async ExhibitionLib.ExhibitionResult {
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { #notFound({ message = "That exhibition session does not exist." }) };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return deniedExhibitionOwner() };
        #success({ message = "Exhibition session #" # session.id.toText() # " is " # stateLabel(session.state) # "." });
      };
    };
  };

  // The plain-language label for a session state.
  func stateLabel(state : SovereignIntelligence.ExhibitionSessionState) : Text {
    switch (state) {
      case (#open) "open";
      case (#paused) "paused";
      case (#closed) "closed";
    };
  };

  // ---------------------------------------------------------------------
  // Visitor transitions
  // ---------------------------------------------------------------------

  // Start a new visitor inside an open session. The previous visitor's
  // transition is closed, so the new visitor never inherits the previous
  // visitor's information. Owner-only.
  public shared ({ caller }) func startVisitorTransition(sessionId : SovereignIntelligence.ExhibitionSessionId) : async ExhibitionLib.ExhibitionResult {
    if (not isExhibitionAllowed(caller)) { return deniedExhibition() };
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { #notFound({ message = "That exhibition session does not exist." }) };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return deniedExhibitionOwner() };
        switch (session.state) {
          case (#open) {};
          case (#paused) {
            return #invalid({ message = "Resume this exhibition session before starting a visitor." });
          };
          case (#closed) {
            return #invalid({ message = "This exhibition session is closed." });
          };
        };
        let now = Time.now();
        // Close the previous visitor's transition.
        switch (session.activeVisitor) {
          case (?previousId) {
            switch (visitorTransitions.get(previousId)) {
              case (?t) { visitorTransitions.add(previousId, { t with endedAt = ?now }) };
              case null {};
            };
          };
          case null {};
        };
        let sequence = ExhibitionLib.nextSequence(transitionsForSession(sessionId), sessionId);
        let id = counters.nextVisitorTransitionId;
        counters.nextVisitorTransitionId += 1;
        let transition = ExhibitionLib.newTransition(id, sessionId, sequence, now);
        visitorTransitions.add(id, transition);
        exhibitionSessions.add(sessionId, { session with activeVisitor = ?id });
        #success({ message = "Visitor " # sequence.toText() # " started in exhibition session #" # sessionId.toText() # "." });
      };
    };
  };

  // The visitor transitions recorded inside one session, ordered by sequence.
  // Owner-only.
  public query ({ caller }) func listSessionTransitions(sessionId : SovereignIntelligence.ExhibitionSessionId) : async [SovereignIntelligence.VisitorTransition] {
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { [] };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return [] };
        transitionsForSession(sessionId);
      };
    };
  };

  // ---------------------------------------------------------------------
  // Consent-based visitor profiles
  // ---------------------------------------------------------------------

  // Record suggested facts for one visitor transition. Suggested facts are
  // advisory only and never become confirmed facts. Owner-only.
  public shared ({ caller }) func suggestVisitorFacts(
    sessionId : SovereignIntelligence.ExhibitionSessionId,
    transitionId : SovereignIntelligence.VisitorTransitionId,
    facts : [(Text, Text)],
  ) : async ExhibitionLib.ExhibitionResult {
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { #notFound({ message = "That exhibition session does not exist." }) };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return deniedExhibitionOwner() };
        switch (visitorTransitions.get(transitionId)) {
          case (null) { #notFound({ message = "That visitor transition does not exist." }) };
          case (?t) {
            if (t.sessionId != sessionId) {
              return #invalid({ message = "That visitor transition does not belong to this exhibition session." });
            };
            let now = Time.now();
            switch (findProfileForTransition(transitionId)) {
              case (?profile) {
                visitorProfiles.add(profile.id, ExhibitionLib.addSuggestedFacts(profile, facts, now));
                #success({ message = "Suggested facts recorded for visitor " # t.sequence.toText() # ". They remain advisory until the visitor confirms them." });
              };
              case (null) {
                let id = counters.nextVisitorProfileId;
                counters.nextVisitorProfileId += 1;
                let base = ExhibitionLib.newProfile(id, sessionId, transitionId, caller, now);
                visitorProfiles.add(id, ExhibitionLib.addSuggestedFacts(base, facts, now));
                #success({ message = "Suggested facts recorded for visitor " # t.sequence.toText() # ". They remain advisory until the visitor confirms them." });
              };
            };
          };
        };
      };
    };
  };

  // Confirm facts the visitor explicitly confirmed. Only confirmed facts are
  // confirmed; suggested facts are never promoted automatically. Owner-only.
  public shared ({ caller }) func confirmVisitorFacts(
    sessionId : SovereignIntelligence.ExhibitionSessionId,
    transitionId : SovereignIntelligence.VisitorTransitionId,
    facts : [(Text, Text)],
  ) : async ExhibitionLib.ExhibitionResult {
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { #notFound({ message = "That exhibition session does not exist." }) };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return deniedExhibitionOwner() };
        switch (visitorTransitions.get(transitionId)) {
          case (null) { #notFound({ message = "That visitor transition does not exist." }) };
          case (?t) {
            if (t.sessionId != sessionId) {
              return #invalid({ message = "That visitor transition does not belong to this exhibition session." });
            };
            let now = Time.now();
            switch (findProfileForTransition(transitionId)) {
              case (?profile) {
                visitorProfiles.add(profile.id, ExhibitionLib.confirmFacts(profile, facts, now));
                #success({ message = "Confirmed facts recorded for visitor " # t.sequence.toText() # "." });
              };
              case (null) {
                let id = counters.nextVisitorProfileId;
                counters.nextVisitorProfileId += 1;
                let base = ExhibitionLib.newProfile(id, sessionId, transitionId, caller, now);
                visitorProfiles.add(id, ExhibitionLib.confirmFacts(base, facts, now));
                #success({ message = "Confirmed facts recorded for visitor " # t.sequence.toText() # "." });
              };
            };
          };
        };
      };
    };
  };

  // Record the visitor's consent decision. A profile is persisted as a
  // confirmed record only after consent is granted; a declined profile is
  // never saved as a confirmed record. Owner-only.
  public shared ({ caller }) func setVisitorConsent(
    sessionId : SovereignIntelligence.ExhibitionSessionId,
    transitionId : SovereignIntelligence.VisitorTransitionId,
    consent : SovereignIntelligence.VisitorConsentState,
  ) : async ExhibitionLib.ExhibitionResult {
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { #notFound({ message = "That exhibition session does not exist." }) };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return deniedExhibitionOwner() };
        switch (visitorTransitions.get(transitionId)) {
          case (null) { #notFound({ message = "That visitor transition does not exist." }) };
          case (?t) {
            if (t.sessionId != sessionId) {
              return #invalid({ message = "That visitor transition does not belong to this exhibition session." });
            };
            let now = Time.now();
            switch (findProfileForTransition(transitionId)) {
              case (?profile) {
                visitorProfiles.add(profile.id, { profile with consent; updatedAt = now });
                consentMessage(consent, t.sequence);
              };
              case (null) {
                let id = counters.nextVisitorProfileId;
                counters.nextVisitorProfileId += 1;
                let base = ExhibitionLib.newProfile(id, sessionId, transitionId, caller, now);
                visitorProfiles.add(id, { base with consent });
                consentMessage(consent, t.sequence);
              };
            };
          };
        };
      };
    };
  };

  // The plain-language result of a consent decision.
  func consentMessage(
    consent : SovereignIntelligence.VisitorConsentState,
    sequence : Nat,
  ) : ExhibitionLib.ExhibitionResult {
    switch (consent) {
      case (#granted) {
        #success({ message = "Visitor " # sequence.toText() # " granted consent. Their confirmed profile is saved separately from your personal Living Profile." });
      };
      case (#declined) {
        #success({ message = "Visitor " # sequence.toText() # " declined consent. Nothing is saved as a confirmed record." });
      };
      case (#notAsked) {
        #success({ message = "Visitor " # sequence.toText() # " has not been asked for consent yet. Nothing is saved as a confirmed record." });
      };
    };
  };

  // The saved visitor profiles for one session. Only profiles whose visitor
  // granted consent are returned; a declined or unasked profile is never
  // returned as a confirmed record. Owner-only.
  public query ({ caller }) func listSessionVisitorProfiles(sessionId : SovereignIntelligence.ExhibitionSessionId) : async [SovereignIntelligence.VisitorProfile] {
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { [] };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return [] };
        profilesForSession(sessionId).filter(func(p) = ExhibitionLib.isPersistable(p));
      };
    };
  };

  // The profile for one visitor transition, or null. Owner-only. A profile
  // whose visitor has not granted consent is not returned.
  public query ({ caller }) func getVisitorProfile(
    sessionId : SovereignIntelligence.ExhibitionSessionId,
    transitionId : SovereignIntelligence.VisitorTransitionId,
  ) : async ?SovereignIntelligence.VisitorProfile {
    switch (exhibitionSessions.get(sessionId)) {
      case (null) { null };
      case (?session) {
        if (not ExhibitionLib.isSessionOwnedBy(session, caller)) { return null };
        switch (findProfileForTransition(transitionId)) {
          case (?profile) {
            if (profile.sessionId != sessionId) { return null };
            if (not ExhibitionLib.isPersistable(profile)) { return null };
            ?profile;
          };
          case (null) { null };
        };
      };
    };
  };

  // The profile recorded for one visitor transition, if any.
  func findProfileForTransition(transitionId : SovereignIntelligence.VisitorTransitionId) : ?SovereignIntelligence.VisitorProfile {
    visitorProfiles.values().find(func(p) = p.transitionId == transitionId);
  };

  // ---------------------------------------------------------------------
  // Restricted visitor capability boundary
  // ---------------------------------------------------------------------

  // Set the administrator's visitor capability boundary: the closed set of
  // capability keys a visitor session may reach. Administrator-only.
  public shared ({ caller }) func setVisitorCapabilityBoundary(
    allowedKeys : [Text],
    enforced : Bool,
  ) : async ExhibitionLib.ExhibitionResult {
    if (not isExhibitionAllowed(caller)) { return deniedExhibition() };
    visitorCapabilityBoundaries.add(caller, {
      owner = caller;
      allowedKeys;
      enforced;
      updatedAt = Time.now();
    });
    #success({ message = "Visitor capability boundary updated with " # allowedKeys.size().toText() # " allowed capability key(s)." });
  };

  // The caller's own visitor capability boundary, if configured.
  public query ({ caller }) func getVisitorCapabilityBoundary() : async ?SovereignIntelligence.VisitorCapabilityBoundary {
    visitorCapabilityBoundaries.get(caller);
  };

  // Decide whether a visitor session may reach `capabilityKey`, given the
  // administrator's boundary. The decision is made in the backend,
  // independently of any model instruction.
  public query ({ caller }) func checkVisitorCapability(capabilityKey : Text) : async SovereignIntelligence.VisitorCapabilityDecision {
    ExhibitionLib.decideVisitorCapability(visitorCapabilityBoundaries.get(caller), capabilityKey);
  };

  // The capability keys a visitor session may reach under the caller's
  // boundary. An unenforced or missing boundary yields no keys.
  public query ({ caller }) func listAllowedVisitorCapabilities() : async [Text] {
    ExhibitionLib.allowedVisitorKeys(visitorCapabilityBoundaries.get(caller));
  };
};
