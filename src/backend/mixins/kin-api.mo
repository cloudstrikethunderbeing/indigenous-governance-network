import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Char "mo:core/Char";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Nat "mo:core/Nat";
import Types "../types/kin";
import Sov "../lib/sov-knowledge";
import SovKnowledgeTypes "../types/sov-knowledge";

// Kin — the caller's personal Companion settings. Every endpoint reads or
// writes only the caller's own record; anonymous callers receive the default
// Kin and can never write.
mixin (kinSettings : Map.Map<Principal, Types.KinSettings>) {

  // Saved settings for the caller, or the defaults (name "Kin") when none.
  public shared query ({ caller }) func getMyKinSettings() : async Types.KinSettings {
    if (caller.isAnonymous()) return Types.defaultSettings();
    kinSettings.get(caller) ?? Types.defaultSettings();
  };

  // Partial update with validation (name trimmed, 1..32 characters).
  public shared ({ caller }) func updateMyKinSettings(update : Types.KinSettingsUpdate) : async Types.KinResult {
    if (caller.isAnonymous()) return #err(#anonymous);
    let current = kinSettings.get(caller) ?? Types.defaultSettings();
    let name = switch (update.name) {
      case (null) { current.name };
      case (?raw) {
        let trimmed = raw.trim(#predicate(func c = c.isWhitespace()));
        if (trimmed.size() == 0 or trimmed.size() > 32) {
          return #err(#invalidName("Kin's name must be between 1 and 32 characters."));
        };
        trimmed;
      };
    };
    let relationshipContext = switch (update.relationshipContext) {
      case (null) { current.relationshipContext };
      case (?raw) {
        let trimmed = raw.trim(#predicate(func c = c.isWhitespace()));
        if (trimmed.size() > Types.maxRelationshipContextChars) {
          return #err(#invalidRelationshipContext("Relationship context must be at most " # Types.maxRelationshipContextChars.toText() # " characters."));
        };
        trimmed;
      };
    };
    let saved : Types.KinSettings = {
      name;
      voice = update.voice ?? current.voice;
      personality = update.personality ?? current.personality;
      avatar = update.avatar ?? current.avatar;
      environment = update.environment ?? current.environment;
      onboarding = current.onboarding;
      micSensitivity = update.micSensitivity ?? current.micSensitivity;
      pushToTalk = update.pushToTalk ?? current.pushToTalk;
      firstPerson = update.firstPerson ?? current.firstPerson;
      conversationalStyle = update.conversationalStyle ?? current.conversationalStyle;
      relationshipContext;
      updatedAt = ?Time.now();
    };
    kinSettings.add(caller, saved);
    #ok(saved);
  };

  public shared ({ caller }) func setKinOnboardingStatus(status : Types.KinOnboardingStatus) : async Types.KinResult {
    if (caller.isAnonymous()) return #err(#anonymous);
    let current = kinSettings.get(caller) ?? Types.defaultSettings();
    let saved = { current with onboarding = status; updatedAt = ?Time.now() };
    kinSettings.add(caller, saved);
    #ok(saved);
  };

  public query func listKinVoiceOptions() : async [Types.KinVoiceOption] {
    Types.voiceOptions();
  };

  // Shared, read-only SOV foundational knowledge sections for any signed-in
  // caller. Never includes founder-only private context.
  public shared query ({ caller }) func getSovFoundationalKnowledge() : async [SovKnowledgeTypes.SovKnowledgeSection] {
    if (caller.isAnonymous()) return [];
    Sov.sharedSections();
  };
};
