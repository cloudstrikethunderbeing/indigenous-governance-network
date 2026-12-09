import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Sovereign "../types/sovereign";
import Collective "../types/collective";
import CollectiveLib "../lib/collective";
import ExpertiseLib "../domains/expertise";

// ---------------------------------------------------------------------
// Collective intelligence — expertise & relationship network public API.
//
// The mixin receives the expertise, availability, affiliation and
// relationship stable state plus the shared id counters by reference.
// Nation-scoped isolation is enforced against each record's `nation` field.
//
// Privacy and authority guarantees enforced here, in the backend:
//   * A member edits only their own profile records; a Nation's members may
//     read them.
//   * A Verified entry requires an authority-confirmed credential reference;
//     an AI-suggested entry is advisory only and never a credential.
//   * A corrected or removed AI suggestion is remembered and never suggested
//     again.
//   * A relationship exists only after both sides confirm; either side may
//     edit or remove it.
//   * Authority and permissions are never derived from expertise,
//     relationships or AI learning — they come only from the existing
//     governance roles.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  expertiseEntries : Map.Map<Collective.ExpertiseEntryId, Collective.ExpertiseEntry>,
  expertiseCorrections : Map.Map<Collective.ExpertiseCorrectionId, Collective.ExpertiseCorrection>,
  memberAvailabilities : Map.Map<Collective.MemberAvailabilityId, Collective.MemberAvailability>,
  memberAffiliations : Map.Map<Collective.MemberAffiliationId, Collective.MemberAffiliation>,
  relationships : Map.Map<Collective.RelationshipId, Collective.Relationship>,
  counters : {
    var nextExpertiseEntryId : Nat;
    var nextExpertiseCorrectionId : Nat;
    var nextMemberAvailabilityId : Nat;
    var nextMemberAffiliationId : Nat;
    var nextRelationshipId : Nat;
  },
) {
  // ---------------------------------------------------------------------
  // Authorization helpers
  // ---------------------------------------------------------------------

  // Whether the caller is a signed-in, registered platform user. Reads the
  // role map directly so an unregistered caller gets an error, not a trap.
  // Registration grants no Nation access on its own.
  func isRegisteredExpertise(caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    switch (accessControlState.userRoles.get(caller)) {
      case (?_) { true };
      case null { false };
    };
  };

  // Whether the caller is the recorded owner of a Nation.
  func isNationOwnerExpertise(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };

  // Whether the caller is a genuine member of one specific Nation: its
  // recorded owner or recorded in that Nation's own member roster. Platform
  // administration grants no Nation membership.
  func isMemberOfNationExpertise(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (isNationOwnerExpertise(caller, nation)) { return true };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // Whether the caller may read a Nation's collective records: a genuine
  // member of that Nation, or any visitor for the built-in sample Nation.
  func canReadNation(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nations.get(nation)) {
      case (null) { false };
      case (?n) {
        if (n.isSample) { return true };
        isMemberOfNationExpertise(caller, nation);
      };
    };
  };

  // The write gate shared by every collective mutation. Returns the error to
  // surface, or null when the write may proceed. The sample Nation is
  // read-only for every caller; a real Nation requires a signed-in caller who
  // is a genuine member of that Nation.
  func writeError(caller : Principal, nation : Sovereign.NationId) : ?Collective.CollectiveError {
    switch (nations.get(nation)) {
      case (null) { ?#unknownNation };
      case (?n) {
        if (n.isSample) { return ?#notAuthorized };
        if (not isRegisteredExpertise(caller)) { return ?#notAuthorized };
        if (not isMemberOfNationExpertise(caller, nation)) { return ?#notNationMember };
        null;
      };
    };
  };

  // ---------------------------------------------------------------------
  // Expertise entries
  // ---------------------------------------------------------------------

  // Save an expertise entry for the caller. The caller may only save their
  // own entries. A Verified entry requires a credential reference; an
  // AI-suggested entry is advisory only. A label the caller has already
  // corrected or removed is never stored again.
  public shared ({ caller }) func saveExpertise(
    nation : Collective.NationId,
    labelText : Text,
    provenance : Collective.ExpertiseProvenance,
    credentialReference : ?Text,
  ) : async Collective.SaveExpertiseResult {
    switch (writeError(caller, nation)) {
      case (?e) { return #err(e) };
      case null {};
    };
    switch (ExpertiseLib.validateExpertise(labelText, provenance, credentialReference)) {
      case (?e) { return #err(e) };
      case null {};
    };
    // A corrected or removed AI suggestion is never suggested again.
    if (CollectiveLib.isSuppressed(expertiseCorrections.values().toArray(), nation, caller, labelText)) {
      return #err(#duplicateEntry);
    };
    let id = counters.nextExpertiseEntryId;
    counters.nextExpertiseEntryId += 1;
    expertiseEntries.add(
      id,
      ExpertiseLib.newExpertiseEntry(id, nation, caller, labelText, provenance, credentialReference, Time.now()),
    );
    #ok(id);
  };

  // The expertise entries of one member in a Nation. A Nation's members may
  // read them.
  public query ({ caller }) func listMemberExpertise(
    nation : Collective.NationId,
    member : Principal,
  ) : async [Collective.ExpertiseEntry] {
    if (not canReadNation(caller, nation)) { return [] };
    CollectiveLib.entriesForMember(expertiseEntries.values().toArray(), nation, member);
  };

  // Every expertise entry in a Nation. A Nation's members may read them.
  public query ({ caller }) func listNationExpertise(
    nation : Collective.NationId,
  ) : async [Collective.ExpertiseEntry] {
    if (not canReadNation(caller, nation)) { return [] };
    CollectiveLib.entriesForNation(expertiseEntries.values().toArray(), nation);
  };

  // Remove one of the caller's own expertise entries. Returns null on
  // success, or the error to surface.
  public shared ({ caller }) func removeExpertise(
    entryId : Collective.ExpertiseEntryId,
  ) : async ?Collective.CollectiveError {
    switch (expertiseEntries.get(entryId)) {
      case (null) { ?#missingLabel };
      case (?entry) {
        if (not Principal.equal(entry.member, caller)) { return ?#notAuthorized };
        switch (writeError(caller, entry.nation)) {
          case (?e) { return ?e };
          case null {};
        };
        expertiseEntries.remove(entryId);
        null;
      };
    };
  };

  // ---------------------------------------------------------------------
  // AI-suggested expertise corrections
  // ---------------------------------------------------------------------

  // Confirm an AI-suggested expertise entry as the caller's own. The entry
  // becomes Self-reported; the AI suggestion is no longer advisory. Returns
  // null on success, or the error to surface.
  public shared ({ caller }) func confirmAiSuggestion(
    entryId : Collective.ExpertiseEntryId,
  ) : async ?Collective.CollectiveError {
    switch (expertiseEntries.get(entryId)) {
      case (null) { ?#missingLabel };
      case (?entry) {
        if (not Principal.equal(entry.member, caller)) { return ?#notAuthorized };
        switch (writeError(caller, entry.nation)) {
          case (?e) { return ?e };
          case null {};
        };
        switch (entry.provenance) {
          case (#aiSuggested) {
            expertiseEntries.add(entryId, { entry with provenance = #selfReported });
            null;
          };
          case (_) { ?#invalidStatus };
        };
      };
    };
  };

  // Correct or remove an AI-suggested expertise entry. The correction is
  // remembered so the label is never suggested again, and the entry is
  // removed.
  public shared ({ caller }) func correctAiSuggestion(
    entryId : Collective.ExpertiseEntryId,
    kind : Collective.ExpertiseCorrectionKind,
    note : ?Text,
  ) : async Collective.SaveCorrectionResult {
    switch (expertiseEntries.get(entryId)) {
      case (null) { #err(#missingLabel) };
      case (?entry) {
        if (not Principal.equal(entry.member, caller)) { return #err(#notAuthorized) };
        switch (writeError(caller, entry.nation)) {
          case (?e) { return #err(e) };
          case null {};
        };
        switch (entry.provenance) {
          case (#aiSuggested) {
            let id = counters.nextExpertiseCorrectionId;
            counters.nextExpertiseCorrectionId += 1;
            expertiseCorrections.add(
              id,
              ExpertiseLib.newCorrection(id, entry.nation, caller, entry.labelText, kind, note, caller, Time.now()),
            );
            expertiseEntries.remove(entryId);
            #ok(id);
          };
          case (_) { #err(#invalidStatus) };
        };
      };
    };
  };

  // The caller's own correction records in a Nation.
  public query ({ caller }) func listMyCorrections(
    nation : Collective.NationId,
  ) : async [Collective.ExpertiseCorrection] {
    expertiseCorrections.values().toArray().filter(func(c) =
      c.nation == nation and Principal.equal(c.member, caller)
    );
  };

  // ---------------------------------------------------------------------
  // Availability
  // ---------------------------------------------------------------------

  // Save an availability record for the caller.
  public shared ({ caller }) func saveAvailability(
    nation : Collective.NationId,
    availabilityLabel : Text,
    hoursPerWeek : ?Nat,
  ) : async Collective.SaveAvailabilityResult {
    switch (writeError(caller, nation)) {
      case (?e) { return #err(e) };
      case null {};
    };
    if (availabilityLabel.size() == 0) { return #err(#missingLabel) };
    let id = counters.nextMemberAvailabilityId;
    counters.nextMemberAvailabilityId += 1;
    memberAvailabilities.add(
      id,
      ExpertiseLib.newAvailability(id, nation, caller, availabilityLabel, hoursPerWeek, Time.now()),
    );
    #ok(id);
  };

  // The availability records of one member in a Nation.
  public query ({ caller }) func listMemberAvailability(
    nation : Collective.NationId,
    member : Principal,
  ) : async [Collective.MemberAvailability] {
    if (not canReadNation(caller, nation)) { return [] };
    CollectiveLib.availabilityForMember(memberAvailabilities.values().toArray(), nation, member);
  };

  // Remove one of the caller's own availability records. Returns null on
  // success, or the error to surface.
  public shared ({ caller }) func removeAvailability(
    id : Collective.MemberAvailabilityId,
  ) : async ?Collective.CollectiveError {
    switch (memberAvailabilities.get(id)) {
      case (null) { ?#missingLabel };
      case (?record) {
        if (not Principal.equal(record.member, caller)) { return ?#notAuthorized };
        switch (writeError(caller, record.nation)) {
          case (?e) { return ?e };
          case null {};
        };
        memberAvailabilities.remove(id);
        null;
      };
    };
  };

  // ---------------------------------------------------------------------
  // Affiliations
  // ---------------------------------------------------------------------

  // Save an affiliation record for the caller.
  public shared ({ caller }) func saveAffiliation(
    nation : Collective.NationId,
    organizationName : Text,
    roleLabel : Text,
  ) : async Collective.SaveAffiliationResult {
    switch (writeError(caller, nation)) {
      case (?e) { return #err(e) };
      case null {};
    };
    if (organizationName.size() == 0) { return #err(#missingLabel) };
    let id = counters.nextMemberAffiliationId;
    counters.nextMemberAffiliationId += 1;
    memberAffiliations.add(
      id,
      ExpertiseLib.newAffiliation(id, nation, caller, organizationName, roleLabel, Time.now()),
    );
    #ok(id);
  };

  // The affiliation records of one member in a Nation.
  public query ({ caller }) func listMemberAffiliations(
    nation : Collective.NationId,
    member : Principal,
  ) : async [Collective.MemberAffiliation] {
    if (not canReadNation(caller, nation)) { return [] };
    CollectiveLib.affiliationsForMember(memberAffiliations.values().toArray(), nation, member);
  };

  // Remove one of the caller's own affiliation records. Returns null on
  // success, or the error to surface.
  public shared ({ caller }) func removeAffiliation(
    id : Collective.MemberAffiliationId,
  ) : async ?Collective.CollectiveError {
    switch (memberAffiliations.get(id)) {
      case (null) { ?#missingLabel };
      case (?record) {
        if (not Principal.equal(record.member, caller)) { return ?#notAuthorized };
        switch (writeError(caller, record.nation)) {
          case (?e) { return ?e };
          case null {};
        };
        memberAffiliations.remove(id);
        null;
      };
    };
  };

  // ---------------------------------------------------------------------
  // Relationships
  // ---------------------------------------------------------------------

  // Propose a relationship with another member of the same Nation. The
  // relationship is created unconfirmed; it becomes a relationship only once
  // both sides confirm.
  public shared ({ caller }) func proposeRelationship(
    nation : Collective.NationId,
    otherMember : Principal,
    kind : Collective.RelationshipKind,
    contextNote : Text,
  ) : async Collective.SaveRelationshipResult {
    switch (writeError(caller, nation)) {
      case (?e) { return #err(e) };
      case null {};
    };
    if (Principal.equal(caller, otherMember)) { return #err(#invalidRecipient) };
    if (not isMemberOfNationExpertise(otherMember, nation)) { return #err(#invalidRecipient) };
    // Reject a duplicate pending or confirmed relationship of the same kind
    // between the same two members.
    let duplicate = relationships.values().any(func(r) =
      r.nation == nation
      and r.kind == kind
      and (
        (Principal.equal(r.memberA, caller) and Principal.equal(r.memberB, otherMember))
        or (Principal.equal(r.memberA, otherMember) and Principal.equal(r.memberB, caller))
      )
    );
    if (duplicate) { return #err(#duplicateEntry) };
    let id = counters.nextRelationshipId;
    counters.nextRelationshipId += 1;
    relationships.add(
      id,
      ExpertiseLib.newRelationship(id, nation, caller, otherMember, kind, contextNote, Time.now()),
    );
    #ok(id);
  };

  // Confirm a relationship. Only a party may confirm, and only once. Returns
  // null on success, or the error to surface.
  public shared ({ caller }) func confirmRelationship(
    relationshipId : Collective.RelationshipId,
  ) : async ?Collective.CollectiveError {
    switch (relationships.get(relationshipId)) {
      case (null) { ?#unknownRelationship };
      case (?rel) {
        switch (writeError(caller, rel.nation)) {
          case (?e) { return ?e };
          case null {};
        };
        switch (ExpertiseLib.confirm(rel, caller)) {
          case (#ok(updated)) {
            relationships.add(relationshipId, updated);
            null;
          };
          case (#err(e)) { ?e };
        };
      };
    };
  };

  // Edit a relationship's kind and context note. Either side may edit.
  // Returns null on success, or the error to surface.
  public shared ({ caller }) func editRelationship(
    relationshipId : Collective.RelationshipId,
    kind : Collective.RelationshipKind,
    contextNote : Text,
  ) : async ?Collective.CollectiveError {
    switch (relationships.get(relationshipId)) {
      case (null) { ?#unknownRelationship };
      case (?rel) {
        switch (writeError(caller, rel.nation)) {
          case (?e) { return ?e };
          case null {};
        };
        switch (ExpertiseLib.edit(rel, caller, kind, contextNote)) {
          case (#ok(updated)) {
            relationships.add(relationshipId, updated);
            null;
          };
          case (#err(e)) { ?e };
        };
      };
    };
  };

  // Remove a relationship. Either side may remove it. Returns null on
  // success, or the error to surface.
  public shared ({ caller }) func removeRelationship(
    relationshipId : Collective.RelationshipId,
  ) : async ?Collective.CollectiveError {
    switch (relationships.get(relationshipId)) {
      case (null) { ?#unknownRelationship };
      case (?rel) {
        switch (writeError(caller, rel.nation)) {
          case (?e) { return ?e };
          case null {};
        };
        if (not CollectiveLib.isParty(rel, caller)) { return ?#notParticipant };
        relationships.remove(relationshipId);
        null;
      };
    };
  };

  // The relationships the caller is a party to in a Nation.
  public query ({ caller }) func listMyRelationships(
    nation : Collective.NationId,
  ) : async [Collective.Relationship] {
    if (not canReadNation(caller, nation)) { return [] };
    CollectiveLib.relationshipsForMember(relationships.values().toArray(), nation, caller);
  };

  // The mutually confirmed relationships of one member in a Nation. A
  // Nation's members may read them.
  public query ({ caller }) func listMemberRelationships(
    nation : Collective.NationId,
    member : Principal,
  ) : async [Collective.Relationship] {
    if (not canReadNation(caller, nation)) { return [] };
    CollectiveLib.relationshipsForMember(relationships.values().toArray(), nation, member)
      .filter(func(r) = CollectiveLib.isMutuallyConfirmed(r));
  };
};
