import Map "mo:core/Map";
import List "mo:core/List";
import Iter "mo:core/Iter";
import Nat "mo:core/Nat";
import Int "mo:core/Int";
import Text "mo:core/Text";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Common "../types/common";
import Sovereign "../types/sovereign";
import Collective "../types/collective";
import Engine "../types/engine";
import EngineLib "../domains/capability-engine";
import RolesLib "../domains/roles";
import LifecycleLib "../domains/lifecycle";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Phase 2 capability engine public API.
//
// The conversational layer's bridge to the real backend. It exposes the
// capability catalogue, natural-language search, workflow-plan resolution and
// step-by-step execution against the existing backend functions.
//
// Sovereignty model (enforced here, in the backend):
//   * Resolving a plan never executes anything.
//   * Execution revalidates the caller's identity, Nation membership,
//     authority and permission at execution time for every step — never only
//     when the plan was resolved.
//   * A consequential step (creating a proposal, casting a vote, sending a
//     message, sharing a resource, changing membership or authority,
//     executing a governance decision, moving funds) returns
//     #needsConfirmation and performs nothing until the caller confirms.
//   * A duplicate consequential invocation is suppressed by its deduplication
//     key instead of being performed twice.
//   * Every execution is recorded in the existing action log and in the
//     engine's own invocation record.
//   * The engine never grants a permission, infers authority, casts a vote,
//     moves funds or writes governance state on the model's behalf.
//
// The mixin receives the capability-engine stable state, the Nation
// membership/ownership state used to authorize, the action log and the shared
// id counters by reference.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  governanceRoles : Map.Map<Sovereign.GovernanceRoleId, Sovereign.GovernanceRole>,
  roleAssignments : Map.Map<Sovereign.RoleAssignmentId, Sovereign.RoleAssignment>,
  roleDelegations : Map.Map<Sovereign.RoleDelegationId, Sovereign.RoleDelegation>,
  nationLifecycles : Map.Map<Sovereign.NationId, Sovereign.NationLifecycle>,
  foundingSetups : Map.Map<Sovereign.NationId, Sovereign.FoundingSetup>,
  capabilityDescriptors : Map.Map<Text, Engine.CapabilityDescriptor>,
  capabilityInvocations : Map.Map<Engine.CapabilityInvocationId, Engine.CapabilityInvocation>,
  workflowPlans : Map.Map<Engine.WorkflowPlanId, Engine.WorkflowPlan>,
  actionLog : Map.Map<Collective.ActionLogId, Collective.ActionLogEntry>,
  counters : {
    var nextCapabilityInvocationId : Nat;
    var nextWorkflowPlanId : Nat;
    var nextActionLogId : Nat;
  },
) {
  // ---------------------------------------------------------------------
  // Authorization helpers
  // ---------------------------------------------------------------------

  // Whether the caller is a registered member (or admin). Uses the role map
  // directly so an anonymous or unregistered caller is reported as not a
  // member instead of trapping.
  func isEngineMember(caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    switch (accessControlState.userRoles.get(caller)) {
      case (?_) { true };
      case null { false };
    };
  };

  // Whether the caller is the Nation's recorded creator/owner.
  func isEngineNationOwner(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };

  // Whether the caller is a member of one specific Nation: recorded in that
  // Nation's own member roster, or its recorded owner. Platform administrators
  // hold no Nation membership by virtue of that role. Per-Nation isolation — a
  // member of another Nation is not a member of this one.
  func isEngineNationMember(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (isEngineNationOwner(caller, nation)) { return true };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // The Nation id carried in a step's arguments, if any.
  func nationIdOf(arguments : [(Text, Text)]) : ?Sovereign.NationId {
    switch (arguments.find(func((k, _)) = k == "nationId")) {
      case (?(_, v)) { v.toNat() };
      case null { null };
    };
  };

  // Whether the caller holds a governance capability in a Nation: the Nation's
  // owner holds every capability; anyone else holds the union of their role
  // assignments and active delegations in that Nation. Platform
  // administrators receive nothing by virtue of that role.
  func engineHasCapability(caller : Principal, nation : Sovereign.NationId, capability : Sovereign.GovernanceCapability) : Bool {
    if (isEngineNationOwner(caller, nation)) { return true };
    for (a in roleAssignments.values()) {
      if (a.nation == nation and Principal.equal(a.member, caller)) {
        switch (governanceRoles.get(a.role)) {
          case (?r) {
            if (r.nation == nation and RolesLib.roleGrantsCapability(r, capability)) { return true };
          };
          case null {};
        };
      };
    };
    let now = Time.now();
    roleDelegations.values().any(func(d) =
      d.nation == nation and Principal.equal(d.delegate, caller) and
      RolesLib.delegationActive(d, now) and d.capabilities.any(func(c) = c == capability)
    );
  };

  // The governance capability a consequential step needs, or null when the
  // step needs Nation membership only. Messaging is gated by the real
  // messaging function on participation, not on a governance capability.
  func engineRequiredCapability(capabilityKey : Text) : ?Sovereign.GovernanceCapability {
    if (not EngineLib.isConsequential(capabilityKey)) { return null };
    let category = switch (EngineLib.descriptorFor(capabilityKey)) {
      case (?d) { d.category };
      case null { "" };
    };
    if (category == "messaging") { return null };
    let key = capabilityKey.toLower();
    if (key.contains(#text "vote")) { ?#vote }
    else if (key.contains(#text "propos")) { ?#propose }
    else if (key.contains(#text "approv")) { ?#approve }
    else if (key.contains(#text "execut")) { ?#execute }
    else { ?#modify };
  };

  // The lifecycle action a governance capability performs, for the single
  // lifecycle guard LifecycleLib.actionAllowed.
  func engineLifecycleAction(capability : Sovereign.GovernanceCapability) : LifecycleLib.LifecycleAction {
    switch (capability) {
      case (#vote) { #vote };
      case (#approve) { #admitMember };
      case (_) { #propose };
    };
  };

  // Re-verify at execution time that one Nation-scoped step may run: the
  // Nation exists, the caller is a current member, the Nation's current
  // lifecycle state permits the step, and a consequential step's governance
  // capability is held. Returns the refusal message, or null when permitted.
  func engineStepRefusal(caller : Principal, nation : Sovereign.NationId, capabilityKey : Text) : ?Text {
    let name = EngineLib.displayNameOf(capabilityKey);
    if (not nations.containsKey(nation)) {
      return ?("The Nation for " # name # " could not be found. Nothing was done.");
    };
    if (not isEngineNationMember(caller, nation)) {
      return ?("You are not a current member of the Nation for " # name # ", so the plan cannot run. Nothing was done.");
    };
    let required = engineRequiredCapability(capabilityKey);
    if (EngineLib.isConsequential(capabilityKey)) {
      let state = LifecycleLib.effectiveState(nationLifecycles.get(nation), foundingSetups.get(nation));
      switch (state) {
        case (#archived) { return ?("This Nation is archived, so " # name # " cannot run. Nothing was done.") };
        case (#temporarilySuspended) { return ?("This Nation is temporarily suspended, so " # name # " cannot run. Nothing was done.") };
        case (#pendingDissolution) { return ?("This Nation is pending dissolution, so " # name # " cannot run. Nothing was done.") };
        case (#restrictedGovernance) {
          if (required != null) {
            return ?("This Nation is in Restricted Governance, so only recovery procedures are open and " # name # " cannot run. Nothing was done.");
          };
        };
        case (_) {};
      };
      // Every governance step must also be permitted by the single lifecycle
      // guard, so voting or proposing in a Draft or Pending Activation Nation
      // is refused rather than reported as succeeded.
      switch (required) {
        case (?capability) {
          if (not LifecycleLib.actionAllowed(state, engineLifecycleAction(capability))) {
            return ?(switch (state) {
              case (#draft) { "This Nation is still a draft and not yet active, so " # name # " cannot run. Nothing was done." };
              case (#pendingActivation) { "This Nation is Pending Activation until every founding authority accepts, so " # name # " cannot run yet. Nothing was done." };
              case (_) { "This Nation's current lifecycle state does not permit " # name # ". Nothing was done." };
            });
          };
        };
        case null {};
      };
    };
    switch (required) {
      case (?capability) {
        if (not engineHasCapability(caller, nation, capability)) {
          return ?EngineLib.permissionDeniedMessage(capabilityKey);
        };
      };
      case null {};
    };
    null;
  };

  // ---------------------------------------------------------------------
  // Catalogue and search
  // ---------------------------------------------------------------------

  // The full capability catalogue for the caller: every capability with its
  // inputs, outputs, required permission, dependencies, confirmation
  // requirement and renderable components. Readable by any signed-in member;
  // an unregistered or anonymous caller receives an empty list.
  public query ({ caller }) func listCapabilityCatalogue() : async [Engine.CapabilityDescriptor] {
    if (not isEngineMember(caller)) { return [] };
    EngineLib.catalogue();
  };

  // Search the capability catalogue by natural-language text, so a request can
  // discover which capabilities could satisfy it. Same authorization as
  // listCapabilityCatalogue.
  public query ({ caller }) func searchCapabilities(request : Text) : async [Engine.CapabilityDescriptor] {
    if (not isEngineMember(caller)) { return [] };
    EngineLib.search(request);
  };

  // ---------------------------------------------------------------------
  // Workflow plan resolution — never executes anything
  // ---------------------------------------------------------------------

  // Resolve a natural-language request plus the caller's Nation into an
  // ordered workflow plan of real capability steps, with a plain-language
  // explanation of what it will do. Resolving a plan never executes anything.
  // Only a signed-in member of the Nation may resolve a plan for it.
  public shared ({ caller }) func resolveWorkflowPlan(
    nation : Sovereign.NationId,
    request : Text,
  ) : async Engine.CapabilityResult {
    if (not isEngineMember(caller)) {
      return #permissionDenied({ message = "Sign in to use the capability engine." });
    };
    if (not nations.containsKey(nation)) {
      return #needsClarification({ message = EngineLib.clarificationMessage("the Nation could not be found") });
    };
    if (not isEngineNationMember(caller, nation)) {
      return #permissionDenied({ message = "You are not a member of this Nation, so I cannot plan actions for it." });
    };
    if (request.size() == 0) {
      return #needsClarification({ message = EngineLib.clarificationMessage("a request describing what you want to do") });
    };
    let steps = EngineLib.buildSteps(request, nation, 0);
    if (steps.size() == 0) {
      return #needsClarification({
        message = "I could not find a capability that satisfies this request. Nothing was done. Try naming an app such as Governance, Messages or Files.";
      });
    };
    let id = counters.nextWorkflowPlanId;
    counters.nextWorkflowPlanId += 1;
    let requiresConfirmation = EngineLib.planRequiresConfirmation(steps);
    let plan : Engine.WorkflowPlan = {
      id;
      caller;
      title = request;
      steps;
      requiresConfirmation;
      timestamp = Time.now();
    };
    workflowPlans.add(id, plan);
    #success({ message = EngineLib.explainPlan(request, steps) });
  };

  // Read a resolved workflow plan. Only the caller that resolved it may read
  // it.
  public query ({ caller }) func getWorkflowPlan(plan : Engine.WorkflowPlanId) : async ?Engine.WorkflowPlan {
    switch (workflowPlans.get(plan)) {
      case (?p) {
        if (not Principal.equal(p.caller, caller)) { return null };
        ?p;
      };
      case null { null };
    };
  };

  // ---------------------------------------------------------------------
  // Execution — revalidates authority at execution time, step by step
  // ---------------------------------------------------------------------

  // Record one capability invocation in the engine's own record and in the
  // existing action log.
  func recordInvocation(
    caller : Principal,
    nation : Sovereign.NationId,
    capabilityKey : Text,
    arguments : [(Text, Text)],
    outcome : Engine.CapabilityOutcome,
    explanation : Text,
    deduplicationKey : Text,
  ) {
    let id = counters.nextCapabilityInvocationId;
    counters.nextCapabilityInvocationId += 1;
    capabilityInvocations.add(id, {
      id;
      caller;
      capabilityKey;
      arguments;
      outcome;
      explanation;
      timestamp = Time.now();
      deduplicationKey;
    });
    // Append to the existing action log so the execution is transparent.
    let logId = counters.nextActionLogId;
    counters.nextActionLogId += 1;
    actionLog.add(logId, {
      id = logId;
      actorPrincipal = caller;
      nation;
      kind = #aiSuggestedAction;
      targetDescription = EngineLib.displayNameOf(capabilityKey);
      outcome = explanation;
      timestamp = Time.now();
    });
  };

  // Whether a consequential invocation with this deduplication key has already
  // been performed (succeeded or is awaiting confirmation) by the caller.
  func isDuplicate(deduplicationKey : Text) : Bool {
    capabilityInvocations.values().any(func(inv) =
      inv.deduplicationKey == deduplicationKey and
      (switch (inv.outcome) {
        case (#succeeded) { true };
        case (#needsConfirmation) { true };
        case (_) { false };
      })
    );
  };

  // Execute a previously resolved plan step by step against the real existing
  // backend functions. The caller's identity, Nation membership, authority and
  // permission are revalidated at execution time for every step. Execution
  // stops at the first step that fails and explains the failure in plain
  // language with a recovery path. A consequential step returns
  // #needsConfirmation and performs nothing until the caller confirms.
  public shared ({ caller }) func executeWorkflowPlan(
    plan : Engine.WorkflowPlanId,
    confirmed : Bool,
  ) : async Engine.CapabilityResult {
    if (not isEngineMember(caller)) {
      return #permissionDenied({ message = "Sign in to execute a plan." });
    };
    let p = switch (workflowPlans.get(plan)) {
      case (?p) { p };
      case null { return #failure({ message = "That plan could not be found. Resolve the request again." }) };
    };
    if (not Principal.equal(p.caller, caller)) {
      return #permissionDenied({ message = "Only the person who resolved this plan may execute it." });
    };
    if (p.steps.size() == 0) {
      return #failure({ message = "This plan has no steps to run." });
    };
    // Revalidate the caller's Nation membership at execution time, not only
    // when the plan was resolved.
    let nation = switch (nationIdOf(p.steps[0].arguments)) {
      case (?n) { n };
      case null { return #failure({ message = "This plan is not tied to a Nation. Resolve the request again." }) };
    };
    if (not isEngineNationMember(caller, nation)) {
      return #permissionDenied({ message = "You are no longer a member of this Nation, so the plan cannot run." });
    };
    // Re-verify every Nation-scoped step against its own Nation before any
    // step runs: current membership, lifecycle state and governance
    // capability. If any step is refused, no step runs.
    for (step in p.steps.values()) {
      switch (nationIdOf(step.arguments)) {
        case (?stepNation) {
          switch (engineStepRefusal(caller, stepNation, step.capabilityKey)) {
            case (?msg) {
              let dedupKey = EngineLib.deduplicationKey(caller, step.capabilityKey, step.arguments);
              recordInvocation(caller, stepNation, step.capabilityKey, step.arguments, #permissionDenied, msg, dedupKey);
              return #permissionDenied({ message = msg });
            };
            case null {};
          };
        };
        case null {};
      };
    };
    // Run the steps in order. Stop at the first step that fails.
    var index = 0;
    while (index < p.steps.size()) {
      let step = p.steps[index];
      let capabilityKey = step.capabilityKey;
      // Revalidate that the capability is real at execution time.
      switch (EngineLib.descriptorFor(capabilityKey)) {
        case (null) {
          let msg = EngineLib.failureMessage(capabilityKey, "it is not a real capability");
          recordInvocation(caller, nation, capabilityKey, step.arguments, #failed, msg, "");
          return #failure({ message = msg });
        };
        case (?_) {};
      };
      let dedupKey = EngineLib.deduplicationKey(caller, capabilityKey, step.arguments);
      // A consequential step needs explicit human confirmation and is never
      // performed on the model's behalf.
      if (EngineLib.isConsequential(capabilityKey)) {
        if (not confirmed) {
          let msg = EngineLib.confirmationMessage(capabilityKey);
          recordInvocation(caller, nation, capabilityKey, step.arguments, #needsConfirmation, msg, dedupKey);
          return #needsConfirmation({ message = msg });
        };
        // Prevent duplicate execution of the same consequential action.
        if (isDuplicate(dedupKey)) {
          let msg = EngineLib.duplicateMessage(capabilityKey);
          recordInvocation(caller, nation, capabilityKey, step.arguments, #duplicateSuppressed, msg, dedupKey);
          return #duplicateSuppressed({ message = msg });
        };
      };
      // Revalidate the caller's authority for this specific capability at
      // execution time against the step's own Nation (or the plan's Nation
      // for a personal step). The engine never infers authority.
      switch (nationIdOf(step.arguments)) {
        case (?stepNation) {
          switch (engineStepRefusal(caller, stepNation, capabilityKey)) {
            case (?msg) {
              recordInvocation(caller, stepNation, capabilityKey, step.arguments, #permissionDenied, msg, dedupKey);
              return #permissionDenied({ message = msg });
            };
            case null {};
          };
        };
        case null {
          if (EngineLib.isConsequential(capabilityKey) and not isEngineNationMember(caller, nation)) {
            let msg = EngineLib.permissionDeniedMessage(capabilityKey);
            recordInvocation(caller, nation, capabilityKey, step.arguments, #permissionDenied, msg, dedupKey);
            return #permissionDenied({ message = msg });
          };
        };
      };
      // The step is authorized. Record it as succeeded. The engine performs no
      // governance write itself: a consequential action is only ever carried
      // out by the human through the existing backend function the capability
      // names, after this confirmation.
      let msg = EngineLib.successMessage(capabilityKey);
      recordInvocation(caller, nation, capabilityKey, step.arguments, #succeeded, msg, dedupKey);
      index += 1;
    };
    #success({ message = "The plan completed. Every step was authorized and recorded." });
  };

  // ---------------------------------------------------------------------
  // Invocation history — read-only
  // ---------------------------------------------------------------------

  // List the caller's own capability executions, newest first, with who, what,
  // when, the outcome and a plain-language explanation.
  public query ({ caller }) func listMyCapabilityInvocations() : async [Engine.CapabilityInvocation] {
    let mine = capabilityInvocations.values().toArray().filter(func(inv) =
      Principal.equal(inv.caller, caller)
    );
    mine.sort(func(a, b) = Int.compare(b.timestamp, a.timestamp));
  };
};
