import Principal "mo:core/Principal";
import Collective "../types/collective";
import CollectiveLib "../lib/collective";

// ---------------------------------------------------------------------
// Collective intelligence — expertise & relationship domain logic.
//
// This module turns validated input into stored records and decides the
// outcome of a relationship confirmation. It is deterministic and free of
// actor state; the mixin owns the maps, the counters and the authorization
// checks, and calls into here for the record shapes and the rules.
//
// The guarantees encoded here:
//   * A Verified entry requires an authority-confirmed credential reference.
//   * An AI-suggested entry is advisory only and never a credential.
//   * A corrected or removed AI suggestion is never suggested again.
//   * A relationship exists only after both sides confirm.
// ---------------------------------------------------------------------

module {
  // The outcome of a relationship mutation: the updated record, or the error
  // to surface.
  public type RelationshipOutcome = {
    #ok : Collective.Relationship;
    #err : Collective.CollectiveError;
  };

  // Validate an expertise entry's label and provenance. Returns the error to
  // surface, or null when the entry may be stored.
  public func validateExpertise(
    labelText : Text,
    provenance : Collective.ExpertiseProvenance,
    credentialReference : ?Text,
  ) : ?Collective.CollectiveError {
    if (labelText.size() == 0) { return ?#missingLabel };
    if (not CollectiveLib.provenanceAllowed(provenance, credentialReference)) {
      return ?#permissionDenied;
    };
    null;
  };

  // Build a new expertise entry record.
  public func newExpertiseEntry(
    id : Collective.ExpertiseEntryId,
    nation : Collective.NationId,
    member : Principal,
    labelText : Text,
    provenance : Collective.ExpertiseProvenance,
    credentialReference : ?Text,
    timestamp : Collective.Timestamp,
  ) : Collective.ExpertiseEntry {
    {
      id;
      nation;
      member;
      labelText;
      provenance;
      credentialReference;
      timestamp;
    };
  };

  // Build a correction record for an AI-suggested entry.
  public func newCorrection(
    id : Collective.ExpertiseCorrectionId,
    nation : Collective.NationId,
    member : Principal,
    labelText : Text,
    kind : Collective.ExpertiseCorrectionKind,
    note : ?Text,
    correctedBy : Principal,
    timestamp : Collective.Timestamp,
  ) : Collective.ExpertiseCorrection {
    {
      id;
      nation;
      member;
      labelText;
      kind;
      note;
      correctedBy;
      timestamp;
    };
  };

  // Build a new availability record.
  public func newAvailability(
    id : Collective.MemberAvailabilityId,
    nation : Collective.NationId,
    member : Principal,
    availabilityLabel : Text,
    hoursPerWeek : ?Nat,
    timestamp : Collective.Timestamp,
  ) : Collective.MemberAvailability {
    { id; nation; member; availabilityLabel; hoursPerWeek; timestamp };
  };

  // Build a new affiliation record.
  public func newAffiliation(
    id : Collective.MemberAffiliationId,
    nation : Collective.NationId,
    member : Principal,
    organizationName : Text,
    roleLabel : Text,
    timestamp : Collective.Timestamp,
  ) : Collective.MemberAffiliation {
    { id; nation; member; organizationName; roleLabel; timestamp };
  };

  // Build a new relationship record. It starts unconfirmed on both sides; it
  // becomes a relationship only once both sides confirm.
  public func newRelationship(
    id : Collective.RelationshipId,
    nation : Collective.NationId,
    memberA : Principal,
    memberB : Principal,
    kind : Collective.RelationshipKind,
    contextNote : Text,
    timestamp : Collective.Timestamp,
  ) : Collective.Relationship {
    {
      id;
      nation;
      memberA;
      memberB;
      kind;
      confirmedByA = false;
      confirmedByB = false;
      contextNote;
      timestamp;
    };
  };

  // Record the caller's confirmation on a relationship. Returns the updated
  // record, or the error to surface. A caller who is not a party may not
  // confirm; confirming twice is rejected.
  public func confirm(
    rel : Collective.Relationship,
    caller : Principal,
  ) : RelationshipOutcome {
    if (Principal.equal(rel.memberA, caller)) {
      if (rel.confirmedByA) { return #err(#alreadyConfirmed) };
      #ok({ rel with confirmedByA = true });
    } else if (Principal.equal(rel.memberB, caller)) {
      if (rel.confirmedByB) { return #err(#alreadyConfirmed) };
      #ok({ rel with confirmedByB = true });
    } else {
      #err(#notParticipant);
    };
  };

  // Edit a relationship's kind and context note. Either side may edit; the
  // confirmation state is preserved.
  public func edit(
    rel : Collective.Relationship,
    caller : Principal,
    kind : Collective.RelationshipKind,
    contextNote : Text,
  ) : RelationshipOutcome {
    if (not CollectiveLib.isParty(rel, caller)) {
      return #err(#notParticipant);
    };
    #ok({ rel with kind; contextNote });
  };
};
