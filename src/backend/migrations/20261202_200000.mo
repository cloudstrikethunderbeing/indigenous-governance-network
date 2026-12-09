import Map "mo:core/Map";
import Principal "mo:core/Principal";

module {
  // Realtime voice repair — the documented realtime model default.
  //
  // The invalid `gpt-realtime-2.1` identifier is removed from every catalogue,
  // default and projection. The documented `gpt-realtime` model becomes the
  // default. This migration rewrites the stored realtime voice selection only
  // when it still holds the retired identifier, so an administrator's saved
  // selection is preserved otherwise.
  //
  // This migration uses the subset form: it lists only the field it changes,
  // so every other stable field carries through unchanged. Migrations must be
  // self-contained (no project imports), so these mirror — but do not import
  // from — the project types.

  type RealtimeVoiceSelectionState = {
    var model : Text;
    var voice : Text;
  };

  public type OldActor = {
    intelligenceRealtimeSelection : RealtimeVoiceSelectionState;
  };

  public type NewActor = {
    intelligenceRealtimeSelection : RealtimeVoiceSelectionState;
  };

  public func migration(old : OldActor) : NewActor {
    let model = if (old.intelligenceRealtimeSelection.model == "gpt-realtime-2.1") {
      "gpt-realtime";
    } else {
      old.intelligenceRealtimeSelection.model;
    };
    {
      intelligenceRealtimeSelection = {
        var model = model;
        var voice = old.intelligenceRealtimeSelection.voice;
      };
    };
  };
};
