import Map "mo:core/Map";

module {
  // Visual Intelligence: image generation settings, saved Future Concept
  // images, pending generated concept images and per-caller image usage.
  // New separate state only; every existing field carries through unchanged.
  type Timestamp = Int;
  type ExternalBlob = Blob;

  type ConnectionTestResult = {
    #succeeded : { message : Text };
    #failed : { message : Text };
  };

  type ImageQuality = { #low; #medium; #high };

  type ImageGenerationSettings = {
    model : Text;
    enabled : Bool;
    lastCheck : ?ConnectionTestResult;
    checkedModel : ?Text;
    lastCheckAt : ?Timestamp;
    lastFailureReason : ?Text;
    visitorImagesEnabled : Bool;
    perSessionCap : Nat;
    dailyCap : Nat;
    updatedAt : ?Timestamp;
  };

  type FutureConceptImage = {
    image : ExternalBlob;
    contentType : Text;
    model : Text;
    quality : ImageQuality;
    size : Text;
    generatedAt : Timestamp;
    generatedBy : Principal;
  };

  type GeneratedImage = {
    imageId : Text;
    bytes : Blob;
    image : ?ExternalBlob;
    contentType : Text;
    model : Text;
    quality : ImageQuality;
    size : Text;
    generatedAt : Timestamp;
  };

  type ImageUsageState = {
    dayIndex : Int;
    dailyCount : Nat;
    sessionKey : Text;
    sessionCount : Nat;
  };

  public type OldActor = {};

  public type NewActor = {
    imageGenerationState : { var settings : ImageGenerationSettings };
    futureConceptImages : Map.Map<Text, FutureConceptImage>;
    pendingConceptImages : Map.Map<Text, GeneratedImage>;
    imageUsage : Map.Map<Principal, ImageUsageState>;
  };

  public func migration(_ : OldActor) : NewActor {
    {
      imageGenerationState = {
        var settings = {
          model = "gpt-image-2";
          enabled = false;
          lastCheck = null;
          checkedModel = null;
          lastCheckAt = null;
          lastFailureReason = null;
          visitorImagesEnabled = false;
          perSessionCap = 3;
          dailyCap = 20;
          updatedAt = null;
        };
      };
      futureConceptImages = Map.empty();
      pendingConceptImages = Map.empty();
      imageUsage = Map.empty();
    };
  };
};
