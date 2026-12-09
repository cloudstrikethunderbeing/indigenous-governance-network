import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Int "mo:core/Int";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Engine "../types/engine";
import Common "../types/common";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Persistent memory domain logic.
//
// Pure, deterministic helpers for the persistent memory layer. The mixin
// owns the stable maps, the counters and the authorization checks; this
// module owns the record shapes and the rules that must never be relaxed.
//
// The guarantees encoded here:
//   * Every entry carries its scope, its kind and its source, and the three
//     sources (verified, user-provided, suggested) are never merged.
//   * A suggested entry never becomes verified without an explicit human
//     confirmation; only a human confirmation promotes it.
//   * Memory never grants authority: an entry can never change a role, a
//     permission or governance state, and a caller may never use memory as
//     an authorization source.
//   * A correction updates an entry in place and is recorded as a
//     correction entry, so the correction history is preserved.
// ---------------------------------------------------------------------

module {
  // The outcome of a memory mutation: the stored entry, or the error to
  // surface.
  public type EntryOutcome = {
    #ok : Engine.MemoryEntry;
    #err : Engine.MemoryResult;
  };

  // Whether a scope is a personal scope. A personal entry belongs to exactly
  // one owner and is never shared.
  public func isPersonal(scope : Engine.MemoryScope) : Bool {
    switch (scope) {
      case (#personal) { true };
      case (_) { false };
    };
  };

  // The scope id an entry must carry: 0 for a personal scope, the
  // organization or Nation id otherwise.
  public func scopeIdFor(scope : Engine.MemoryScope, scopeId : Nat) : Nat {
    if (isPersonal(scope)) { 0 } else { scopeId };
  };

  // Whether a source is a verified source. Only a verified entry is a
  // confirmed fact; a user-provided entry is the user's own claim and a
  // suggested entry is advisory only.
  public func isVerified(source : Engine.MemorySource) : Bool {
    switch (source) {
      case (#verified) { true };
      case (_) { false };
    };
  };

  // Whether a source is a suggestion. A suggestion is advisory only and is
  // never presented as a verified fact.
  public func isSuggested(source : Engine.MemorySource) : Bool {
    switch (source) {
      case (#suggested) { true };
      case (_) { false };
    };
  };

  // Validate a new entry's content and scope. Returns the error to surface,
  // or null when the entry may be stored. A personal entry never carries a
  // non-zero scope id; an organization or Nation entry requires one.
  public func validateNew(
    content : Text,
    scope : Engine.MemoryScope,
    scopeId : Nat,
  ) : ?Engine.MemoryResult {
    if (content.size() == 0) {
      return ?#needsClarification({ message = "A memory entry needs some content to remember." });
    };
    if (not isPersonal(scope) and scopeId == 0) {
      return ?#needsClarification({ message = "An organization or Nation memory needs the organization or Nation it belongs to." });
    };
    null;
  };

  // Build a new memory entry. A new entry is active; its source is exactly
  // the source the caller supplied, never upgraded.
  public func newEntry(
    id : Engine.MemoryEntryId,
    owner : Principal,
    scope : Engine.MemoryScope,
    scopeId : Nat,
    kind : Engine.MemoryKind,
    source : Engine.MemorySource,
    content : Text,
    timestamp : Engine.Timestamp,
  ) : Engine.MemoryEntry {
    {
      id;
      owner;
      scope;
      scopeId = scopeIdFor(scope, scopeId);
      kind;
      source;
      content;
      active = true;
      createdAt = timestamp;
      updatedAt = timestamp;
    };
  };

  // Correct an entry in place: the content is replaced and the update time
  // is stamped. The source is preserved — a correction never silently
  // upgrades a suggestion to a verified fact.
  public func corrected(
    entry : Engine.MemoryEntry,
    content : Text,
    timestamp : Engine.Timestamp,
  ) : Engine.MemoryEntry {
    { entry with content; updatedAt = timestamp };
  };

  // Build the correction record that accompanies an in-place correction. It
  // is stored as its own `#correction` entry so the correction history is
  // preserved and the corrected entry keeps its original source.
  public func newCorrectionRecord(
    id : Engine.MemoryEntryId,
    owner : Principal,
    scope : Engine.MemoryScope,
    scopeId : Nat,
    correctedEntryId : Engine.MemoryEntryId,
    content : Text,
    timestamp : Engine.Timestamp,
  ) : Engine.MemoryEntry {
    {
      id;
      owner;
      scope;
      scopeId = scopeIdFor(scope, scopeId);
      kind = #correction;
      source = #userProvided;
      content = "Corrected memory #" # correctedEntryId.toText() # ": " # content;
      active = true;
      createdAt = timestamp;
      updatedAt = timestamp;
    };
  };

  // Confirm a suggested entry as the user's own. Only a suggested entry may
  // be confirmed, and only by its owner; the result is a user-provided
  // entry, never a verified one — verification needs an authorized source.
  public func confirmSuggestion(
    entry : Engine.MemoryEntry,
    timestamp : Engine.Timestamp,
  ) : EntryOutcome {
    if (not isSuggested(entry.source)) {
      return #err(#failure({ message = "Only a suggested memory can be confirmed." }));
    };
    #ok({ entry with source = #userProvided; updatedAt = timestamp });
  };

  // Whether an entry is readable by a caller given the caller's own
  // ownership and the caller's Nation membership. A personal entry is
  // readable only by its owner. An organization or Nation entry is readable
  // by its owner and by a member of that organization or Nation.
  public func isReadableBy(
    entry : Engine.MemoryEntry,
    caller : Principal,
    isNationMember : Bool,
  ) : Bool {
    if (Principal.equal(entry.owner, caller)) { return true };
    switch (entry.scope) {
      case (#personal) { false };
      case (_) { isNationMember };
    };
  };

  // Whether an entry is writable by a caller. Only the owner may change an
  // entry; a Nation member may read a shared entry but never edit another
  // member's retained context.
  public func isWritableBy(entry : Engine.MemoryEntry, caller : Principal) : Bool {
    Principal.equal(entry.owner, caller);
  };

  // The entries owned by one principal, newest first.
  public func entriesForOwner(
    entries : [Engine.MemoryEntry],
    owner : Principal,
  ) : [Engine.MemoryEntry] {
    entries.filter(func(e) = Principal.equal(e.owner, owner));
  };

  // The active entries owned by one principal, newest first.
  public func activeEntriesForOwner(
    entries : [Engine.MemoryEntry],
    owner : Principal,
  ) : [Engine.MemoryEntry] {
    entries.filter(func(e) = Principal.equal(e.owner, owner) and e.active);
  };

  // The unfinished-work entries owned by one principal, newest first. These
  // are the entries the Sidekick restores conversational context from.
  public func unfinishedWorkForOwner(
    entries : [Engine.MemoryEntry],
    owner : Principal,
  ) : [Engine.MemoryEntry] {
    entries.filter(func(e) =
      Principal.equal(e.owner, owner) and e.active and e.kind == #unfinishedWork
    );
  };

  // The entries owned by one principal in one workflow, newest first. A
  // workflow is identified by the entry's `scopeId` when its kind is
  // `#workflow`, so independent workflows can be resumed separately.
  public func workflowEntriesForOwner(
    entries : [Engine.MemoryEntry],
    owner : Principal,
    workflowId : Nat,
  ) : [Engine.MemoryEntry] {
    entries.filter(func(e) =
      Principal.equal(e.owner, owner) and e.active and e.kind == #workflow and e.scopeId == workflowId
    );
  };

  // Build a portable export payload from the caller's own active entries.
  public func buildExport(
    owner : Principal,
    entries : [Engine.MemoryEntry],
    timestamp : Engine.Timestamp,
  ) : Engine.MemoryExport {
    {
      owner;
      entries = activeEntriesForOwner(entries, owner);
      exportedAt = timestamp;
    };
  };

  // ---------------------------------------------------------------------
  // Living Profile
  //
  // The Living Profile is the persistent, per-Internet-Identity record of
  // what the Sidekick has learned about a person: their profession,
  // interests, expertise, ambitions, preferences, relationships, projects
  // and challenges. It is layered over the existing memory map so no new
  // stable field is introduced: a profile fact is a memory entry whose
  // content carries a stable category tag, and a correction is a
  // `#correction` entry that names the fact it revised.
  //
  // Encoding (internal to this module; the API returns typed views so the
  // frontend never parses it):
  //   * A profile fact's content is "<categoryTag>|<value>".
  //   * A correction's content is "correction|<factId>|<previous>|<next>".
  //   * A conversation summary's content is "summary|<text>".
  // The `kind` field is a coarse bucket used only for filtering; the
  // category tag is authoritative.
  // ---------------------------------------------------------------------

  // The eight Living Profile categories.
  public type LivingProfileCategory = {
    #profession;
    #interest;
    #expertise;
    #ambition;
    #preference;
    #relationship;
    #project;
    #challenge;
    // Identity and background.
    #identity;
    #mission;
    #values;
    #objective;
    #organization;
    // Decisions and commitments.
    #decision;
  };

  // One correction applied to a profile fact, so the full correction history
  // is preserved and inspectable.
  public type LivingProfileCorrection = {
    id : Engine.MemoryEntryId;
    previousValue : Text;
    newValue : Text;
    timestamp : Engine.Timestamp;
  };

  // A Living Profile fact as returned to its owner: the category, the value,
  // its source, its consent flag, its timestamps and its correction history.
  public type LivingProfileFact = {
    id : Engine.MemoryEntryId;
    category : LivingProfileCategory;
    value : Text;
    source : Engine.MemorySource;
    consent : Bool;
    active : Bool;
    createdAt : Engine.Timestamp;
    updatedAt : Engine.Timestamp;
    corrections : [LivingProfileCorrection];
    // Active or replaced; replacement is stored outside the memory map.
    status : Common.ProfileFactStatus;
  };

  // A persisted conversation summary, so a returning person resumes
  // meaningful conversation across devices and sessions.
  public type ConversationSummary = {
    id : Engine.MemoryEntryId;
    summary : Text;
    createdAt : Engine.Timestamp;
    updatedAt : Engine.Timestamp;
  };

  // A portable export of one person's Living Profile: every active fact with
  // its correction history, plus their conversation summaries.
  public type LivingProfileExport = {
    owner : Principal;
    facts : [LivingProfileFact];
    summaries : [ConversationSummary];
    exportedAt : Engine.Timestamp;
  };

  // The stable text tag for a category.
  public func categoryTag(category : LivingProfileCategory) : Text {
    switch (category) {
      case (#profession) "profession";
      case (#interest) "interest";
      case (#expertise) "expertise";
      case (#ambition) "ambition";
      case (#preference) "preference";
      case (#relationship) "relationship";
      case (#project) "project";
      case (#challenge) "challenge";
      case (#identity) "identity";
      case (#mission) "mission";
      case (#values) "values";
      case (#objective) "objective";
      case (#organization) "organization";
      case (#decision) "decision";
    };
  };

  // Parse a category from its stable text tag, or null when unknown.
  public func categoryFromTag(tag : Text) : ?LivingProfileCategory {
    switch (tag) {
      case ("profession") ?#profession;
      case ("interest") ?#interest;
      case ("expertise") ?#expertise;
      case ("ambition") ?#ambition;
      case ("preference") ?#preference;
      case ("relationship") ?#relationship;
      case ("project") ?#project;
      case ("challenge") ?#challenge;
      case ("identity") ?#identity;
      case ("mission") ?#mission;
      case ("values") ?#values;
      case ("objective") ?#objective;
      case ("organization") ?#organization;
      case ("decision") ?#decision;
      case (_) null;
    };
  };

  // The coarse memory kind a category is stored under. Only used for
  // filtering; the category tag is authoritative.
  public func kindForCategory(category : LivingProfileCategory) : Engine.MemoryKind {
    switch (category) {
      case (#profession) #expertise;
      case (#interest) #preference;
      case (#expertise) #expertise;
      case (#ambition) #project;
      case (#preference) #preference;
      case (#relationship) #relationship;
      case (#project) #project;
      case (#challenge) #unfinishedWork;
      case (#identity) #preference;
      case (#mission) #project;
      case (#values) #preference;
      case (#objective) #project;
      case (#organization) #relationship;
      case (#decision) #project;
    };
  };

  // Encode a profile fact's content as "<categoryTag>|<value>".
  public func encodeFact(category : LivingProfileCategory, value : Text) : Text {
    categoryTag(category) # "|" # value;
  };

  // Decode a profile fact's content into its category and value, or null when
  // the content is not a profile fact.
  public func decodeFact(content : Text) : ?(LivingProfileCategory, Text) {
    let parts = content.split(#text "|").toArray();
    if (parts.size() < 2) { return null };
    switch (categoryFromTag(parts[0])) {
      case (null) { null };
      case (?category) {
        let value = parts.sliceToArray(1, parts.size().toInt()).values().join("|");
        ?(category, value);
      };
    };
  };

  // Encode a correction record's content.
  public func encodeCorrection(factId : Engine.MemoryEntryId, previous : Text, next : Text) : Text {
    "correction|" # factId.toText() # "|" # previous # "|" # next;
  };

  // Decode a correction record's content into the fact id it revised, the
  // previous value and the new value, or null when it is not a correction.
  public func decodeCorrection(content : Text) : ?(Engine.MemoryEntryId, Text, Text) {
    let parts = content.split(#text "|").toArray();
    if (parts.size() < 4 or parts[0] != "correction") { return null };
    switch (parts[1].toNat()) {
      case (null) { null };
      case (?factId) {
        let previous = parts[2];
        let next = parts.sliceToArray(3, parts.size().toInt()).values().join("|");
        ?(factId, previous, next);
      };
    };
  };

  // Encode a conversation summary's content.
  public func encodeSummary(text : Text) : Text {
    "summary|" # text;
  };

  // Decode a conversation summary's content, or null when it is not a summary.
  public func decodeSummary(content : Text) : ?Text {
    if (not content.startsWith(#text "summary|")) { return null };
    ?content.trimStart(#text "summary|");
  };

  // Whether an entry is a profile fact (a decodable category-tagged entry).
  public func isProfileFact(entry : Engine.MemoryEntry) : Bool {
    switch (decodeFact(entry.content)) {
      case (?_) { true };
      case null { false };
    };
  };

  // Whether an entry is a conversation summary.
  public func isSummary(entry : Engine.MemoryEntry) : Bool {
    switch (decodeSummary(entry.content)) {
      case (?_) { true };
      case null { false };
    };
  };

  // The correction records owned by one principal that revised one fact,
  // oldest first.
  public func correctionsFor(
    entries : [Engine.MemoryEntry],
    owner : Principal,
    factId : Engine.MemoryEntryId,
  ) : [LivingProfileCorrection] {
    let found = entries.filter(func(e) =
      Principal.equal(e.owner, owner) and e.kind == #correction and (
        switch (decodeCorrection(e.content)) {
          case (?(target, _, _)) { target == factId };
          case null { false };
        }
      )
    );
    let sorted = found.sort(func(a, b) = Int.compare(a.createdAt, b.createdAt));
    sorted.map(func(e) = switch (decodeCorrection(e.content)) {
      case (?(_, previous, next)) {
        { id = e.id; previousValue = previous; newValue = next; timestamp = e.createdAt };
      };
      case null {
        { id = e.id; previousValue = ""; newValue = ""; timestamp = e.createdAt };
      };
    });
  };

  // The stored status of a fact; a fact with no stored status is active.
  public func statusOf(
    statuses : Map.Map<Engine.MemoryEntryId, Common.ProfileFactStatus>,
    factId : Engine.MemoryEntryId,
  ) : Common.ProfileFactStatus {
    statuses.get(factId) ?? #active;
  };

  // Whether a status marks a fact as current (not replaced).
  public func isCurrentStatus(status : Common.ProfileFactStatus) : Bool {
    switch (status) {
      case (#active) { true };
      case (#replaced(_)) { false };
    };
  };

  // Build the typed view of one profile fact, including its correction
  // history and its status.
  public func toProfileFact(
    entry : Engine.MemoryEntry,
    entries : [Engine.MemoryEntry],
    status : Common.ProfileFactStatus,
  ) : ?LivingProfileFact {
    switch (decodeFact(entry.content)) {
      case (null) { null };
      case (?(category, value)) {
        ?{
          id = entry.id;
          category;
          value;
          source = entry.source;
          consent = true;
          active = entry.active;
          createdAt = entry.createdAt;
          updatedAt = entry.updatedAt;
          corrections = correctionsFor(entries, entry.owner, entry.id);
          status;
        };
      };
    };
  };

  // Every profile fact the owner has, including replaced ones, newest first,
  // each with its correction history and status.
  // Living Profile ids at or above this base name a conversationally learned
  // fact (id = base + profile fact id) rather than a memory entry, so both
  // stores share one id space in the Living Profile API.
  public let learnedFactIdBase : Nat = 1_000_000_000_000;

  // Whether a memory entry is the caller's retention-off sentinel.
  public func isRetentionSentinel(entry : Engine.MemoryEntry) : Bool {
    entry.kind == #preference and entry.content == "retention:off";
  };

  public func profileFactHistoryForOwner(
    entries : [Engine.MemoryEntry],
    owner : Principal,
    statuses : Map.Map<Engine.MemoryEntryId, Common.ProfileFactStatus>,
  ) : [LivingProfileFact] {
    let facts = entries.filter(func(e) =
      Principal.equal(e.owner, owner) and isProfileFact(e)
    );
    let sorted = facts.sort(func(a, b) = Int.compare(b.updatedAt, a.updatedAt));
    let views = sorted.map(func(e) = toProfileFact(e, entries, statusOf(statuses, e.id)));
    views.filterMap(func(v) = v);
  };

  // The owner's current profile facts (active and not replaced), newest
  // first, with correction history.
  public func profileFactsForOwner(
    entries : [Engine.MemoryEntry],
    owner : Principal,
    statuses : Map.Map<Engine.MemoryEntryId, Common.ProfileFactStatus>,
  ) : [LivingProfileFact] {
    profileFactHistoryForOwner(entries, owner, statuses).filter(func(f) =
      f.active and isCurrentStatus(f.status)
    );
  };

  // The owner's current profile facts of one category, newest first.
  public func profileFactsByCategory(
    entries : [Engine.MemoryEntry],
    owner : Principal,
    category : LivingProfileCategory,
    statuses : Map.Map<Engine.MemoryEntryId, Common.ProfileFactStatus>,
  ) : [LivingProfileFact] {
    profileFactsForOwner(entries, owner, statuses).filter(func(f) = f.category == category);
  };

  // The caller's own conversation summaries, newest first.
  public func summariesForOwner(
    entries : [Engine.MemoryEntry],
    owner : Principal,
  ) : [ConversationSummary] {
    let found = entries.filter(func(e) =
      Principal.equal(e.owner, owner) and e.active and isSummary(e)
    );
    let sorted = found.sort(func(a, b) = Int.compare(b.updatedAt, a.updatedAt));
    sorted.map(func(e) = {
      id = e.id;
      summary = switch (decodeSummary(e.content)) {
        case (?s) { s };
        case null { "" };
      };
      createdAt = e.createdAt;
      updatedAt = e.updatedAt;
    });
  };
};
