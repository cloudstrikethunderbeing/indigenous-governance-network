import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Nat "mo:core/Nat";
import Text "mo:core/Text";
import Char "mo:core/Char";
import List "mo:core/List";
import Common "../types/common";

// ---------------------------------------------------------------------
// SOV — private People records and invitation associations.
//
// Every record belongs to exactly one signed-in owner (the outer map key) and
// is never visible to anyone else. Kin only suggests a record; the owner
// confirms it. An invitation can reference one of the owner's records; after
// the invitee accepts with their own signed-in account, the owner confirms
// once that this account belongs to this record. A matching name only yields
// a possible match: nothing is merged automatically, and a link shares no
// memory, records or permissions and grants no governance authority.
// ---------------------------------------------------------------------

module {
  public type Timestamp = Common.Timestamp;
  public type PersonId = Nat;
  public type PeopleSuggestionId = Nat;

  // The layer a person sits in for this owner. Only an explicit confirmation
  // from the signed-in owner moves a record between layers.
  public type PersonStatus = {
    #mentioned;
    #selfIdentifiedUser;
    #confirmedConnection;
    #invited;
    #organizationMember;
  };

  public type InvitationKind = {
    // Sovereign.MembershipInvitation, keyed by its id.
    #membership;
    // Sovereign.FoundingInvitationLink, keyed by its id.
    #founding;
    // Sovereign.GeneralInvitationLink, keyed by its Nation id.
    #general;
  };

  public type InvitationRef = {
    kind : InvitationKind;
    id : Nat;
  };

  public type PersonRecord = {
    id : PersonId;
    name : Text;
    context : Text;
    notes : Text;
    linkedObjectives : [Text];
    status : PersonStatus;
    // Set only by confirmInvitationPrincipalLink.
    linkedPrincipal : ?Principal;
    linkedInvitation : ?InvitationRef;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  // Owner-editable fields. `status` null keeps the current status; the
  // backend never accepts #confirmedConnection here (only via confirmation).
  public type PersonInput = {
    name : Text;
    context : Text;
    notes : Text;
    linkedObjectives : [Text];
    status : ?PersonStatus;
  };

  public type SuggestionSurface = { #voice; #typed };

  // A Kin-suggested People record awaiting the owner's confirmation.
  public type PeopleSuggestion = {
    id : PeopleSuggestionId;
    name : Text;
    context : Text;
    reason : Text;
    surface : SuggestionSurface;
    conversationId : ?Nat;
    // An existing record this suggestion would update, when Kin found one.
    existingPersonId : ?PersonId;
    createdAt : Timestamp;
  };

  public type InvitationLinkState = {
    // Linked by the owner; the invitee has not accepted yet.
    #awaitingAcceptance;
    // Accepted by a signed-in account; awaiting the owner's one-time
    // confirmation.
    #awaitingConfirmation;
    #confirmed;
    #rejected;
  };

  // One invitation-to-person association, keyed by invitationKey(ref).
  public type InvitationPersonLink = {
    personId : PersonId;
    invitation : InvitationRef;
    state : InvitationLinkState;
    // The account that accepted the invitation, when known.
    acceptedBy : ?Principal;
    linkedAt : Timestamp;
    updatedAt : Timestamp;
  };

  public type InvitationMatchKind = {
    // The linked invitation was accepted; confirm the account once.
    #acceptedInvitation;
    // Only a name matches; never merged without confirmation.
    #possibleNameMatch;
  };

  public type InvitationMatch = {
    personId : PersonId;
    personName : Text;
    invitation : InvitationRef;
    acceptedBy : ?Principal;
    matchKind : InvitationMatchKind;
    detectedAt : Timestamp;
  };

  // Stable state shapes.
  public type PeopleStore = Map.Map<Principal, Map.Map<PersonId, PersonRecord>>;
  public type PeopleSuggestionStore = Map.Map<Principal, Map.Map<PeopleSuggestionId, PeopleSuggestion>>;
  public type InvitationLinkStore = Map.Map<Principal, Map.Map<Text, InvitationPersonLink>>;
  public type PeopleState = {
    var nextPersonId : Nat;
    var nextPeopleSuggestionId : Nat;
  };

  // Results.
  public type PersonResult = {
    #success : PersonRecord;
    #permissionDenied : { message : Text };
    #notFound : { message : Text };
    #needsClarification : { message : Text };
  };

  public type PeopleListResult = {
    #success : [PersonRecord];
    #permissionDenied : { message : Text };
  };

  public type PeopleSuggestionListResult = {
    #success : [PeopleSuggestion];
    #permissionDenied : { message : Text };
  };

  public type InvitationMatchListResult = {
    #success : [InvitationMatch];
    #permissionDenied : { message : Text };
  };

  public type PeopleActionResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #notFound : { message : Text };
    #needsClarification : { message : Text };
  };

  // Limits.
  public let maxNameChars = 120;
  public let maxContextChars = 1000;
  public let maxNotesChars = 4000;
  public let maxObjectives = 20;
  public let maxObjectiveChars = 200;
  public let maxRecordsPerOwner = 1000;
  public let maxSuggestionsPerOwner = 50;
  let maxRecallResults = 10;

  let stopWords : [Text] = [
    "about", "after", "again", "their", "there", "these", "those", "which",
    "would", "could", "should", "where", "while", "think", "really", "today",
    "something", "someone", "people", "person",
  ];

  // The stable map key of an invitation reference, e.g. "membership:12".
  public func invitationKey(ref : InvitationRef) : Text {
    let prefix = switch (ref.kind) {
      case (#membership) { "membership" };
      case (#founding) { "founding" };
      case (#general) { "general" };
    };
    prefix # ":" # ref.id.toText();
  };

  public func trimText(t : Text) : Text {
    t.trim(#predicate(func c = c.isWhitespace()));
  };

  // Case- and whitespace-insensitive name used for matching.
  public func normalizeName(name : Text) : Text {
    trimText(name).toLower();
  };

  // Cut a text to at most `max` characters.
  public func clip(t : Text, max : Nat) : Text {
    if (t.size() <= max) return t;
    var out = "";
    var i = 0;
    for (c in t.chars()) {
      if (i >= max) break;
      out #= c.toText();
      i += 1;
    };
    out;
  };

  // A validation message for an owner-provided input, or null when valid.
  public func validateInput(input : PersonInput) : ?Text {
    let name = trimText(input.name);
    if (name == "") return ?"A name is required.";
    if (name.size() > maxNameChars) return ?("A name can be at most " # maxNameChars.toText() # " characters.");
    if (input.context.size() > maxContextChars) return ?("Context can be at most " # maxContextChars.toText() # " characters.");
    if (input.notes.size() > maxNotesChars) return ?("Notes can be at most " # maxNotesChars.toText() # " characters.");
    if (input.linkedObjectives.size() > maxObjectives) return ?("At most " # maxObjectives.toText() # " linked objectives are allowed.");
    for (objective in input.linkedObjectives.values()) {
      if (trimText(objective) == "") return ?"Linked objectives cannot be empty.";
      if (objective.size() > maxObjectiveChars) return ?("Each linked objective can be at most " # maxObjectiveChars.toText() # " characters.");
    };
    switch (input.status) {
      case (?#confirmedConnection) { ?"A confirmed connection is set only by confirming an accepted invitation." };
      case (?#organizationMember) { ?"Organization membership is set only by confirming an accepted invitation." };
      case (_) { null };
    };
  };

  // The owner's records, newest first.
  public func peopleForOwner(store : PeopleStore, owner : Principal) : [PersonRecord] {
    switch (store.get(owner)) {
      case null { [] };
      case (?records) {
        let out = List.empty<PersonRecord>();
        for ((_, record) in records.reverseEntries()) { out.add(record) };
        out.toArray();
      };
    };
  };

  func words(text : Text, minChars : Nat) : [Text] {
    let out = List.empty<Text>();
    for (w in text.toLower().tokens(#predicate(func c = not (c.isAlphabetic() or c.isDigit())))) {
      if (w.size() >= minChars and not stopWords.contains(w)) { out.add(w) };
    };
    out.toArray();
  };

  // The owner's records whose name or context matches a query, for recall
  // from voice and typing. Name matches come first.
  public func recallPeople(store : PeopleStore, owner : Principal, text : Text) : [PersonRecord] {
    let lowered = text.toLower();
    let queryWords = words(lowered, 3);
    let nameHits = List.empty<PersonRecord>();
    let keywordHits = List.empty<PersonRecord>();
    for (record in peopleForOwner(store, owner).values()) {
      let name = normalizeName(record.name);
      var nameMatch = name != "" and lowered.contains(#text name);
      if (not nameMatch) {
        for (part in words(name, 3).values()) {
          if (queryWords.contains(part)) { nameMatch := true };
        };
      };
      if (nameMatch) {
        nameHits.add(record);
      } else {
        let haystack = (record.context # " " # record.notes # " " # record.linkedObjectives.values().join(" ")).toLower();
        var keywordMatch = false;
        for (w in queryWords.values()) {
          if (w.size() >= 5 and haystack.contains(#text w)) { keywordMatch := true };
        };
        if (keywordMatch) { keywordHits.add(record) };
      };
    };
    let out = List.empty<PersonRecord>();
    for (record in nameHits.values()) {
      if (out.size() < maxRecallResults) { out.add(record) };
    };
    for (record in keywordHits.values()) {
      if (out.size() < maxRecallResults) { out.add(record) };
    };
    out.toArray();
  };

  // Record a Kin suggestion for the owner. Callers must check the
  // relationship-memory decision first. A pending suggestion with the same
  // name is refreshed instead of duplicated.
  public func addSuggestion(
    suggestions : PeopleSuggestionStore,
    state : PeopleState,
    owner : Principal,
    name : Text,
    context : Text,
    reason : Text,
    surface : SuggestionSurface,
    conversationId : ?Nat,
    existingPersonId : ?PersonId,
    now : Timestamp,
  ) : PeopleSuggestion {
    let ownerSuggestions = switch (suggestions.get(owner)) {
      case (?m) { m };
      case null {
        let m = Map.empty<PeopleSuggestionId, PeopleSuggestion>();
        suggestions.add(owner, m);
        m;
      };
    };
    let cleanName = clip(trimText(name), maxNameChars);
    let cleanContext = clip(trimText(context), maxContextChars);
    let cleanReason = clip(trimText(reason), maxContextChars);
    let key = normalizeName(cleanName);

    var existing : ?PeopleSuggestion = null;
    for (s in ownerSuggestions.values()) {
      if (existing == null and normalizeName(s.name) == key) { existing := ?s };
    };
    switch (existing) {
      case (?s) {
        let refreshed : PeopleSuggestion = {
          s with
          context = if (cleanContext == "") s.context else cleanContext;
          reason = if (cleanReason == "") s.reason else cleanReason;
          surface;
          conversationId = if (conversationId == null) s.conversationId else conversationId;
          existingPersonId = if (existingPersonId == null) s.existingPersonId else existingPersonId;
        };
        ownerSuggestions.add(s.id, refreshed);
        refreshed;
      };
      case null {
        if (ownerSuggestions.size() >= maxSuggestionsPerOwner) {
          switch (ownerSuggestions.minEntry()) {
            case (?(oldest, _)) { ownerSuggestions.remove(oldest) };
            case null {};
          };
        };
        let id = state.nextPeopleSuggestionId;
        state.nextPeopleSuggestionId += 1;
        let suggestion : PeopleSuggestion = {
          id;
          name = cleanName;
          context = cleanContext;
          reason = cleanReason;
          surface;
          conversationId;
          existingPersonId;
          createdAt = now;
        };
        ownerSuggestions.add(id, suggestion);
        suggestion;
      };
    };
  };

  // Remove every People record, suggestion and invitation link of the owner.
  // Returns the number of People records removed.
  public func clearOwner(
    store : PeopleStore,
    suggestions : PeopleSuggestionStore,
    links : InvitationLinkStore,
    owner : Principal,
  ) : Nat {
    let removed = switch (store.get(owner)) {
      case (?records) { records.size() };
      case null { 0 };
    };
    store.remove(owner);
    suggestions.remove(owner);
    links.remove(owner);
    removed;
  };
};
