import Map "mo:core/Map";

module {
  // Phase 3 repairs — Sidekick turn and resumable workflow contracts.
  //
  // Two stored records gain fields:
  //   * ConversationTurn gains `intent` (Text) and `answerSource`
  //     (AnswerSource), and each ProposedAction gains `confirmationState`
  //     (ActionConfirmationState) and `result` (ActionExecutionResult).
  //   * WorkflowState gains `lifecycle` (WorkflowLifecycle), `currentStepKey`
  //     (Text) and `stepCount` (Nat).
  //
  // This migration uses the subset form: it lists only the two changed maps,
  // so every other stable field carries through unchanged. Migrations must be
  // self-contained (no project imports), so these mirror — but do not import
  // from — the project types.

  // ---------------------------------------------------------------------
  // Sidekick turn shapes (old and new)
  // ---------------------------------------------------------------------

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
  type AnswerSource = {
    #inference;
    #deterministicFallback;
  };

  type OldProposedAction = {
    capabilityKey : Text;
    arguments : [(Text, Text)];
    description : Text;
    readOnly : Bool;
  };
  type ProposedAction = {
    capabilityKey : Text;
    arguments : [(Text, Text)];
    description : Text;
    readOnly : Bool;
    confirmationState : ActionConfirmationState;
    result : ActionExecutionResult;
  };

  type OldConversationTurn = {
    id : Nat;
    owner : Principal;
    speaker : SidekickSpeaker;
    text : Text;
    components : [ComponentDescriptor];
    proposedActions : [OldProposedAction];
    timestamp : Int;
  };
  type ConversationTurn = {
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

  // ---------------------------------------------------------------------
  // Workflow state shapes (old and new)
  // ---------------------------------------------------------------------

  type WorkflowKind = {
    #onboarding;
    #proposal;
    #vote;
    #message;
    #share;
    #capture;
    #custom;
  };
  type WorkflowStatus = {
    #active;
    #paused;
    #saved;
    #completed;
    #dismissed;
  };
  type WorkflowLifecycle = {
    #active;
    #deferred;
    #saved;
    #complete;
  };

  type OldWorkflowState = {
    id : Nat;
    owner : Principal;
    workflowKey : Text;
    kind : WorkflowKind;
    currentStep : Nat;
    fields : [(Text, Text)];
    status : WorkflowStatus;
    capabilityKey : Text;
    updatedAt : Int;
  };
  type WorkflowState = {
    id : Nat;
    owner : Principal;
    workflowKey : Text;
    kind : WorkflowKind;
    currentStep : Nat;
    fields : [(Text, Text)];
    status : WorkflowStatus;
    capabilityKey : Text;
    updatedAt : Int;
    lifecycle : WorkflowLifecycle;
    currentStepKey : Text;
    stepCount : Nat;
  };

  // ---------------------------------------------------------------------
  // Conversion helpers
  // ---------------------------------------------------------------------

  // A pre-existing proposed action was never executed and its confirmation
  // state was not recorded: a read-only action needs no confirmation, a
  // consequential one is awaiting confirmation, and neither has a result yet.
  func convertAction(a : OldProposedAction) : ProposedAction {
    {
      capabilityKey = a.capabilityKey;
      arguments = a.arguments;
      description = a.description;
      readOnly = a.readOnly;
      confirmationState = if (a.readOnly) { #notRequired } else { #awaitingConfirmation };
      result = #notRun;
    };
  };

  // A pre-existing turn was produced by the deterministic engine (no model
  // was wired into the conversational path), so its answer source is the
  // deterministic fallback and its intent was not recorded.
  func convertTurn(t : OldConversationTurn) : ConversationTurn {
    {
      id = t.id;
      owner = t.owner;
      speaker = t.speaker;
      text = t.text;
      components = t.components;
      proposedActions = t.proposedActions.map(func(a) = convertAction(a));
      timestamp = t.timestamp;
      intent = "";
      answerSource = #deterministicFallback;
    };
  };

  // A pre-existing workflow state maps its status onto the resumable
  // lifecycle; the step key and step count were not recorded.
  func convertWorkflow(w : OldWorkflowState) : WorkflowState {
    let lifecycle : WorkflowLifecycle = switch (w.status) {
      case (#active) { #active };
      case (#paused) { #deferred };
      case (#saved) { #saved };
      case (#completed) { #complete };
      case (#dismissed) { #deferred };
    };
    {
      id = w.id;
      owner = w.owner;
      workflowKey = w.workflowKey;
      kind = w.kind;
      currentStep = w.currentStep;
      fields = w.fields;
      status = w.status;
      capabilityKey = w.capabilityKey;
      updatedAt = w.updatedAt;
      lifecycle;
      currentStepKey = "";
      stepCount = 0;
    };
  };

  // ---------------------------------------------------------------------
  // Actor shapes (subset form: only the two changed maps)
  // ---------------------------------------------------------------------

  public type OldActor = {
    sidekickTurns : Map.Map<Nat, OldConversationTurn>;
    workflowStates : Map.Map<Nat, OldWorkflowState>;
  };

  public type NewActor = {
    sidekickTurns : Map.Map<Nat, ConversationTurn>;
    workflowStates : Map.Map<Nat, WorkflowState>;
  };

  public func migration(old : OldActor) : NewActor {
    {
      sidekickTurns = old.sidekickTurns.map(
        func(_, t) = convertTurn(t)
      );
      workflowStates = old.workflowStates.map(
        func(_, w) = convertWorkflow(w)
      );
    };
  };
};
