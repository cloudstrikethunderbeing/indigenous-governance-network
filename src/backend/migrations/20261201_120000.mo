import Map "mo:core/Map";

module {
  // Companion answers use the administrator-configured provider and model for
  // the Sidekick surface, and every answer carries a typed fallback reason so
  // the interface can name the real cause.
  //
  // Adds the `fallbackReason` field to every stored conversation turn. Existing
  // turns were produced before the field existed, so each is migrated to
  // `#none` (the active model answered) when its recorded `answerSource` is
  // `#inference`, and to `#providerError` otherwise (the deterministic
  // fallback answered for a reason the old shape did not record). No other
  // stable field changes.
  //
  // This migration uses the subset form: it lists only the changed top-level
  // field, so every other stable field carries through unchanged. Migrations
  // must be self-contained (no project imports), so these mirror — but do not
  // import from — the project types.

  type SidekickSpeaker = {
    #user;
    #sidekick;
  };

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

  type AnswerSource = {
    #inference;
    #deterministicFallback;
  };

  type FallbackReason = {
    #none;
    #noCredential;
    #providerError;
    #quotaReached;
    #emergencyShutdown;
  };

  // The old stored turn shape (no `fallbackReason`).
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
  };

  // The new stored turn shape (with `fallbackReason`).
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
  };

  public type OldActor = {
    sidekickTurns : Map.Map<Nat, OldConversationTurn>;
  };

  public type NewActor = {
    sidekickTurns : Map.Map<Nat, NewConversationTurn>;
  };

  public func migration(old : OldActor) : NewActor {
    let sidekickTurns = old.sidekickTurns.map<Nat, OldConversationTurn, NewConversationTurn>(
      func(_id, turn) {
        let fallbackReason : FallbackReason = switch (turn.answerSource) {
          case (#inference) { #none };
          case (#deterministicFallback) { #providerError };
        };
        {
          id = turn.id;
          owner = turn.owner;
          speaker = turn.speaker;
          text = turn.text;
          components = turn.components;
          proposedActions = turn.proposedActions;
          timestamp = turn.timestamp;
          intent = turn.intent;
          answerSource = turn.answerSource;
          fallbackReason;
        };
      },
    );
    { sidekickTurns };
  };
};
