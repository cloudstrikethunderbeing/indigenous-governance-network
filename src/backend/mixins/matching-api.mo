import Map "mo:core/Map";
import List "mo:core/List";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Common "../types/common";
import Collective "../types/collective";
import Sovereign "../types/sovereign";
import Matching "../domains/matching";

// SOVEREIGN OS — permission-aware matching API.
//
// Search across members, teams and organizations by skill, interest, region,
// availability and role, returning only what the searcher is permitted to
// see. Match people to a project, task or research need, ranked by relevance
// with the same plain-language explanation. AI-suggested matches are clearly
// labelled and can be dismissed or corrected by the user.
//
// Privacy: a caller only ever sees records of Nations they belong to (or
// own), plus Nations that are publicly visible. A Nation's private records
// are never surfaced to a non-member. AI is advisory only — it never grants
// authority or writes governance state.
mixin (
  accessControlState : AccessControl.AccessControlState,
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  networkNationProfiles : Map.Map<Sovereign.NationId, Sovereign.NetworkNationProfile>,
  expertiseEntries : Map.Map<Collective.ExpertiseEntryId, Collective.ExpertiseEntry>,
  expertiseCorrections : Map.Map<Collective.ExpertiseCorrectionId, Collective.ExpertiseCorrection>,
  memberAvailabilities : Map.Map<Collective.MemberAvailabilityId, Collective.MemberAvailability>,
  memberAffiliations : Map.Map<Collective.MemberAffiliationId, Collective.MemberAffiliation>,
  projects : Map.Map<Collective.ProjectId, Collective.Project>,
  tasks : Map.Map<Collective.TaskId, Collective.Task>,
  publishedExpertise : Map.Map<Collective.PublishedExpertiseId, Collective.PublishedExpertise>,
  counters : {
    var nextExpertiseCorrectionId : Nat;
  },
) {
  // Whether the caller is a registered member (or admin).
  func isMemberMatching(caller : Principal) : Bool {
    AccessControl.hasPermission(accessControlState, caller, #user);
  };

  // Whether the caller belongs to (or owns) the given Nation.
  func isNationMemberMatching(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { if (o.creator == caller) { return true } };
      case null {};
    };
    nationMembers.values().any(func(m) = m.nation == nation and m.member == caller);
  };

  // Whether the caller may see the given Nation's records: a member or owner
  // of the Nation, or any caller when the Nation is publicly visible.
  func canSeeNation(caller : Principal, nation : Sovereign.Nation) : Bool {
    if (nation.privacyLevel == #publiclyVisible) { return true };
    isNationMemberMatching(caller, nation.id);
  };

  // The set of Nation ids the caller may see.
  func visibleNations(caller : Principal) : [Sovereign.Nation] {
    nations.values().toArray().filter(func(n) = canSeeNation(caller, n));
  };

  // Build the permission-filtered inputs a search reads for this caller.
  func visibleInputs(caller : Principal) : Matching.MatchInputs {
    let visible = visibleNations(caller);
    let visibleIds = visible.map(func(n) = n.id);
    let inVisible = func(nation : Sovereign.NationId) : Bool {
      visibleIds.contains(nation);
    };
    {
      nations = visible;
      members = nationMembers.values().toArray().filter(func(m) = inVisible(m.nation));
      expertise = expertiseEntries.values().toArray().filter(func(e) = inVisible(e.nation));
      availabilities = memberAvailabilities.values().toArray().filter(func(a) = inVisible(a.nation));
      affiliations = memberAffiliations.values().toArray().filter(func(a) = inVisible(a.nation));
      projects = projects.values().toArray().filter(func(p) = inVisible(p.nation));
      tasks = tasks.values().toArray().filter(func(t) = inVisible(t.nation));
      publishedExpertise = publishedExpertise.values().toArray().filter(func(p) = inVisible(p.nation));
    };
  };

  // The collaboration interests each visible Nation publishes, for
  // organization matching.
  func visibleNationInterests(visible : [Sovereign.Nation]) : [(Nat, [Text])] {
    visible.map(func(n) {
      let interests = switch (networkNationProfiles.get(n.id)) {
        case (?p) { p.collaborationInterests };
        case null { [] };
      };
      (n.id, interests);
    });
  };

  // ---------------------------------------------------------------------
  // Search
  // ---------------------------------------------------------------------

  // Search across members, teams and organizations by skill, interest,
  // region, availability and role. Only records the caller is permitted to
  // see are returned, each with a plain-language why-this-match explanation.
  public query ({ caller }) func searchMatches(
    criteria : Matching.MatchCriteria,
  ) : async [Matching.MatchResult] {
    if (not isMemberMatching(caller)) { return [] };
    let inputs = visibleInputs(caller);
    Matching.search(criteria, inputs, visibleNationInterests(inputs.nations));
  };

  // ---------------------------------------------------------------------
  // Matching people to a need
  // ---------------------------------------------------------------------

  // Match people to a project, task or research need, ranked by relevance
  // with the same plain-language explanation. Only members of Nations the
  // caller may see are considered.
  public query ({ caller }) func matchPeopleToNeed(
    target : Matching.NeedTarget,
  ) : async [Matching.MatchResult] {
    if (not isMemberMatching(caller)) { return [] };
    Matching.matchPeopleToNeed(target, visibleInputs(caller));
  };

  // ---------------------------------------------------------------------
  // AI-suggested matches
  // ---------------------------------------------------------------------

  // The AI-suggested matches for the caller, clearly labelled and excluding
  // any suggestion the caller has already corrected or removed. AI is
  // advisory only: a suggestion never grants authority.
  public query ({ caller }) func listAiSuggestedMatches() : async [Matching.MatchResult] {
    if (not isMemberMatching(caller)) { return [] };
    // Suggestions are derived from the caller's own recorded expertise, so
    // the caller is the only subject.
    let suggestions = List.empty<Matching.AiSuggestion>();
    for (e in expertiseEntries.values()) {
      if (e.member == caller and e.provenance == #aiSuggested) {
        suggestions.add({
          id = e.id;
          subject = caller;
          labelText = e.labelText;
          explanation = "Suggested from your recorded activity: " # e.labelText # ".";
          dismissed = false;
          timestamp = e.timestamp;
        });
      };
    };
    Matching.aiSuggestedMatches(
      caller,
      suggestions.toArray(),
      expertiseCorrections.values().toArray(),
    );
  };

  // Dismiss or correct an AI-suggested match. The correction is recorded so
  // the suggestion is never made again. Only the member the suggestion is
  // about may correct it.
  public shared ({ caller }) func correctAiSuggestedMatch(
    labelText : Text,
    kind : Collective.ExpertiseCorrectionKind,
    note : ?Text,
  ) : async Collective.SaveCorrectionResult {
    if (not isMemberMatching(caller)) {
      return #err(#notAuthorized);
    };
    if (labelText.size() == 0) {
      return #err(#missingLabel);
    };
    let id = counters.nextExpertiseCorrectionId;
    counters.nextExpertiseCorrectionId += 1;
    expertiseCorrections.add(id, {
      id;
      nation = 0;
      member = caller;
      labelText;
      kind;
      note;
      correctedBy = caller;
      timestamp = Time.now();
    });
    #ok(id);
  };
};
