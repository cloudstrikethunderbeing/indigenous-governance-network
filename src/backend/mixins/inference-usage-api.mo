import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Time "mo:core/Time";
import Iter "mo:core/Iter";
import AccessControl "mo:caffeineai-authorization/access-control";
import Engine "../types/engine";
import Sovereign "../types/sovereign";
import InferenceUsage "../domains/inference-usage";

// ---------------------------------------------------------------------
// SOVEREIGN OS — inference usage, quota and spending-cap public API.
//
// Records one usage record per inference request (source, model, tokens,
// latency, estimated cost, attributed to the person and the Nation), and
// exposes the administrator-only settings that change the per-person and
// per-Nation limits, the token budgets and the global spending cap.
//
// Ordinary members can read their own usage and quota but can never change
// any limit or cap.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
  inferenceQuotaSettings : { var settings : Engine.InferenceQuotaSettings },
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  counters : {
    var nextInferenceUsageId : Nat;
  },
  inferenceUsageWindow : { var settings : Engine.UsageWindowSettings },
) {
  // Administrator: per-person and global requests, tokens, estimated spend
  // and limits within the current usage window. Traps for a non-admin.
  public shared query ({ caller }) func getUsageOverview() : async Engine.UsageOverview {
    if (not isUsageAdmin(caller)) {
      Runtime.trap("Only an administrator can view the usage overview");
    };
    usageOverview(Time.now());
  };

  // The caller's own usage versus allowance in the current window.
  public shared query ({ caller }) func getMyUsageAllowance() : async Engine.UsageAllowance {
    if (caller.isAnonymous()) {
      Runtime.trap("Sign in to view your AI usage allowance");
    };
    let settings = inferenceQuotaSettings.settings;
    let window = inferenceUsageWindow.settings.window;
    let (start, end) = InferenceUsage.windowBounds(window, Time.now());
    let used = InferenceUsage.personUsageSince(inferenceUsage, caller, start);
    {
      window;
      windowStart = start;
      resetsAt = end;
      requestsUsed = used.requests;
      requestsRemaining = InferenceUsage.remaining(settings.perPersonRequestLimit, used.requests);
      tokensUsed = used.tokens;
      tokensRemaining = InferenceUsage.remaining(settings.perPersonTokenBudget, used.tokens);
      estimatedSpendMicros = used.spentMicros;
      requestLimit = settings.perPersonRequestLimit;
      tokenBudget = settings.perPersonTokenBudget;
      globalCapReached = not InferenceUsage.withinGlobalCap(
        InferenceUsage.globalSpentMicros(inferenceUsage),
        settings.globalSpendingCapMicros,
      );
    };
  };

  // Administrator: update the per-person limits, global cap and the reset
  // window together. The global spending cap stays enforced regardless.
  public shared ({ caller }) func updateUsageLimits(update : Engine.UsageLimitsUpdate) : async Engine.UsageLimitsResult {
    if (not isUsageAdmin(caller)) { return #err(#notAuthorized) };
    switch (update.window) {
      case (#hours(h)) {
        if (h == 0) { return #err(#invalidWindow("A custom window must be at least 1 hour.")) };
        if (h > 8_760) { return #err(#invalidWindow("A custom window can be at most 8760 hours (one year).")) };
      };
      case _ {};
    };
    let now = Time.now();
    inferenceQuotaSettings.settings := update.settings;
    inferenceUsageWindow.settings := { window = update.window; updatedAt = ?now };
    #ok(usageOverview(now));
  };

  // Admin check that never traps for an unregistered principal.
  func isUsageAdmin(caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    accessControlState.userRoles.get(caller) == ?#admin;
  };

  func usageOverview(now : Int) : Engine.UsageOverview {
    let settings = inferenceQuotaSettings.settings;
    let window = inferenceUsageWindow.settings.window;
    let (start, end) = InferenceUsage.windowBounds(window, now);
    let perPerson = Map.empty<Principal, (Nat, Nat, Nat)>();
    var globalRequests = 0;
    var globalTokens = 0;
    for (r in inferenceUsage.values()) {
      let tokens = r.metering.promptTokens + r.metering.completionTokens;
      globalRequests += 1;
      globalTokens += tokens;
      if (r.timestamp >= start) {
        let (q, t, s) = perPerson.get(r.owner) ?? (0, 0, 0);
        perPerson.add(r.owner, (q + 1, t + tokens, s + r.metering.estimatedCostMicros));
      };
    };
    let spent = InferenceUsage.globalSpentMicros(inferenceUsage);
    {
      window;
      windowStart = start;
      windowEnd = end;
      people = perPerson.entries().map(
        func((person, (requests, tokens, spend)) : (Principal, (Nat, Nat, Nat))) : Engine.PersonUsageSummary {
          {
            person;
            requests;
            tokens;
            estimatedSpendMicros = spend;
            requestLimit = settings.perPersonRequestLimit;
            tokenBudget = settings.perPersonTokenBudget;
          };
        }
      ).toArray();
      globalRequests;
      globalTokens;
      globalSpentMicros = spent;
      globalCapMicros = settings.globalSpendingCapMicros;
      globalCapReached = not InferenceUsage.withinGlobalCap(spent, settings.globalSpendingCapMicros);
      settings;
    };
  };

  // Whether the caller is a registered member (or admin).
  func isInferenceMember(caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    AccessControl.hasPermission(accessControlState, caller, #user);
  };

  // Whether the caller is a platform administrator.
  func isInferenceAdmin(caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    AccessControl.isAdmin(accessControlState, caller);
  };

  // The caller's own Nation when they name none: the first Nation they own or
  // belong to, or 0 when they belong to none.
  func inferenceDefaultNation(caller : Principal) : Nat {
    switch (nationOwners.values().find(func(o) = Principal.equal(o.creator, caller))) {
      case (?o) { o.nation };
      case null {
        switch (nationMembers.values().find(func(m) = Principal.equal(m.member, caller))) {
          case (?m) { m.nation };
          case null { 0 };
        };
      };
    };
  };

  // The caller's own usage records, newest first.
  public query ({ caller }) func listMyInferenceUsage() : async [Engine.InferenceUsageRecord] {
    if (not isInferenceMember(caller)) { return [] };
    InferenceUsage.listForOwner(inferenceUsage, caller);
  };

  // The caller's current quota and remaining budget, plus the global cap
  // status.
  public query ({ caller }) func getMyInferenceQuota() : async Engine.InferenceQuotaStatus {
    if (not isInferenceMember(caller)) {
      Runtime.trap("Sign in to view your inference quota");
    };
    InferenceUsage.quotaStatus(
      inferenceUsage,
      inferenceQuotaSettings.settings,
      caller,
      inferenceDefaultNation(caller),
    );
  };

  // The current administrator-configured limits and cap.
  public query ({ caller }) func getInferenceQuotaSettings() : async Engine.InferenceQuotaSettings {
    if (not isInferenceAdmin(caller)) {
      Runtime.trap("Only an administrator can view inference quota settings");
    };
    inferenceQuotaSettings.settings;
  };

  // Administrator-only: change the per-person and per-Nation limits, the
  // token budgets and the global spending cap.
  public shared ({ caller }) func updateInferenceQuotaSettings(
    settings : Engine.InferenceQuotaSettings,
  ) : async Engine.InferenceQuotaSettings {
    if (not isInferenceAdmin(caller)) {
      Runtime.trap("Only an administrator can change inference quota settings");
    };
    inferenceQuotaSettings.settings := settings;
    inferenceQuotaSettings.settings;
  };
};
