// SOVEREIGN OS — Knowledge in Packets (KIP) domain logic.
//
// Provider-independent knowledge extraction and organization. This module
// holds the pure helpers the knowledge API mixin calls: consent defaults,
// transcript and packet construction, search matching, and export rendering.
// It owns no state; the mixin passes the caller's stored collections in.
//
// Sovereignty model: persistent knowledge lives on ICP, independent of any
// external LLM provider. Every packet carries its provenance and its
// epistemic label, so user-confirmed, verified and AI-inferred knowledge are
// never merged. Private personal knowledge is kept separate from shared
// organizational knowledge.
import Knowledge "../types/knowledge";
import Engine "../types/engine";
import Common "../types/common";
import Map "mo:core/Map";
import Principal "mo:core/Principal";

module {
  // Create or update the owner's knowledge packet for a topic. A packet that
  // repeats an existing topic updates it instead of duplicating it; an
  // inferred packet never overwrites a confirmed or verified label, and a
  // confirmed or verified packet upgrades an inferred one. Returns the id.
  public func upsertPacket(
    knowledgePackets : Map.Map<Knowledge.KnowledgePacketId, Knowledge.KnowledgePacket>,
    counters : { var nextKnowledgePacketId : Nat },
    owner : Principal,
    topic : Text,
    content : Text,
    labelText : Knowledge.KnowledgeLabel,
    source : Knowledge.KnowledgeSource,
    visibility : Knowledge.KnowledgeVisibility,
    now : Int,
  ) : Knowledge.KnowledgePacketId {
    let existing = knowledgePackets.values().find(func(p : Knowledge.KnowledgePacket) : Bool =
      Principal.equal(p.owner, owner) and p.topic.toLower() == topic.toLower()
    );
    switch (existing) {
      case (?p) {
        let mergedLabel = switch (p.labelText, labelText) {
          case (#aiInferred, other) { other };
          case (current, _) { current };
        };
        knowledgePackets.add(p.id, { p with topic; content; labelText = mergedLabel; source; visibility; updatedAt = now });
        p.id;
      };
      case null {
        let id = counters.nextKnowledgePacketId;
        counters.nextKnowledgePacketId += 1;
        knowledgePackets.add(id, {
          id;
          owner;
          topic;
          content;
          labelText;
          source;
          visibility;
          privacy = #private_;
          active = true;
          createdAt = now;
          updatedAt = now;
        });
        id;
      };
    };
  };

  // The default consent state for a caller who has never recorded one:
  // transcript retention and knowledge extraction both off until the person
  // gives informed consent.
  public func defaultConsent() : Knowledge.KnowledgeConsent {
    {
      transcriptRetention = false;
      knowledgeExtraction = false;
      updatedAt = 0;
    };
  };

  // Whether a transcript message's text matches a case-insensitive search
  // term.
  public func messageMatches(text : Text, term : Text) : Bool {
    let needle = term.toLower();
    if (needle.size() == 0) { return false };
    text.toLower().contains(#text needle);
  };

  // Whether a knowledge packet's topic or content matches a case-insensitive
  // search term.
  public func packetMatches(packet : Knowledge.KnowledgePacket, term : Text) : Bool {
    let needle = term.toLower();
    if (needle.size() == 0) { return false };
    packet.topic.toLower().contains(#text needle) or packet.content.toLower().contains(#text needle);
  };

  // The plain-language label for an epistemic knowledge label.
  public func labelText(labelText : Knowledge.KnowledgeLabel) : Text {
    switch (labelText) {
      case (#userConfirmed) "User-confirmed";
      case (#verified) "Verified";
      case (#aiInferred) "AI-inferred";
    };
  };

  // The stable text tag for an epistemic label, used in the structured export.
  func labelTag(labelText : Knowledge.KnowledgeLabel) : Text {
    switch (labelText) {
      case (#userConfirmed) "userConfirmed";
      case (#verified) "verified";
      case (#aiInferred) "aiInferred";
    };
  };

  // The stable text tag for a transcript surface.
  func surfaceTag(surface : Knowledge.TranscriptSurface) : Text {
    switch (surface) {
      case (#sidekick) "sidekick";
      case (#realtime) "realtime";
    };
  };

  // The stable text tag for a packet's visibility.
  func visibilityTag(visibility : Knowledge.KnowledgeVisibility) : Text {
    switch (visibility) {
      case (#personal) "personal";
      case (#nation(n)) "nation:" # n.toText();
    };
  };

  // The stable text tag for a packet's owner-controlled privacy.
  func privacyTag(privacy : Common.KnowledgePrivacy) : Text {
    switch (privacy) {
      case (#private_) "private";
      case (#discoverable) "discoverable";
      case (#restricted) "restricted";
    };
  };

  // The stable text tag for a message speaker.
  func speakerTag(speaker : Engine.SidekickSpeaker) : Text {
    switch (speaker) {
      case (#user) "user";
      case (#sidekick) "sidekick";
    };
  };

  // Escape a text value for inclusion in a JSON string literal.
  func jsonEscape(text : Text) : Text {
    var out = "";
    for (c in text.toIter()) {
      let code = c.toNat32();
      if (c == '\"') {
        out := out # "\\\"";
      } else if (c == '\\') {
        out := out # "\\\\";
      } else if (c == '\n') {
        out := out # "\\n";
      } else if (c == '\r') {
        out := out # "\\r";
      } else if (c == '\t') {
        out := out # "\\t";
      } else if (code < 0x20) {
        out := out # " ";
      } else {
        out := out # c.toText();
      };
    };
    out;
  };

  // Render one person's transcripts and packets as a human-readable Markdown
  // document.
  public func renderHumanReadable(export : Knowledge.KnowledgeExport) : Text {
    var out = "# Your knowledge and conversations\n\n";
    out := out # "Exported " # export.exportedAt.toText() # " (nanoseconds since the epoch).\n\n";

    out := out # "## Conversations (" # export.transcripts.size().toText() # ")\n\n";
    if (export.transcripts.size() == 0) {
      out := out # "_No retained conversations._\n\n";
    };
    for (t in export.transcripts.values()) {
      out := out # "### Session " # t.sessionId # "\n\n";
      out := out # "- Surface: " # surfaceTag(t.surface) # "\n";
      out := out # "- Nation scope: " # (if (t.nation == 0) "personal" else t.nation.toText()) # "\n";
      out := out # "- Messages: " # t.messages.size().toText() # "\n";
      out := out # "- Created: " # t.createdAt.toText() # "\n";
      out := out # "- Updated: " # t.updatedAt.toText() # "\n\n";
      for (m in t.messages.values()) {
        let who = switch (m.speaker) {
          case (#user) "You";
          case (#sidekick) "Sidekick";
        };
        out := out # "**" # who # "** (" # m.timestamp.toText() # "): " # m.text # "\n\n";
      };
    };

    out := out # "## Knowledge packets (" # export.packets.size().toText() # ")\n\n";
    if (export.packets.size() == 0) {
      out := out # "_No retained knowledge packets._\n\n";
    };
    for (p in export.packets.values()) {
      out := out # "### " # p.topic # "\n\n";
      out := out # "- Label: " # labelText(p.labelText) # "\n";
      out := out # "- Visibility: " # visibilityTag(p.visibility) # "\n";
      out := out # "- Privacy: " # privacyTag(p.privacy) # "\n";
      out := out # "- Active: " # (if (p.active) "yes" else "no") # "\n";
      out := out # "- Source session: " # p.source.sessionId # "\n";
      out := out # "- Extracted: " # p.source.extractedAt.toText() # "\n\n";
      out := out # p.content # "\n\n";
    };
    out;
  };

  // Render one person's transcripts and packets as a structured JSON
  // document.
  public func renderStructured(export : Knowledge.KnowledgeExport) : Text {
    var out = "{\"owner\":\"" # jsonEscape(export.owner.toText()) # "\"";
    out := out # ",\"exportedAt\":" # export.exportedAt.toText();

    out := out # ",\"transcripts\":[";
    var firstT = true;
    for (t in export.transcripts.values()) {
      if (not firstT) { out := out # "," };
      firstT := false;
      out := out # "{\"id\":" # t.id.toText();
      out := out # ",\"sessionId\":\"" # jsonEscape(t.sessionId) # "\"";
      out := out # ",\"surface\":\"" # surfaceTag(t.surface) # "\"";
      out := out # ",\"nation\":" # t.nation.toText();
      out := out # ",\"createdAt\":" # t.createdAt.toText();
      out := out # ",\"updatedAt\":" # t.updatedAt.toText();
      out := out # ",\"messages\":[";
      var firstM = true;
      for (m in t.messages.values()) {
        if (not firstM) { out := out # "," };
        firstM := false;
        out := out # "{\"id\":" # m.id.toText();
        out := out # ",\"speaker\":\"" # speakerTag(m.speaker) # "\"";
        out := out # ",\"text\":\"" # jsonEscape(m.text) # "\"";
        out := out # ",\"timestamp\":" # m.timestamp.toText() # "}";
      };
      out := out # "]}";
    };
    out := out # "]";

    out := out # ",\"packets\":[";
    var firstP = true;
    for (p in export.packets.values()) {
      if (not firstP) { out := out # "," };
      firstP := false;
      out := out # "{\"id\":" # p.id.toText();
      out := out # ",\"topic\":\"" # jsonEscape(p.topic) # "\"";
      out := out # ",\"content\":\"" # jsonEscape(p.content) # "\"";
      out := out # ",\"label\":\"" # labelTag(p.labelText) # "\"";
      out := out # ",\"visibility\":\"" # visibilityTag(p.visibility) # "\"";
      out := out # ",\"privacy\":\"" # privacyTag(p.privacy) # "\"";
      out := out # ",\"active\":" # (if (p.active) "true" else "false");
      out := out # ",\"source\":{\"transcriptId\":" # (switch (p.source.transcriptId) {
        case (?tid) tid.toText();
        case null "null";
      });
      out := out # ",\"sessionId\":\"" # jsonEscape(p.source.sessionId) # "\"";
      out := out # ",\"messageId\":" # (switch (p.source.messageId) {
        case (?mid) mid.toText();
        case null "null";
      });
      out := out # ",\"extractedAt\":" # p.source.extractedAt.toText() # "}";
      out := out # ",\"createdAt\":" # p.createdAt.toText();
      out := out # ",\"updatedAt\":" # p.updatedAt.toText() # "}";
    };
    out := out # "]}";
    out;
  };
};
