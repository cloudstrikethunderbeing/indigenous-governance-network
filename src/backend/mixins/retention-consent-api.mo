// SOVEREIGN OS — Authoritative retention consent contract.
//
// Additive to the memory and knowledge layers. This mixin declares one
// authoritative consent state covering memory retention, transcript retention
// and knowledge extraction, with a single getter and a single setter, and a
// clear-memory result that reports the resulting retention state.
//
// The authoritative state is stored in two existing places that are always
// written together, so they can never disagree:
//   * memory retention lives in the existing memory map as a per-caller
//     sentinel entry (kind `#preference`, source `#userProvided`, content
//     "retention:off"); a caller with no sentinel has memory retention on.
//   * transcript retention and knowledge extraction live in the existing
//     per-principal knowledge consent record.
// The memory and knowledge mixins read and write these same two places, so
// this mixin is the single source of truth for all three flags.
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Engine "../types/engine";
import Knowledge "../types/knowledge";
import Intelligence "../types/intelligence";
import ConversationTypes "../types/conversation";

mixin (
  accessControlState : AccessControl.AccessControlState,
  memoryEntries : Map.Map<Engine.MemoryEntryId, Engine.MemoryEntry>,
  knowledgeConsent : Map.Map<Principal, Knowledge.KnowledgeConsent>,
  relationshipMemoryConsent : ConversationTypes.RelationshipMemoryConsent,
  counters : {
    var nextMemoryEntryId : Nat;
  },
) {
  // The retention-off sentinel content stored in the memory map.
  // Whether the caller is a signed-in (non-anonymous) principal.
  func isSignedInRetention(caller : Principal) : Bool {
    not caller.isAnonymous();
  };

  // The caller's retention sentinel entry, if one exists.
  func retentionConsentSentinelFor(caller : Principal) : ?Engine.MemoryEntry {
    memoryEntries.values().find(func(e) =
      Principal.equal(e.owner, caller) and e.kind == #preference and e.content == "retention:off"
    );
  };

  // Whether memory retention is enabled for the caller. Enabled by default; a
  // caller with the sentinel has memory retention disabled.
  func retentionConsentMemoryEnabledFor(caller : Principal) : Bool {
    switch (retentionConsentSentinelFor(caller)) {
      case (?_) { false };
      case null { true };
    };
  };

  // The caller's stored knowledge consent, or the default (both off) when none
  // exists.
  func knowledgeConsentFor(caller : Principal) : Knowledge.KnowledgeConsent {
    switch (knowledgeConsent.get(caller)) {
      case (?c) { c };
      case null { { transcriptRetention = false; knowledgeExtraction = false; updatedAt = 0 } };
    };
  };

  // The caller's single authoritative retention consent state, assembled from
  // the two authoritative stores.
  func currentRetentionConsent(caller : Principal) : Intelligence.RetentionConsent {
    let consent = knowledgeConsentFor(caller);
    {
      memoryRetention = retentionConsentMemoryEnabledFor(caller);
      transcriptRetention = consent.transcriptRetention;
      knowledgeExtraction = consent.knowledgeExtraction;
      relationshipMemory = relationshipMemoryConsent.get(caller) == ?true;
      updatedAt = consent.updatedAt;
    };
  };

  // Write the caller's memory-retention flag into the memory map: add the
  // sentinel when retention is off, remove it when retention is on.
  func retentionConsentWriteMemory(caller : Principal, enabled : Bool) {
    switch (retentionConsentSentinelFor(caller)) {
      case (?sentinel) {
        if (enabled) { memoryEntries.remove(sentinel.id) };
      };
      case null {
        if (not enabled) {
          let id = counters.nextMemoryEntryId;
          counters.nextMemoryEntryId += 1;
          let now = Time.now();
          memoryEntries.add(id, {
            id;
            owner = caller;
            scope = #personal;
            scopeId = 0;
            kind = #preference;
            source = #userProvided;
            content = "retention:off";
            active = true;
            createdAt = now;
            updatedAt = now;
          });
        };
      };
    };
  };

  // The caller's single authoritative retention consent state.
  public query ({ caller }) func getRetentionConsent() : async Intelligence.RetentionConsentResult {
    if (not isSignedInRetention(caller)) {
      return #permissionDenied({ message = "Sign in to manage your retention consent." });
    };
    #success(currentRetentionConsent(caller));
  };

  // Update the caller's single authoritative retention consent state.
  public shared ({ caller }) func setRetentionConsent(
    memoryRetention : Bool,
    transcriptRetention : Bool,
    knowledgeExtraction : Bool,
  ) : async Intelligence.RetentionConsentResult {
    if (not isSignedInRetention(caller)) {
      return #permissionDenied({ message = "Sign in to manage your retention consent." });
    };
    let now = Time.now();
    retentionConsentWriteMemory(caller, memoryRetention);
    knowledgeConsent.add(caller, {
      transcriptRetention;
      knowledgeExtraction;
      updatedAt = now;
    });
    #success({
      memoryRetention;
      transcriptRetention;
      knowledgeExtraction;
      relationshipMemory = relationshipMemoryConsent.get(caller) == ?true;
      updatedAt = now;
    });
  };

  // Turn one retention switch on or off without touching the others. Never
  // interrupts the current conversation.
  public shared ({ caller }) func setRetentionSwitch(
    kind : Intelligence.RetentionSwitch,
    enabled : Bool,
  ) : async Intelligence.RetentionConsentResult {
    if (not isSignedInRetention(caller)) {
      return #permissionDenied({ message = "Sign in to manage your retention consent." });
    };
    let now = Time.now();
    let consent = knowledgeConsentFor(caller);
    switch (kind) {
      case (#personalMemory) { retentionConsentWriteMemory(caller, enabled) };
      case (#transcripts) { knowledgeConsent.add(caller, { consent with transcriptRetention = enabled; updatedAt = now }) };
      case (#knowledgeExtraction) { knowledgeConsent.add(caller, { consent with knowledgeExtraction = enabled; updatedAt = now }) };
      case (#relationshipMemory) { relationshipMemoryConsent.add(caller, enabled) };
    };
    #success({ currentRetentionConsent(caller) with updatedAt = now });
  };

  // The caller's single retention decision, read by both voice and typing.
  public query ({ caller }) func getRetentionDecision() : async ConversationTypes.RetentionDecisionResult {
    if (not isSignedInRetention(caller)) {
      return #permissionDenied({ message = "Sign in to see your retention settings." });
    };
    #success(ConversationTypes.decideRetention(memoryEntries, knowledgeConsent, relationshipMemoryConsent, caller));
  };

  // Clear the caller's memory and report the resulting retention state.
  // Every entry owned by the caller is removed except the retention sentinel,
  // so clearing never changes any switch: memory retention stays exactly as
  // it was (never silently re-enabled), and the transcript, knowledge and
  // relationship switches are untouched.
  public shared ({ caller }) func clearMyMemoryWithRetention() : async Intelligence.ClearMemoryResult {
    if (not isSignedInRetention(caller)) {
      return #permissionDenied({ message = "Sign in to clear your memory." });
    };
    let owned = memoryEntries.values().toArray().filter(func(e) =
      Principal.equal(e.owner, caller) and not (e.kind == #preference and e.content == "retention:off")
    );
    for (entry in owned.values()) {
      memoryEntries.remove(entry.id);
    };
    let retention = currentRetentionConsent(caller);
    #success({
      removed = owned.size();
      retention;
      message = "Cleared " # owned.size().toText() # " memory entries. Memory retention is " # (if (retention.memoryRetention) { "on." } else { "off." });
    });
  };
};
