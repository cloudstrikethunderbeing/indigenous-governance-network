// SOVEREIGN OS — Idempotent voice-turn persistence contract.
//
// Additive to the knowledge layer. This mixin declares the endpoint that
// persists each voice turn exactly once, keyed by a turn key that makes a
// repeated write for the same turn a no-op.
//
// Persistence only happens when transcript retention consent is enabled for
// the caller. The turn key is recorded per caller, so a retried or duplicated
// browser report never creates a second transcript message.
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Engine "../types/engine";
import Knowledge "../types/knowledge";
import ConversationTypes "../types/conversation";

mixin (
  accessControlState : AccessControl.AccessControlState,
  transcripts : Map.Map<Knowledge.TranscriptId, Knowledge.Transcript>,
  knowledgeConsent : Map.Map<Principal, Knowledge.KnowledgeConsent>,
  voiceTurnKeys : Map.Map<Principal, Map.Map<Text, Knowledge.VoiceTurnKey>>,
  counters : {
    var nextTranscriptId : Nat;
    var nextTranscriptMessageId : Nat;
  },
) {
  // Whether the caller is a signed-in (non-anonymous) principal.
  func isSignedInVoice(caller : Principal) : Bool {
    not caller.isAnonymous();
  };

  // Whether turns may be saved for the caller, from the single retention
  // decision shared with typed turns: only when transcripts are on.
  func transcriptRetentionEnabledFor(caller : Principal) : Bool {
    ConversationTypes.decideRetention(Map.empty(), knowledgeConsent, Map.empty(), caller).saveTurns;
  };

  // The caller's own turn keys, or an empty map when none exist.
  func turnKeysFor(caller : Principal) : Map.Map<Text, Knowledge.VoiceTurnKey> {
    switch (voiceTurnKeys.get(caller)) {
      case (?m) { m };
      case null {
        let m = Map.empty<Text, Knowledge.VoiceTurnKey>();
        voiceTurnKeys.add(caller, m);
        m;
      };
    };
  };

  // Persist one voice turn exactly once. A repeated write for the same turn
  // key is a no-op that reports the already-persisted message.
  public shared ({ caller }) func persistVoiceTurn(
    turnKey : Text,
    sessionId : Text,
    nation : Nat,
    speaker : Engine.SidekickSpeaker,
    text : Text,
  ) : async Knowledge.VoiceTurnPersistResult {
    if (not isSignedInVoice(caller)) {
      return #permissionDenied({ message = "Sign in to retain your conversations." });
    };
    if (not transcriptRetentionEnabledFor(caller)) {
      return #permissionDenied({
        message = "Transcript retention is turned off for you. Turn it on to save conversations.";
      });
    };
    if (turnKey.size() == 0) {
      return #needsClarification({ message = "A voice turn needs a turn key." });
    };
    if (sessionId.size() == 0) {
      return #needsClarification({ message = "A voice turn needs a session identifier." });
    };
    if (text.size() == 0) {
      return #needsClarification({ message = "A voice turn needs some text." });
    };
    let keys = turnKeysFor(caller);
    // A repeated write for the same turn key is a no-op.
    switch (keys.get(turnKey)) {
      case (?existing) {
        return #duplicate({ transcriptId = existing.transcriptId; messageId = existing.messageId });
      };
      case null {};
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
    let transcriptId = switch (existing) {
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
        t.id;
      };
      case null {
        let id = counters.nextTranscriptId;
        counters.nextTranscriptId += 1;
        transcripts.add(id, {
          id;
          sessionId;
          owner = caller;
          surface = #realtime;
          nation;
          messages = [message];
          createdAt = now;
          updatedAt = now;
        });
        id;
      };
    };
    keys.add(turnKey, { key = turnKey; transcriptId; messageId });
    #persisted({ transcriptId; messageId });
  };
};
