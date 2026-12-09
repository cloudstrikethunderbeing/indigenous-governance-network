import Map "mo:core/Map";
import Principal "mo:core/Principal";

module {
  // Native realtime voice — server-side session tracking, the administrator
  // realtime voice model selection, and the external AI processing disclosure
  // acknowledgement.
  //
  // Adds three new stable fields:
  //   * intelligenceVoiceSessions — one tracked realtime voice session per
  //     provider session id, so the backend can enforce the allowance and
  //     signal that an active session must terminate.
  //   * intelligenceRealtimeSelection — the administrator-selected realtime
  //     voice model and voice, kept separate from the text model.
  //   * externalAiDisclosures — one disclosure acknowledgement per member.
  //
  // This migration uses the subset form: it lists only the new top-level
  // fields, so every other stable field carries through unchanged. Migrations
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

  type RealtimeVoiceSelectionState = {
    var model : Text;
    var voice : Text;
  };

  type ExternalAiDisclosureState = {
    var acknowledged : Bool;
    var acknowledgedAt : ?Int;
  };

  public type OldActor = {};

  public type NewActor = {
    intelligenceVoiceSessions : Map.Map<Text, VoiceSessionRecord>;
    intelligenceRealtimeSelection : RealtimeVoiceSelectionState;
    externalAiDisclosures : Map.Map<Principal, ExternalAiDisclosureState>;
    deployedVersion : Text;
    buildTimestamp : Int;
  };

  public func migration(_old : OldActor) : NewActor {
    {
      intelligenceVoiceSessions = Map.empty();
      intelligenceRealtimeSelection = { var model = "gpt-realtime"; var voice = "alloy" };
      externalAiDisclosures = Map.empty();
      deployedVersion = "sovereign-os-backend-2026.12.01";
      buildTimestamp = 1_764_547_200_000_000_000;
    };
  };
};
