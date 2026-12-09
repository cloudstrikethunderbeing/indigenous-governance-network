import Map "mo:core/Map";
import Array "mo:core/Array";
import Principal "mo:core/Principal";

module {
  // Conversation identity and version-aware ratification. Subset migration:
  //   * Every saved sidekick turn gains `conversationId`. Existing turns move
  //     into one legacy conversation per owner (ids assigned from 1 upward,
  //     in order of each owner's oldest turn).
  //   * New per-owner conversation index holding those legacy conversations
  //     (title "Earlier conversation", createdAt/updatedAt from the owner's
  //     oldest/newest turn), an empty rolling summary map, and the
  //     conversation id counter set past the legacy ids.
  //   * Every constitution ratification gains `constitutionVersion`, set to
  //     the version of the constitution record it was attached to.
  // All other state carries through unchanged. Self-contained: these types
  // mirror, but do not import, the project types.

  type SidekickSpeaker = { #user; #sidekick };

  type ComponentDescriptor = {
    componentKind : Text;
    dataPayload : [(Text, Text)];
    exploration : ?[(Text, Text)];
    direction : ?[(Text, Text)];
    confirmation : ?[(Text, Text)];
  };

  type ActionConfirmationState = {
    #notRequired;
    #awaitingConfirmation;
    #confirmed;
    #declined;
  };

  type ActionExecutionResult = {
    #notRun;
    #succeeded : { message : Text };
    #failed : { message : Text };
    #permissionDenied : { message : Text };
  };

  type ProposedAction = {
    capabilityKey : Text;
    arguments : [(Text, Text)];
    description : Text;
    readOnly : Bool;
    confirmationState : ActionConfirmationState;
    result : ActionExecutionResult;
  };

  type AnswerSource = { #inference; #deterministicFallback };

  type FallbackReason = {
    #none;
    #noCredential;
    #providerError;
    #quotaReached;
    #emergencyShutdown;
  };

  type OldConversationTurn = {
    id : Nat;
    owner : Principal;
    speaker : SidekickSpeaker;
    text : Text;
    components : [ComponentDescriptor];
    proposedActions : [ProposedAction];
    timestamp : Int;
    intent : Text;
    answerSource : AnswerSource;
    fallbackReason : FallbackReason;
  };

  type NewConversationTurn = {
    id : Nat;
    owner : Principal;
    speaker : SidekickSpeaker;
    text : Text;
    components : [ComponentDescriptor];
    proposedActions : [ProposedAction];
    timestamp : Int;
    intent : Text;
    answerSource : AnswerSource;
    fallbackReason : FallbackReason;
    conversationId : Nat;
  };

  type SidekickConversation = {
    id : Nat;
    owner : Principal;
    title : Text;
    createdAt : Int;
    updatedAt : Int;
  };

  type ConversationSummary = {
    conversationId : Nat;
    owner : Principal;
    summary : Text;
    turnCount : Nat;
    lastTurnId : ?Nat;
    updatedAt : Int;
  };

  type GovernanceRuleSet = {
    foundingAuthorityProcedure : Text;
    membershipEligibility : Text;
    identityVerification : Text;
    membershipApprovalThresholdPercent : Nat;
    loginRequirement : Text;
    participationRequirement : Text;
    votingEligibility : Text;
    newMemberWaitingPeriodDays : Nat;
    votingMethod : Text;
    delegationAllowed : Bool;
    votingWeight : Text;
    proposalSubmissionPeriodDays : Nat;
    proposalReviewPeriodDays : Nat;
    proposalDiscussionPeriodDays : Nat;
    quorumPercent : Nat;
    approvalThresholdPercent : Nat;
    abstentionsCount : Bool;
    tieBreakRule : Text;
    proposalClassifications : [Text];
    approvalOutcomes : [Text];
    treasurySpendLimit : Nat;
    treasuryAuthorization : Text;
    leadershipElectionProcedure : Text;
    leadershipTermDays : Nat;
    leadershipRemovalProcedure : Text;
    documentAccess : Text;
    confidentialityRule : Text;
    aiPermissions : Text;
    humanOversight : Text;
    appealsProcedure : Text;
    disputeProcedure : Text;
    evidenceReviewProcedure : Text;
    emergencyPauseProcedure : Text;
    governanceRecoveryProcedure : Text;
    amendmentProcedure : Text;
    collaborationDataSharing : Text;
    dissolutionProcedure : Text;
    dataExportProcedure : Text;
  };

  type OldRatification = { authority : Principal; ratifiedAt : Int };

  type NewRatification = {
    authority : Principal;
    ratifiedAt : Int;
    constitutionVersion : Nat;
  };

  type OldConstitution = {
    id : Nat;
    nation : Nat;
    version : Nat;
    rules : GovernanceRuleSet;
    templateKey : Text;
    confirmedBy : Principal;
    active : Bool;
    ratifications : ?[OldRatification];
    timestamp : Int;
  };

  type NewConstitution = {
    id : Nat;
    nation : Nat;
    version : Nat;
    rules : GovernanceRuleSet;
    templateKey : Text;
    confirmedBy : Principal;
    active : Bool;
    ratifications : ?[NewRatification];
    timestamp : Int;
  };

  public type OldActor = {
    sidekickTurns : Map.Map<Nat, OldConversationTurn>;
    constitutions : Map.Map<Nat, OldConstitution>;
  };

  public type NewActor = {
    sidekickTurns : Map.Map<Nat, NewConversationTurn>;
    constitutions : Map.Map<Nat, NewConstitution>;
    sidekickConversations : Map.Map<Principal, Map.Map<Nat, SidekickConversation>>;
    sidekickConversationSummaries : Map.Map<Nat, ConversationSummary>;
    sidekickConversationState : { var nextSidekickConversationId : Nat };
  };

  public func migration(old : OldActor) : NewActor {
    // One legacy conversation per owner. Turn ids ascend in save order, so
    // iterating the turn map in key order meets each owner's oldest turn
    // first.
    let sidekickConversations = Map.empty<Principal, Map.Map<Nat, SidekickConversation>>();
    let legacyIds = Map.empty<Principal, Nat>();
    var nextId = 1;
    for ((_, turn) in old.sidekickTurns.entries()) {
      switch (legacyIds.get(turn.owner)) {
        case (?cid) {
          switch (sidekickConversations.get(turn.owner)) {
            case (?mine) {
              switch (mine.get(cid)) {
                case (?c) {
                  if (turn.timestamp > c.updatedAt) {
                    mine.add(cid, { c with updatedAt = turn.timestamp });
                  };
                };
                case null {};
              };
            };
            case null {};
          };
        };
        case null {
          let cid = nextId;
          nextId += 1;
          legacyIds.add(turn.owner, cid);
          let mine = Map.empty<Nat, SidekickConversation>();
          mine.add(cid, {
            id = cid;
            owner = turn.owner;
            title = "Earlier conversation";
            createdAt = turn.timestamp;
            updatedAt = turn.timestamp;
          });
          sidekickConversations.add(turn.owner, mine);
        };
      };
    };

    let sidekickTurns = old.sidekickTurns.map<Nat, OldConversationTurn, NewConversationTurn>(
      func(_id, turn) {
        let conversationId = switch (legacyIds.get(turn.owner)) {
          case (?cid) { cid };
          case null { 0 };
        };
        { turn with conversationId };
      },
    );

    let constitutions = old.constitutions.map<Nat, OldConstitution, NewConstitution>(
      func(_id, c) {
        let ratifications : ?[NewRatification] = switch (c.ratifications) {
          case (?rs) {
            ?rs.map(func(r : OldRatification) : NewRatification {
              { authority = r.authority; ratifiedAt = r.ratifiedAt; constitutionVersion = c.version };
            });
          };
          case null { null };
        };
        { c with ratifications };
      },
    );

    {
      sidekickTurns;
      constitutions;
      sidekickConversations;
      sidekickConversationSummaries = Map.empty();
      sidekickConversationState = { var nextSidekickConversationId = nextId };
    };
  };
};
