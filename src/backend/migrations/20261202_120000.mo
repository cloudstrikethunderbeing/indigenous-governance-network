import Map "mo:core/Map";
import Principal "mo:core/Principal";

module {
  // One Realtime Intelligence — server-minted realtime session tracking.
  //
  // Adds one new stable field:
  //   * intelligenceRealtimeSessions — one tracked realtime session per
  //     provider session id, so the backend can enforce the allowance, report
  //     the genuine provider failure and signal that an active session must
  //     terminate.
  //
  // This migration uses the subset form: it lists only the new top-level
  // field, so every other stable field carries through unchanged. Migrations
  // must be self-contained (no project imports), so these mirror — but do not
  // import from — the project types.

  type VoiceSessionState = {
    #active;
    #ended;
    #terminated;
  };

  type VoiceTerminationReason = {
    #emergencyShutdown;
    #allowanceExhausted;
    #providerRevoked;
  };

  type VoiceSessionRecord = {
    sessionId : Text;
    owner : Principal;
    model : Text;
    voice : Text;
    state : VoiceSessionState;
    terminationReason : ?VoiceTerminationReason;
    startedAt : Int;
    endedAt : ?Int;
  };

  public type OldActor = {};

  public type NewActor = {
    intelligenceRealtimeSessions : Map.Map<Text, VoiceSessionRecord>;
  };

  public func migration(_old : OldActor) : NewActor {
    {
      intelligenceRealtimeSessions = Map.empty();
    };
  };
};
