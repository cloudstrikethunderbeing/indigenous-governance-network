// SOVEREIGN OS — Knowledge in Packets (KIP) contracts.
//
// Additive to every existing domain. This module declares the shared shapes
// for consent-based transcript persistence, transcript search, download and
// export, and the provider-independent knowledge packets extracted from
// authorized conversations.
//
// Sovereignty model: persistent knowledge lives on ICP, independent of any
// external LLM provider. Every packet carries its provenance — the source
// conversation it came from — and its epistemic label, so a user-confirmed
// fact, a verified fact and an AI-inferred fact are never merged. A person can
// inspect, correct, export, delete and disable both their transcripts and
// their knowledge packets. Private personal knowledge is kept separate from
// shared organizational knowledge and is shared only through explicit
// authorization.
import Common "common";
import Engine "engine";
import MemoryLib "../domains/memory";

module {
  // Shared types reused from the common module.
  public type Timestamp = Common.Timestamp;

  // ---------------------------------------------------------------------
  // Identifiers
  // ---------------------------------------------------------------------

  public type TranscriptId = Nat;
  public type TranscriptMessageId = Nat;
  public type KnowledgePacketId = Nat;

  // ---------------------------------------------------------------------
  // Transcripts
  //
  // A transcript is one persisted conversation session. It carries a stable
  // session identifier, its owner, the surface it was recorded on, its
  // timestamps and its ordered messages. Persistence is consent-based: a
  // transcript is only stored after the owner has consented.
  // ---------------------------------------------------------------------

  // The conversational surface a transcript was recorded on.
  public type TranscriptSurface = {
    // The typed Sidekick conversation.
    #sidekick;
    // The native realtime voice conversation.
    #realtime;
  };

  // One message in a persisted transcript.
  public type TranscriptMessage = {
    id : TranscriptMessageId;
    // Who spoke.
    speaker : Engine.SidekickSpeaker;
    // The message text.
    text : Text;
    // When the message was recorded, in nanoseconds since the epoch.
    timestamp : Timestamp;
  };

  // A persisted conversation transcript.
  public type Transcript = {
    id : TranscriptId;
    // The stable session identifier, so a transcript correlates across
    // reloads and devices.
    sessionId : Text;
    // The principal whose conversation this is.
    owner : Principal;
    // The surface it was recorded on.
    surface : TranscriptSurface;
    // The Nation the conversation was scoped to; 0 when not Nation-scoped.
    nation : Nat;
    // The ordered messages.
    messages : [TranscriptMessage];
    // When the transcript was first persisted, in nanoseconds since the epoch.
    createdAt : Timestamp;
    // When the transcript was last appended to, in nanoseconds since the epoch.
    updatedAt : Timestamp;
  };

  // A transcript summary for a list view, without the full message list.
  public type TranscriptSummary = {
    id : TranscriptId;
    sessionId : Text;
    surface : TranscriptSurface;
    nation : Nat;
    messageCount : Nat;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Knowledge packets
  //
  // A knowledge packet is one extracted, provider-independent unit of
  // knowledge. Its `label` records whether the person confirmed it, whether it
  // was verified against an authorized source, or whether it was inferred by
  // AI. Its `source` links it back to the originating conversation.
  // ---------------------------------------------------------------------

  // The epistemic label of a knowledge packet. The three are never merged.
  public type KnowledgeLabel = {
    // Stated or confirmed by the person.
    #userConfirmed;
    // Verified against an authorized source.
    #verified;
    // Inferred by AI; advisory only.
    #aiInferred;
  };

  // The provenance of a knowledge packet: the conversation it came from.
  public type KnowledgeSource = {
    // The transcript the packet was extracted from, when a transcript was
    // stored; null for knowledge from the current conversation without one.
    transcriptId : ?TranscriptId;
    // The stable session identifier of that transcript.
    sessionId : Text;
    // The message the packet was extracted from, when one message is the
    // origin.
    messageId : ?TranscriptMessageId;
    // When the packet was extracted, in nanoseconds since the epoch.
    extractedAt : Timestamp;
  };

  // The visibility of a knowledge packet. Personal knowledge is private to its
  // owner; shared knowledge is visible to an authorized team, organization or
  // Nation only through explicit authorization.
  public type KnowledgeVisibility = {
    // Private to the owner.
    #personal;
    // Shared with one Nation.
    #nation : Nat;
  };

  // One knowledge packet.
  public type KnowledgePacket = {
    id : KnowledgePacketId;
    // The principal whose knowledge this is.
    owner : Principal;
    // The plain-language topic or category of the packet.
    topic : Text;
    // The packet's content.
    content : Text;
    // The epistemic label. (`label` is a reserved Motoko keyword, so the field
    // is named `labelText`.)
    labelText : KnowledgeLabel;
    // The provenance.
    source : KnowledgeSource;
    // The visibility.
    visibility : KnowledgeVisibility;
    // The owner-controlled privacy: private (default), discoverable or
    // restricted.
    privacy : Common.KnowledgePrivacy;
    // Whether the packet is active; a disabled packet is retained but not
    // surfaced.
    active : Bool;
    // When the packet was created, in nanoseconds since the epoch.
    createdAt : Timestamp;
    // When the packet was last corrected, in nanoseconds since the epoch.
    updatedAt : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Knowledge privacy
  // ---------------------------------------------------------------------

  // Why an owner-only privacy change was refused.
  public type PrivacyUpdateError = {
    // The fact or packet does not exist.
    #notFound;
    // The fact or packet belongs to someone else.
    #notOwner;
  };

  // The result of changing one item's privacy: the privacy now stored.
  public type PrivacyUpdateResult = {
    #ok : Common.KnowledgePrivacy;
    #err : PrivacyUpdateError;
  };

  // A Living Profile fact as returned to its owner, with its privacy.
  public type LivingProfileFactView = {
    id : Nat;
    category : MemoryLib.LivingProfileCategory;
    value : Text;
    source : Engine.MemorySource;
    consent : Bool;
    active : Bool;
    createdAt : Timestamp;
    updatedAt : Timestamp;
    corrections : [MemoryLib.LivingProfileCorrection];
    status : Common.ProfileFactStatus;
    privacy : Common.KnowledgePrivacy;
  };

  // ---------------------------------------------------------------------
  // Results
  // ---------------------------------------------------------------------

  // The result of a knowledge or transcript operation.
  public type KnowledgeResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // The result of persisting a transcript message.
  public type TranscriptAppendResult = {
    #success : { transcriptId : TranscriptId; messageId : TranscriptMessageId };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // The result of extracting a knowledge packet.
  public type KnowledgeExtractResult = {
    #success : { packetId : KnowledgePacketId };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Export
  //
  // A portable export of one person's transcripts and knowledge packets, in a
  // structured form the frontend renders as human-readable text or JSON.
  // ---------------------------------------------------------------------

  public type KnowledgeExport = {
    owner : Principal;
    transcripts : [Transcript];
    packets : [KnowledgePacket];
    exportedAt : Timestamp;
  };

  // The consent state for transcript persistence and knowledge extraction.
  public type KnowledgeConsent = {
    // Whether transcripts are persisted by default after informed consent.
    transcriptRetention : Bool;
    // Whether knowledge is progressively extracted from authorized
    // conversations.
    knowledgeExtraction : Bool;
    // When the consent was last changed, in nanoseconds since the epoch.
    updatedAt : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Transcript search
  // ---------------------------------------------------------------------

  // One transcript search hit: the matching transcript summary plus the
  // matching messages, so the caller sees why it matched.
  public type TranscriptSearchHit = {
    transcript : TranscriptSummary;
    // The messages whose text matched the search term.
    matches : [TranscriptMessage];
  };

  // The result of a transcript search.
  public type TranscriptSearchResult = {
    #success : { hits : [TranscriptSearchHit] };
    #permissionDenied : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Transcript and knowledge export formats
  // ---------------------------------------------------------------------

  // The requested export format. `#humanReadable` is plain Markdown text;
  // `#structured` is JSON.
  public type KnowledgeExportFormat = {
    #humanReadable;
    #structured;
  };

  // A rendered export: the format and the rendered body.
  public type KnowledgeExportDocument = {
    format : KnowledgeExportFormat;
    // The rendered export body.
    body : Text;
    // When the export was rendered, in nanoseconds since the epoch.
    renderedAt : Timestamp;
  };

  // The result of rendering an export.
  public type KnowledgeExportResult = {
    #success : KnowledgeExportDocument;
    #permissionDenied : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Consent results
  // ---------------------------------------------------------------------

  // The result of reading or updating the caller's consent state.
  public type KnowledgeConsentResult = {
    #success : KnowledgeConsent;
    #permissionDenied : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Idempotent voice-turn persistence
  //
  // A voice turn is persisted exactly once. The turn key makes a repeated
  // write for the same turn a no-op, so a retried or duplicated browser
  // report never creates a second transcript message.
  // ---------------------------------------------------------------------

  // One persisted voice-turn key: the turn key and the transcript message it
  // produced, so a repeated write for the same turn is a no-op.
  public type VoiceTurnKey = {
    key : Text;
    transcriptId : TranscriptId;
    messageId : TranscriptMessageId;
  };

  // The result of persisting one voice turn.
  public type VoiceTurnPersistResult = {
    // The turn was newly persisted.
    #persisted : { transcriptId : TranscriptId; messageId : TranscriptMessageId };
    // The turn was already persisted; nothing was written.
    #duplicate : { transcriptId : TranscriptId; messageId : TranscriptMessageId };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };
};
