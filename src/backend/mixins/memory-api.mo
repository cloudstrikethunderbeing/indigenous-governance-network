import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import Common "../types/common";
import AccessControl "mo:caffeineai-authorization/access-control";
import Sovereign "../types/sovereign";
import Engine "../types/engine";
import Knowledge "../types/knowledge";
import MemoryLib "../domains/memory";
import Intelligence "../types/intelligence";
import Int "mo:core/Int";
import List "mo:core/List";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Persistent memory public API.
//
// The mixin receives the persistent memory stable state, the Nation
// membership/ownership state used to authorize organization and Nation
// scoped reads, and the shared id counters by reference.
//
// Privacy and authority guarantees enforced here, in the backend:
//   * A caller reads and changes only their own personal entries. An
//     organization or Nation entry is readable only by its owner and by a
//     member of that organization or Nation; it is never writable by anyone
//     but its owner.
//   * A different signed-in user never reads or modifies another user's
//     retained context or another Nation's records. A query for another
//     person's or another Nation's context returns permissionDenied with a
//     plain-language explanation rather than partial data.
//   * Every entry carries its scope, its kind and its source, and the three
//     sources (verified, user-provided, suggested) are never merged. A
//     suggested entry never becomes verified without an explicit human
//     confirmation.
//   * Memory never grants authority: an entry can never change a role, a
//     permission or governance state, and the backend refuses any attempt to
//     use memory as an authorization source.
//   * Disabling stops new entries being retained for the caller while
//     existing entries stay readable until they are cleared.
//
// Retention preference is stored inside the existing memory map as a
// per-caller sentinel entry (kind `#preference`, source `#userProvided`,
// content "retention:off"), so no new stable field is required. A caller
// with no sentinel has retention enabled by default.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  memoryEntries : Map.Map<Engine.MemoryEntryId, Engine.MemoryEntry>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  transcripts : Map.Map<Knowledge.TranscriptId, Knowledge.Transcript>,
  knowledgePackets : Map.Map<Knowledge.KnowledgePacketId, Knowledge.KnowledgePacket>,
  knowledgeConsent : Map.Map<Principal, Knowledge.KnowledgeConsent>,
  // Owner-controlled privacy per Living Profile fact id; absent = private.
  profileFactPrivacy : Map.Map<Engine.MemoryEntryId, Common.KnowledgePrivacy>,
  // Replaced Living Profile facts; absent = active.
  livingProfileFactStatus : Map.Map<Engine.MemoryEntryId, Common.ProfileFactStatus>,
  counters : {
    var nextMemoryEntryId : Nat;
  },
  // Conversationally learned profile facts (voice and typing). The Living
  // Profile API merges them with the facts stored in the memory map; their
  // ids are offset by MemoryLib.learnedFactIdBase.
  profileFacts : Map.Map<Intelligence.ProfileFactId, Intelligence.ProfileFact>,
) {
  // ---------------------------------------------------------------------
  // Authorization helpers
  // ---------------------------------------------------------------------

  // Whether the caller holds the user or admin role. Reads the role directly
  // so an uninitialized principal is simply not registered instead of
  // trapping, and endpoints return their typed refusals.
  func isRegisteredMemory(caller : Principal) : Bool {
    switch (accessControlState.userRoles.get(caller)) {
      case (?#admin or ?#user) { true };
      case (_) { false };
    };
  };

  // Whether the caller is the recorded owner of a Nation.
  func isNationOwnerMemory(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };

  // Whether the caller is a member of one specific Nation: recorded in that
  // Nation's own member roster or its recorded owner. Platform administration
  // grants no Nation membership.
  func isMemberOfNationMemory(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (isNationOwnerMemory(caller, nation)) { return true };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // Whether the caller may read an organization or Nation scoped entry: a
  // member of that Nation (its owner or a rostered member).
  func canReadScopedMemory(caller : Principal, scopeId : Nat) : Bool {
    isMemberOfNationMemory(caller, scopeId);
  };

  // The caller's retention sentinel entry, if one exists.
  func retentionSentinel(caller : Principal) : ?Engine.MemoryEntry {
    let retentionOffMarker = "retention:off";
    memoryEntries.values().find(func(e) =
      Principal.equal(e.owner, caller) and e.kind == #preference and e.content == retentionOffMarker
    );
  };

  // Whether retention is enabled for the caller. Enabled by default; a
  // caller with the sentinel has retention disabled.
  func retentionEnabled(caller : Principal) : Bool {
    switch (retentionSentinel(caller)) {
      case (?_) { false };
      case null { true };
    };
  };

  // Refresh an existing knowledge consent record's timestamp, preserving
  // every switch exactly; a caller with no record keeps having none.
  func touchKnowledgeConsent(caller : Principal) {
    switch (knowledgeConsent.get(caller)) {
      case (?c) { knowledgeConsent.add(caller, { c with updatedAt = Time.now() }) };
      case null {};
    };
  };

  // A profile fact with its stored privacy; facts without a stored privacy
  // are private.
  func withPrivacy(f : MemoryLib.LivingProfileFact) : Knowledge.LivingProfileFactView {
    { f with privacy = profileFactPrivacy.get(f.id) ?? #private_ };
  };

  // ---------------------------------------------------------------------
  // Conversationally learned facts in the Living Profile
  // ---------------------------------------------------------------------

  func learnedCategory(k : Intelligence.ProfileFactKind) : MemoryLib.LivingProfileCategory {
    switch (k) {
      case (#profession) #profession;
      case (#interest) #interest;
      case (#goal) #ambition;
      case (#challenge) #challenge;
      case (#expertise) #expertise;
      case (#preference) #preference;
      case (#identity) #identity;
      case (#mission) #mission;
      case (#values) #values;
      case (#objective) #objective;
      case (#organization) #organization;
      case (#decision) #decision;
    };
  };

  func learnedSource(s : Intelligence.ProfileFactSource) : Engine.MemorySource {
    switch (s) {
      case (#suggested) #suggested;
      case (_) #userProvided;
    };
  };

  // The learned fact a Living Profile id names, when it is a learned id.
  func learnedFor(id : Engine.MemoryEntryId) : ?Intelligence.ProfileFact {
    if (id < MemoryLib.learnedFactIdBase) { return null };
    profileFacts.get(Nat.sub(id, MemoryLib.learnedFactIdBase));
  };

  // A learned fact's status in the Living Profile id space; a status set
  // through the Living Profile API wins over the learned record's own.
  func learnedStatus(f : Intelligence.ProfileFact) : Common.ProfileFactStatus {
    switch (livingProfileFactStatus.get(MemoryLib.learnedFactIdBase + f.id)) {
      case (?s) { s };
      case null {
        switch (f.status) {
          case (#active) { #active };
          case (#replaced(r)) {
            #replaced({
              replacedBy = switch (r.replacedBy) { case (?n) { ?(MemoryLib.learnedFactIdBase + n) }; case null { null } };
              replacedAt = r.replacedAt;
            });
          };
        };
      };
    };
  };

  // The caller's learned facts.
  func learnedForOwner(caller : Principal) : [Intelligence.ProfileFact] {
    profileFacts.values().filter(func(f : Intelligence.ProfileFact) : Bool = Principal.equal(f.owner, caller)).toArray();
  };

  // The caller's learned facts with the same category and value as a stored
  // fact; they are shown once, through the stored fact.
  func learnedTwins(caller : Principal, category : MemoryLib.LivingProfileCategory, value : Text) : [Intelligence.ProfileFact] {
    let lowered = value.toLower();
    learnedForOwner(caller).filter(func(f) = learnedCategory(f.kind) == category and f.value.toLower() == lowered);
  };

  // Mark a learned fact replaced in its own store so Kin stops using it.
  func retireLearned(f : Intelligence.ProfileFact, replacedBy : ?Engine.MemoryEntryId, now : Int) {
    let learnedBy = switch (replacedBy) {
      case (?n) { if (n >= MemoryLib.learnedFactIdBase) { ?Nat.sub(n, MemoryLib.learnedFactIdBase) } else { null } };
      case null { null };
    };
    profileFacts.add(f.id, { f with status = #replaced({ replacedBy = learnedBy; replacedAt = now }); updatedAt = now });
  };

  // Whether a Living Profile id names one of the caller's own facts, in
  // either store.
  func ownsProfileFact(caller : Principal, id : Engine.MemoryEntryId) : Bool {
    if (id >= MemoryLib.learnedFactIdBase) {
      switch (learnedFor(id)) {
        case (?f) { Principal.equal(f.owner, caller) };
        case null { false };
      };
    } else {
      switch (memoryEntries.get(id)) {
        case (?e) { Principal.equal(e.owner, caller) and MemoryLib.isProfileFact(e) };
        case null { false };
      };
    };
  };

  // Remove the caller's correction records for one fact id.
  func removeCorrectionsFor(caller : Principal, factId : Engine.MemoryEntryId) {
    let corrections = memoryEntries.values().toArray().filter(func(e) =
      Principal.equal(e.owner, caller) and e.kind == #correction and (
        switch (MemoryLib.decodeCorrection(e.content)) {
          case (?(target, _, _)) { target == factId };
          case null { false };
        }
      )
    );
    for (c in corrections.values()) {
      memoryEntries.remove(c.id);
    };
  };

  // The caller's whole Living Profile — stored and conversationally learned
  // facts, current and replaced — newest first, without duplicates: a learned
  // fact matching a stored fact is shown once through the stored fact, which
  // takes the learned fact's replacement when the stored one is current.
  func livingProfileHistory(caller : Principal) : [Knowledge.LivingProfileFactView] {
    let entries = memoryEntries.values().toArray();
    let stored = MemoryLib.profileFactHistoryForOwner(entries, caller, livingProfileFactStatus);
    let learned = learnedForOwner(caller);
    let views = List.empty<Knowledge.LivingProfileFactView>();
    for (s in stored.values()) {
      let lowered = s.value.toLower();
      let twin = learned.find(func(f) = learnedCategory(f.kind) == s.category and f.value.toLower() == lowered);
      let status = switch (s.status, twin) {
        case (#active, ?f) { learnedStatus(f) };
        case (current, _) { current };
      };
      views.add(withPrivacy({ s with status }));
    };
    for (f in learned.values()) {
      let category = learnedCategory(f.kind);
      let lowered = f.value.toLower();
      if (not stored.any(func(s) = s.category == category and s.value.toLower() == lowered)) {
        let id = MemoryLib.learnedFactIdBase + f.id;
        views.add({
          id;
          category;
          value = f.value;
          source = learnedSource(f.source);
          consent = f.consent;
          active = true;
          createdAt = f.createdAt;
          updatedAt = f.updatedAt;
          corrections = MemoryLib.correctionsFor(entries, caller, id);
          status = learnedStatus(f);
          privacy = profileFactPrivacy.get(id) ?? #private_;
        });
      };
    };
    views.toArray().sort(func(a, b) = Int.compare(b.updatedAt, a.updatedAt));
  };

  // The caller's current Living Profile facts (not replaced), newest first.
  func livingProfileCurrent(caller : Principal) : [Knowledge.LivingProfileFactView] {
    livingProfileHistory(caller).filter(func(f) = f.active and MemoryLib.isCurrentStatus(f.status));
  };

  // The plain-language permission-denied result for a cross-owner read.
  func deniedRead() : Engine.MemoryResult {
    #permissionDenied({
      message = "This memory belongs to someone else. Private context is never disclosed without authorization.";
    });
  };

  // ---------------------------------------------------------------------
  // Inspect
  // ---------------------------------------------------------------------

  // The caller's own memory entries, newest first. Includes inactive entries
  // so the caller can inspect everything retained for them.
  public query ({ caller }) func listMyMemory() : async [Engine.MemoryEntry] {
    MemoryLib.entriesForOwner(memoryEntries.values().toArray(), caller);
  };

  // The caller's own active memory entries of one kind, newest first.
  public query ({ caller }) func listMyMemoryByKind(kind : Engine.MemoryKind) : async [Engine.MemoryEntry] {
    memoryEntries.values().toArray().filter(func(e) =
      Principal.equal(e.owner, caller) and e.active and e.kind == kind
    );
  };

  // The caller's own unfinished-work entries, newest first. These are the
  // entries the Sidekick restores conversational context from.
  public query ({ caller }) func listMyUnfinishedWork() : async [Engine.MemoryEntry] {
    MemoryLib.unfinishedWorkForOwner(memoryEntries.values().toArray(), caller);
  };

  // The caller's own entries in one independent workflow, newest first, so
  // multiple workflows can be resumed separately.
  public query ({ caller }) func listMyWorkflowMemory(workflowId : Nat) : async [Engine.MemoryEntry] {
    MemoryLib.workflowEntriesForOwner(memoryEntries.values().toArray(), caller, workflowId);
  };

  // Read one memory entry. The caller may read their own entries and, for an
  // organization or Nation entry, a member of that organization or Nation.
  // Any other caller receives permissionDenied with a plain-language
  // explanation rather than partial data.
  public query ({ caller }) func getMemoryEntry(entryId : Engine.MemoryEntryId) : async Engine.MemoryResult {
    switch (memoryEntries.get(entryId)) {
      case (null) {
        #failure({ message = "That memory entry does not exist." });
      };
      case (?entry) {
        let member = switch (entry.scope) {
          case (#personal) { false };
          case (_) { canReadScopedMemory(caller, entry.scopeId) };
        };
        if (not MemoryLib.isReadableBy(entry, caller, member)) {
          return deniedRead();
        };
        #success({ message = "Memory entry #" # entry.id.toText() # " is readable." });
      };
    };
  };

  // Whether retention is enabled for the caller.
  public query ({ caller }) func isMemoryRetentionEnabled() : async Bool {
    retentionEnabled(caller);
  };

  // ---------------------------------------------------------------------
  // Retain
  // ---------------------------------------------------------------------

  // Retain a new memory entry for the caller. The caller may only retain
  // their own entries. A personal entry is private to the caller; an
  // organization or Nation entry requires the caller to be a member of that
  // organization or Nation. Retention must be enabled for the caller. The
  // source is stored exactly as supplied and is never upgraded.
  public shared ({ caller }) func retainMemory(
    scope : Engine.MemoryScope,
    scopeId : Nat,
    kind : Engine.MemoryKind,
    source : Engine.MemorySource,
    content : Text,
  ) : async Engine.MemoryResult {
    if (not isRegisteredMemory(caller)) {
      return #permissionDenied({ message = "Sign in to retain memory." });
    };
    if (not retentionEnabled(caller)) {
      return #permissionDenied({
        message = "Memory retention is turned off for you. Turn it back on to retain new context.";
      });
    };
    switch (MemoryLib.validateNew(content, scope, scopeId)) {
      case (?e) { return e };
      case null {};
    };
    // An organization or Nation entry requires membership of that scope.
    switch (scope) {
      case (#personal) {};
      case (_) {
        if (not canReadScopedMemory(caller, scopeId)) {
          return #permissionDenied({
            message = "You are not a member of that organization or Nation, so you cannot retain memory there.";
          });
        };
      };
    };
    let id = counters.nextMemoryEntryId;
    counters.nextMemoryEntryId += 1;
    memoryEntries.add(
      id,
      MemoryLib.newEntry(id, caller, scope, scopeId, kind, source, content, Time.now()),
    );
    #success({ message = "Memory entry #" # id.toText() # " retained." });
  };

  // ---------------------------------------------------------------------
  // Correct
  // ---------------------------------------------------------------------

  // Correct one of the caller's own entries in place. The content is
  // replaced, the update time is stamped, and a correction record is stored
  // so the correction history is preserved. The entry's source is preserved.
  public shared ({ caller }) func correctMemory(
    entryId : Engine.MemoryEntryId,
    content : Text,
  ) : async Engine.MemoryResult {
    if (content.size() == 0) {
      return #needsClarification({ message = "A correction needs some content." });
    };
    switch (memoryEntries.get(entryId)) {
      case (null) {
        #failure({ message = "That memory entry does not exist." });
      };
      case (?entry) {
        if (not MemoryLib.isWritableBy(entry, caller)) {
          return deniedRead();
        };
        let now = Time.now();
        memoryEntries.add(entryId, MemoryLib.corrected(entry, content, now));
        let correctionId = counters.nextMemoryEntryId;
        counters.nextMemoryEntryId += 1;
        memoryEntries.add(
          correctionId,
          MemoryLib.newCorrectionRecord(
            correctionId,
            caller,
            entry.scope,
            entry.scopeId,
            entryId,
            content,
            now,
          ),
        );
        #success({ message = "Memory entry #" # entryId.toText() # " corrected." });
      };
    };
  };

  // Confirm a suggested entry as the caller's own. Only the owner may
  // confirm, and only a suggested entry may be confirmed. The result is a
  // user-provided entry, never a verified one — verification needs an
  // authorized source.
  public shared ({ caller }) func confirmSuggestedMemory(entryId : Engine.MemoryEntryId) : async Engine.MemoryResult {
    switch (memoryEntries.get(entryId)) {
      case (null) {
        #failure({ message = "That memory entry does not exist." });
      };
      case (?entry) {
        if (not MemoryLib.isWritableBy(entry, caller)) {
          return deniedRead();
        };
        switch (MemoryLib.confirmSuggestion(entry, Time.now())) {
          case (#ok(updated)) {
            memoryEntries.add(entryId, updated);
            #success({ message = "Suggested memory #" # entryId.toText() # " confirmed as your own." });
          };
          case (#err(e)) { e };
        };
      };
    };
  };

  // ---------------------------------------------------------------------
  // Export
  // ---------------------------------------------------------------------

  // Export the caller's own active entries as a portable payload.
  public query ({ caller }) func exportMyMemory() : async Engine.MemoryExport {
    MemoryLib.buildExport(caller, memoryEntries.values().toArray(), Time.now());
  };

  // ---------------------------------------------------------------------
  // Clear
  // ---------------------------------------------------------------------

  // Clear the caller's own entries and conversationally learned profile
  // facts. The retention sentinel is kept, so clearing never changes the
  // memory retention switch. Returns the number of entries removed.
  public shared ({ caller }) func clearMyMemory() : async Engine.MemoryResult {
    let owned = MemoryLib.entriesForOwner(memoryEntries.values().toArray(), caller).filter(func(e) = not MemoryLib.isRetentionSentinel(e));
    for (entry in owned.values()) {
      memoryEntries.remove(entry.id);
      profileFactPrivacy.remove(entry.id);
      livingProfileFactStatus.remove(entry.id);
    };
    let learned = learnedForOwner(caller);
    for (f in learned.values()) {
      profileFacts.remove(f.id);
      profileFactPrivacy.remove(MemoryLib.learnedFactIdBase + f.id);
      livingProfileFactStatus.remove(MemoryLib.learnedFactIdBase + f.id);
    };
    #success({ message = "Cleared " # (owned.size() + learned.size()).toText() # " memory entries." });
  };

  // ---------------------------------------------------------------------
  // Disable / enable retention
  // ---------------------------------------------------------------------

  // Disable retention for the caller. New entries are no longer retained;
  // existing entries stay readable until they are cleared. The authoritative
  // retention consent is updated in the same place the retention-consent
  // mixin reads, so memory retention and knowledge consent never disagree.
  public shared ({ caller }) func disableMemoryRetention() : async Engine.MemoryResult {
    let retentionOffMarker = "retention:off";
    switch (retentionSentinel(caller)) {
      case (?_) {};
      case null {
        let id = counters.nextMemoryEntryId;
        counters.nextMemoryEntryId += 1;
        memoryEntries.add(id, {
          id;
          owner = caller;
          scope = #personal;
          scopeId = 0;
          kind = #preference;
          source = #userProvided;
          content = retentionOffMarker;
          active = true;
          createdAt = Time.now();
          updatedAt = Time.now();
        });
      };
    };
    // The independent transcript and extraction switches are never changed
    // here: an existing consent record only has its timestamp refreshed, and
    // no default record is created.
    touchKnowledgeConsent(caller);
    #success({
      message = "Memory retention is off. Existing entries stay readable until you clear them.";
    });
  };

  // Enable retention for the caller.
  public shared ({ caller }) func enableMemoryRetention() : async Engine.MemoryResult {
    switch (retentionSentinel(caller)) {
      case (?sentinel) { memoryEntries.remove(sentinel.id) };
      case null {};
    };
    // Turning memory on never turns transcripts or extraction on.
    touchKnowledgeConsent(caller);
    #success({ message = "Memory retention is on." });
  };

  // ---------------------------------------------------------------------
  // Living Profile
  //
  // The persistent, per-Internet-Identity record of what the Sidekick has
  // learned about the caller. Every endpoint derives the owner from the
  // caller and never accepts an owner argument, so a caller can only read or
  // write their own profile. Each fact carries its source, its consent, its
  // timestamps and its full correction history.
  // ---------------------------------------------------------------------

  // The caller's own Living Profile: every active fact, newest first, each
  // with its correction history.
  public query ({ caller }) func getMyLivingProfile() : async [Knowledge.LivingProfileFactView] {
    livingProfileCurrent(caller);
  };

  // The caller's own Living Profile facts of one category, newest first.
  public query ({ caller }) func listMyProfileFactsByCategory(
    category : MemoryLib.LivingProfileCategory,
  ) : async [Knowledge.LivingProfileFactView] {
    livingProfileCurrent(caller).filter(func(f) = f.category == category);
  };

  // The caller's own Living Profile including replaced facts (history),
  // newest first; each view carries its status.
  public query ({ caller }) func listMyProfileFactHistory() : async [Knowledge.LivingProfileFactView] {
    livingProfileHistory(caller);
  };

  // Mark one of the caller's own facts replaced, optionally by a newer fact
  // of theirs. Owner-only; the replaced fact stays inspectable as history.
  // Works for stored and conversationally learned facts.
  public shared ({ caller }) func markProfileFactReplaced(
    factId : Engine.MemoryEntryId,
    replacedBy : ?Engine.MemoryEntryId,
  ) : async Engine.MemoryResult {
    if (not isRegisteredMemory(caller)) {
      return #permissionDenied({ message = "Sign in to update your Living Profile." });
    };
    let now = Time.now();
    // The target, in whichever store holds it.
    let target : { #learned : Intelligence.ProfileFact; #stored : Engine.MemoryEntry } = if (factId >= MemoryLib.learnedFactIdBase) {
      switch (learnedFor(factId)) {
        case (?f) {
          if (not Principal.equal(f.owner, caller)) {
            return #permissionDenied({ message = "That profile fact belongs to someone else." });
          };
          #learned(f);
        };
        case null { return #failure({ message = "That profile fact does not exist." }) };
      };
    } else {
      let entry = switch (memoryEntries.get(factId)) {
        case (?e) { e };
        case null { return #failure({ message = "That profile fact does not exist." }) };
      };
      if (not Principal.equal(entry.owner, caller)) {
        return #permissionDenied({ message = "That profile fact belongs to someone else." });
      };
      if (not MemoryLib.isProfileFact(entry)) {
        return #failure({ message = "That entry is not a profile fact." });
      };
      #stored(entry);
    };
    switch (replacedBy) {
      case null {};
      case (?newId) {
        if (newId == factId) {
          return #needsClarification({ message = "A fact cannot replace itself." });
        };
        if (not ownsProfileFact(caller, newId)) {
          return #failure({ message = "The replacing fact must be one of your own profile facts." });
        };
      };
    };
    livingProfileFactStatus.add(factId, #replaced({ replacedBy; replacedAt = now }));
    switch (target) {
      case (#learned(f)) { retireLearned(f, replacedBy, now) };
      case (#stored(entry)) {
        // A hidden learned twin is retired too, so Kin stops using it.
        switch (MemoryLib.decodeFact(entry.content)) {
          case (?(category, value)) {
            for (f in learnedTwins(caller, category, value).values()) { retireLearned(f, replacedBy, now) };
          };
          case null {};
        };
      };
    };
    #success({ message = "Profile fact #" # factId.toText() # " marked replaced; it stays in your history." });
  };

  // Change the privacy of one of the caller's own profile facts: private,
  // discoverable or restricted. Owner-only.
  public shared ({ caller }) func setProfileFactVisibility(
    factId : Engine.MemoryEntryId,
    visibility : Common.KnowledgePrivacy,
  ) : async Knowledge.PrivacyUpdateResult {
    if (caller.isAnonymous()) { return #err(#notOwner) };
    if (factId >= MemoryLib.learnedFactIdBase) {
      return switch (learnedFor(factId)) {
        case null { #err(#notFound) };
        case (?f) {
          if (not Principal.equal(f.owner, caller)) { return #err(#notOwner) };
          profileFactPrivacy.add(factId, visibility);
          #ok(visibility);
        };
      };
    };
    switch (memoryEntries.get(factId)) {
      case (null) { #err(#notFound) };
      case (?entry) {
        if (not MemoryLib.isProfileFact(entry)) { return #err(#notFound) };
        if (not Principal.equal(entry.owner, caller)) { return #err(#notOwner) };
        profileFactPrivacy.add(factId, visibility);
        #ok(visibility);
      };
    };
  };

  // Retain a new Living Profile fact for the caller. Retention must be
  // enabled. The source is stored exactly as supplied and is never upgraded.
  public shared ({ caller }) func addProfileFact(
    category : MemoryLib.LivingProfileCategory,
    value : Text,
    source : Engine.MemorySource,
  ) : async Engine.MemoryResult {
    if (not isRegisteredMemory(caller)) {
      return #permissionDenied({ message = "Sign in to build your Living Profile." });
    };
    if (not retentionEnabled(caller)) {
      return #permissionDenied({
        message = "Memory retention is turned off for you. Turn it back on to remember new facts.";
      });
    };
    if (value.size() == 0) {
      return #needsClarification({ message = "A profile fact needs some content." });
    };
    let id = counters.nextMemoryEntryId;
    counters.nextMemoryEntryId += 1;
    let now = Time.now();
    memoryEntries.add(id, {
      id;
      owner = caller;
      scope = #personal;
      scopeId = 0;
      kind = MemoryLib.kindForCategory(category);
      source;
      content = MemoryLib.encodeFact(category, value);
      active = true;
      createdAt = now;
      updatedAt = now;
    });
    #success({ message = "Your " # MemoryLib.categoryTag(category) # " is now \"" # value # "\"." });
  };

  // Correct one of the caller's own profile facts. The value is replaced, the
  // source becomes user-provided (the person stated the correction), and a
  // correction record is stored so the full correction history is preserved.
  public shared ({ caller }) func correctLivingProfileFact(
    factId : Engine.MemoryEntryId,
    value : Text,
  ) : async Engine.MemoryResult {
    if (value.size() == 0) {
      return #needsClarification({ message = "A correction needs some content." });
    };
    if (factId >= MemoryLib.learnedFactIdBase) {
      return switch (learnedFor(factId)) {
        case null { #failure({ message = "That profile fact does not exist." }) };
        case (?f) {
          if (not Principal.equal(f.owner, caller)) {
            return #permissionDenied({ message = "That profile fact belongs to someone else." });
          };
          let now = Time.now();
          profileFacts.add(f.id, { f with value; source = #userProvided; updatedAt = now });
          let correctionId = counters.nextMemoryEntryId;
          counters.nextMemoryEntryId += 1;
          memoryEntries.add(correctionId, {
            id = correctionId;
            owner = caller;
            scope = #personal;
            scopeId = 0;
            kind = #correction;
            source = #userProvided;
            content = MemoryLib.encodeCorrection(factId, f.value, value);
            active = true;
            createdAt = now;
            updatedAt = now;
          });
          #success({ message = "Your " # MemoryLib.categoryTag(learnedCategory(f.kind)) # " is now \"" # value # "\"." });
        };
      };
    };
    switch (memoryEntries.get(factId)) {
      case (null) { #failure({ message = "That profile fact does not exist." }) };
      case (?entry) {
        if (not Principal.equal(entry.owner, caller)) {
          return #permissionDenied({ message = "That profile fact belongs to someone else." });
        };
        switch (MemoryLib.decodeFact(entry.content)) {
          case (null) { #failure({ message = "That entry is not a profile fact." }) };
          case (?(category, previous)) {
            let now = Time.now();
            // A hidden learned twin follows the correction, so the old value
            // never reappears as a separate fact.
            for (f in learnedTwins(caller, category, previous).values()) {
              profileFacts.add(f.id, { f with value; source = #userProvided; updatedAt = now });
            };
            memoryEntries.add(factId, {
              entry with
              content = MemoryLib.encodeFact(category, value);
              source = #userProvided;
              updatedAt = now;
            });
            let correctionId = counters.nextMemoryEntryId;
            counters.nextMemoryEntryId += 1;
            memoryEntries.add(correctionId, {
              id = correctionId;
              owner = caller;
              scope = #personal;
              scopeId = 0;
              kind = #correction;
              source = #userProvided;
              content = MemoryLib.encodeCorrection(factId, previous, value);
              active = true;
              createdAt = now;
              updatedAt = now;
            });
            #success({ message = "Your " # MemoryLib.categoryTag(category) # " is now \"" # value # "\"." });
          };
        };
      };
    };
  };

  // Confirm a suggested profile fact as the caller's own. Only the owner may
  // confirm, and only a suggested fact may be confirmed. The result is a
  // user-provided fact, never a verified one.
  public shared ({ caller }) func confirmSuggestedProfileFact(factId : Engine.MemoryEntryId) : async Engine.MemoryResult {
    if (factId >= MemoryLib.learnedFactIdBase) {
      return switch (learnedFor(factId)) {
        case null { #failure({ message = "That profile fact does not exist." }) };
        case (?f) {
          if (not Principal.equal(f.owner, caller)) {
            return #permissionDenied({ message = "That profile fact belongs to someone else." });
          };
          if (f.source != #suggested) {
            return #failure({ message = "Only a suggested fact can be confirmed." });
          };
          profileFacts.add(f.id, { f with source = #confirmed; updatedAt = Time.now() });
          #success({ message = "Suggested fact #" # factId.toText() # " confirmed as your own." });
        };
      };
    };
    switch (memoryEntries.get(factId)) {
      case (null) { #failure({ message = "That profile fact does not exist." }) };
      case (?entry) {
        if (not Principal.equal(entry.owner, caller)) {
          return #permissionDenied({ message = "That profile fact belongs to someone else." });
        };
        if (not MemoryLib.isSuggested(entry.source)) {
          return #failure({ message = "Only a suggested fact can be confirmed." });
        };
        memoryEntries.add(factId, { entry with source = #userProvided; updatedAt = Time.now() });
        #success({ message = "Suggested fact #" # factId.toText() # " confirmed as your own." });
      };
    };
  };

  // Delete one of the caller's own profile facts, together with its
  // correction records.
  public shared ({ caller }) func deleteProfileFact(factId : Engine.MemoryEntryId) : async Engine.MemoryResult {
    if (factId >= MemoryLib.learnedFactIdBase) {
      return switch (learnedFor(factId)) {
        case null { #failure({ message = "That profile fact does not exist." }) };
        case (?f) {
          if (not Principal.equal(f.owner, caller)) {
            return #permissionDenied({ message = "That profile fact belongs to someone else." });
          };
          profileFacts.remove(f.id);
          profileFactPrivacy.remove(factId);
          livingProfileFactStatus.remove(factId);
          removeCorrectionsFor(caller, factId);
          #success({ message = "Profile fact #" # factId.toText() # " deleted." });
        };
      };
    };
    switch (memoryEntries.get(factId)) {
      case (null) { #failure({ message = "That profile fact does not exist." }) };
      case (?entry) {
        if (not Principal.equal(entry.owner, caller)) {
          return #permissionDenied({ message = "That profile fact belongs to someone else." });
        };
        // A hidden learned twin is deleted too, so the fact does not reappear.
        switch (MemoryLib.decodeFact(entry.content)) {
          case (?(category, value)) {
            for (f in learnedTwins(caller, category, value).values()) {
              profileFacts.remove(f.id);
              profileFactPrivacy.remove(MemoryLib.learnedFactIdBase + f.id);
              livingProfileFactStatus.remove(MemoryLib.learnedFactIdBase + f.id);
            };
          };
          case null {};
        };
        memoryEntries.remove(factId);
        profileFactPrivacy.remove(factId);
        livingProfileFactStatus.remove(factId);
        removeCorrectionsFor(caller, factId);
        #success({ message = "Profile fact #" # factId.toText() # " deleted." });
      };
    };
  };

  // Clear the caller's whole Living Profile: every stored and learned profile
  // fact and every correction record the caller owns. Conversation summaries
  // are cleared separately.
  public shared ({ caller }) func clearMyLivingProfile() : async Engine.MemoryResult {
    let owned = memoryEntries.values().toArray().filter(func(e) =
      Principal.equal(e.owner, caller) and (MemoryLib.isProfileFact(e) or e.kind == #correction)
    );
    for (entry in owned.values()) {
      memoryEntries.remove(entry.id);
      profileFactPrivacy.remove(entry.id);
      livingProfileFactStatus.remove(entry.id);
    };
    let learned = learnedForOwner(caller);
    for (f in learned.values()) {
      profileFacts.remove(f.id);
      profileFactPrivacy.remove(MemoryLib.learnedFactIdBase + f.id);
      livingProfileFactStatus.remove(MemoryLib.learnedFactIdBase + f.id);
    };
    #success({ message = "Cleared " # (owned.size() + learned.size()).toText() # " profile entries." });
  };

  // Export the caller's own Living Profile: every active fact with its
  // correction history, plus their conversation summaries.
  // Each exported fact carries its privacy (private when none is stored).
  public query ({ caller }) func exportMyLivingProfile() : async {
    owner : Principal;
    facts : [Knowledge.LivingProfileFactView];
    summaries : [MemoryLib.ConversationSummary];
    exportedAt : Engine.Timestamp;
  } {
    let entries = memoryEntries.values().toArray();
    {
      owner = caller;
      // Current and replaced facts; each carries its status.
      facts = livingProfileHistory(caller);
      summaries = MemoryLib.summariesForOwner(entries, caller);
      exportedAt = Time.now();
    };
  };

  // ---------------------------------------------------------------------
  // Conversation summaries
  //
  // Persisted summaries of a person's conversations, so a returning person
  // resumes meaningful conversation across devices and sessions.
  // ---------------------------------------------------------------------

  // Record a conversation summary for the caller. Retention must be enabled.
  public shared ({ caller }) func recordConversationSummary(summary : Text) : async Engine.MemoryResult {
    if (not isRegisteredMemory(caller)) {
      return #permissionDenied({ message = "Sign in to save a conversation summary." });
    };
    if (not retentionEnabled(caller)) {
      return #permissionDenied({
        message = "Memory retention is turned off for you. Turn it back on to save summaries.";
      });
    };
    if (summary.size() == 0) {
      return #needsClarification({ message = "A summary needs some content." });
    };
    let id = counters.nextMemoryEntryId;
    counters.nextMemoryEntryId += 1;
    let now = Time.now();
    memoryEntries.add(id, {
      id;
      owner = caller;
      scope = #personal;
      scopeId = 0;
      kind = #workflow;
      source = #userProvided;
      content = MemoryLib.encodeSummary(summary);
      active = true;
      createdAt = now;
      updatedAt = now;
    });
    #success({ message = "Conversation summary saved." });
  };

  // The caller's own conversation summaries, newest first.
  public query ({ caller }) func listMyConversationSummaries() : async [MemoryLib.ConversationSummary] {
    MemoryLib.summariesForOwner(memoryEntries.values().toArray(), caller);
  };

  // Clear the caller's own conversation summaries.
  public shared ({ caller }) func clearMyConversationSummaries() : async Engine.MemoryResult {
    let owned = memoryEntries.values().toArray().filter(func(e) =
      Principal.equal(e.owner, caller) and MemoryLib.isSummary(e)
    );
    for (entry in owned.values()) {
      memoryEntries.remove(entry.id);
    };
    #success({ message = "Cleared " # owned.size().toText() # " conversation summaries." });
  };

  // ---------------------------------------------------------------------
  // Transcript export
  // ---------------------------------------------------------------------

  // Export the caller's own persisted conversation transcripts in a
  // human-readable and structured form, so the person can download and export
  // them. Only the caller's own transcripts are ever included.
  public query ({ caller }) func exportMyTranscripts() : async Knowledge.KnowledgeExport {
    {
      owner = caller;
      transcripts = transcripts.values().toArray().filter(func(t) = Principal.equal(t.owner, caller));
      packets = knowledgePackets.values().toArray().filter(func(p) = Principal.equal(p.owner, caller));
      exportedAt = Time.now();
    };
  };
};
