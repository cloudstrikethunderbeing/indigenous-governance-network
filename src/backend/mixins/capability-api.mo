import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Collective "../types/collective";
import CapabilitiesLib "../lib/capabilities";

// SOVEREIGN OS — capability registry public API.
//
// A stored entry per existing application in the operating system, each with a
// stable capability key, a display name, a description, the permission it
// requires, its availability state and the route it is reached by.
//
// Privacy: the registry is a catalogue of what the operating system can do, not
// of anyone's data, so any signed-in member may read it. Seeding is idempotent
// and safe to retry: an entry whose capability key already exists is never
// duplicated.
mixin (
  accessControlState : AccessControl.AccessControlState,
  capabilityRegistry : Map.Map<Collective.CapabilityRegistryId, Collective.CapabilityRegistryEntry>,
  counters : {
    var nextCapabilityRegistryId : Nat;
  },
) {
  // Whether the caller is a registered member (or admin).
  func isCapabilityMember(caller : Principal) : Bool {
    AccessControl.hasPermission(accessControlState, caller, #user);
  };

  // Whether a capability key is already registered.
  func capabilityKeyExists(capabilityKey : Text) : Bool {
    capabilityRegistry.values().any(func(e) = e.capabilityKey == capabilityKey);
  };

  // Add one entry per seed whose capability key is not yet registered. Returns
  // the number of entries added. Idempotent by capability key.
  func seedMissingCapabilities() : Nat {
    var added = 0;
    for (seed in CapabilitiesLib.seeds().values()) {
      if (not capabilityKeyExists(seed.capabilityKey)) {
        let id = counters.nextCapabilityRegistryId;
        counters.nextCapabilityRegistryId += 1;
        capabilityRegistry.add(id, {
          id;
          capabilityKey = seed.capabilityKey;
          displayName = seed.displayName;
          description = seed.description;
          requiredPermission = seed.requiredPermission;
          availability = seed.availability;
          route = seed.route;
          timestamp = Time.now();
        });
        added += 1;
      };
    };
    added;
  };

  // Seed the registry with one entry per existing application. Idempotent: an
  // entry whose capability key already exists is skipped, so a retry after a
  // network error never creates a duplicate. Returns the number of entries
  // added by this call.
  public shared ({ caller }) func seedCapabilityRegistry() : async Nat {
    if (not isCapabilityMember(caller)) { return 0 };
    seedMissingCapabilities();
  };

  // Every registered capability, ordered by id. Readable by any signed-in
  // member; an unregistered or anonymous caller receives an empty list. The
  // first read by a member fills in any missing seed entries, so the registry
  // is populated without a separate seeding call.
  public query ({ caller }) func listCapabilities() : async [Collective.CapabilityRegistryEntry] {
    if (not isCapabilityMember(caller)) { return [] };
    ignore seedMissingCapabilities();
    let entries = capabilityRegistry.values().toArray();
    entries.sort(func(a, b) = Nat.compare(a.id, b.id))
  };

  // One registered capability by its stable key, or `null` when it is not
  // registered. Same authorization as listCapabilities.
  public query ({ caller }) func getCapability(capabilityKey : Text) : async ?Collective.CapabilityRegistryEntry {
    if (not isCapabilityMember(caller)) { return null };
    ignore seedMissingCapabilities();
    capabilityRegistry.values().find(func(e) = e.capabilityKey == capabilityKey);
  };
};
