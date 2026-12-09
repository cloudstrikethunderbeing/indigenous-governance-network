import Map "mo:core/Map";

module {
  // Kin settings gain firstPerson = true, conversationalStyle = #balanced and
  // relationshipContext = "". Every existing value is kept. Subset migration:
  // all other state carries through unchanged.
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

  type KinConversationalStyle = {
    #balanced;
    #concise;
    #detailed;
    #reflective;
    #conversational;
  };

  type OldKinSettings = {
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

  type NewKinSettings = {
    name : Text;
    voice : KinVoice;
    personality : KinPersonality;
    avatar : KinAvatarStyle;
    environment : KinEnvironment;
    onboarding : KinOnboardingStatus;
    micSensitivity : KinMicSensitivity;
    pushToTalk : Bool;
    firstPerson : Bool;
    conversationalStyle : KinConversationalStyle;
    relationshipContext : Text;
    updatedAt : ?Timestamp;
  };

  public type OldActor = {
    kinSettings : Map.Map<Principal, OldKinSettings>;
  };

  public type NewActor = {
    kinSettings : Map.Map<Principal, NewKinSettings>;
  };

  public func migration(old : OldActor) : NewActor {
    {
      kinSettings = old.kinSettings.map(
        func(_, s) = {
          s with
          firstPerson = true;
          conversationalStyle = #balanced;
          relationshipContext = "";
        }
      );
    };
  };
};
