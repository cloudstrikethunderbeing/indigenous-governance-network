import Array "mo:core/Array";
import Iter "mo:core/Iter";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Types "../types/languages";

// Living Languages domain logic: access checks, review lifecycle, correction
// history, limits and saved vocabulary. Callers supply the membership and
// custodian decisions; this module never grants authority.
module {
  public func defaultLimits() : Types.LanguageLimits {
    {
      maxRecordingSeconds = 300;
      maxRecordingBytes = 10_000_000;
      maxStorageBytes = 500_000_000;
    };
  };

  // Whether a person may read an entry given their membership and custodian role.
  // Withdrawn entries are never readable here; custodians use the history view.
  public func canAccess(entry : Types.LanguageEntry, caller : Principal, isMember : Bool, isCustodian : Bool) : Bool {
    if (entry.status == #withdrawn) return false;
    if (isCustodian or entry.contributor == caller) return true;
    // Only reviewed entries are published beyond contributor and custodians.
    if (entry.status != #approved and entry.status != #restricted) return false;
    switch (entry.accessLevel) {
      case (#private_) { false };
      case (#communityOnly) { isMember };
      case (#restricted(allowed)) { allowed.contains(caller) };
      case (#public_) { true };
    };
  };

  // Whether Kin may use an entry: approved, AI-allowed, non-restricted access, not withdrawn.
  public func kinUsable(entry : Types.LanguageEntry) : Bool {
    let unrestricted = switch (entry.accessLevel) {
      case (#restricted(_)) { false };
      case (_) { true };
    };
    entry.status == #approved and entry.consent.aiUseAllowed and entry.consent.consentGiven and unrestricted;
  };

  func tooLong(value : Text, max : Nat) : Bool { value.size() > max };

  // Contributor-supplied guidance only; empty text is stored as null.
  func normalizePronunciation(value : ?Text) : ?Text {
    switch (value) {
      case (?text) { if (text.size() == 0) null else ?text };
      case null { null };
    };
  };

  public func validateInput(input : Types.LanguageEntryInput, limits : Types.LanguageLimits, usedBytes : Nat) : ?Types.LanguageError {
    if (not input.consent.consentGiven) return ?#consentRequired;
    if (input.term.size() == 0 or tooLong(input.term, 200)) return ?#invalidInput("Term must be 1 to 200 characters.");
    if (input.language.size() == 0 or tooLong(input.language, 100)) return ?#invalidInput("Language must be 1 to 100 characters.");
    if (tooLong(input.translation, 1000)) return ?#invalidInput("Translation must be at most 1000 characters.");
    if (tooLong(input.meaning, 4000)) return ?#invalidInput("Meaning must be at most 4000 characters.");
    if (tooLong(input.dialect, 100)) return ?#invalidInput("Dialect must be at most 100 characters.");
    if (tooLong(input.pronunciation ?? "", 200)) return ?#invalidInput("Pronunciation guidance must be at most 200 characters.");
    if (tooLong(input.notes, 4000)) return ?#invalidInput("Notes must be at most 4000 characters.");
    if (tooLong(input.consent.scope, 1000)) return ?#invalidInput("Consent scope must be at most 1000 characters.");
    if (tooLong(input.consent.speakerName ?? "", 200)) return ?#invalidInput("Speaker name must be at most 200 characters.");
    switch (input.classification) {
      case (#contributed or #aiGenerated) {};
      case (_) { return ?#invalidInput("Contributors may submit only contributed or AI-generated entries.") };
    };
    switch (input.accessLevel) {
      case (#restricted(allowed)) {
        if (allowed.size() > 100) return ?#invalidInput("At most 100 people may be named on a restricted entry.");
      };
      case (_) {};
    };
    switch (input.recording) {
      case null {
        if (input.sizeBytes > 0 or input.durationSeconds > 0) return ?#invalidInput("Recording size and duration require a recording.");
      };
      case (?_) {
        if (input.durationSeconds > limits.maxRecordingSeconds) {
          return ?#limitExceeded("Recording is longer than the " # limits.maxRecordingSeconds.toText() # " second limit.");
        };
        if (input.sizeBytes > limits.maxRecordingBytes) {
          return ?#limitExceeded("Recording is larger than the " # limits.maxRecordingBytes.toText() # " byte limit.");
        };
        if (usedBytes + input.sizeBytes > limits.maxStorageBytes) {
          return ?#limitExceeded("This Nation's language storage limit of " # limits.maxStorageBytes.toText() # " bytes would be exceeded.");
        };
      };
    };
    null;
  };

  func usedExcept(store : Types.LanguageStore, nationId : Types.LanguageNationId, skip : ?Types.LanguageEntryId) : Nat {
    var total = 0;
    for (entry in store.entries.values()) {
      if (entry.nationId == nationId and ?entry.id != skip) total += entry.sizeBytes;
    };
    total;
  };

  public func storageUsed(store : Types.LanguageStore, nationId : Types.LanguageNationId) : Nat {
    usedExcept(store, nationId, null);
  };

  public func limitsFor(store : Types.LanguageStore, nationId : Types.LanguageNationId) : Types.LanguageLimits {
    store.limits.get(nationId) ?? defaultLimits();
  };

  func consentRecord(input : Types.LanguageConsentInput, by : Principal, now : Int) : Types.ConsentRecord {
    {
      speakerName = input.speakerName;
      consentGiven = input.consentGiven;
      scope = input.scope;
      recordedBy = by;
      recordedAt = now;
      aiUseAllowed = input.aiUseAllowed;
    };
  };

  public func addEntry(store : Types.LanguageStore, caller : Principal, input : Types.LanguageEntryInput, now : Int) : Types.LanguageEntry {
    let id = store.nextEntryId;
    store.nextEntryId += 1;
    let entry : Types.LanguageEntry = {
      id;
      nationId = input.nationId;
      term = input.term;
      translation = input.translation;
      meaning = input.meaning;
      pronunciation = normalizePronunciation(input.pronunciation);
      language = input.language;
      dialect = input.dialect;
      notes = input.notes;
      accessLevel = input.accessLevel;
      classification = input.classification;
      status = #pendingReview;
      contributor = caller;
      consent = consentRecord(input.consent, caller, now);
      recording = input.recording;
      durationSeconds = input.durationSeconds;
      sizeBytes = input.sizeBytes;
      correctionHistory = [];
      createdAt = now;
      updatedAt = now;
    };
    store.entries.add(id, entry);
    entry;
  };

  public func updatePending(store : Types.LanguageStore, caller : Principal, id : Types.LanguageEntryId, update : Types.LanguageEntryUpdate, now : Int) : Types.LanguageResult<Types.LanguageEntry> {
    let ?entry = store.entries.get(id) else return #err(#notFound);
    if (entry.status == #withdrawn) return #err(#notFound);
    if (entry.contributor != caller) return #err(#notAuthorized("Only the contributor may edit this entry."));
    if (entry.status != #pendingReview) return #err(#invalidState("Only entries pending review can be edited."));
    let input : Types.LanguageEntryInput = {
      update with
      nationId = entry.nationId;
      classification = entry.classification;
    };
    let used = usedExcept(store, entry.nationId, ?id);
    switch (validateInput(input, limitsFor(store, entry.nationId), used)) {
      case (?error) { return #err(error) };
      case null {};
    };
    let updated : Types.LanguageEntry = {
      entry with
      term = update.term;
      translation = update.translation;
      meaning = update.meaning;
      pronunciation = normalizePronunciation(update.pronunciation);
      language = update.language;
      dialect = update.dialect;
      notes = update.notes;
      accessLevel = update.accessLevel;
      consent = consentRecord(update.consent, caller, now);
      recording = update.recording;
      durationSeconds = update.durationSeconds;
      sizeBytes = update.sizeBytes;
      updatedAt = now;
    };
    store.entries.add(id, updated);
    #ok(updated);
  };

  func sameText(a : Text, b : Text) : Bool { a.toLower() == b.toLower() };

  public func matchesFilter(entry : Types.LanguageEntry, filter : Types.LanguageEntryFilter) : Bool {
    let languageOk = switch (filter.language) {
      case (?l) { sameText(entry.language, l) };
      case null { true };
    };
    let dialectOk = switch (filter.dialect) {
      case (?d) { sameText(entry.dialect, d) };
      case null { true };
    };
    let classificationOk = switch (filter.classification) {
      case (?c) { entry.classification == c };
      case null { true };
    };
    languageOk and dialectOk and classificationOk;
  };

  public func matchesSearch(entry : Types.LanguageEntry, searchText : Text) : Bool {
    let term = searchText.toLower();
    if (term.size() == 0) return true;
    entry.term.toLower().contains(#text term) or entry.translation.toLower().contains(#text term) or entry.meaning.toLower().contains(#text term) or entry.notes.toLower().contains(#text term);
  };

  func historyEvent(entry : Types.LanguageEntry, by : Principal, note : Text, now : Int) : Types.CorrectionEvent {
    {
      by;
      at = now;
      previousTerm = entry.term;
      previousTranslation = entry.translation;
      previousMeaning = entry.meaning;
      previousClassification = entry.classification;
      previousStatus = entry.status;
      note;
    };
  };

  // Custodian transitions; each appends a CorrectionEvent to the history.
  public func setStatus(store : Types.LanguageStore, by : Principal, id : Types.LanguageEntryId, status : Types.LanguageEntryStatus, note : Text, now : Int) : Types.LanguageResult<Types.LanguageEntry> {
    let ?entry = store.entries.get(id) else return #err(#notFound);
    if (entry.status == #withdrawn) return #err(#invalidState("This entry has been withdrawn."));
    if (tooLong(note, 1000)) return #err(#invalidInput("Note must be at most 1000 characters."));
    let updated : Types.LanguageEntry = {
      entry with
      status;
      correctionHistory = entry.correctionHistory.concat([historyEvent(entry, by, note, now)]);
      updatedAt = now;
    };
    store.entries.add(id, updated);
    #ok(updated);
  };

  public func correct(store : Types.LanguageStore, by : Principal, id : Types.LanguageEntryId, correction : Types.LanguageCorrectionInput, now : Int) : Types.LanguageResult<Types.LanguageEntry> {
    let ?entry = store.entries.get(id) else return #err(#notFound);
    if (entry.status == #withdrawn) return #err(#invalidState("This entry has been withdrawn."));
    if (correction.term.size() == 0 or tooLong(correction.term, 200)) return #err(#invalidInput("Term must be 1 to 200 characters."));
    if (tooLong(correction.translation, 1000)) return #err(#invalidInput("Translation must be at most 1000 characters."));
    if (tooLong(correction.meaning, 4000)) return #err(#invalidInput("Meaning must be at most 4000 characters."));
    if (tooLong(correction.note, 1000)) return #err(#invalidInput("Note must be at most 1000 characters."));
    let updated : Types.LanguageEntry = {
      entry with
      term = correction.term;
      translation = correction.translation;
      meaning = correction.meaning;
      classification = #corrected;
      correctionHistory = entry.correctionHistory.concat([historyEvent(entry, by, correction.note, now)]);
      updatedAt = now;
    };
    store.entries.add(id, updated);
    #ok(updated);
  };

  public func toKinMatch(entry : Types.LanguageEntry) : Types.KinLanguageMatch {
    {
      entryId = entry.id;
      nationId = entry.nationId;
      term = entry.term;
      translation = entry.translation;
      meaning = entry.meaning;
      pronunciation = entry.pronunciation;
      language = entry.language;
      dialect = entry.dialect;
      classification = entry.classification;
      recording = entry.recording;
      durationSeconds = entry.durationSeconds;
    };
  };

  public func saveVocabulary(store : Types.LanguageStore, caller : Principal, input : Types.SavedVocabularyInput, now : Int) : Types.SavedVocabularyItem {
    let items = switch (store.vocabulary.get(caller)) {
      case (?existing) { existing };
      case null {
        let created = Map.empty<Types.SavedVocabularyId, Types.SavedVocabularyItem>();
        store.vocabulary.add(caller, created);
        created;
      };
    };
    let id = store.nextVocabularyId;
    store.nextVocabularyId += 1;
    let item : Types.SavedVocabularyItem = {
      id;
      entryId = input.entryId;
      term = input.term;
      translation = input.translation;
      language = input.language;
      savedAt = now;
    };
    items.add(id, item);
    item;
  };

  public func listVocabulary(store : Types.LanguageStore, caller : Principal) : [Types.SavedVocabularyItem] {
    switch (store.vocabulary.get(caller)) {
      case (?items) { items.values().toArray() };
      case null { [] };
    };
  };

  public func removeVocabulary(store : Types.LanguageStore, caller : Principal, id : Types.SavedVocabularyId) : Bool {
    let ?items = store.vocabulary.get(caller) else return false;
    if (not items.containsKey(id)) return false;
    items.remove(id);
    true;
  };

  public func entriesIn(store : Types.LanguageStore, nationId : Types.LanguageNationId) : [Types.LanguageEntry] {
    store.entries.values().filter(func e = e.nationId == nationId).toArray();
  };
};
