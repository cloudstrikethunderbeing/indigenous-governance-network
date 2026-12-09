import Map "mo:core/Map";
import Int "mo:core/Int";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Collective "../types/collective";
import Sovereign "../types/sovereign";
import ActionLogLib "../domains/action-log";

// SOVEREIGN OS — Collective intelligence action log public API.
//
// The mixin receives the append-only action log stable state, the Nation
// membership/ownership state used to authorize reads, and the shared id
// counters by reference.
//
// Privacy: the log is Nation-scoped. Only a member of a Nation (its recorded
// owner or a recorded member) may read that
// Nation's log. Entries are append-only — there is no update or delete
// endpoint, so the recorded history can never be rewritten.
mixin (
  accessControlState : AccessControl.AccessControlState,
  actionLog : Map.Map<Collective.ActionLogId, Collective.ActionLogEntry>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  counters : {
    var nextActionLogId : Nat;
  },
) {
  // Whether the caller is a member of one specific Nation: its recorded
  // owner or a recorded member. Platform administration grants no membership.
  func isMemberOfNationActionLog(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) {
        if (Principal.equal(o.creator, caller)) { return true };
      };
      case null {};
    };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // ---------------------------------------------------------------------
  // Read endpoints
  // ---------------------------------------------------------------------

  // List a Nation's action log, newest first. Only a member of that Nation
  // may read it; any other caller receives an empty
  // list.
  public query ({ caller }) func listActionLog(nation : Sovereign.NationId) : async [Collective.ActionLogEntry] {
    if (not isMemberOfNationActionLog(caller, nation)) { return [] };
    let entries = actionLog.values().toArray().filter(func(e) = e.nation == nation);
    entries.sort(func(a, b) = Int.compare(b.timestamp, a.timestamp));
  };

  // List a Nation's action log filtered to one action kind, newest first.
  // Same authorization as listActionLog.
  public query ({ caller }) func listActionLogByKind(
    nation : Sovereign.NationId,
    kind : Collective.ActionKind,
  ) : async [Collective.ActionLogEntry] {
    if (not isMemberOfNationActionLog(caller, nation)) { return [] };
    let entries = actionLog.values().toArray().filter(func(e) =
      e.nation == nation and e.kind == kind
    );
    entries.sort(func(a, b) = Int.compare(b.timestamp, a.timestamp));
  };

  // The action kinds the log records, in display order.
  public query func listActionKinds() : async [Collective.ActionKind] {
    ActionLogLib.actionKinds();
  };

  // ---------------------------------------------------------------------
  // Append endpoint
  // ---------------------------------------------------------------------

  // Append one entry to a Nation's action log. Only a member of that Nation
  // (its owner or a rostered member) may record an action; platform
  // administration grants no membership. The entry is immutable once
  // written: there is no endpoint to edit or delete it.
  public shared ({ caller }) func recordAction(
    nation : Sovereign.NationId,
    kind : Collective.ActionKind,
    targetDescription : Text,
    outcome : Text,
  ) : async { #ok : Collective.ActionLogId; #err : Collective.CollectiveError } {
    if (not isMemberOfNationActionLog(caller, nation)) {
      return #err(#notAuthorized);
    };
    if (targetDescription.size() == 0 or outcome.size() == 0) {
      return #err(#missingBody);
    };
    let id = counters.nextActionLogId;
    counters.nextActionLogId += 1;
    actionLog.add(id, ActionLogLib.newEntry(
      id,
      caller,
      nation,
      kind,
      targetDescription,
      outcome,
      Time.now(),
    ));
    #ok(id);
  };
};
