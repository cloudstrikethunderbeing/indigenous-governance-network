import Array "mo:core/Array";
import List "mo:core/List";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Sovereign "../types/sovereign";
import Types "../types/languages";
import LanguagesLib "../domains/languages";

// Living Languages public API. Entries belong to a Nation; members contribute,
// custodians (the Nation owner or a #documentSteward role holder in that
// Nation) review, correct, restrict and withdraw. Kin reads only through
// lookupLanguageForKin.
mixin (
  accessControlState : AccessControl.AccessControlState,
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  governanceRoles : Map.Map<Sovereign.GovernanceRoleId, Sovereign.GovernanceRole>,
  roleAssignments : Map.Map<Sovereign.RoleAssignmentId, Sovereign.RoleAssignment>,
  languageStore : Types.LanguageStore,
) {
  func isLanguageNationOwner(nationId : Types.LanguageNationId, p : Principal) : Bool {
    switch (nationOwners.get(nationId)) {
      case (?ownership) { ownership.creator == p };
      case null { false };
    };
  };

  func isLanguageNationMember(nationId : Types.LanguageNationId, p : Principal) : Bool {
    if (p.isAnonymous()) return false;
    isLanguageNationOwner(nationId, p) or nationMembers.any(func(_, m) = m.nation == nationId and m.member == p);
  };

  func isStewardRole(roleId : Sovereign.GovernanceRoleId, nationId : Types.LanguageNationId) : Bool {
    switch (governanceRoles.get(roleId)) {
      case (?role) { role.nation == nationId and role.kind == #documentSteward };
      case null { false };
    };
  };

  // Custodian: the Nation owner or a document steward in that Nation.
  func isCustodian(nationId : Types.LanguageNationId, p : Principal) : Bool {
    if (p.isAnonymous()) return false;
    isLanguageNationOwner(nationId, p) or roleAssignments.any(func(_, a) = a.nation == nationId and a.member == p and isStewardRole(a.role, nationId));
  };

  func canRead(entry : Types.LanguageEntry, caller : Principal) : Bool {
    LanguagesLib.canAccess(entry, caller, isLanguageNationMember(entry.nationId, caller), isCustodian(entry.nationId, caller));
  };

  func custodianEntry(id : Types.LanguageEntryId, caller : Principal) : Types.LanguageResult<Types.LanguageEntry> {
    if (caller.isAnonymous()) return #err(#notSignedIn);
    let ?entry = languageStore.entries.get(id) else return #err(#notFound);
    if (not isCustodian(entry.nationId, caller)) return #err(#notAuthorized("Only this Nation's language custodians may do this."));
    #ok(entry);
  };

  public shared ({ caller }) func addLanguageEntry(input : Types.LanguageEntryInput) : async Types.LanguageResult<Types.LanguageEntry> {
    ignore accessControlState;
    if (caller.isAnonymous()) return #err(#notSignedIn);
    if (not nations.containsKey(input.nationId)) return #err(#notFound);
    if (not isLanguageNationMember(input.nationId, caller)) return #err(#notMember);
    let limits = LanguagesLib.limitsFor(languageStore, input.nationId);
    switch (LanguagesLib.validateInput(input, limits, LanguagesLib.storageUsed(languageStore, input.nationId))) {
      case (?error) { #err(error) };
      case null { #ok(LanguagesLib.addEntry(languageStore, caller, input, Time.now())) };
    };
  };

  // Contributor only, while the entry is pending review.
  public shared ({ caller }) func updateLanguageEntry(id : Types.LanguageEntryId, update : Types.LanguageEntryUpdate) : async Types.LanguageResult<Types.LanguageEntry> {
    if (caller.isAnonymous()) return #err(#notSignedIn);
    LanguagesLib.updatePending(languageStore, caller, id, update, Time.now());
  };

  public query ({ caller }) func listLanguageEntries(nationId : Types.LanguageNationId, filter : Types.LanguageEntryFilter) : async Types.LanguageResult<[Types.LanguageEntry]> {
    if (not nations.containsKey(nationId)) return #err(#notFound);
    #ok(LanguagesLib.entriesIn(languageStore, nationId).filter(func e = canRead(e, caller) and LanguagesLib.matchesFilter(e, filter)));
  };

  public query ({ caller }) func searchLanguageEntries(nationId : Types.LanguageNationId, searchText : Text) : async Types.LanguageResult<[Types.LanguageEntry]> {
    if (searchText.size() > 200) return #err(#invalidInput("Search text must be at most 200 characters."));
    if (not nations.containsKey(nationId)) return #err(#notFound);
    #ok(LanguagesLib.entriesIn(languageStore, nationId).filter(func e = canRead(e, caller) and LanguagesLib.matchesSearch(e, searchText)));
  };

  public query ({ caller }) func getLanguageEntry(id : Types.LanguageEntryId) : async Types.LanguageResult<Types.LanguageEntry> {
    let ?entry = languageStore.entries.get(id) else return #err(#notFound);
    if (not canRead(entry, caller)) return #err(#notFound);
    #ok(entry);
  };

  public query ({ caller }) func listLanguageReviewQueue(nationId : Types.LanguageNationId) : async Types.LanguageResult<[Types.LanguageEntry]> {
    if (caller.isAnonymous()) return #err(#notSignedIn);
    if (not nations.containsKey(nationId)) return #err(#notFound);
    if (not isCustodian(nationId, caller)) return #err(#notAuthorized("Only this Nation's language custodians may review entries."));
    #ok(LanguagesLib.entriesIn(languageStore, nationId).filter(func e = e.status == #pendingReview));
  };

  public shared ({ caller }) func custodianApproveEntry(id : Types.LanguageEntryId, note : Text) : async Types.LanguageResult<Types.LanguageEntry> {
    switch (custodianEntry(id, caller)) {
      case (#err(error)) { #err(error) };
      case (#ok(entry)) {
        if (entry.status == #approved) return #err(#invalidState("This entry is already approved."));
        LanguagesLib.setStatus(languageStore, caller, id, #approved, note, Time.now());
      };
    };
  };

  public shared ({ caller }) func custodianCorrectEntry(id : Types.LanguageEntryId, correction : Types.LanguageCorrectionInput) : async Types.LanguageResult<Types.LanguageEntry> {
    switch (custodianEntry(id, caller)) {
      case (#err(error)) { #err(error) };
      case (#ok(_)) { LanguagesLib.correct(languageStore, caller, id, correction, Time.now()) };
    };
  };

  public shared ({ caller }) func custodianRestrictEntry(id : Types.LanguageEntryId, allowed : [Principal], note : Text) : async Types.LanguageResult<Types.LanguageEntry> {
    if (allowed.size() > 100) return #err(#invalidInput("At most 100 people may be named on a restricted entry."));
    switch (custodianEntry(id, caller)) {
      case (#err(error)) { #err(error) };
      case (#ok(_)) {
        switch (LanguagesLib.setStatus(languageStore, caller, id, #restricted, note, Time.now())) {
          case (#err(error)) { #err(error) };
          case (#ok(entry)) {
            let restricted : Types.LanguageEntry = { entry with accessLevel = #restricted(allowed) };
            languageStore.entries.add(id, restricted);
            #ok(restricted);
          };
        };
      };
    };
  };

  // Custodians may withdraw any entry; a contributor may always withdraw their own.
  public shared ({ caller }) func custodianWithdrawEntry(id : Types.LanguageEntryId, note : Text) : async Types.LanguageResult<Types.LanguageEntry> {
    if (caller.isAnonymous()) return #err(#notSignedIn);
    let ?entry = languageStore.entries.get(id) else return #err(#notFound);
    if (entry.contributor != caller and not isCustodian(entry.nationId, caller)) {
      return #err(#notAuthorized("Only this Nation's language custodians or the contributor may withdraw this entry."));
    };
    LanguagesLib.setStatus(languageStore, caller, id, #withdrawn, note, Time.now());
  };

  public query ({ caller }) func getLanguageEntryHistory(id : Types.LanguageEntryId) : async Types.LanguageResult<[Types.CorrectionEvent]> {
    let ?entry = languageStore.entries.get(id) else return #err(#notFound);
    if (isCustodian(entry.nationId, caller) or canRead(entry, caller)) return #ok(entry.correctionHistory);
    #err(#notFound);
  };

  public query ({ caller }) func getLanguageLimits(nationId : Types.LanguageNationId) : async Types.LanguageResult<Types.LanguageLimits> {
    if (caller.isAnonymous()) return #err(#notSignedIn);
    if (not nations.containsKey(nationId)) return #err(#notFound);
    if (not isLanguageNationMember(nationId, caller) and not isCustodian(nationId, caller)) return #err(#notMember);
    #ok(LanguagesLib.limitsFor(languageStore, nationId));
  };

  // Custodian only.
  public shared ({ caller }) func setLanguageLimits(nationId : Types.LanguageNationId, limits : Types.LanguageLimits) : async Types.LanguageResult<Types.LanguageLimits> {
    if (caller.isAnonymous()) return #err(#notSignedIn);
    if (not nations.containsKey(nationId)) return #err(#notFound);
    if (not isCustodian(nationId, caller)) return #err(#notAuthorized("Only this Nation's language custodians may change limits."));
    if (limits.maxRecordingSeconds == 0 or limits.maxRecordingSeconds > 3_600) {
      return #err(#invalidInput("Recording duration limit must be between 1 and 3600 seconds."));
    };
    if (limits.maxStorageBytes == 0 or limits.maxStorageBytes > 5_000_000_000) {
      return #err(#invalidInput("Total storage limit must be between 1 byte and 5000000000 bytes."));
    };
    if (limits.maxRecordingBytes == 0 or limits.maxRecordingBytes > limits.maxStorageBytes) {
      return #err(#invalidInput("Recording size limit must be at least 1 byte and no larger than the storage limit."));
    };
    languageStore.limits.add(nationId, limits);
    #ok(limits);
  };

  public query ({ caller }) func listMyNationsLanguages() : async Types.LanguageResult<[Types.NationLanguageSummary]> {
    if (caller.isAnonymous()) return #err(#notSignedIn);
    let summaries = List.empty<Types.NationLanguageSummary>();
    for (nation in nations.values()) {
      if (isLanguageNationMember(nation.id, caller) or isCustodian(nation.id, caller)) {
        let languages = List.empty<Text>();
        var count = 0;
        for (entry in LanguagesLib.entriesIn(languageStore, nation.id).values()) {
          if (canRead(entry, caller)) {
            count += 1;
            if (not languages.contains(entry.language)) languages.add(entry.language);
          };
        };
        summaries.add({
          nationId = nation.id;
          nationName = nation.name;
          languages = languages.toArray();
          entryCount = count;
          canReview = isCustodian(nation.id, caller);
        });
      };
    };
    #ok(summaries.toArray());
  };

  public shared ({ caller }) func saveVocabularyItem(input : Types.SavedVocabularyInput) : async Types.LanguageResult<Types.SavedVocabularyItem> {
    if (caller.isAnonymous()) return #err(#notSignedIn);
    if (LanguagesLib.listVocabulary(languageStore, caller).size() >= 1_000) {
      return #err(#limitExceeded("You can save at most 1000 vocabulary items."));
    };
    let toSave : Types.SavedVocabularyInput = switch (input.entryId) {
      case (?entryId) {
        let ?entry = languageStore.entries.get(entryId) else return #err(#notFound);
        if (entry.status == #withdrawn) return #err(#invalidState("This entry has been withdrawn."));
        if (not canRead(entry, caller)) return #err(#notFound);
        { entryId = ?entryId; term = entry.term; translation = entry.translation; language = entry.language };
      };
      case null {
        if (input.term.size() == 0 or input.term.size() > 200) return #err(#invalidInput("Term must be 1 to 200 characters."));
        if (input.translation.size() > 1000) return #err(#invalidInput("Translation must be at most 1000 characters."));
        if (input.language.size() > 100) return #err(#invalidInput("Language must be at most 100 characters."));
        input;
      };
    };
    #ok(LanguagesLib.saveVocabulary(languageStore, caller, toSave, Time.now()));
  };

  // Items linked to an entry that is withdrawn or no longer accessible are hidden.
  public query ({ caller }) func listMyVocabulary() : async Types.LanguageResult<[Types.SavedVocabularyItem]> {
    if (caller.isAnonymous()) return #err(#notSignedIn);
    #ok(
      LanguagesLib.listVocabulary(languageStore, caller).filter(
        func item = switch (item.entryId) {
          case null { true };
          case (?entryId) {
            switch (languageStore.entries.get(entryId)) {
              case (?entry) { canRead(entry, caller) };
              case null { false };
            };
          };
        }
      )
    );
  };

  public shared ({ caller }) func removeVocabularyItem(id : Types.SavedVocabularyId) : async Types.LanguageResult<Bool> {
    if (caller.isAnonymous()) return #err(#notSignedIn);
    #ok(LanguagesLib.removeVocabulary(languageStore, caller, id));
  };

  // Only approved, AI-allowed, non-restricted, non-withdrawn entries the caller can access.
  public query ({ caller }) func lookupLanguageForKin(nationId : ?Types.LanguageNationId, searchText : Text) : async Types.LanguageResult<[Types.KinLanguageMatch]> {
    if (searchText.size() > 200) return #err(#invalidInput("Search text must be at most 200 characters."));
    let matches = List.empty<Types.KinLanguageMatch>();
    for (entry in languageStore.entries.values()) {
      if (matches.size() >= 50) break;
      let inScope = switch (nationId) {
        case (?n) { entry.nationId == n };
        case null { true };
      };
      if (inScope and LanguagesLib.kinUsable(entry) and canRead(entry, caller) and LanguagesLib.matchesSearch(entry, searchText)) {
        matches.add(LanguagesLib.toKinMatch(entry));
      };
    };
    #ok(matches.toArray());
  };
};
