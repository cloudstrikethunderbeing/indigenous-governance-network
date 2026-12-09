import Principal "mo:core/Principal";
import Engine "../types/engine";
import Living "../types/living";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Phase 3 Living Sidekick domain logic.
//
// Pure, deterministic helpers for the Living Sidekick layer. The mixin owns
// the stable maps, the counters and the authorization checks; this module
// owns the record shapes and the rules that must never be relaxed.
//
// The guarantees encoded here:
//   * A capture is never stored without explicit consent, and its original
//     file reference, metadata and authorized location are preserved.
//   * A finding keeps verified labels separate from AI suggestions. A
//     suggestion is never returned as a verified label; only an explicit
//     human acceptance promotes a suggestion into the verified set.
//   * A shared workflow state is one record per owner and workflow key, so
//     voice, typing, touch and manual edits all read and write the same
//     record.
//   * A next action is a suggestion only; a consequential action is always
//     marked readOnly = false so the caller knows it needs confirmation.
// ---------------------------------------------------------------------

module {
  // ---------------------------------------------------------------------
  // Companion state
  // ---------------------------------------------------------------------

  // Build the companion expression the frontend renders. The client's
  // reduced-motion and silent preferences are carried through unchanged so
  // the frontend can honour them; the backend never animates.
  public func expression(
    state : Living.CompanionState,
    caption : ?Text,
    reducedMotion : Bool,
    silent : Bool,
  ) : Living.CompanionExpression {
    { state; caption; reducedMotion; silent };
  };

  // ---------------------------------------------------------------------
  // Captures
  // ---------------------------------------------------------------------

  // Validate a new capture. Returns the error to surface, or null when the
  // capture may be stored. A capture without explicit consent is refused.
  public func validateCapture(
    fileHash : Text,
    consent : Bool,
  ) : ?Text {
    if (not consent) {
      return ?"A capture is only stored with your explicit consent.";
    };
    if (fileHash.size() == 0) {
      return ?"A capture needs an original file reference.";
    };
    null;
  };

  // Build a new capture record. The consent flag is stored exactly as
  // supplied; the caller has already validated it is true.
  public func newCapture(
    id : Living.CaptureId,
    owner : Principal,
    kind : Living.CaptureKind,
    fileHash : Text,
    metadata : [(Text, Text)],
    location : ?Living.CaptureLocation,
    consent : Bool,
    timestamp : Living.Timestamp,
  ) : Living.Capture {
    { id; owner; kind; fileHash; metadata; location; consent; timestamp };
  };

  // The captures owned by one principal, newest first.
  public func capturesForOwner(
    captures : [Living.Capture],
    owner : Principal,
  ) : [Living.Capture] {
    captures.filter(func(c) = Principal.equal(c.owner, owner));
  };

  // ---------------------------------------------------------------------
  // Findings
  // ---------------------------------------------------------------------

  // Build a new finding. A new finding starts with no verified labels and
  // the supplied AI suggestions, which are advisory only.
  public func newFinding(
    id : Living.FindingId,
    owner : Principal,
    capture : Living.CaptureId,
    title : Text,
    suggestions : [Living.LabelSuggestion],
    timestamp : Living.Timestamp,
  ) : Living.Finding {
    {
      id;
      owner;
      capture;
      title;
      verifiedLabels = [];
      suggestions;
      timestamp;
    };
  };

  // The findings owned by one principal, newest first.
  public func findingsForOwner(
    findings : [Living.Finding],
    owner : Principal,
  ) : [Living.Finding] {
    findings.filter(func(f) = Principal.equal(f.owner, owner));
  };

  // The findings linked to one capture, newest first.
  public func findingsForCapture(
    findings : [Living.Finding],
    capture : Living.CaptureId,
  ) : [Living.Finding] {
    findings.filter(func(f) = f.capture == capture);
  };

  // The label a suggestion currently resolves to: the human's correction
  // when corrected, otherwise the AI's suggested label. A rejected
  // suggestion resolves to null.
  public func resolvedLabel(s : Living.LabelSuggestion) : ?Text {
    switch (s.status) {
      case (#rejected) { null };
      case (#corrected) { s.correctedLabel };
      case (_) { ?s.suggestedLabel };
    };
  };

  // Accept a suggestion: it becomes an accepted suggestion and its label is
  // added to the finding's verified labels. The suggestion itself is never
  // removed, so the AI proposal stays visibly distinct from the verified
  // label it produced.
  public func acceptSuggestion(
    finding : Living.Finding,
    index : Nat,
  ) : ?Living.Finding {
    if (index >= finding.suggestions.size()) { return null };
    let suggestion = finding.suggestions[index];
    let resolved = resolvedLabel(suggestion) ?? suggestion.suggestedLabel;
    let updatedSuggestions = finding.suggestions.mapEntries(
      func(s, i) {
        if (i == index) { { s with status = #accepted } } else { s };
      }
    );
    let alreadyVerified = finding.verifiedLabels.any(func(v) = v == resolved);
    let verifiedLabels = if (alreadyVerified) {
      finding.verifiedLabels;
    } else {
      finding.verifiedLabels.concat([resolved]);
    };
    ?{ finding with suggestions = updatedSuggestions; verifiedLabels };
  };

  // Correct a suggestion: the human's value replaces the AI proposal as the
  // resolved label, the suggestion is marked corrected, and the corrected
  // value is added to the verified labels.
  public func correctSuggestion(
    finding : Living.Finding,
    index : Nat,
    correctedLabel : Text,
  ) : ?Living.Finding {
    if (index >= finding.suggestions.size()) { return null };
    let updatedSuggestions = finding.suggestions.mapEntries(
      func(s, i) {
        if (i == index) {
          { s with status = #corrected; correctedLabel = ?correctedLabel };
        } else {
          s;
        };
      }
    );
    let alreadyVerified = finding.verifiedLabels.any(func(v) = v == correctedLabel);
    let verifiedLabels = if (alreadyVerified) {
      finding.verifiedLabels;
    } else {
      finding.verifiedLabels.concat([correctedLabel]);
    };
    ?{ finding with suggestions = updatedSuggestions; verifiedLabels };
  };

  // Reject a suggestion: it is marked rejected and never contributes a
  // verified label.
  public func rejectSuggestion(
    finding : Living.Finding,
    index : Nat,
  ) : ?Living.Finding {
    if (index >= finding.suggestions.size()) { return null };
    let updatedSuggestions = finding.suggestions.mapEntries(
      func(s, i) {
        if (i == index) { { s with status = #rejected } } else { s };
      }
    );
    ?{ finding with suggestions = updatedSuggestions };
  };

  // ---------------------------------------------------------------------
  // Shared workflow state
  // ---------------------------------------------------------------------

  // Build a new workflow state record.
  public func newWorkflowState(
    id : Living.WorkflowStateId,
    owner : Principal,
    workflowKey : Text,
    kind : Living.WorkflowKind,
    capabilityKey : Text,
    timestamp : Living.Timestamp,
  ) : Living.WorkflowState {
    {
      id;
      owner;
      workflowKey;
      kind;
      currentStep = 0;
      fields = [];
      status = #active;
      capabilityKey;
      updatedAt = timestamp;
      lifecycle = #active;
      currentStepKey = "";
      stepCount = 0;
    };
  };

  // The workflow states owned by one principal, newest first.
  public func workflowStatesForOwner(
    states : [Living.WorkflowState],
    owner : Principal,
  ) : [Living.WorkflowState] {
    states.filter(func(w) = Principal.equal(w.owner, owner));
  };

  // The caller's workflow state for one workflow key, if one exists.
  public func findWorkflowState(
    states : [Living.WorkflowState],
    owner : Principal,
    workflowKey : Text,
  ) : ?Living.WorkflowState {
    states.find(func(w) =
      Principal.equal(w.owner, owner) and w.workflowKey == workflowKey
    );
  };

  // Merge a field update into a workflow state's collected fields. An
  // existing key is replaced in place; a new key is appended. This is how
  // voice, typing, touch and manual edits converge on one record.
  public func withField(
    state : Living.WorkflowState,
    key : Text,
    value : Text,
    timestamp : Living.Timestamp,
  ) : Living.WorkflowState {
    let exists = state.fields.any(func((k, _)) = k == key);
    let fields = if (exists) {
      state.fields.map(func((k, v)) = if (k == key) { (k, value) } else { (k, v) });
    } else {
      state.fields.concat([(key, value)]);
    };
    { state with fields; updatedAt = timestamp };
  };

  // ---------------------------------------------------------------------
  // Next actions
  // ---------------------------------------------------------------------

  // Build a suggested next action. A consequential action is always marked
  // readOnly = false so the caller knows it needs explicit confirmation.
  public func nextAction(
    labelText : Text,
    capabilityKey : Text,
    readOnly : Bool,
    reason : Text,
  ) : Living.NextAction {
    { labelText; capabilityKey; readOnly; reason };
  };

  // ---------------------------------------------------------------------
  // Standardized contracts
  // ---------------------------------------------------------------------

  // Derive a capability contract from a stored capability descriptor. The
  // contract declares the capability's inputs, outputs, required permission
  // and the trusted component kinds it may render.
  public func capabilityContract(
    descriptor : Engine.CapabilityDescriptor,
  ) : Living.CapabilityContract {
    {
      capabilityKey = descriptor.capabilityKey;
      inputs = descriptor.inputs;
      outputs = descriptor.outputs;
      requiredPermission = descriptor.requiredPermission;
      renderableComponents = descriptor.renderableComponents;
    };
  };

  // Build a permission contract. A permission that changes state requires a
  // human confirmation before the action runs.
  public func permissionContract(
    permissionKey : Text,
    scope : Text,
    requiresConfirmation : Bool,
  ) : Living.PermissionContract {
    { permissionKey; scope; requiresConfirmation };
  };

  // Build a visual-component contract: the trusted component kind, its
  // declared payload field keys and the actions it may offer.
  public func visualComponentContract(
    componentKind : Text,
    payloadFields : [Text],
    allowedActions : [Living.ComponentAction],
  ) : Living.VisualComponentContract {
    { componentKind; payloadFields; allowedActions };
  };
};
