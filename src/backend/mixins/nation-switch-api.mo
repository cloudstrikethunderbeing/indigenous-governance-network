// SOVEREIGN OS — Backend-authorized Nation switching.
//
// Additive to the Nation workspace layer. This mixin validates the caller's
// access to a Nation, persists the caller's active Nation selection so it
// survives a reload, and returns the authorized active Nation, plus a typed
// refusal for a Nation the caller cannot access. The selection is stored per
// caller in `activeNations`; a caller with no selection resolves to a personal
// scope (0), never the sample Nation.
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import AccessControl "mo:caffeineai-authorization/access-control";
import Sovereign "../types/sovereign";
import Intelligence "../types/intelligence";

mixin (
  accessControlState : AccessControl.AccessControlState,
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  activeNations : Map.Map<Principal, Sovereign.NationId>,
) {
  // Whether the caller is a registered user (or admin). Reads the role
  // directly so an unregistered principal is refused instead of trapping.
  func isSwitchMember(caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    switch (accessControlState.userRoles.get(caller)) {
      case (?#admin or ?#user) { true };
      case (_) { false };
    };
  };

  // Whether the caller may access one Nation: its recorded owner or a recorded
  // member. Platform administration grants no Nation access. The sample
  // Nation is never a real membership, so it is not accessible here.
  func canAccessNation(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { if (Principal.equal(o.creator, caller)) { return true } };
      case null {};
    };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // Validate the caller's access to a Nation and persist it as the caller's
  // active Nation. A caller who is neither the Nation's owner nor a recorded
  // member receives a typed refusal and their stored selection is unchanged.
  public shared ({ caller }) func switchActiveNation(nation : Sovereign.NationId) : async Intelligence.NationSwitchResult {
    if (not isSwitchMember(caller)) {
      return #refused({ reason = #notSignedIn; message = "Sign in to switch Nations." });
    };
    let n = switch (nations.get(nation)) {
      case (?n) { n };
      case null {
        return #refused({ reason = #unknownNation; message = "That Nation does not exist." });
      };
    };
    if (not canAccessNation(caller, nation)) {
      return #refused({ reason = #notAuthorized; message = "You are not a member of that Nation." });
    };
    activeNations.add(caller, nation);
    #success({ nation = n; message = "Switched to " # n.name # "." });
  };

  // The caller's persisted active Nation, or null when they have none (a
  // personal scope). Never returns the sample Nation for a signed-in caller.
  public query ({ caller }) func getActiveNation() : async ?Sovereign.Nation {
    if (not isSwitchMember(caller)) { return null };
    switch (activeNations.get(caller)) {
      case (?id) {
        switch (nations.get(id)) {
          case (?n) { if (n.isSample) { null } else { ?n } };
          case null { null };
        };
      };
      case null { null };
    };
  };
};
