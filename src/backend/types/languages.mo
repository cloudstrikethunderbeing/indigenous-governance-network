import Map "mo:core/Map";
import Storage "mo:caffeineai-object-storage/Storage";
import Common "common";

// Living Languages: community-controlled language entries per Nation, with
// consent, custodian review, correction history, recording limits and each
// person's saved vocabulary. Withdrawal and restrictions are always honoured.
module {
  public type LanguageEntryId = Nat;
  public type SavedVocabularyId = Nat;
  public type LanguageNationId = Nat;

  // `#private_` / `#public_` appear as `private` / `public` in Candid.
  public type LanguageAccessLevel = {
    #private_;
    #communityOnly;
    #restricted : [Principal];
    #public_;
  };

  public type LanguageClassification = {
    #verified;
    #contributed;
    #aiGenerated;
    #corrected;
  };

  public type LanguageEntryStatus = {
    #pendingReview;
    #approved;
    #restricted;
    #withdrawn;
  };

  public type ConsentRecord = {
    speakerName : ?Text;
    consentGiven : Bool;
    scope : Text;
    recordedBy : Principal;
    recordedAt : Common.Timestamp;
    // False unless the speaker explicitly allowed AI use.
    aiUseAllowed : Bool;
  };

  public type CorrectionEvent = {
    by : Principal;
    at : Common.Timestamp;
    previousTerm : Text;
    previousTranslation : Text;
    previousMeaning : Text;
    previousClassification : LanguageClassification;
    previousStatus : LanguageEntryStatus;
    note : Text;
  };

  public type LanguageEntry = {
    id : LanguageEntryId;
    nationId : LanguageNationId;
    term : Text;
    translation : Text;
    meaning : Text;
    // Optional reliable pronunciation guidance; null when none is known.
    pronunciation : ?Text;
    language : Text;
    dialect : Text;
    notes : Text;
    accessLevel : LanguageAccessLevel;
    classification : LanguageClassification;
    status : LanguageEntryStatus;
    contributor : Principal;
    consent : ConsentRecord;
    recording : ?Storage.ExternalBlob;
    durationSeconds : Nat;
    sizeBytes : Nat;
    correctionHistory : [CorrectionEvent];
    createdAt : Common.Timestamp;
    updatedAt : Common.Timestamp;
  };

  public type LanguageConsentInput = {
    speakerName : ?Text;
    consentGiven : Bool;
    scope : Text;
    aiUseAllowed : Bool;
  };

  public type LanguageEntryInput = {
    nationId : LanguageNationId;
    term : Text;
    translation : Text;
    meaning : Text;
    pronunciation : ?Text;
    language : Text;
    dialect : Text;
    notes : Text;
    accessLevel : LanguageAccessLevel;
    // Contributors may only submit #contributed or #aiGenerated.
    classification : LanguageClassification;
    consent : LanguageConsentInput;
    recording : ?Storage.ExternalBlob;
    durationSeconds : Nat;
    sizeBytes : Nat;
  };

  public type LanguageEntryUpdate = {
    term : Text;
    translation : Text;
    meaning : Text;
    pronunciation : ?Text;
    language : Text;
    dialect : Text;
    notes : Text;
    accessLevel : LanguageAccessLevel;
    consent : LanguageConsentInput;
    recording : ?Storage.ExternalBlob;
    durationSeconds : Nat;
    sizeBytes : Nat;
  };

  public type LanguageCorrectionInput = {
    term : Text;
    translation : Text;
    meaning : Text;
    note : Text;
  };

  public type LanguageEntryFilter = {
    language : ?Text;
    dialect : ?Text;
    classification : ?LanguageClassification;
  };

  public type LanguageLimits = {
    maxRecordingSeconds : Nat;
    maxRecordingBytes : Nat;
    maxStorageBytes : Nat;
  };

  public type SavedVocabularyItem = {
    id : SavedVocabularyId;
    entryId : ?LanguageEntryId;
    term : Text;
    translation : Text;
    language : Text;
    savedAt : Common.Timestamp;
  };

  public type SavedVocabularyInput = {
    entryId : ?LanguageEntryId;
    term : Text;
    translation : Text;
    language : Text;
  };

  public type NationLanguageSummary = {
    nationId : LanguageNationId;
    nationName : Text;
    languages : [Text];
    entryCount : Nat;
    canReview : Bool;
  };

  // What Kin may use: approved, AI-allowed, non-restricted, non-withdrawn
  // entries the caller can access. No consent or history details.
  public type KinLanguageMatch = {
    entryId : LanguageEntryId;
    nationId : LanguageNationId;
    term : Text;
    translation : Text;
    meaning : Text;
    pronunciation : ?Text;
    language : Text;
    dialect : Text;
    classification : LanguageClassification;
    recording : ?Storage.ExternalBlob;
    durationSeconds : Nat;
  };

  public type LanguageError = {
    #notSignedIn;
    #notFound;
    #notMember;
    #notAuthorized : Text;
    #invalidInput : Text;
    #consentRequired;
    #limitExceeded : Text;
    #invalidState : Text;
  };

  public type LanguageResult<T> = { #ok : T; #err : LanguageError };

  public type LanguageStore = {
    entries : Map.Map<LanguageEntryId, LanguageEntry>;
    limits : Map.Map<LanguageNationId, LanguageLimits>;
    vocabulary : Map.Map<Principal, Map.Map<SavedVocabularyId, SavedVocabularyItem>>;
    var nextEntryId : Nat;
    var nextVocabularyId : Nat;
  };
};
