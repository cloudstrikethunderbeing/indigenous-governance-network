// SOVEREIGN OS — Knowledge in Packets (KIP) public API.
//
// Consent-based transcript persistence with timestamps and session
// identifiers, transcript search, download and export in human-readable and
// structured formats, and knowledge packets labelled user-confirmed, verified
// or AI-inferred with a source reference to the originating conversation.
// Every operation is scoped to the signed-in caller: a person can inspect,
// correct, export, delete and disable both their transcripts and their
// knowledge packets, and never reads another person's.
//
// Sovereignty model: persistent knowledge lives on ICP, independent of any
// external LLM provider. Private personal knowledge is kept separate from
// shared organizational knowledge and is shared only through explicit
// authorization.
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import Int "mo:core/Int";
import Common "../types/common";
import AccessControl "mo:caffeineai-authorization/access-control";
import Engine "../types/engine";
import Knowledge "../types/knowledge";
import KnowledgeLib "../lib/knowledge";
import SidekickInference "../lib/sidekick-inference";
import ConversationTypes "../types/conversation";

mixin (
  accessControlState : AccessControl.AccessControlState,
  transcripts : Map.Map<Knowledge.TranscriptId, Knowledge.Transcript>,
  knowledgePackets : Map.Map<Knowledge.KnowledgePacketId, Knowledge.KnowledgePacket>,
  knowledgeConsent : Map.Map<Principal, Knowledge.KnowledgeConsent>,
  memoryEntries : Map.Map<Engine.MemoryEntryId, Engine.MemoryEntry>,
  counters : {
    var nextTranscriptId : Nat;
    var nextTranscriptMessageId : Nat;
    var nextKnowledgePacketId : Nat;
    var nextMemoryEntryId : Nat;
  },
) {
  // ---------------------------------------------------------------------
  // Authorization helpers
  // ---------------------------------------------------------------------

  // Whether the caller is a signed-in (non-anonymous) principal.
  func isSignedIn(caller : Principal) : Bool {
    not caller.isAnonymous();
  };

  // The caller's stored consent, or the default (both off) when none exists.
  func consentFor(caller : Principal) : Knowledge.KnowledgeConsent {
    switch (knowledgeConsent.get(caller)) {
      case (?c) { c };
      case null { KnowledgeLib.defaultConsent() };
    };
  };

  // The retention-off sentinel content stored in the memory map.
  // The caller's memory-retention sentinel entry, if one exists.
  func retentionSentinelFor(caller : Principal) : ?Engine.MemoryEntry {
    memoryEntries.values().find(func(e) =
      Principal.equal(e.owner, caller) and e.kind == #preference and e.content == "retention:off"
    );
  };

  // Whether memory retention is enabled for the caller. Enabled by default; a
  // caller with the sentinel has memory retention disabled.
  func memoryRetentionEnabledFor(caller : Principal) : Bool {
    switch (retentionSentinelFor(caller)) {
      case (?_) { false };
      case null { true };
    };
  };

  // Write the caller's memory-retention flag into the memory map: add the
  // sentinel when retention is off, remove it when retention is on.
  func writeMemoryRetention(caller : Principal, enabled : Bool) {
    switch (retentionSentinelFor(caller)) {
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

  // A transcript summary without its message list.
  func toSummary(t : Knowledge.Transcript) : Knowledge.TranscriptSummary {
    {
      id = t.id;
      sessionId = t.sessionId;
      surface = t.surface;
      nation = t.nation;
      messageCount = t.messages.size();
      createdAt = t.createdAt;
      updatedAt = t.updatedAt;
    };
  };

  // The caller's own transcripts, newest first.
  func myTranscripts(caller : Principal) : [Knowledge.Transcript] {
    transcripts.values().toArray().filter(func(t) = Principal.equal(t.owner, caller));
  };

  // The caller's own knowledge packets, newest first.
  func myPackets(caller : Principal) : [Knowledge.KnowledgePacket] {
    knowledgePackets.values().toArray().filter(func(p) = Principal.equal(p.owner, caller));
  };

  // ---------------------------------------------------------------------
  // Consent
  // ---------------------------------------------------------------------

  // The caller's consent state for transcript persistence and knowledge
  // extraction. A caller who has never recorded consent receives the default
  // (both off). Memory retention is read from the same authoritative state.
  public query ({ caller }) func getKnowledgeConsent() : async Knowledge.KnowledgeConsentResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to manage your knowledge consent." });
    };
    #success(consentFor(caller));
  };

  // Update the caller's transcript and knowledge-extraction switches. Each is
  // independent: this never writes personal memory retention, which has its
  // own switch.
  public shared ({ caller }) func setKnowledgeConsent(
    transcriptRetention : Bool,
    knowledgeExtraction : Bool,
  ) : async Knowledge.KnowledgeConsentResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to manage your knowledge consent." });
    };
    let consent : Knowledge.KnowledgeConsent = {
      transcriptRetention;
      knowledgeExtraction;
      updatedAt = Time.now();
    };
    knowledgeConsent.add(caller, consent);
    #success(consent);
  };

  // ---------------------------------------------------------------------
  // Transcripts
  // ---------------------------------------------------------------------

  // Persist one message into the caller's transcript for a session, creating
  // the transcript on first append. Requires transcript-retention consent.
  public shared ({ caller }) func appendTranscriptMessage(
    sessionId : Text,
    surface : Knowledge.TranscriptSurface,
    nation : Nat,
    speaker : Engine.SidekickSpeaker,
    text : Text,
  ) : async Knowledge.TranscriptAppendResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to retain your conversations." });
    };
    // The single retention decision: turns are saved only when transcripts
    // are on (the relationship switch does not affect saving).
    if (not ConversationTypes.decideRetention(memoryEntries, knowledgeConsent, Map.empty(), caller).saveTurns) {
      return #permissionDenied({
        message = "Transcript retention is turned off for you. Turn it on to save conversations.";
      });
    };
    if (sessionId.size() == 0) {
      return #needsClarification({ message = "A transcript needs a session identifier." });
    };
    if (text.size() == 0) {
      return #needsClarification({ message = "A transcript message needs some text." });
    };
    let now = Time.now();
    let messageId = counters.nextTranscriptMessageId;
    counters.nextTranscriptMessageId += 1;
    let message : Knowledge.TranscriptMessage = {
      id = messageId;
      speaker;
      text;
      timestamp = now;
    };
    // Find the caller's existing transcript for this session, if any.
    let existing = transcripts.values().toArray().find(func(t) =
      Principal.equal(t.owner, caller) and t.sessionId == sessionId
    );
    switch (existing) {
      case (?t) {
        let updated : Knowledge.Transcript = {
          id = t.id;
          sessionId = t.sessionId;
          owner = t.owner;
          surface = t.surface;
          nation = t.nation;
          messages = t.messages.concat([message]);
          createdAt = t.createdAt;
          updatedAt = now;
        };
        transcripts.add(t.id, updated);
        #success({ transcriptId = t.id; messageId });
      };
      case null {
        let id = counters.nextTranscriptId;
        counters.nextTranscriptId += 1;
        transcripts.add(id, {
          id;
          sessionId;
          owner = caller;
          surface;
          nation;
          messages = [message];
          createdAt = now;
          updatedAt = now;
        });
        #success({ transcriptId = id; messageId });
      };
    };
  };

  // The caller's own transcripts, newest first, without their message lists.
  public query ({ caller }) func listMyTranscripts() : async [Knowledge.TranscriptSummary] {
    if (not isSignedIn(caller)) { return [] };
    let all = myTranscripts(caller);
    let sorted = all.sort(func(a, b) = Int.compare(b.updatedAt, a.updatedAt));
    sorted.map(func(t) = toSummary(t));
  };

  // One of the caller's own transcripts with its full message list, or null
  // when it does not exist or belongs to another person.
  public query ({ caller }) func getMyTranscript(id : Knowledge.TranscriptId) : async ?Knowledge.Transcript {
    if (not isSignedIn(caller)) { return null };
    switch (transcripts.get(id)) {
      case (?t) {
        if (Principal.equal(t.owner, caller)) { ?t } else { null };
      };
      case null { null };
    };
  };

  // Search the caller's own transcripts for a case-insensitive term, returning
  // the matching transcripts and the matching messages.
  public query ({ caller }) func searchMyTranscripts(term : Text) : async Knowledge.TranscriptSearchResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to search your conversations." });
    };
    if (term.size() == 0) {
      return #success({ hits = [] });
    };
    let hits = myTranscripts(caller).filterMap(func(t) {
      let matches = t.messages.filter(func(m) = KnowledgeLib.messageMatches(m.text, term));
      if (matches.size() == 0) { null } else { ?{ transcript = toSummary(t); matches } };
    });
    #success({ hits });
  };

  // Delete one of the caller's own transcripts.
  public shared ({ caller }) func deleteMyTranscript(id : Knowledge.TranscriptId) : async Knowledge.KnowledgeResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to delete your conversations." });
    };
    switch (transcripts.get(id)) {
      case (?t) {
        if (not Principal.equal(t.owner, caller)) {
          return #permissionDenied({ message = "That conversation belongs to someone else." });
        };
        transcripts.remove(id);
        #success({ message = "Conversation deleted." });
      };
      case null {
        #failure({ message = "That conversation does not exist." });
      };
    };
  };

  // ---------------------------------------------------------------------
  // Knowledge packets
  // ---------------------------------------------------------------------

  // Extract a knowledge packet from one of the caller's own transcripts.
  // Requires knowledge-extraction consent. The packet carries its epistemic
  // label and a source reference to the originating conversation.
  public shared ({ caller }) func extractKnowledgePacket(
    transcriptId : Knowledge.TranscriptId,
    messageId : ?Knowledge.TranscriptMessageId,
    topic : Text,
    content : Text,
    labelText : Knowledge.KnowledgeLabel,
    visibility : Knowledge.KnowledgeVisibility,
  ) : async Knowledge.KnowledgeExtractResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to retain knowledge." });
    };
    if (not consentFor(caller).knowledgeExtraction) {
      return #permissionDenied({
        message = "Knowledge extraction is turned off for you. Turn it on to retain knowledge.";
      });
    };
    let transcript = switch (transcripts.get(transcriptId)) {
      case (?t) { t };
      case null { return #failure({ message = "That conversation does not exist." }) };
    };
    if (not Principal.equal(transcript.owner, caller)) {
      return #permissionDenied({ message = "That conversation belongs to someone else." });
    };
    if (topic.size() == 0) {
      return #needsClarification({ message = "A knowledge packet needs a topic." });
    };
    if (content.size() == 0) {
      return #needsClarification({ message = "A knowledge packet needs some content." });
    };
    let now = Time.now();
    let source : Knowledge.KnowledgeSource = {
      transcriptId = ?transcript.id;
      sessionId = transcript.sessionId;
      messageId;
      extractedAt = now;
    };
    #success({ packetId = KnowledgeLib.upsertPacket(knowledgePackets, counters, caller, topic, content, labelText, source, visibility, now) });
  };

  // Retain a knowledge item from the current conversation, with or without a
  // stored transcript. Requires knowledge-extraction consent only. The item
  // links the caller's own transcript for `sessionId` only when one is
  // stored; otherwise its transcript reference is null and no session is
  // recorded.
  public shared ({ caller }) func retainConversationKnowledge(
    sessionId : Text,
    topic : Text,
    content : Text,
    labelText : Knowledge.KnowledgeLabel,
  ) : async Knowledge.KnowledgeExtractResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to retain knowledge." });
    };
    if (not consentFor(caller).knowledgeExtraction) {
      return #permissionDenied({
        message = "Knowledge extraction is turned off for you. Turn it on to retain knowledge.";
      });
    };
    if (topic.size() == 0) {
      return #needsClarification({ message = "A knowledge packet needs a topic." });
    };
    if (content.size() == 0) {
      return #needsClarification({ message = "A knowledge packet needs some content." });
    };
    let now = Time.now();
    // One shared retention path with realtime voice exchanges: owner-scoped
    // to the caller, no transcript required.
    #success({ packetId = SidekickInference.retainConversationPacket(knowledgePackets, ?transcripts, counters, caller, sessionId, topic, content, labelText, now) });
  };

  // The caller's own knowledge packets, newest first.
  public query ({ caller }) func listMyKnowledgePackets() : async [Knowledge.KnowledgePacket] {
    if (not isSignedIn(caller)) { return [] };
    let all = myPackets(caller);
    all.sort(func(a, b) = Int.compare(b.updatedAt, a.updatedAt));
  };

  // Correct one of the caller's own knowledge packets' topic, content and
  // label.
  public shared ({ caller }) func correctKnowledgePacket(
    id : Knowledge.KnowledgePacketId,
    topic : Text,
    content : Text,
    labelText : Knowledge.KnowledgeLabel,
  ) : async Knowledge.KnowledgeResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to correct your knowledge." });
    };
    let p = switch (knowledgePackets.get(id)) {
      case (?p) { p };
      case null { return #failure({ message = "That knowledge packet does not exist." }) };
    };
    if (not Principal.equal(p.owner, caller)) {
      return #permissionDenied({ message = "That knowledge packet belongs to someone else." });
    };
    if (topic.size() == 0) {
      return #needsClarification({ message = "A knowledge packet needs a topic." });
    };
    if (content.size() == 0) {
      return #needsClarification({ message = "A knowledge packet needs some content." });
    };
    knowledgePackets.add(id, {
      id = p.id;
      owner = p.owner;
      topic;
      content;
      labelText;
      source = p.source;
      visibility = p.visibility;
      privacy = p.privacy;
      active = p.active;
      createdAt = p.createdAt;
      updatedAt = Time.now();
    });
    #success({ message = "Knowledge packet corrected." });
  };

  // Enable or disable one of the caller's own knowledge packets. A disabled
  // packet is retained but not surfaced.
  public shared ({ caller }) func setKnowledgePacketActive(
    id : Knowledge.KnowledgePacketId,
    active : Bool,
  ) : async Knowledge.KnowledgeResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to manage your knowledge." });
    };
    let p = switch (knowledgePackets.get(id)) {
      case (?p) { p };
      case null { return #failure({ message = "That knowledge packet does not exist." }) };
    };
    if (not Principal.equal(p.owner, caller)) {
      return #permissionDenied({ message = "That knowledge packet belongs to someone else." });
    };
    knowledgePackets.add(id, {
      id = p.id;
      owner = p.owner;
      topic = p.topic;
      content = p.content;
      labelText = p.labelText;
      source = p.source;
      visibility = p.visibility;
      privacy = p.privacy;
      active;
      createdAt = p.createdAt;
      updatedAt = Time.now();
    });
    #success({ message = if (active) "Knowledge packet enabled." else "Knowledge packet disabled." });
  };

  // Change the privacy of one of the caller's own knowledge packets: private,
  // discoverable or restricted. Owner-only.
  public shared ({ caller }) func setKnowledgePacketVisibility(
    packetId : Knowledge.KnowledgePacketId,
    visibility : Common.KnowledgePrivacy,
  ) : async Knowledge.PrivacyUpdateResult {
    if (not isSignedIn(caller)) { return #err(#notOwner) };
    switch (knowledgePackets.get(packetId)) {
      case (null) { #err(#notFound) };
      case (?p) {
        if (not Principal.equal(p.owner, caller)) { return #err(#notOwner) };
        knowledgePackets.add(packetId, { p with privacy = visibility });
        #ok(visibility);
      };
    };
  };

  // Delete one of the caller's own knowledge packets.
  public shared ({ caller }) func deleteKnowledgePacket(id : Knowledge.KnowledgePacketId) : async Knowledge.KnowledgeResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to delete your knowledge." });
    };
    switch (knowledgePackets.get(id)) {
      case (?p) {
        if (not Principal.equal(p.owner, caller)) {
          return #permissionDenied({ message = "That knowledge packet belongs to someone else." });
        };
        knowledgePackets.remove(id);
        #success({ message = "Knowledge packet deleted." });
      };
      case null {
        #failure({ message = "That knowledge packet does not exist." });
      };
    };
  };

  // ---------------------------------------------------------------------
  // Export
  // ---------------------------------------------------------------------

  // Render the caller's own transcripts and knowledge packets in the
  // requested format: human-readable Markdown or structured JSON.
  public query ({ caller }) func exportMyKnowledge(
    format : Knowledge.KnowledgeExportFormat,
  ) : async Knowledge.KnowledgeExportResult {
    if (not isSignedIn(caller)) {
      return #permissionDenied({ message = "Sign in to export your knowledge." });
    };
    let now = Time.now();
    let export : Knowledge.KnowledgeExport = {
      owner = caller;
      transcripts = myTranscripts(caller);
      packets = myPackets(caller);
      exportedAt = now;
    };
    let body = switch (format) {
      case (#humanReadable) { KnowledgeLib.renderHumanReadable(export) };
      case (#structured) { KnowledgeLib.renderStructured(export) };
    };
    #success({ format; body; renderedAt = now });
  };
};
