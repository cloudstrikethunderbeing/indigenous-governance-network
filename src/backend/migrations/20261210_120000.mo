import Map "mo:core/Map";

module {
  // Living Languages store and the Kin pending-confirmation store, both new
  // and empty. No existing state changes.
  type Timestamp = Int;

  type LanguageAccessLevel = {
    #private_;
    #communityOnly;
    #restricted : [Principal];
    #public_;
  };

  type LanguageClassification = { #verified; #contributed; #aiGenerated; #corrected };

  type LanguageEntryStatus = { #pendingReview; #approved; #restricted; #withdrawn };

  type ConsentRecord = {
    speakerName : ?Text;
    consentGiven : Bool;
    scope : Text;
    recordedBy : Principal;
    recordedAt : Timestamp;
    aiUseAllowed : Bool;
  };

  type CorrectionEvent = {
    by : Principal;
    at : Timestamp;
    previousTerm : Text;
    previousTranslation : Text;
    previousMeaning : Text;
    previousClassification : LanguageClassification;
    previousStatus : LanguageEntryStatus;
    note : Text;
  };

  type LanguageEntry = {
    id : Nat;
    nationId : Nat;
    term : Text;
    translation : Text;
    meaning : Text;
    language : Text;
    dialect : Text;
    notes : Text;
    accessLevel : LanguageAccessLevel;
    classification : LanguageClassification;
    status : LanguageEntryStatus;
    contributor : Principal;
    consent : ConsentRecord;
    recording : ?Blob;
    durationSeconds : Nat;
    sizeBytes : Nat;
    correctionHistory : [CorrectionEvent];
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  type LanguageLimits = {
    maxRecordingSeconds : Nat;
    maxRecordingBytes : Nat;
    maxStorageBytes : Nat;
  };

  type SavedVocabularyItem = {
    id : Nat;
    entryId : ?Nat;
    term : Text;
    translation : Text;
    language : Text;
    savedAt : Timestamp;
  };

  type LanguageStore = {
    entries : Map.Map<Nat, LanguageEntry>;
    limits : Map.Map<Nat, LanguageLimits>;
    vocabulary : Map.Map<Principal, Map.Map<Nat, SavedVocabularyItem>>;
    var nextEntryId : Nat;
    var nextVocabularyId : Nat;
  };

  type KinPendingActionRecord = {
    id : Nat;
    owner : Principal;
    toolName : Text;
    argumentsJson : Text;
    summary : Text;
    createdAt : Timestamp;
    expiresAt : Timestamp;
  };

  type KinPendingStore = {
    actions : Map.Map<Nat, KinPendingActionRecord>;
    var nextId : Nat;
  };

  public type OldActor = {};

  public type NewActor = {
    languageStore : LanguageStore;
    kinPendingStore : KinPendingStore;
  };

  public func migration(_ : OldActor) : NewActor {
    {
      languageStore = {
        entries = Map.empty();
        limits = Map.empty();
        vocabulary = Map.empty();
        var nextEntryId = 1;
        var nextVocabularyId = 1;
      };
      kinPendingStore = {
        actions = Map.empty();
        var nextId = 1;
      };
    };
  };
};
