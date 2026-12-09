import Principal "mo:core/Principal";
import Collective "../types/collective";

// ---------------------------------------------------------------------
// Collective intelligence — pure helpers for the expertise and
// relationship network.
//
// Everything here is deterministic and side-effect free. The rules encoded
// here are the product's privacy and authority guarantees:
//
//   * A Verified expertise entry requires an authority-confirmed credential
//     reference; without one it can never be stored as Verified.
//   * An AI-suggested entry is advisory only and never counts as a
//     credential.
//   * A corrected or removed AI suggestion is remembered and never
//     suggested again.
//   * A relationship exists only once both sides have confirmed.
//
// Authority and permissions are never derived from expertise, relationships
// or AI learning; those continue to come only from the existing governance
// roles. The stateful endpoints live in mixins/expertise-api.mo.
// ---------------------------------------------------------------------

module {
  // Whether a provenance value is a credential. Only a Verified entry is a
  // credential; a Self-reported entry is the member's own claim and an
  // AI-suggested entry is advisory only.
  public func isCredential(provenance : Collective.ExpertiseProvenance) : Bool {
    switch (provenance) {
      case (#verified) { true };
      case (#selfReported) { false };
      case (#aiSuggested) { false };
    };
  };

  // Whether an entry may be stored with the given provenance. A Verified
  // entry requires a non-empty credential reference confirmed by an
  // authority; a Self-reported or AI-suggested entry never carries a
  // credential requirement.
  public func provenanceAllowed(
    provenance : Collective.ExpertiseProvenance,
    credentialReference : ?Text,
  ) : Bool {
    switch (provenance) {
      case (#verified) {
        switch (credentialReference) {
          case (?ref) { ref.size() > 0 };
          case null { false };
        };
      };
      case (#selfReported) { true };
      case (#aiSuggested) { true };
    };
  };

  // Whether a label has already been corrected or removed for a member in a
  // Nation. A corrected or removed AI suggestion is never suggested again.
  public func isSuppressed(
    corrections : [Collective.ExpertiseCorrection],
    nation : Collective.NationId,
    member : Principal,
    labelText : Text,
  ) : Bool {
    corrections.any(func(c) =
      c.nation == nation
      and Principal.equal(c.member, member)
      and c.labelText == labelText
    );
  };

  // Whether a relationship is mutually confirmed: both sides have confirmed.
  public func isMutuallyConfirmed(rel : Collective.Relationship) : Bool {
    rel.confirmedByA and rel.confirmedByB;
  };

  // Whether the caller is one of the two sides of a relationship.
  public func isParty(rel : Collective.Relationship, caller : Principal) : Bool {
    Principal.equal(rel.memberA, caller) or Principal.equal(rel.memberB, caller);
  };

  // The other side of a relationship from the caller's point of view, or
  // null when the caller is not a party.
  public func otherParty(rel : Collective.Relationship, caller : Principal) : ?Principal {
    if (Principal.equal(rel.memberA, caller)) {
      ?rel.memberB;
    } else if (Principal.equal(rel.memberB, caller)) {
      ?rel.memberA;
    } else {
      null;
    };
  };

  // The expertise entries a Nation's members may read: every entry scoped to
  // that Nation. Nation-scoped isolation is enforced by the caller against
  // the record's `nation` field.
  public func entriesForNation(
    entries : [Collective.ExpertiseEntry],
    nation : Collective.NationId,
  ) : [Collective.ExpertiseEntry] {
    entries.filter(func(e) = e.nation == nation);
  };

  // The expertise entries belonging to one member in one Nation.
  public func entriesForMember(
    entries : [Collective.ExpertiseEntry],
    nation : Collective.NationId,
    member : Principal,
  ) : [Collective.ExpertiseEntry] {
    entries.filter(func(e) =
      e.nation == nation and Principal.equal(e.member, member)
    );
  };

  // The relationships a member is a party to in one Nation.
  public func relationshipsForMember(
    rels : [Collective.Relationship],
    nation : Collective.NationId,
    member : Principal,
  ) : [Collective.Relationship] {
    rels.filter(func(r) =
      r.nation == nation and isParty(r, member)
    );
  };

  // The availability records for one member in one Nation.
  public func availabilityForMember(
    records : [Collective.MemberAvailability],
    nation : Collective.NationId,
    member : Principal,
  ) : [Collective.MemberAvailability] {
    records.filter(func(a) =
      a.nation == nation and Principal.equal(a.member, member)
    );
  };

  // The affiliation records for one member in one Nation.
  public func affiliationsForMember(
    records : [Collective.MemberAffiliation],
    nation : Collective.NationId,
    member : Principal,
  ) : [Collective.MemberAffiliation] {
    records.filter(func(a) =
      a.nation == nation and Principal.equal(a.member, member)
    );
  };
};
