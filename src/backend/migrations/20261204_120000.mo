import Map "mo:core/Map";

module {
  // V59 core reliability. Subset migration:
  //   * Kin settings gain micSensitivity = #natural and pushToTalk = false.
  //   * Saved time zones gain manualOverride = true (every zone saved so far
  //     was an explicit choice through setMyTimeZone).
  //   * New visitor conversation state (disabled until an administrator
  //     enables it; conservative caps 3 concurrent, 50 per day, 600 second
  //     lifetime) and an empty per-caller realtime exchange turn-id map.
  // All other state carries through unchanged.
  type Timestamp = Int;

  type KinVoice = {
    #alloy;
    #ash;
    #ballad;
    #coral;
    #echo;
    #sage;
    #shimmer;
    #verse;
    #marin;
    #cedar;
  };

  type KinPersonality = { #warm; #curious; #calm; #direct; #playful };

  type KinAvatarStyle = { #earth; #water; #fire; #air };

  type KinEnvironment = {
    #riverbank;
    #forest;
    #meadow;
    #mountain;
    #ocean;
    #desert;
    #night;
  };

  type KinOnboardingStatus = { #notStarted; #skipped; #completed };

  type KinMicSensitivity = { #natural; #reducedSensitivity; #exhibition };

  type OldKinSettings = {
    name : Text;
    voice : KinVoice;
    personality : KinPersonality;
    avatar : KinAvatarStyle;
    environment : KinEnvironment;
    onboarding : KinOnboardingStatus;
    updatedAt : ?Timestamp;
  };

  type NewKinSettings = {
    name : Text;
    voice : KinVoice;
    personality : KinPersonality;
    avatar : KinAvatarStyle;
    environment : KinEnvironment;
    onboarding : KinOnboardingStatus;
    micSensitivity : KinMicSensitivity;
    pushToTalk : Bool;
    updatedAt : ?Timestamp;
  };

  type OldTimeZoneSetting = {
    ianaName : Text;
    updatedAt : Timestamp;
  };

  type NewTimeZoneSetting = {
    ianaName : Text;
    manualOverride : Bool;
    updatedAt : Timestamp;
  };

  type VisitorConversationSettings = {
    enabled : Bool;
    maxConcurrentSessions : Nat;
    maxSessionsPerDay : Nat;
    sessionLifetimeSeconds : Nat;
  };

  type VisitorConversationRecord = {
    visitorSessionId : Text;
    providerSessionId : Text;
    startedAt : Int;
    expiresAt : Int;
  };

  type VisitorConversationState = {
    var settings : VisitorConversationSettings;
    sessions : Map.Map<Text, VisitorConversationRecord>;
    var dayIndex : Int;
    var sessionsToday : Nat;
    var nextSessionId : Nat;
  };

  public type OldActor = {
    kinSettings : Map.Map<Principal, OldKinSettings>;
    userTimeZones : Map.Map<Principal, OldTimeZoneSetting>;
  };

  public type NewActor = {
    kinSettings : Map.Map<Principal, NewKinSettings>;
    userTimeZones : Map.Map<Principal, NewTimeZoneSetting>;
    visitorConversation : VisitorConversationState;
    realtimeExchangeTurnIds : Map.Map<Principal, Map.Map<Text, Int>>;
  };

  public func migration(old : OldActor) : NewActor {
    {
      kinSettings = old.kinSettings.map(
        func(_, s) = { s with micSensitivity = #natural; pushToTalk = false }
      );
      userTimeZones = old.userTimeZones.map(
        func(_, z) = { z with manualOverride = true }
      );
      visitorConversation = {
        var settings = {
          enabled = false;
          maxConcurrentSessions = 3;
          maxSessionsPerDay = 50;
          sessionLifetimeSeconds = 600;
        };
        sessions = Map.empty();
        var dayIndex = 0;
        var sessionsToday = 0;
        var nextSessionId = 0;
      };
      realtimeExchangeTurnIds = Map.empty();
    };
  };
};
