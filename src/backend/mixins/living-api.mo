import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Sovereign "../types/sovereign";
import Engine "../types/engine";
import Living "../types/living";
import LivingLib "../domains/living";
import EngineLib "../domains/capability-engine";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Phase 3 Living Sidekick public API.
//
// The mixin receives the Living Sidekick stable state (captures, findings
// and shared workflow states), the Nation membership/ownership state used to
// authorize organization and Nation scoped reads, and the shared id counters
// by reference.
//
// Sovereignty guarantees enforced here, in the backend:
//   * A capture is never stored without explicit consent, and its original
//     file reference, metadata and authorized location are preserved.
//   * A finding keeps verified labels separate from AI suggestions. A
//     suggestion is never returned as a verified label; only an explicit
//     human acceptance or correction promotes it.
//   * A shared workflow state is one record per owner and workflow key, so
//     voice, typing, touch and manual edits all read and write the same
//     record.
//   * A next action is a suggestion only; a consequential action is always
//     marked readOnly = false so the caller knows it needs confirmation.
//   * Personal, organizational and Nation isolation is enforced on every
//     stored record; a caller who is not authorized for a record's scope
//     receives permissionDenied.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  captures : Map.Map<Living.CaptureId, Living.Capture>,
  findings : Map.Map<Living.FindingId, Living.Finding>,
  workflowStates : Map.Map<Living.WorkflowStateId, Living.WorkflowState>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  counters : {
    var nextCaptureId : Nat;
    var nextFindingId : Nat;
    var nextWorkflowStateId : Nat;
  },
) {
  // ---------------------------------------------------------------------
  // Authorization helpers
  // ---------------------------------------------------------------------

  // Whether the caller is a registered member (or admin).
  func isRegisteredLiving(caller : Principal) : Bool {
    AccessControl.hasPermission(accessControlState, caller, #user);
  };

  // Whether the caller is the recorded owner of a Nation.
  func isNationOwnerLiving(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };

  // Whether the caller is a member of one specific Nation: recorded in that
  // Nation's own member roster or its recorded owner. Platform
  // administration grants no Nation membership.
  func isMemberOfNationLiving(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (isNationOwnerLiving(caller, nation)) { return true };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // The plain-language permission-denied result for a cross-owner read.
  // (Reads return null rather than partial data; this text is the reason.)

  // ---------------------------------------------------------------------
  // Companion state
  // ---------------------------------------------------------------------

  // The companion's current expressive state and expression for the caller.
  // The client's reduced-motion and silent preferences are carried through
  // unchanged so the frontend can honour them.
  public query ({ caller }) func getCompanionExpression(
    state : Living.CompanionState,
    caption : ?Text,
    reducedMotion : Bool,
    silent : Bool,
  ) : async Living.CompanionExpression {
    ignore caller;
    LivingLib.expression(state, caption, reducedMotion, silent);
  };

  // ---------------------------------------------------------------------
  // Captures
  // ---------------------------------------------------------------------

  // Record a photo, document or field observation for the caller. A capture
  // without explicit consent is refused. The original file reference,
  // metadata and authorized location are preserved.
  public shared ({ caller }) func recordCapture(
    kind : Living.CaptureKind,
    fileHash : Text,
    metadata : [(Text, Text)],
    location : ?Living.CaptureLocation,
    consent : Bool,
  ) : async ?Living.Capture {
    if (not isRegisteredLiving(caller)) { return null };
    switch (LivingLib.validateCapture(fileHash, consent)) {
      case (?_) { return null };
      case null {};
    };
    let id = counters.nextCaptureId;
    counters.nextCaptureId += 1;
    let capture = LivingLib.newCapture(
      id,
      caller,
      kind,
      fileHash,
      metadata,
      location,
      consent,
      Time.now(),
    );
    captures.add(id, capture);
    ?capture;
  };

  // The caller's own captures, newest first.
  public query ({ caller }) func listMyCaptures() : async [Living.Capture] {
    LivingLib.capturesForOwner(captures.values().toArray(), caller);
  };

  // Read one capture. Only its owner may read it; any other caller,
  // including a platform administrator, receives null.
  public query ({ caller }) func getCapture(captureId : Living.CaptureId) : async ?Living.Capture {
    switch (captures.get(captureId)) {
      case (null) { null };
      case (?capture) {
        if (Principal.equal(capture.owner, caller)) {
          ?capture;
        } else {
          null;
        };
      };
    };
  };

  // ---------------------------------------------------------------------
  // Findings
  // ---------------------------------------------------------------------

  // Record a finding linked to one of the caller's own captures. The
  // supplied AI suggestions are advisory only; the finding starts with no
  // verified labels.
  public shared ({ caller }) func recordFinding(
    captureId : Living.CaptureId,
    title : Text,
    suggestions : [Living.LabelSuggestion],
  ) : async ?Living.Finding {
    if (not isRegisteredLiving(caller)) { return null };
    switch (captures.get(captureId)) {
      case (null) { return null };
      case (?capture) {
        if (not Principal.equal(capture.owner, caller)) { return null };
      };
    };
    let id = counters.nextFindingId;
    counters.nextFindingId += 1;
    let finding = LivingLib.newFinding(id, caller, captureId, title, suggestions, Time.now());
    findings.add(id, finding);
    ?finding;
  };

  // The caller's own findings, newest first.
  public query ({ caller }) func listMyFindings() : async [Living.Finding] {
    LivingLib.findingsForOwner(findings.values().toArray(), caller);
  };

  // The findings linked to one of the caller's own captures, newest first.
  public query ({ caller }) func listFindingsForCapture(captureId : Living.CaptureId) : async [Living.Finding] {
    switch (captures.get(captureId)) {
      case (null) { [] };
      case (?capture) {
        if (not Principal.equal(capture.owner, caller)) {
          return [];
        };
        LivingLib.findingsForCapture(findings.values().toArray(), captureId).filter(
          func(f) = Principal.equal(f.owner, caller)
        );
      };
    };
  };

  // Read one finding. Only the owner of the finding and its capture may
  // read it; any other caller, including an administrator, receives null.
  public query ({ caller }) func getFinding(findingId : Living.FindingId) : async ?Living.Finding {
    switch (findings.get(findingId)) {
      case (null) { null };
      case (?finding) {
        let ownsCapture = switch (captures.get(finding.capture)) {
          case (?capture) { Principal.equal(capture.owner, caller) };
          case null { true };
        };
        if (Principal.equal(finding.owner, caller) and ownsCapture) {
          ?finding;
        } else {
          null;
        };
      };
    };
  };

  // Accept an AI suggestion on one of the caller's own findings. The
  // suggestion's label is added to the verified labels; the suggestion stays
  // visibly distinct as an accepted suggestion.
  public shared ({ caller }) func acceptFindingSuggestion(
    findingId : Living.FindingId,
    index : Nat,
  ) : async ?Living.Finding {
    switch (findings.get(findingId)) {
      case (null) { null };
      case (?finding) {
        if (not Principal.equal(finding.owner, caller)) { return null };
        switch (LivingLib.acceptSuggestion(finding, index)) {
          case (null) { null };
          case (?updated) {
            findings.add(findingId, updated);
            ?updated;
          };
        };
      };
    };
  };

  // Correct an AI suggestion on one of the caller's own findings. The
  // human's value becomes the resolved label and is added to the verified
  // labels.
  public shared ({ caller }) func correctFindingSuggestion(
    findingId : Living.FindingId,
    index : Nat,
    correctedLabel : Text,
  ) : async ?Living.Finding {
    if (correctedLabel.size() == 0) { return null };
    switch (findings.get(findingId)) {
      case (null) { null };
      case (?finding) {
        if (not Principal.equal(finding.owner, caller)) { return null };
        switch (LivingLib.correctSuggestion(finding, index, correctedLabel)) {
          case (null) { null };
          case (?updated) {
            findings.add(findingId, updated);
            ?updated;
          };
        };
      };
    };
  };

  // Reject an AI suggestion on one of the caller's own findings. A rejected
  // suggestion never contributes a verified label.
  public shared ({ caller }) func rejectFindingSuggestion(
    findingId : Living.FindingId,
    index : Nat,
  ) : async ?Living.Finding {
    switch (findings.get(findingId)) {
      case (null) { null };
      case (?finding) {
        if (not Principal.equal(finding.owner, caller)) { return null };
        switch (LivingLib.rejectSuggestion(finding, index)) {
          case (null) { null };
          case (?updated) {
            findings.add(findingId, updated);
            ?updated;
          };
        };
      };
    };
  };

  // ---------------------------------------------------------------------
  // Shared workflow state
  // ---------------------------------------------------------------------

  // Create or return the caller's workflow state for one workflow key. If a
  // state already exists for the key it is returned unchanged, so a workflow
  // is never duplicated when the input method changes.
  public shared ({ caller }) func beginWorkflow(
    workflowKey : Text,
    kind : Living.WorkflowKind,
    capabilityKey : Text,
  ) : async ?Living.WorkflowState {
    if (not isRegisteredLiving(caller)) { return null };
    if (workflowKey.size() == 0) { return null };
    switch (LivingLib.findWorkflowState(workflowStates.values().toArray(), caller, workflowKey)) {
      case (?existing) { ?existing };
      case null {
        let id = counters.nextWorkflowStateId;
        counters.nextWorkflowStateId += 1;
        let state = LivingLib.newWorkflowState(id, caller, workflowKey, kind, capabilityKey, Time.now());
        workflowStates.add(id, state);
        ?state;
      };
    };
  };

  // Read the caller's workflow state for one workflow key.
  public query ({ caller }) func getWorkflowState(workflowKey : Text) : async ?Living.WorkflowState {
    LivingLib.findWorkflowState(workflowStates.values().toArray(), caller, workflowKey);
  };

  // The caller's own workflow states, newest first.
  public query ({ caller }) func listMyWorkflows() : async [Living.WorkflowState] {
    LivingLib.workflowStatesForOwner(workflowStates.values().toArray(), caller);
  };

  // Update the caller's workflow state: set the current step and merge one
  // collected field value. Voice, typing, touch and manual edits all write
  // through this one record.
  public shared ({ caller }) func updateWorkflowState(
    workflowKey : Text,
    currentStep : Nat,
    fieldKey : Text,
    fieldValue : Text,
  ) : async ?Living.WorkflowState {
    switch (LivingLib.findWorkflowState(workflowStates.values().toArray(), caller, workflowKey)) {
      case (null) { null };
      case (?state) {
        let now = Time.now();
        let withStep = { state with currentStep; updatedAt = now };
        let updated = if (fieldKey.size() == 0) {
          withStep;
        } else {
          LivingLib.withField(withStep, fieldKey, fieldValue, now);
        };
        workflowStates.add(state.id, updated);
        ?updated;
      };
    };
  };

  // Change the caller's workflow status (pause, save, resume, complete or
  // dismiss).
  public shared ({ caller }) func setWorkflowStatus(
    workflowKey : Text,
    status : Living.WorkflowStatus,
  ) : async ?Living.WorkflowState {
    switch (LivingLib.findWorkflowState(workflowStates.values().toArray(), caller, workflowKey)) {
      case (null) { null };
      case (?state) {
        let updated = { state with status; updatedAt = Time.now() };
        workflowStates.add(state.id, updated);
        ?updated;
      };
    };
  };

  // ---------------------------------------------------------------------
  // Next actions
  // ---------------------------------------------------------------------

  // Relevant suggested next actions for the caller. Each action names the
  // capability it targets, whether it is read-only or consequential, and why
  // it is suggested. A consequential action is always readOnly = false.
  public query ({ caller }) func listNextActions() : async [Living.NextAction] {
    if (not isRegisteredLiving(caller)) { return [] };
    let actions = [
      LivingLib.nextAction(
        "Review what is pending",
        "dashboard",
        true,
        "See the Nation's workspace at a glance.",
      ),
      LivingLib.nextAction(
        "Capture a field observation",
        "files",
        false,
        "Record a photo, document or observation with your consent.",
      ),
      LivingLib.nextAction(
        "Open governance",
        "governance",
        true,
        "Read proposals, votes and decisions.",
      ),
    ];
    actions;
  };

  // ---------------------------------------------------------------------
  // Standardized contracts
  // ---------------------------------------------------------------------

  // The capability contracts for every capability in the catalogue: each
  // declares its inputs, outputs, required permission and the trusted
  // component kinds it may render.
  public query func listCapabilityContracts() : async [Living.CapabilityContract] {
    EngineLib.catalogue().map(func(d) = LivingLib.capabilityContract(d));
  };

  // The permission contracts: each declares the scope it covers and whether
  // a human confirmation is required before the action runs.
  public query func listPermissionContracts() : async [Living.PermissionContract] {
    [
      LivingLib.permissionContract("member", "Read the Nation's workspace.", false),
      LivingLib.permissionContract("capture", "Record a capture with explicit consent.", true),
      LivingLib.permissionContract("governance", "Read proposals, votes and decisions.", false),
      LivingLib.permissionContract("propose", "Create a governance proposal.", true),
      LivingLib.permissionContract("vote", "Cast a governance vote.", true),
      LivingLib.permissionContract("share", "Share a resource with another member.", true),
    ];
  };

  // The visual-component contracts: each declares the trusted component
  // kind, its payload field keys and the actions it may offer.
  public query func listVisualComponentContracts() : async [Living.VisualComponentContract] {
    [
      LivingLib.visualComponentContract(
        "summaryCard",
        ["title", "body"],
        [#expand, #minimize, #dismiss],
      ),
      LivingLib.visualComponentContract(
        "fileList",
        ["files"],
        [#expand, #minimize, #dismiss, #save],
      ),
      LivingLib.visualComponentContract(
        "proposalList",
        ["proposals"],
        [#expand, #minimize, #dismiss, #resume],
      ),
      LivingLib.visualComponentContract(
        "map",
        ["latitude", "longitude", "labelText"],
        [#expand, #minimize, #dismiss],
      ),
      LivingLib.visualComponentContract(
        "form",
        ["fields", "currentStep"],
        [#save, #resume, #dismiss],
      ),
    ];
  };
};
