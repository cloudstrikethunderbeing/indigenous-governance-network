import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import SovereignIntelligence "../types/sovereign-intelligence";
import UndripLib "../domains/undrip";

// ---------------------------------------------------------------------
// SOVEREIGN OS — administrator-bound UNDRIP knowledge framework public API.
//
// The mixin receives the UNDRIP framework stable map by reference. Initiative
// ids are derived from the stored records, so no new stable counter is needed.
//
// Sovereignty guarantees enforced here, in the backend:
//   * The framework belongs to one specific administrator principal, never a
//     generic administrator role. Every read and write is scoped to that
//     exact principal; every other caller receives permissionDenied.
//   * The corpus is the complete official text of all 46 UNDRIP articles,
//     indexed by article number with title, full text and themes.
//   * A formal legislative initiative is never activated until all three
//     distinct collective authorization stages are complete.
//   * Nothing here grants a permission, infers authority, casts a vote, moves
//     funds or writes governance state.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  undripFrameworks : Map.Map<Principal, SovereignIntelligence.UndripFramework>,
  exhibitionSessions : Map.Map<SovereignIntelligence.ExhibitionSessionId, SovereignIntelligence.ExhibitionSession>,
) {
  // ---------------------------------------------------------------------
  // Authorization helpers
  // ---------------------------------------------------------------------

  // Whether the caller is a platform administrator. The framework is bound to
  // a specific administrator principal, so this only gates creation of a new
  // framework; every other operation is scoped to the recorded owner.
  func isUndripAdmin(caller : Principal) : Bool {
    AccessControl.isAdmin(accessControlState, caller);
  };

  // The framework owned by the caller, when one exists.
  func callerFramework(caller : Principal) : ?SovereignIntelligence.UndripFramework {
    undripFrameworks.get(caller);
  };

  // ---------------------------------------------------------------------
  // Framework lifecycle
  // ---------------------------------------------------------------------

  // Load the complete UNDRIP framework for the calling administrator. The
  // framework is bound to the caller's exact principal. Only a platform
  // administrator may load it. Idempotent: loading again keeps the existing
  // framework and its recorded initiatives, refreshing the article corpus.
  public shared ({ caller }) func loadUndripFramework() : async SovereignIntelligence.UndripFrameworkResult {
    if (caller.isAnonymous()) {
      return #permissionDenied({ message = "Sign in as the administrator to load the UNDRIP framework." });
    };
    if (not isUndripAdmin(caller)) {
      return #permissionDenied({ message = "Only the platform administrator may load the UNDRIP framework." });
    };
    let now = Time.now();
    let framework = switch (undripFrameworks.get(caller)) {
      case (?existing) {
        {
          existing with
          articles = UndripLib.allArticles();
          status = if (existing.status == #active) { #active } else { #loaded };
          loadedAt = ?now;
          updatedAt = now;
        };
      };
      case null { UndripLib.newLoadedFramework(caller, now) };
    };
    undripFrameworks.add(caller, framework);
    #success({ message = "The complete UNDRIP framework of 46 articles is loaded and bound to your administrator identity." });
  };

  // Read the caller's own framework. Only the exact owner may read it.
  public query ({ caller }) func getMyUndripFramework() : async ?SovereignIntelligence.UndripFramework {
    callerFramework(caller);
  };

  // Read the caller's framework status.
  public query ({ caller }) func getMyUndripFrameworkStatus() : async SovereignIntelligence.UndripFrameworkStatus {
    switch (callerFramework(caller)) {
      case (?f) { f.status };
      case null { #notLoaded };
    };
  };

  // Activate the caller's framework for Exhibition Mode. Only the exact owner
  // may activate it, and only once it is loaded.
  public shared ({ caller }) func activateUndripFramework() : async SovereignIntelligence.UndripFrameworkResult {
    switch (callerFramework(caller)) {
      case null {
        #notFound({ message = "No UNDRIP framework is bound to this identity." });
      };
      case (?f) {
        if (f.articles.size() == 0) {
          return #invalid({ message = "Load the UNDRIP framework before activating it." });
        };
        undripFrameworks.add(caller, { f with status = #active; updatedAt = Time.now() });
        #success({ message = "The UNDRIP framework is active for Exhibition Mode." });
      };
    };
  };

  // Deactivate the caller's framework: it returns to loaded-but-inactive.
  public shared ({ caller }) func deactivateUndripFramework() : async SovereignIntelligence.UndripFrameworkResult {
    switch (callerFramework(caller)) {
      case null {
        #notFound({ message = "No UNDRIP framework is bound to this identity." });
      };
      case (?f) {
        undripFrameworks.add(caller, { f with status = #loaded; updatedAt = Time.now() });
        #success({ message = "The UNDRIP framework is loaded but inactive." });
      };
    };
  };

  // ---------------------------------------------------------------------
  // Retrieval
  // ---------------------------------------------------------------------

  // Retrieve one article by number. Only the exact owner may read it.
  public query ({ caller }) func getUndripArticle(articleNumber : Nat) : async ?SovereignIntelligence.UndripArticle {
    switch (callerFramework(caller)) {
      case (?f) { UndripLib.articleByNumber(f, articleNumber) };
      case null { null };
    };
  };

  // List every article in the caller's framework.
  public query ({ caller }) func listUndripArticles() : async [SovereignIntelligence.UndripArticle] {
    switch (callerFramework(caller)) {
      case (?f) { f.articles };
      case null { [] };
    };
  };

  // Search the caller's framework across article text and themes.
  public query ({ caller }) func searchUndripArticles(queryText : Text) : async [SovereignIntelligence.UndripArticle] {
    switch (callerFramework(caller)) {
      case (?f) { UndripLib.search(f, queryText) };
      case null { [] };
    };
  };

  // The articles relevant to a conversational question, most relevant first.
  public query ({ caller }) func getUndripArticlesForQuestion(question : Text, limit : Nat) : async [SovereignIntelligence.UndripArticle] {
    switch (callerFramework(caller)) {
      case (?f) { UndripLib.relevantArticles(f, question, limit) };
      case null { [] };
    };
  };

  // Whether the caller owns an open Exhibition Mode session. The UNDRIP
  // framework is only injected into conversational intelligence while the
  // administrator who owns the loaded framework is running an open session.
  func hasOpenExhibitionSession(caller : Principal) : Bool {
    exhibitionSessions.values().any(func(s) =
      Principal.equal(s.owner, caller) and s.state == #open
    );
  };

  // The UNDRIP articles relevant to one conversational question, for the
  // companion's realtime and text instructions. The framework is returned only
  // when the caller is the exact administrator who owns a loaded, active
  // framework AND that administrator has an open Exhibition Mode session.
  // Every other caller, and the administrator outside an Exhibition Mode
  // session, receives an empty, inactive context. Read-only: this never grants
  // a permission, infers authority, casts a vote, moves funds or writes
  // governance state.
  public query ({ caller }) func getUndripConversationalContext(question : Text, limit : Nat) : async SovereignIntelligence.UndripConversationalContext {
    let f = switch (callerFramework(caller)) {
      case (?f) { f };
      case null { return { articles = []; active = false } };
    };
    if (f.status != #active or not hasOpenExhibitionSession(caller)) {
      return { articles = []; active = false };
    };
    let bounded = if (limit == 0) { UndripLib.conversationalArticleLimit } else { limit };
    { articles = UndripLib.relevantArticles(f, question, bounded); active = true };
  };

  // ---------------------------------------------------------------------
  // Formal legislative initiative — three-stage collective authorization
  // ---------------------------------------------------------------------

  // Record a new formal legislative initiative. Only the exact owner may
  // record one. The initiative starts with all three stages pending and is
  // not activated.
  public shared ({ caller }) func recordUndripInitiative(initiativeTitle : Text) : async SovereignIntelligence.UndripFrameworkResult {
    let f = switch (callerFramework(caller)) {
      case (?f) { f };
      case null { return #notFound({ message = "No UNDRIP framework is bound to this identity." }) };
    };
    if (initiativeTitle.trim(#predicate(func(c) = c == ' ')).size() == 0) {
      return #invalid({ message = "A legislative initiative needs a title." });
    };
    let now = Time.now();
    // Derive the next initiative id from the existing records so no new
    // stable counter field is required.
    let id = f.authorizations.foldLeft(0, func(acc, r) = if (r.id >= acc) { r.id + 1 } else { acc });
    let record = UndripLib.newAuthorizationRecord(id, caller, initiativeTitle, now);
    undripFrameworks.add(caller, {
      f with
      authorizations = f.authorizations.concat([record]);
      updatedAt = now;
    });
    #success({ message = "The legislative initiative is recorded with three pending authorization stages." });
  };

  // Record one authorization stage as complete. Only the exact owner may
  // record a stage. The initiative becomes activated only once all three
  // stages are complete.
  public shared ({ caller }) func recordUndripAuthorizationStage(
    initiativeId : SovereignIntelligence.UndripAuthorizationStageId,
    stage : SovereignIntelligence.UndripAuthorizationStage,
    note : ?Text,
  ) : async SovereignIntelligence.UndripFrameworkResult {
    let f = switch (callerFramework(caller)) {
      case (?f) { f };
      case null { return #notFound({ message = "No UNDRIP framework is bound to this identity." }) };
    };
    let existing = switch (f.authorizations.find(func(r) = r.id == initiativeId)) {
      case (?r) { r };
      case null { return #notFound({ message = "No such legislative initiative." }) };
    };
    let now = Time.now();
    let updated = UndripLib.recordStage(existing, stage, caller, note, now);
    undripFrameworks.add(caller, {
      f with
      authorizations = f.authorizations.map(func(r) = if (r.id == initiativeId) { updated } else { r });
      updatedAt = now;
    });
    if (UndripLib.allStagesComplete(updated)) {
      #success({ message = "All three authorization stages are complete; the initiative is activated." });
    } else {
      #success({ message = "The authorization stage is recorded; the initiative remains not activated." });
    };
  };

  // List the caller's recorded legislative initiatives.
  public query ({ caller }) func listUndripInitiatives() : async [SovereignIntelligence.UndripAuthorizationRecord] {
    switch (callerFramework(caller)) {
      case (?f) { f.authorizations };
      case null { [] };
    };
  };
};
