import List "mo:core/List";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Common "../types/common";
import Collective "../types/collective";
import Discovery "../types/discovery";
import Engine "../types/engine";
import Sovereign "../types/sovereign";
import MemoryLib "./memory";

// SOVEREIGN OS — permission-aware matching.
//
// Pure, deterministic helpers that search across members, teams (projects)
// and organizations (Nations) by skill, interest, region, availability and
// role, and match people to a project, task or research need. Every result
// carries a plain-language explanation naming the shared skills, interests
// or project needs that produced it.
//
// Privacy: a candidate is only ever considered when the caller is permitted
// to see it. A Nation's private records are never surfaced to a caller who
// is not a member of that Nation. AI is advisory only — an AI-suggested
// match is labelled and can be dismissed or corrected; nothing here grants
// authority or writes governance state.
module {
  // ---------------------------------------------------------------------
  // Search criteria
  // ---------------------------------------------------------------------

  // What the searcher is looking for. Every field is optional; an absent
  // field does not constrain the result.
  public type MatchCriteria = {
    // Free-text term matched against skills, interests, needs, titles and
    // names (case-insensitive substring).
    term : ?Text;
    // A skill label the candidate must share.
    skill : ?Text;
    // An interest label the candidate must share.
    interest : ?Text;
    // A region label the candidate must match.
    region : ?Text;
    // An availability label the candidate must match.
    availability : ?Text;
    // A role label the candidate must match.
    role : ?Text;
  };

  // The kind of entity a match refers to.
  public type MatchKind = {
    #member;
    #team;
    #organization;
  };

  // One ranked match with its plain-language explanation.
  public type MatchResult = {
    kind : MatchKind;
    // The referenced entity id, interpreted according to `kind`: a member
    // principal's text form, a project id, or a Nation id.
    referenceId : Nat;
    // The member principal, when the match is a member.
    member : ?Principal;
    title : Text;
    // The shared skills, interests or project needs that produced the match.
    sharedTags : [Text];
    // A plain-language why-this-match explanation.
    explanation : Text;
    // Higher is a better match.
    score : Nat;
    // True when the match was suggested by AI rather than a direct search.
    aiSuggested : Bool;
  };

  // The stored records a search reads. All are already permission-filtered
  // by the caller before they reach these helpers.
  public type MatchInputs = {
    nations : [Sovereign.Nation];
    members : [Sovereign.NationMember];
    expertise : [Collective.ExpertiseEntry];
    availabilities : [Collective.MemberAvailability];
    affiliations : [Collective.MemberAffiliation];
    projects : [Collective.Project];
    tasks : [Collective.Task];
    publishedExpertise : [Collective.PublishedExpertise];
  };

  // ---------------------------------------------------------------------
  // Text helpers
  // ---------------------------------------------------------------------

  func norm(text : Text) : Text {
    text.toLower();
  };

  func containsTerm(haystack : Text, needle : Text) : Bool {
    let n = norm(needle);
    n.size() == 0 or norm(haystack).contains(#text n);
  };

  // Whether two labels are the same after case folding.
  func sameLabel(a : Text, b : Text) : Bool {
    norm(a) == norm(b);
  };

  // Whether any label in `labels` equals `target` (case-insensitive).
  func hasLabel(labels : [Text], target : Text) : Bool {
    labels.any(func(l) = sameLabel(l, target));
  };

  // The labels in `labels` that equal `target`, de-duplicated.
  func matchingLabels(labels : [Text], target : Text) : [Text] {
    labels.filter(func(l) = sameLabel(l, target));
  };

  // Append `tag` to `acc` unless it is already present (case-insensitive).
  func addUnique(acc : [Text], tag : Text) : [Text] {
    if (acc.any(func(t) = sameLabel(t, tag))) { acc } else { acc.concat([tag]) };
  };

  // Join tags into a readable list: "a, b and c".
  func joinTags(tags : [Text]) : Text {
    switch (tags.size()) {
      case (0) { "" };
      case (1) { tags[0] };
      case (_) {
        var head = "";
        var i = 0;
        while (i + 1 < tags.size()) {
          if (i > 0) { head := head # ", " };
          head := head # tags[i];
          i += 1;
        };
        head # " and " # tags[tags.size() - 1];
      };
    };
  };

  // ---------------------------------------------------------------------
  // Member matching
  // ---------------------------------------------------------------------

  // The skill labels a member has recorded, from their expertise entries and
  // their Nation's published expertise.
  func memberSkills(
    member : Principal,
    expertise : [Collective.ExpertiseEntry],
    published : [Collective.PublishedExpertise],
  ) : [Text] {
    let fromEntries = expertise.filter(func(e) = e.member == member).map(func(e) = e.labelText);
    let fromPublished = published.filter(func(p) {
      switch (p.member) {
        case (?m) { m == member and p.published };
        case null { false };
      };
    }).map(func(p) = p.labelText);
    fromEntries.concat(fromPublished);
  };

  // The availability labels a member has recorded.
  func memberAvailability(member : Principal, availabilities : [Collective.MemberAvailability]) : [Text] {
    availabilities.filter(func(a) = a.member == member).map(func(a) = a.availabilityLabel);
  };

  // The organization names a member is affiliated with.
  func memberOrganizations(member : Principal, affiliations : [Collective.MemberAffiliation]) : [Text] {
    affiliations.filter(func(a) = a.member == member).map(func(a) = a.organizationName);
  };

  // Match a single member against the criteria. Returns null when the member
  // does not satisfy every supplied criterion.
  func matchMember(
    criteria : MatchCriteria,
    member : Sovereign.NationMember,
    inputs : MatchInputs,
  ) : ?MatchResult {
    let skills = memberSkills(member.member, inputs.expertise, inputs.publishedExpertise);
    let availability = memberAvailability(member.member, inputs.availabilities);
    let organizations = memberOrganizations(member.member, inputs.affiliations);

    var sharedTags : [Text] = [];
    var score : Nat = 0;

    // Skill criterion.
    switch (criteria.skill) {
      case (?skill) {
        let hits = matchingLabels(skills, skill);
        if (hits.size() == 0) { return null };
        sharedTags := addUnique(sharedTags, skill);
        score += 3;
      };
      case null {};
    };

    // Interest criterion: a member's skills double as their stated interests
    // in the expertise network.
    switch (criteria.interest) {
      case (?interest) {
        let hits = matchingLabels(skills, interest);
        if (hits.size() == 0) { return null };
        sharedTags := addUnique(sharedTags, interest);
        score += 2;
      };
      case null {};
    };

    // Availability criterion.
    switch (criteria.availability) {
      case (?availabilityLabel) {
        if (not hasLabel(availability, availabilityLabel)) { return null };
        sharedTags := addUnique(sharedTags, availabilityLabel);
        score += 2;
      };
      case null {};
    };

    // Role criterion.
    switch (criteria.role) {
      case (?role) {
        if (not sameLabel(member.roleLabel, role)) { return null };
        sharedTags := addUnique(sharedTags, member.roleLabel);
        score += 2;
      };
      case null {};
    };

    // Free-text term: matched against skills, organizations, role and name.
    switch (criteria.term) {
      case (?term) {
        if (term.size() > 0) {
          let skillHit = skills.find(func(s) = containsTerm(s, term));
          let orgHit = organizations.find(func(o) = containsTerm(o, term));
          let roleHit = containsTerm(member.roleLabel, term);
          let nameHit = containsTerm(member.displayName, term);
          if (skillHit == null and orgHit == null and not roleHit and not nameHit) {
            return null;
          };
          switch (skillHit) {
            case (?s) { sharedTags := addUnique(sharedTags, s); score += 1 };
            case null {};
          };
          switch (orgHit) {
            case (?o) { sharedTags := addUnique(sharedTags, o); score += 1 };
            case null {};
          };
        };
      };
      case null {};
    };

    // A member with no shared tag and no positive score is not a match.
    if (score == 0) { return null };

    let explanation = if (sharedTags.size() == 0) {
      "Matches your search for " # member.displayName # ".";
    } else {
      "Shares " # joinTags(sharedTags) # " with your search.";
    };

    ?{
      kind = #member;
      referenceId = 0;
      member = ?member.member;
      title = member.displayName;
      sharedTags = sharedTags;
      explanation;
      score;
      aiSuggested = false;
    };
  };

  // ---------------------------------------------------------------------
  // Team (project) matching
  // ---------------------------------------------------------------------

  // Match a project team against the criteria. A team matches on its title,
  // description and the skills its members bring.
  func matchTeam(
    criteria : MatchCriteria,
    project : Collective.Project,
    inputs : MatchInputs,
  ) : ?MatchResult {
    var sharedTags : [Text] = [];
    var score : Nat = 0;

    let teamSkills = project.members.foldLeft(
      [],
      func(acc : [Text], m : Principal) : [Text] {
        memberSkills(m, inputs.expertise, inputs.publishedExpertise).foldLeft(
          acc,
          func(a : [Text], s : Text) : [Text] { addUnique(a, s) },
        );
      },
    );

    switch (criteria.skill) {
      case (?skill) {
        if (not hasLabel(teamSkills, skill)) { return null };
        sharedTags := addUnique(sharedTags, skill);
        score += 3;
      };
      case null {};
    };

    switch (criteria.interest) {
      case (?interest) {
        if (not hasLabel(teamSkills, interest)) { return null };
        sharedTags := addUnique(sharedTags, interest);
        score += 2;
      };
      case null {};
    };

    // A team has no region, availability or role of its own; those criteria
    // exclude it.
    if (criteria.region != null or criteria.availability != null or criteria.role != null) {
      return null;
    };

    switch (criteria.term) {
      case (?term) {
        if (term.size() > 0) {
          let titleHit = containsTerm(project.title, term);
          let descHit = containsTerm(project.description, term);
          let skillHit = teamSkills.find(func(s) = containsTerm(s, term));
          if (not titleHit and not descHit and skillHit == null) { return null };
          switch (skillHit) {
            case (?s) { sharedTags := addUnique(sharedTags, s); score += 1 };
            case null {};
          };
        };
      };
      case null {};
    };

    if (score == 0) { return null };

    let explanation = if (sharedTags.size() == 0) {
      "This team is working on " # project.title # ".";
    } else {
      "This team brings " # joinTags(sharedTags) # ".";
    };

    ?{
      kind = #team;
      referenceId = project.id;
      member = null;
      title = project.title;
      sharedTags = sharedTags;
      explanation;
      score;
      aiSuggested = false;
    };
  };

  // ---------------------------------------------------------------------
  // Organization (Nation) matching
  // ---------------------------------------------------------------------

  // Match a Nation against the criteria. A Nation matches on its name,
  // description, region and the collaboration interests it publishes.
  func matchOrganization(
    criteria : MatchCriteria,
    nation : Sovereign.Nation,
    interests : [Text],
  ) : ?MatchResult {
    var sharedTags : [Text] = [];
    var score : Nat = 0;

    switch (criteria.region) {
      case (?region) {
        if (not containsTerm(nation.region, region)) { return null };
        sharedTags := addUnique(sharedTags, nation.region);
        score += 2;
      };
      case null {};
    };

    switch (criteria.skill) {
      case (?skill) {
        if (not hasLabel(interests, skill)) { return null };
        sharedTags := addUnique(sharedTags, skill);
        score += 3;
      };
      case null {};
    };

    switch (criteria.interest) {
      case (?interest) {
        if (not hasLabel(interests, interest)) { return null };
        sharedTags := addUnique(sharedTags, interest);
        score += 2;
      };
      case null {};
    };

    // A Nation has no availability or role of its own; those criteria
    // exclude it.
    if (criteria.availability != null or criteria.role != null) { return null };

    switch (criteria.term) {
      case (?term) {
        if (term.size() > 0) {
          let nameHit = containsTerm(nation.name, term);
          let descHit = containsTerm(nation.shortDescription, term);
          let regionHit = containsTerm(nation.region, term);
          let interestHit = interests.find(func(i) = containsTerm(i, term));
          if (not nameHit and not descHit and not regionHit and interestHit == null) {
            return null;
          };
          switch (interestHit) {
            case (?i) { sharedTags := addUnique(sharedTags, i); score += 1 };
            case null {};
          };
        };
      };
      case null {};
    };

    if (score == 0) { return null };

    let explanation = if (sharedTags.size() == 0) {
      "This organization is " # nation.name # ".";
    } else {
      "Shares " # joinTags(sharedTags) # " with your search.";
    };

    ?{
      kind = #organization;
      referenceId = nation.id;
      member = null;
      title = nation.name;
      sharedTags = sharedTags;
      explanation;
      score;
      aiSuggested = false;
    };
  };

  // ---------------------------------------------------------------------
  // Public search
  // ---------------------------------------------------------------------

  // Search across members, teams and organizations. `nationInterests` maps a
  // Nation id to the collaboration interests it publishes; only Nations the
  // caller may see are supplied by the caller. Results are ranked by score,
  // highest first.
  public func search(
    criteria : MatchCriteria,
    inputs : MatchInputs,
    nationInterests : [(Nat, [Text])],
  ) : [MatchResult] {
    let results = List.empty<MatchResult>();

    for (member in inputs.members.values()) {
      switch (matchMember(criteria, member, inputs)) {
        case (?r) { results.add(r) };
        case null {};
      };
    };

    for (project in inputs.projects.values()) {
      switch (matchTeam(criteria, project, inputs)) {
        case (?r) { results.add(r) };
        case null {};
      };
    };

    for (nation in inputs.nations.values()) {
      let interests = switch (nationInterests.find(func((id, _)) = id == nation.id)) {
        case (?(_, tags)) { tags };
        case null { [] };
      };
      switch (matchOrganization(criteria, nation, interests)) {
        case (?r) { results.add(r) };
        case null {};
      };
    };

    let ranked = results.toArray().sort(func(a, b) = Nat.compare(b.score, a.score));
    ranked;
  };

  // ---------------------------------------------------------------------
  // Matching people to a project, task or research need
  // ---------------------------------------------------------------------

  // The need a caller wants people matched to.
  public type NeedTarget = {
    #project : Collective.ProjectId;
    #task : Collective.TaskId;
    #research : Text;
  };

  // The skills, interests and needs a target implies.
  public type NeedProfile = {
    title : Text;
    tags : [Text];
  };

  // Derive the tags a need implies from the stored records. A project
  // contributes its title, description and its members' skills; a task
  // contributes its title and its project's tags; a research need
  // contributes its free-text description.
  public func needProfile(
    target : NeedTarget,
    inputs : MatchInputs,
  ) : ?NeedProfile {
    switch (target) {
      case (#project(id)) {
        switch (inputs.projects.find(func(p) = p.id == id)) {
          case (?project) {
            let teamSkills = project.members.foldLeft(
              [],
              func(acc : [Text], m : Principal) : [Text] {
                memberSkills(m, inputs.expertise, inputs.publishedExpertise).foldLeft(
                  acc,
                  func(a : [Text], s : Text) : [Text] { addUnique(a, s) },
                );
              },
            );
            ?{ title = project.title; tags = teamSkills };
          };
          case null { null };
        };
      };
      case (#task(id)) {
        switch (inputs.tasks.find(func(t) = t.id == id)) {
          case (?task) {
            let projectTags = switch (inputs.projects.find(func(p) = p.id == task.project)) {
              case (?project) {
                project.members.foldLeft(
                  [],
                  func(acc : [Text], m : Principal) : [Text] {
                    memberSkills(m, inputs.expertise, inputs.publishedExpertise).foldLeft(
                      acc,
                      func(a : [Text], s : Text) : [Text] { addUnique(a, s) },
                    );
                  },
                );
              };
              case null { [] };
            };
            ?{ title = task.title; tags = projectTags };
          };
          case null { null };
        };
      };
      case (#research(description)) {
        ?{ title = description; tags = [] };
      };
    };
  };

  // Rank members by how well their skills and interests match a need. Each
  // result names the shared skills that produced it.
  public func matchPeopleToNeed(
    target : NeedTarget,
    inputs : MatchInputs,
  ) : [MatchResult] {
    let profile = switch (needProfile(target, inputs)) {
      case (?p) { p };
      case null { return [] };
    };

    let results = List.empty<MatchResult>();
    for (member in inputs.members.values()) {
      let skills = memberSkills(member.member, inputs.expertise, inputs.publishedExpertise);
      var sharedTags : [Text] = [];
      var score : Nat = 0;
      for (tag in profile.tags.values()) {
        if (hasLabel(skills, tag)) {
          sharedTags := addUnique(sharedTags, tag);
          score += 2;
        };
      };
      // A free-text research need also matches on a substring of a skill.
      switch (target) {
        case (#research(description)) {
          if (description.size() > 0) {
            for (skill in skills.values()) {
              if (containsTerm(skill, description) or containsTerm(description, skill)) {
                sharedTags := addUnique(sharedTags, skill);
                score += 1;
              };
            };
          };
        };
        case _ {};
      };
      if (score > 0) {
        results.add({
          kind = #member;
          referenceId = 0;
          member = ?member.member;
          title = member.displayName;
          sharedTags = sharedTags;
          explanation = "Brings " # joinTags(sharedTags) # " to " # profile.title # ".";
          score;
          aiSuggested = false;
        });
      };
    };

    results.toArray().sort(func(a, b) = Nat.compare(b.score, a.score));
  };

  // ---------------------------------------------------------------------
  // AI-suggested matches
  // ---------------------------------------------------------------------

  // A stored AI-suggested match. It is advisory only: the member it names
  // can dismiss or correct it, and it never grants authority.
  public type AiSuggestion = {
    id : Nat;
    // The principal the suggestion is about.
    subject : Principal;
    // The suggested skill or interest label.
    labelText : Text;
    // The plain-language reason the suggestion was made.
    explanation : Text;
    // True once the member has dismissed or corrected it.
    dismissed : Bool;
    timestamp : Common.Timestamp;
  };

  // Whether a suggestion has been corrected or removed by the member, so it
  // is never suggested again. `corrections` are the member's correction
  // records.
  public func isSuggestionSuppressed(
    subject : Principal,
    labelText : Text,
    corrections : [Collective.ExpertiseCorrection],
  ) : Bool {
    corrections.any(func(c) = c.member == subject and sameLabel(c.labelText, labelText));
  };

  // Build the AI-suggested match results for a member, excluding any
  // suggestion the member has already corrected or removed. Every result is
  // labelled `aiSuggested = true`.
  public func aiSuggestedMatches(
    subject : Principal,
    suggestions : [AiSuggestion],
    corrections : [Collective.ExpertiseCorrection],
  ) : [MatchResult] {
    suggestions.filter(func(s) {
      s.subject == subject and not s.dismissed and
      not isSuggestionSuppressed(subject, s.labelText, corrections);
    }).map(func(s) {
      {
        kind = #member;
        referenceId = s.id;
        member = ?subject;
        title = s.labelText;
        sharedTags = [s.labelText];
        explanation = s.explanation;
        score = 1;
        aiSuggested = true;
      };
    });
  };

  // ---------------------------------------------------------------------
  // Collaborator matching: published collaboration profiles plus
  // voluntarily Discoverable Living Profile facts
  // ---------------------------------------------------------------------

  // Where a collaborator match came from.
  public type CollaboratorMatchSource = {
    #collaborationProfile;
    #livingProfileFact;
  };

  // A collaborator match. The first nine fields are exactly a
  // CollaborationProfile, so existing callers stay compatible; the optional
  // fields add the plain-language reason and the single Discoverable fact
  // that produced it. A match from a Living Profile fact exposes no other
  // profile data: its display name is generic, its tag lists are empty and
  // its `id` is the fact id (not a collaboration profile id).
  public type CollaboratorMatch = {
    id : Discovery.CollaborationProfileId;
    party : Discovery.CollaborationParty;
    displayName : Text;
    skills : [Text];
    interests : [Text];
    needs : [Text];
    partnershipOpportunities : [Text];
    discoveryOptIn : Bool;
    timestamp : Common.Timestamp;
    matchReason : ?Text;
    discoverableFact : ?Text;
    matchSource : ?CollaboratorMatchSource;
  };

  // The best Discoverable fact found for one other person.
  type FactHit = {
    factId : Engine.MemoryEntryId;
    value : Text;
    category : MemoryLib.LivingProfileCategory;
    // The caller's own term the fact connects with, when there is one.
    term : ?Text;
    updatedAt : Common.Timestamp;
  };

  // Whether two free-text labels overlap: equal after case folding, or one
  // contains the other when both are at least three characters long.
  func termsOverlap(a : Text, b : Text) : Bool {
    let x = norm(a);
    let y = norm(b);
    if (x.size() == 0 or y.size() == 0) { return false };
    if (x == y) { return true };
    if (x.size() < 3 or y.size() < 3) { return false };
    x.contains(#text y) or y.contains(#text x);
  };

  // Only interests, expertise and ambitions feed collaborator matching.
  func categoryNoun(category : MemoryLib.LivingProfileCategory) : ?Text {
    switch (category) {
      case (#interest) { ?"interest" };
      case (#expertise) { ?"expertise" };
      case (#ambition) { ?"ambition" };
      case (_) { null };
    };
  };

  func factReason(hit : FactHit) : Text {
    let noun = categoryNoun(hit.category) ?? "interest";
    switch (hit.term) {
      case (?t) {
        "Their discoverable " # noun # " \"" # hit.value # "\" connects with your " # t # ".";
      };
      case null {
        "Has chosen to share their " # noun # " \"" # hit.value # "\" for collaboration.";
      };
    };
  };

  // Collaborator matches for the caller. Keeps the existing behaviour for
  // published collaboration profiles (opted-in only, the caller's own
  // community excluded) and adds Living Profile facts whose privacy is
  // explicitly Discoverable. Private, Restricted and unmarked (missing =
  // private) facts are never read for other people, the caller's own facts
  // are never returned, and an anonymous caller receives no fact matches.
  //
  // The caller's comparison terms are their own active, non-Restricted
  // profile facts and their own published member profile. When the caller
  // has terms, a fact must connect with one of them; when they have none,
  // every Discoverable interest, expertise or ambition may be offered.
  // At most one fact (the best, newest) is exposed per person.
  public func collaboratorMatches(
    caller : Principal,
    community : Common.CommunityId,
    profiles : [Discovery.CollaborationProfile],
    entries : Map.Map<Engine.MemoryEntryId, Engine.MemoryEntry>,
    privacy : Map.Map<Engine.MemoryEntryId, Common.KnowledgePrivacy>,
  ) : [CollaboratorMatch] {
    let callerTerms = List.empty<Text>();
    for (e in entries.values()) {
      if (e.owner == caller and e.active and privacy.get(e.id) != ?#restricted) {
        switch (MemoryLib.decodeFact(e.content)) {
          case (?(_, value)) { callerTerms.add(value) };
          case null {};
        };
      };
    };
    for (p in profiles.values()) {
      switch (p.party) {
        case (#member(m)) {
          if (m == caller) {
            for (t in p.skills.concat(p.interests).concat(p.needs).values()) {
              callerTerms.add(t);
            };
          };
        };
        case (#community(_)) {};
      };
    };
    let terms = callerTerms.toArray();
    let hasTerms = terms.size() > 0;

    // The best Discoverable fact per other person.
    let hits = Map.empty<Principal, FactHit>();
    if (not caller.isAnonymous()) {
      for (e in entries.values()) {
        if (e.owner != caller and e.active and privacy.get(e.id) == ?#discoverable) {
          switch (MemoryLib.decodeFact(e.content)) {
            case (?(category, value)) {
              if (categoryNoun(category) != null and value.size() > 0) {
                let term = terms.find(func t = termsOverlap(t, value));
                if (not hasTerms or term != null) {
                  let replace = switch (hits.get(e.owner)) {
                    case (?h) {
                      (term != null and h.term == null) or
                      ((term == null) == (h.term == null) and e.updatedAt > h.updatedAt);
                    };
                    case null { true };
                  };
                  if (replace) {
                    hits.add(e.owner, { factId = e.id; value; category; term; updatedAt = e.updatedAt });
                  };
                };
              };
            };
            case null {};
          };
        };
      };
    };

    let results = List.empty<CollaboratorMatch>();
    for (p in profiles.values()) {
      let included = switch (p.party) {
        case (#community(id)) { p.discoveryOptIn and id != community };
        case (#member(_)) { p.discoveryOptIn };
      };
      if (included) {
        let isSelf = switch (p.party) {
          case (#member(m)) { m == caller };
          case (#community(_)) { false };
        };
        let hit = switch (p.party) {
          case (#member(m)) { if (isSelf) { null } else { hits.take(m) } };
          case (#community(_)) { null };
        };
        let (matchReason, discoverableFact) = switch (hit) {
          case (?h) { (?factReason(h), ?h.value) };
          case null {
            if (isSelf) { (null, null) } else {
              let tags = p.skills.concat(p.interests);
              switch (tags.find(func tag = terms.any(func t = termsOverlap(t, tag)))) {
                case (?tag) { (?("Shares an interest in " # tag # "."), null) };
                case null { (null, null) };
              };
            };
          };
        };
        results.add({
          p with
          matchReason;
          discoverableFact;
          matchSource = ?#collaborationProfile;
        });
      };
    };

    // People with a Discoverable fact but no published collaboration profile.
    for ((owner, h) in hits.entries()) {
      results.add({
        id = h.factId;
        party = #member(owner);
        displayName = "A Kin member";
        skills = [];
        interests = [];
        needs = [];
        partnershipOpportunities = [];
        discoveryOptIn = true;
        timestamp = h.updatedAt;
        matchReason = ?factReason(h);
        discoverableFact = ?h.value;
        matchSource = ?#livingProfileFact;
      });
    };

    results.toArray();
  };
};
