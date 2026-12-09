import Map "mo:core/Map";

module {
  // Adds optional pronunciation guidance to every Living Languages entry.
  // Existing entries get pronunciation = null; everything else is preserved.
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

  type OldLanguageEntry = {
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

  type NewLanguageEntry = {
    id : Nat;
    nationId : Nat;
    term : Text;
    translation : Text;
    meaning : Text;
    pronunciation : ?Text;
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

  type OldLanguageStore = {
    entries : Map.Map<Nat, OldLanguageEntry>;
    limits : Map.Map<Nat, LanguageLimits>;
    vocabulary : Map.Map<Principal, Map.Map<Nat, SavedVocabularyItem>>;
    var nextEntryId : Nat;
    var nextVocabularyId : Nat;
  };

  type NewLanguageStore = {
    entries : Map.Map<Nat, NewLanguageEntry>;
    limits : Map.Map<Nat, LanguageLimits>;
    vocabulary : Map.Map<Principal, Map.Map<Nat, SavedVocabularyItem>>;
    var nextEntryId : Nat;
    var nextVocabularyId : Nat;
  };

  public type OldActor = {
    languageStore : OldLanguageStore;
  };

  public type NewActor = {
    languageStore : NewLanguageStore;
  };

  public func migration(old : OldActor) : NewActor {
    let store = old.languageStore;
    {
      languageStore = {
        entries = store.entries.map(
          func(_, entry) { { entry with pronunciation = null : ?Text } }
        );
        limits = store.limits;
        vocabulary = store.vocabulary;
        var nextEntryId = store.nextEntryId;
        var nextVocabularyId = store.nextVocabularyId;
      };
    };
  };
};
