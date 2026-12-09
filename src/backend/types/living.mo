// SOVEREIGN OS — Phase 3 Living Sidekick contracts.
//
// Additive to every existing domain. This module declares the shared shapes
// for the Living Sidekick layer only; behavior lives in the domain lib/mixin
// modules. Nothing here executes, grants authority, casts a vote, moves funds
// or writes governance state.
//
// Sovereignty model: AI facilitates, humans govern. A consequential action is
// always returned as a proposed action awaiting explicit human confirmation.
// An AI-suggested label is a distinct suggestion type that is never presented
// as a verified finding.
import Common "common";
import Engine "engine";

module {
  // Shared types reused from the common module.
  public type Timestamp = Common.Timestamp;

  // ---------------------------------------------------------------------
  // Identifiers
  // ---------------------------------------------------------------------

  public type CaptureId = Nat;
  public type FindingId = Nat;
  public type WorkflowStateId = Nat;

  // ---------------------------------------------------------------------
  // Companion state
  //
  // The expressive states the elemental companion can be in. The frontend
  // renders the companion from this state; the backend never animates.
  // ---------------------------------------------------------------------

  public type CompanionState = {
    #idle;
    #listening;
    #thinking;
    #speaking;
    #resting;
    #exploring;
    #reacting;
  };

  // A companion expression result the frontend renders. `state` is the
  // current expressive state; `caption` is an optional short caption shown
  // with the companion; `reducedMotion` is true when the client asked for a
  // reduced-motion presentation; `silent` is true when the client asked for
  // a silent presentation.
  public type CompanionExpression = {
    state : CompanionState;
    caption : ?Text;
    reducedMotion : Bool;
    silent : Bool;
  };

  // ---------------------------------------------------------------------
  // Capture — photos, documents and field observations
  //
  // A capture references an original file (stored off-chain and referenced by
  // an object-storage hash), records its kind, metadata, an optional
  // authorized location and an explicit consent flag. Originals and metadata
  // are preserved; nothing is captured without consent.
  // ---------------------------------------------------------------------

  public type CaptureKind = {
    #photo;
    #document;
    #fieldObservation;
  };

  // An optional authorized location attached to a capture. Coordinates are
  // stored as text so no precision is lost; `label` is a human-readable place
  // name. (`label` is a reserved Motoko keyword, so the field is `labelText`.)
  public type CaptureLocation = {
    latitude : Text;
    longitude : Text;
    labelText : ?Text;
  };

  // A capture record. `fileHash` references the original file in object
  // storage; `metadata` is free-form key/value text; `location` is present
  // only when the user authorized a location; `consent` must be true for the
  // capture to be recorded.
  public type Capture = {
    id : CaptureId;
    owner : Principal;
    kind : CaptureKind;
    fileHash : Text;
    metadata : [(Text, Text)];
    location : ?CaptureLocation;
    consent : Bool;
    timestamp : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Findings — AI suggestions kept distinct from verified findings
  //
  // A finding is a record derived from a capture. Its AI-suggested labels are
  // a distinct suggestion type that can be accepted, corrected or rejected.
  // A suggestion is never presented as a verified finding.
  // ---------------------------------------------------------------------

  public type SuggestionStatus = {
    // Suggested by AI; advisory only, not yet reviewed.
    #suggested;
    // Accepted by the human as a verified label.
    #accepted;
    // Corrected by the human; `correctedLabel` holds the human's value.
    #corrected;
    // Rejected by the human.
    #rejected;
  };

  // An AI-suggested label for a finding. `suggestedLabel` is the AI's
  // proposal; `correctedLabel` is present only once the human corrects it.
  public type LabelSuggestion = {
    suggestedLabel : Text;
    status : SuggestionStatus;
    correctedLabel : ?Text;
  };

  // A finding record. `verifiedLabels` are human-confirmed labels;
  // `suggestions` are AI suggestions kept visibly distinct from them.
  public type Finding = {
    id : FindingId;
    owner : Principal;
    capture : CaptureId;
    title : Text;
    verifiedLabels : [Text];
    suggestions : [LabelSuggestion];
    timestamp : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Shared workflow state
  //
  // One record per owner and workflow. Voice, typing, touch and manual edits
  // all read and write the same state, so a workflow is never lost when the
  // input method changes.
  // ---------------------------------------------------------------------

  public type WorkflowKind = {
    #onboarding;
    #proposal;
    #vote;
    #message;
    #share;
    #capture;
    #custom;
  };

  public type WorkflowStatus = {
    #active;
    #paused;
    #saved;
    #completed;
    #dismissed;
  };

  // The resumable lifecycle of a workflow, so voice, typing and touch share
  // one state. `#active` is in progress; `#deferred` is set aside for later;
  // `#saved` is explicitly saved; `#complete` is finished.
  public type WorkflowLifecycle = {
    #active;
    #deferred;
    #saved;
    #complete;
  };

  // A shared workflow state record. `workflowKey` is the stable per-owner
  // workflow identifier; `capabilityKey` names the capability the workflow
  // belongs to; `fields` holds the collected field values as key/value text.
  // `lifecycle` is the resumable state shared across input methods;
  // `currentStepKey` names the active step; `stepCount` is the total number
  // of steps so progress can be shown.
  public type WorkflowState = {
    id : WorkflowStateId;
    owner : Principal;
    workflowKey : Text;
    kind : WorkflowKind;
    currentStep : Nat;
    fields : [(Text, Text)];
    status : WorkflowStatus;
    capabilityKey : Text;
    updatedAt : Timestamp;
    lifecycle : WorkflowLifecycle;
    currentStepKey : Text;
    stepCount : Nat;
  };

  // ---------------------------------------------------------------------
  // Next action
  //
  // A suggested next action offered to the user. `readOnly` is true when the
  // action changes nothing; a consequential action always requires explicit
  // human confirmation before it runs.
  // ---------------------------------------------------------------------

  public type NextAction = {
    labelText : Text;
    capabilityKey : Text;
    readOnly : Bool;
    reason : Text;
  };

  // ---------------------------------------------------------------------
  // Standardized capability, permission and visual-component contracts
  // ---------------------------------------------------------------------

  // A capability contract: its declared inputs, outputs, the permission it
  // requires and the trusted component kinds it may render.
  public type CapabilityContract = {
    capabilityKey : Text;
    inputs : [Engine.CapabilityInput];
    outputs : [Engine.CapabilityOutput];
    requiredPermission : Text;
    renderableComponents : [Text];
  };

  // A permission contract: the scope it covers and whether a human
  // confirmation is required before the action runs.
  public type PermissionContract = {
    permissionKey : Text;
    scope : Text;
    requiresConfirmation : Bool;
  };

  // The actions a trusted visual component may offer.
  public type ComponentAction = {
    #expand;
    #minimize;
    #dismiss;
    #save;
    #resume;
  };

  // A visual-component contract: the trusted component kind, its payload
  // shape (declared field keys) and the actions it may offer.
  public type VisualComponentContract = {
    componentKind : Text;
    payloadFields : [Text];
    allowedActions : [ComponentAction];
  };
};
