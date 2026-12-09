import Map "mo:core/Map";
import Principal "mo:core/Principal";

module {
  // Subset migration: all existing stable state carries through unchanged.
  type PersonalProfile = {
    principal : Principal;
    createdAt : Int;
  };

  public type OldActor = {};
  public type NewActor = {
    personalProfiles : Map.Map<Principal, PersonalProfile>;
  };

  public func migration(old : OldActor) : NewActor {
    ignore old;
    { personalProfiles = Map.empty() };
  };
};
