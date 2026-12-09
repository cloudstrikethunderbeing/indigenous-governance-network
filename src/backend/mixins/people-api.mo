// SOV — private People records and invitation associations, public API.
//
// Every method derives the owner from the caller and reads or writes only
// that owner's records; anonymous callers are refused. Linking an invitation
// to a record, or confirming that an accepting account belongs to a record,
// shares no memory, records or permissions and grants no governance
// authority. Same-name matches are only offered as possible matches.
//
// Acceptance is detected at read time from the invitation records the
// governance layer already keeps (acceptedBy), so the governance accept paths
// are unchanged.
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Nat "mo:core/Nat";
import Text "mo:core/Text";
import List "mo:core/List";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Sovereign "../types/sovereign";
import ConversationTypes "../types/conversation";
import People "../domains/people";

mixin (
  _accessControlState : AccessControl.AccessControlState,
  people : People.PeopleStore,
  peopleSuggestions : People.PeopleSuggestionStore,
  peopleInvitationLinks : People.InvitationLinkStore,
  peopleState : People.PeopleState,
  _relationshipMemoryConsent : ConversationTypes.RelationshipMemoryConsent,
  membershipInvitations : Map.Map<Sovereign.MembershipInvitationId, Sovereign.MembershipInvitation>,
  foundingInvitationLinks : Map.Map<Nat, Sovereign.FoundingInvitationLink>,
  generalInvitationLinks : Map.Map<Nat, Sovereign.GeneralInvitationLink>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
) {
  func signInMessage() : { message : Text } {
    { message = "Sign in to use your private People records." };
  };

  func ownerRecords(owner : Principal) : Map.Map<People.PersonId, People.PersonRecord> {
    switch (people.get(owner)) {
      case (?m) { m };
      case null {
        let m = Map.empty<People.PersonId, People.PersonRecord>();
        people.add(owner, m);
        m;
      };
    };
  };

  func ownerLinks(owner : Principal) : Map.Map<Text, People.InvitationPersonLink> {
    switch (peopleInvitationLinks.get(owner)) {
      case (?m) { m };
      case null {
        let m = Map.empty<Text, People.InvitationPersonLink>();
        peopleInvitationLinks.add(owner, m);
        m;
      };
    };
  };

  func findPerson(owner : Principal, personId : People.PersonId) : ?People.PersonRecord {
    switch (people.get(owner)) {
      case (?m) { m.get(personId) };
      case null { null };
    };
  };

  func cleanInput(input : People.PersonInput) : People.PersonInput {
    {
      input with
      name = People.trimText(input.name);
      context = People.trimText(input.context);
      notes = People.trimText(input.notes);
      linkedObjectives = input.linkedObjectives.map(func o = People.trimText(o));
    };
  };

  // A status the owner sets by hand that is not account-backed clears any
  // previously confirmed account.
  func manualLinkedPrincipal(status : People.PersonStatus, current : ?Principal) : ?Principal {
    switch (status) {
      case (#mentioned or #selfIdentifiedUser) { null };
      case (_) { current };
    };
  };

  // The account that issued the referenced invitation, when it exists.
  func invitationIssuer(ref : People.InvitationRef) : ?Principal {
    switch (ref.kind) {
      case (#membership) {
        switch (membershipInvitations.get(ref.id)) { case (?i) { ?i.issuedBy }; case null { null } };
      };
      case (#founding) {
        switch (foundingInvitationLinks.get(ref.id)) { case (?l) { ?l.createdBy }; case null { null } };
      };
      case (#general) {
        switch (generalInvitationLinks.get(ref.id)) { case (?l) { ?l.createdBy }; case null { null } };
      };
    };
  };

  // True when the invitation can no longer be accepted and was never accepted.
  func invitationUnusable(ref : People.InvitationRef) : Bool {
    switch (ref.kind) {
      case (#membership) {
        switch (membershipInvitations.get(ref.id)) {
          case (?i) { not i.active and i.acceptedBy == null };
          case null { true };
        };
      };
      case (#founding) {
        switch (foundingInvitationLinks.get(ref.id)) {
          case (?l) { l.status == #revoked or (l.status == #expired and l.acceptedBy == null) };
          case null { true };
        };
      };
      case (#general) {
        switch (generalInvitationLinks.get(ref.id)) {
          case (?l) { l.status == #revoked or l.status == #expired };
          case null { true };
        };
      };
    };
  };

  // The account bound to a single-use invitation once it was accepted.
  // A reusable general link has no single acceptor.
  func invitationAcceptor(ref : People.InvitationRef) : ?Principal {
    switch (ref.kind) {
      case (#membership) {
        switch (membershipInvitations.get(ref.id)) { case (?i) { i.acceptedBy }; case null { null } };
      };
      case (#founding) {
        switch (foundingInvitationLinks.get(ref.id)) { case (?l) { l.acceptedBy }; case null { null } };
      };
      case (#general) { null };
    };
  };

  // Members who joined the general link's Nation after the link was made and
  // whose display name matches the record name. Possible matches only.
  func nameCandidates(ref : People.InvitationRef, personName : Text, owner : Principal, since : People.Timestamp) : [Principal] {
    let out = List.empty<Principal>();
    switch (ref.kind) {
      case (#general) {
        switch (generalInvitationLinks.get(ref.id)) {
          case (?link) {
            let wanted = People.normalizeName(personName);
            for (m in nationMembers.values()) {
              if (
                m.nation == link.nation and m.member != owner and m.timestamp >= since and People.normalizeName(m.displayName) == wanted and not out.contains(m.member)
              ) {
                out.add(m.member);
              };
            };
          };
          case null {};
        };
      };
      case (_) {};
    };
    out.toArray();
  };

  func isOpen(state : People.InvitationLinkState) : Bool {
    state == #awaitingAcceptance or state == #awaitingConfirmation;
  };

  // Remove the owner's open link for `ref`, if any, and revert the record
  // that referenced it.
  func detachOpenLink(owner : Principal, ref : People.InvitationRef, now : People.Timestamp) {
    let links = ownerLinks(owner);
    let key = People.invitationKey(ref);
    switch (links.get(key)) {
      case (?link) {
        if (isOpen(link.state)) {
          links.remove(key);
          let records = ownerRecords(owner);
          switch (records.get(link.personId)) {
            case (?p) {
              if (p.linkedInvitation == ?ref) {
                records.add(
                  p.id,
                  {
                    p with
                    linkedInvitation = null;
                    status = if (p.status == #invited) #mentioned else p.status;
                    updatedAt = now;
                  },
                );
              };
            };
            case null {};
          };
        };
      };
      case null {};
    };
  };

  public query ({ caller }) func listMyPeople() : async People.PeopleListResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    #success(People.peopleForOwner(people, caller));
  };

  public query ({ caller }) func getMyPerson(personId : People.PersonId) : async People.PersonResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    switch (findPerson(caller, personId)) {
      case (?p) { #success(p) };
      case null { #notFound({ message = "That person is not in your People records." }) };
    };
  };

  public shared ({ caller }) func addMyPerson(input : People.PersonInput) : async People.PersonResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    switch (People.validateInput(input)) {
      case (?message) { return #needsClarification({ message }) };
      case null {};
    };
    let records = ownerRecords(caller);
    if (records.size() >= People.maxRecordsPerOwner) {
      return #needsClarification({ message = "You have reached the limit of " # People.maxRecordsPerOwner.toText() # " People records." });
    };
    let clean = cleanInput(input);
    let now = Time.now();
    let id = peopleState.nextPersonId;
    peopleState.nextPersonId += 1;
    let record : People.PersonRecord = {
      id;
      name = clean.name;
      context = clean.context;
      notes = clean.notes;
      linkedObjectives = clean.linkedObjectives;
      status = clean.status ?? #mentioned;
      linkedPrincipal = null;
      linkedInvitation = null;
      createdAt = now;
      updatedAt = now;
    };
    records.add(id, record);
    #success(record);
  };

  public shared ({ caller }) func updateMyPerson(personId : People.PersonId, input : People.PersonInput) : async People.PersonResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    let ?existing = findPerson(caller, personId) else return #notFound({ message = "That person is not in your People records." });
    switch (People.validateInput(input)) {
      case (?message) { return #needsClarification({ message }) };
      case null {};
    };
    let clean = cleanInput(input);
    let status = clean.status ?? existing.status;
    let updated : People.PersonRecord = {
      existing with
      name = clean.name;
      context = clean.context;
      notes = clean.notes;
      linkedObjectives = clean.linkedObjectives;
      status;
      linkedPrincipal = if (clean.status == null) existing.linkedPrincipal else manualLinkedPrincipal(status, existing.linkedPrincipal);
      updatedAt = Time.now();
    };
    ownerRecords(caller).add(personId, updated);
    #success(updated);
  };

  public shared ({ caller }) func deleteMyPerson(personId : People.PersonId) : async People.PeopleActionResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    let ?existing = findPerson(caller, personId) else return #notFound({ message = "That person is not in your People records." });
    ownerRecords(caller).remove(personId);

    switch (peopleSuggestions.get(caller)) {
      case (?ownerSuggestions) {
        let stale = List.empty<People.PeopleSuggestionId>();
        for (s in ownerSuggestions.values()) {
          if (s.existingPersonId == ?personId or People.normalizeName(s.name) == People.normalizeName(existing.name)) {
            stale.add(s.id);
          };
        };
        for (id in stale.values()) { ownerSuggestions.remove(id) };
      };
      case null {};
    };

    switch (peopleInvitationLinks.get(caller)) {
      case (?links) {
        let stale = List.empty<Text>();
        for ((key, link) in links.entries()) {
          if (link.personId == personId) { stale.add(key) };
        };
        for (key in stale.values()) { links.remove(key) };
      };
      case null {};
    };
    #success({ message = existing.name # " was removed from your People records." });
  };

  public query ({ caller }) func listMyPeopleSuggestions() : async People.PeopleSuggestionListResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    switch (peopleSuggestions.get(caller)) {
      case null { #success([]) };
      case (?ownerSuggestions) {
        let out = List.empty<People.PeopleSuggestion>();
        for ((_, s) in ownerSuggestions.reverseEntries()) { out.add(s) };
        #success(out.toArray());
      };
    };
  };

  // Confirm a Kin suggestion; `edits` overrides the suggested fields.
  public shared ({ caller }) func confirmPeopleSuggestion(
    suggestionId : People.PeopleSuggestionId,
    edits : ?People.PersonInput,
  ) : async People.PersonResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    let ?ownerSuggestions = peopleSuggestions.get(caller) else return #notFound({ message = "That suggestion is no longer available." });
    let ?suggestion = ownerSuggestions.get(suggestionId) else return #notFound({ message = "That suggestion is no longer available." });
    let records = ownerRecords(caller);
    let now = Time.now();

    let target : ?People.PersonRecord = switch (suggestion.existingPersonId) {
      case (?pid) { records.get(pid) };
      case null { null };
    };

    let record : People.PersonRecord = switch (target, edits) {
      case (?existing, ?input) {
        switch (People.validateInput(input)) {
          case (?message) { return #needsClarification({ message }) };
          case null {};
        };
        let clean = cleanInput(input);
        let status = clean.status ?? existing.status;
        {
          existing with
          name = clean.name;
          context = clean.context;
          notes = clean.notes;
          linkedObjectives = clean.linkedObjectives;
          status;
          linkedPrincipal = if (clean.status == null) existing.linkedPrincipal else manualLinkedPrincipal(status, existing.linkedPrincipal);
          updatedAt = now;
        };
      };
      case (?existing, null) {
        let addition = suggestion.context;
        let context = if (addition == "" or existing.context.contains(#text addition)) existing.context else if (existing.context == "") addition else existing.context # "\n" # addition;
        { existing with context = People.clip(context, People.maxContextChars); updatedAt = now };
      };
      case (null, _) {
        let input : People.PersonInput = edits ?? ({
          name = suggestion.name;
          context = suggestion.context;
          notes = "";
          linkedObjectives = [];
          status = null;
        });
        switch (People.validateInput(input)) {
          case (?message) { return #needsClarification({ message }) };
          case null {};
        };
        if (records.size() >= People.maxRecordsPerOwner) {
          return #needsClarification({ message = "You have reached the limit of " # People.maxRecordsPerOwner.toText() # " People records." });
        };
        let clean = cleanInput(input);
        let id = peopleState.nextPersonId;
        peopleState.nextPersonId += 1;
        {
          id;
          name = clean.name;
          context = clean.context;
          notes = clean.notes;
          linkedObjectives = clean.linkedObjectives;
          status = clean.status ?? #mentioned;
          linkedPrincipal = null;
          linkedInvitation = null;
          createdAt = now;
          updatedAt = now;
        };
      };
    };
    records.add(record.id, record);
    ownerSuggestions.remove(suggestionId);
    #success(record);
  };

  public shared ({ caller }) func dismissPeopleSuggestion(suggestionId : People.PeopleSuggestionId) : async People.PeopleActionResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    let ?ownerSuggestions = peopleSuggestions.get(caller) else return #notFound({ message = "That suggestion is no longer available." });
    if (not ownerSuggestions.containsKey(suggestionId)) return #notFound({ message = "That suggestion is no longer available." });
    ownerSuggestions.remove(suggestionId);
    #success({ message = "Suggestion dismissed." });
  };

  // Reference one of the caller's records from an invitation the caller
  // issued or prepared. Sets the record status to #invited.
  public shared ({ caller }) func linkInvitationToPerson(
    personId : People.PersonId,
    invitation : People.InvitationRef,
  ) : async People.PersonResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    let ?person = findPerson(caller, personId) else return #notFound({ message = "That person is not in your People records." });
    switch (invitationIssuer(invitation)) {
      case null { return #notFound({ message = "That invitation was not found." }) };
      case (?issuer) {
        if (issuer != caller) return #permissionDenied({ message = "You can only link invitations you issued." });
      };
    };
    if (invitationUnusable(invitation)) {
      return #needsClarification({ message = "That invitation was revoked or has expired." });
    };
    let links = ownerLinks(caller);
    let key = People.invitationKey(invitation);
    switch (links.get(key)) {
      case (?link) {
        if (link.state == #confirmed) {
          return #needsClarification({ message = "That invitation is already confirmed for one of your People records." });
        };
      };
      case null {};
    };
    let now = Time.now();
    // Reassigning: release any open link on this invitation and this
    // record's previous open invitation.
    detachOpenLink(caller, invitation, now);
    switch (person.linkedInvitation) {
      case (?previous) { if (previous != invitation) { detachOpenLink(caller, previous, now) } };
      case null {};
    };
    let current = findPerson(caller, personId) ?? person;
    links.add(
      key,
      {
        personId;
        invitation;
        state = #awaitingAcceptance;
        acceptedBy = null;
        linkedAt = now;
        updatedAt = now;
      },
    );
    let updated : People.PersonRecord = {
      current with
      linkedInvitation = ?invitation;
      status = switch (current.status) {
        case (#confirmedConnection or #organizationMember) { current.status };
        case (_) { #invited };
      };
      updatedAt = now;
    };
    ownerRecords(caller).add(personId, updated);
    #success(updated);
  };

  // Accepted linked invitations awaiting the caller's one-time confirmation,
  // plus name-only possible matches.
  public query ({ caller }) func listMyPendingInvitationMatches() : async People.InvitationMatchListResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    let ?links = peopleInvitationLinks.get(caller) else return #success([]);
    let now = Time.now();
    let out = List.empty<People.InvitationMatch>();
    for (link in links.values()) {
      if (isOpen(link.state)) {
        switch (findPerson(caller, link.personId)) {
          case (?person) {
            switch (invitationAcceptor(link.invitation)) {
              case (?acceptor) {
                if (acceptor != caller) {
                  out.add({
                    personId = person.id;
                    personName = person.name;
                    invitation = link.invitation;
                    acceptedBy = ?acceptor;
                    matchKind = #acceptedInvitation;
                    detectedAt = now;
                  });
                };
              };
              case null {
                for (candidate in nameCandidates(link.invitation, person.name, caller, link.linkedAt).values()) {
                  if (person.linkedPrincipal != ?candidate) {
                    out.add({
                      personId = person.id;
                      personName = person.name;
                      invitation = link.invitation;
                      acceptedBy = ?candidate;
                      matchKind = #possibleNameMatch;
                      detectedAt = now;
                    });
                  };
                };
              };
            };
          };
          case null {};
        };
      };
    };
    #success(out.toArray());
  };

  // Confirm the accepting account belongs to this record: sets
  // linkedPrincipal and status (#organizationMember for membership or
  // founding acceptance, otherwise #confirmedConnection). Grants nothing.
  public shared ({ caller }) func confirmInvitationPrincipalLink(
    personId : People.PersonId,
    invitation : People.InvitationRef,
  ) : async People.PersonResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    let ?person = findPerson(caller, personId) else return #notFound({ message = "That person is not in your People records." });
    let links = ownerLinks(caller);
    let key = People.invitationKey(invitation);
    let ?link = links.get(key) else return #notFound({ message = "That invitation is not linked to one of your People records." });
    if (link.personId != personId) return #notFound({ message = "That invitation is linked to a different record." });
    if (link.state == #confirmed) return #needsClarification({ message = "This account link was already confirmed." });
    if (link.state == #rejected) return #needsClarification({ message = "This match was rejected." });

    let accepted : Principal = switch (invitationAcceptor(invitation)) {
      case (?p) { p };
      case null {
        let candidates = nameCandidates(invitation, person.name, caller, link.linkedAt);
        if (candidates.size() == 0) {
          return #needsClarification({ message = "The invitation has not been accepted yet." });
        };
        if (candidates.size() > 1) {
          return #needsClarification({ message = "More than one account matches this name; it cannot be linked safely." });
        };
        candidates[0];
      };
    };
    if (accepted == caller) {
      return #needsClarification({ message = "The invitation was accepted by your own account." });
    };
    let now = Time.now();
    links.add(key, { link with state = #confirmed; acceptedBy = ?accepted; updatedAt = now });
    let updated : People.PersonRecord = {
      person with
      linkedPrincipal = ?accepted;
      linkedInvitation = ?invitation;
      status = switch (invitation.kind) {
        case (#membership or #founding) { #organizationMember };
        case (#general) { #confirmedConnection };
      };
      updatedAt = now;
    };
    ownerRecords(caller).add(personId, updated);
    #success(updated);
  };

  public shared ({ caller }) func rejectInvitationMatch(
    personId : People.PersonId,
    invitation : People.InvitationRef,
  ) : async People.PeopleActionResult {
    if (caller.isAnonymous()) return #permissionDenied(signInMessage());
    let ?links = peopleInvitationLinks.get(caller) else return #notFound({ message = "That invitation is not linked to one of your People records." });
    let key = People.invitationKey(invitation);
    let ?link = links.get(key) else return #notFound({ message = "That invitation is not linked to one of your People records." });
    if (link.personId != personId) return #notFound({ message = "That invitation is linked to a different record." });
    if (link.state == #confirmed) return #needsClarification({ message = "This account link was already confirmed; edit the record to change it." });
    links.add(key, { link with state = #rejected; updatedAt = Time.now() });
    #success({ message = "The match was rejected; nothing was linked." });
  };
};
