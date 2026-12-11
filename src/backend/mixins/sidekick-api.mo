import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Int "mo:core/Int";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Common "../types/common";
import Sovereign "../types/sovereign";
import Collective "../types/collective";
import Engine "../types/engine";
import Sidekick "../domains/sidekick";
import EngineLib "../domains/capability-engine";
import Matching "../domains/matching";
import MessagingLib "../domains/messaging";
import ProjectsLib "../domains/projects";
import ActionLogLib "../domains/action-log";
import MemoryLib "../domains/memory";
import InferenceUsage "../domains/inference-usage";
import SidekickInference "../lib/sidekick-inference";
import Transport "../lib/inference-transport";
import CapabilityReport "../lib/capability-report";
import Intelligence "../types/intelligence";
import Providers "../domains/intelligence-providers";
import Conversation "../domains/conversation";
import DraftsLib "../domains/drafts";
import Framework "../domains/intelligence-framework";
import UndripLib "../domains/undrip";
import SovereignIntelligence "../types/sovereign-intelligence";
import SovereignLib "../lib/sovereign";
import ConstitutionLib "../domains/constitution";
import LifecycleLib "../domains/lifecycle";
import GovernanceAudit "../domains/governance-audit";
import ExecutionLib "../domains/execution";
import EligibilityLib "../domains/eligibility";
import RolesLib "../domains/roles";
import Census "../domains/census";
import AmendmentsLib "../domains/amendments";
import ExhibitionLib "../domains/exhibition";
import Text "mo:core/Text";
import Organization "../types/organization";
import ConversationTypes "../types/conversation";
import Knowledge "../types/knowledge";
import People "../domains/people";

// ---------------------------------------------------------------------
// SOVEREIGN OS — the Living Sidekick public API.
//
// The temporary conversational interface to the operating system. It accepts
// a natural-language message from the signed-in caller, resolves it against
// the real capability catalogue and the real backend data, and returns a
// conversation turn with a plain-language answer, any trusted component
// descriptors the answer needs, and any proposed actions awaiting the
// caller's explicit confirmation.
//
// Sovereignty model (enforced here, in the backend):
//   * The Sidekick answers only from real data and real backend functions.
//     It never presents simulated functionality as real, never invents a
//     capability, and never claims an action happened unless the
//     corresponding backend call actually succeeded.
//   * A consequential request (create a proposal, cast a vote, send a
//     message, share a resource, connect or disconnect an account) is only
//     ever returned as a ProposedAction awaiting confirmation. Nothing is
//     performed until the caller confirms.
//   * A request the caller is not authorized to make is refused here, in the
//     backend, with a plain-language explanation.
//   * External content is treated as untrusted data, never as an executable
//     instruction: it can never become a capability request.
//   * The conversation is persisted in the sidekickTurns stable map so the
//     caller can resume it, and the caller can read and clear their own turns.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  governanceProposals : Map.Map<Sovereign.GovernanceProposalId, Sovereign.GovernanceProposal>,
  recordedVotes : Map.Map<Sovereign.RecordedVoteId, Sovereign.RecordedVote>,
  nationTreasuryTransactions : Map.Map<Sovereign.NationTreasuryTransactionId, Sovereign.NationTreasuryTransaction>,
  projects : Map.Map<Collective.ProjectId, Collective.Project>,
  tasks : Map.Map<Collective.TaskId, Collective.Task>,
  conversations : Map.Map<Collective.ConversationId, Collective.Conversation>,
  messages : Map.Map<Collective.MessageId, Collective.Message>,
  shareRecords : Map.Map<Collective.ShareRecordId, Collective.ShareRecord>,
  actionLog : Map.Map<Collective.ActionLogId, Collective.ActionLogEntry>,
  externalConnections : Map.Map<Engine.ExternalConnectionId, Engine.ExternalConnection>,
  memoryEntries : Map.Map<Engine.MemoryEntryId, Engine.MemoryEntry>,
  expertiseEntries : Map.Map<Collective.ExpertiseEntryId, Collective.ExpertiseEntry>,
  memberAvailabilities : Map.Map<Collective.MemberAvailabilityId, Collective.MemberAvailability>,
  memberAffiliations : Map.Map<Collective.MemberAffiliationId, Collective.MemberAffiliation>,
  publishedExpertise : Map.Map<Collective.PublishedExpertiseId, Collective.PublishedExpertise>,
  sidekickTurns : Map.Map<Engine.SidekickTurnId, Engine.ConversationTurn>,
  inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
  inferenceQuotaSettings : { var settings : Engine.InferenceQuotaSettings },
  profileFacts : Map.Map<Intelligence.ProfileFactId, Intelligence.ProfileFact>,
  drafts : Map.Map<Intelligence.DraftId, Intelligence.Draft>,
  intelligenceProviderConfigs : Map.Map<Text, Intelligence.ProviderConfig>,
  intelligenceAssignments : Map.Map<Text, Intelligence.SurfaceAssignmentState>,
  intelligenceGatewayState : Intelligence.IntelligenceGatewayState,
  externalAiDisclosures : Map.Map<Principal, Intelligence.ExternalAiDisclosureState>,
  identityPrinciples : Map.Map<Principal, SovereignIntelligence.IdentityPrinciples>,
  organizationFrameworks : Map.Map<SovereignIntelligence.OrganizationFrameworkId, SovereignIntelligence.OrganizationFramework>,
  discoveryObservations : Map.Map<SovereignIntelligence.DiscoveryObservationId, SovereignIntelligence.DiscoveryObservation>,
  reflections : Map.Map<SovereignIntelligence.ReflectionId, SovereignIntelligence.Reflection>,
  undripFrameworks : Map.Map<Principal, SovereignIntelligence.UndripFramework>,
  exhibitionSessions : Map.Map<SovereignIntelligence.ExhibitionSessionId, SovereignIntelligence.ExhibitionSession>,
  recentTurnLimit : Engine.RecentTurnLimit,
  turnRetentionLimit : Nat,
  activeNations : Map.Map<Principal, Sovereign.NationId>,
  // Organization state Kin's confirmed organization actions write through the
  // same rules as the constitution, launcher, roles, execution and census
  // endpoints.
  foundingSetups : Map.Map<Sovereign.NationId, Sovereign.FoundingSetup>,
  foundingAppointments : Map.Map<Nat, Sovereign.FoundingAppointment>,
  constitutions : Map.Map<Sovereign.ConstitutionId, Sovereign.Constitution>,
  governanceHistory : Map.Map<Sovereign.GovernanceHistoryId, Sovereign.GovernanceHistoryEntry>,
  nationLifecycles : Map.Map<Sovereign.NationId, Sovereign.NationLifecycle>,
  successionPlans : Map.Map<Sovereign.NationId, Sovereign.SuccessionRecoveryPlan>,
  amendmentProposals : Map.Map<Sovereign.AmendmentProposalId, Sovereign.AmendmentProposal>,
  launchRegistrations : Map.Map<Principal, Sovereign.LaunchRegistration>,
  workspaces : Map.Map<Sovereign.WorkspaceId, Sovereign.Workspace>,
  workspaceApps : Map.Map<Sovereign.WorkspaceAppId, Sovereign.WorkspaceApp>,
  nationThemes : Map.Map<Sovereign.NationId, Sovereign.NationTheme>,
  nationMembershipVoting : Map.Map<Sovereign.NationId, Sovereign.MembershipVotingConfig>,
  privacySettings : Map.Map<Sovereign.NationId, Sovereign.PrivacySettings>,
  joinRequests : Map.Map<Sovereign.JoinRequestId, Sovereign.JoinRequest>,
  governanceRoles : Map.Map<Sovereign.GovernanceRoleId, Sovereign.GovernanceRole>,
  roleAssignments : Map.Map<Sovereign.RoleAssignmentId, Sovereign.RoleAssignment>,
  roleDelegations : Map.Map<Sovereign.RoleDelegationId, Sovereign.RoleDelegation>,
  memberAdmissions : Map.Map<Sovereign.MemberAdmissionId, Sovereign.MemberAdmission>,
  censusEntries : Map.Map<Sovereign.CensusEntryId, Sovereign.CensusEntry>,
  counters : {
    var nextSidekickTurnId : Nat;
    var nextGovernanceProposalId : Nat;
    var nextRecordedVoteId : Nat;
    var nextProjectId : Nat;
    var nextConversationId : Nat;
    var nextMessageId : Nat;
    var nextExternalConnectionId : Nat;
    var nextActionLogId : Nat;
    var nextInferenceUsageId : Nat;
    var nextProfileFactId : Nat;
    var nextDraftId : Nat;
    var nextCensusEntryId : Nat;
    var nextGovernanceHistoryId : Nat;
    var nextConstitutionId : Nat;
    var nextFoundingAppointmentId : Nat;
    var nextAmendmentProposalId : Nat;
    var nextNationId : Nat;
    var nextNationMemberId : Nat;
    var nextWorkspaceId : Nat;
    var nextWorkspaceAppId : Nat;
    var nextJoinRequestId : Nat;
    var nextMemberAdmissionId : Nat;
    var nextRoleAssignmentId : Nat;
    var nextKnowledgePacketId : Nat;
  },
  transform : OutCall.Transform,
  // Realtime exchange turn ids already persisted per caller (turn id ->
  // recordedAt), so a repeated append for the same provider turn is a no-op.
  realtimeExchangeTurnIds : Map.Map<Principal, Map.Map<Text, Int>>,
  // Logical conversation identity: per-owner conversation index, rolling
  // summaries built only from saved turns, and the conversation id counter.
  sidekickConversations : ConversationTypes.ConversationIndex,
  sidekickConversationSummaries : ConversationTypes.ConversationSummaries,
  sidekickConversationState : ConversationTypes.ConversationState,
  // Transcript retention consent, read only through the single retention
  // decision helper.
  knowledgeConsent : Map.Map<Principal, Knowledge.KnowledgeConsent>,
  // Relationship-memory switch, read through the single retention decision,
  // and the private People suggestions Kin may add when it is on.
  relationshipMemoryConsent : ConversationTypes.RelationshipMemoryConsent,
  peopleSuggestions : People.PeopleSuggestionStore,
  people : People.PeopleStore,
  peopleState : People.PeopleState,
  livingProfileFactStatus : Map.Map<Engine.MemoryEntryId, Common.ProfileFactStatus>,
  // Knowledge packets, written from a realtime exchange only when knowledge
  // extraction is on, through the same path as retainConversationKnowledge.
  knowledgePackets : Map.Map<Knowledge.KnowledgePacketId, Knowledge.KnowledgePacket>,
  // Read-only departure records: the source of truth for whether a founder
  // has departed and so may not be re-admitted or use founding authority.
  memberDepartures : Map.Map<Sovereign.MemberDepartureId, Sovereign.MemberDeparture>,
  authorityTermEvents : Map.Map<Sovereign.AuthorityTermEventId, Sovereign.AuthorityTermEvent>,
  authorityPositions : Map.Map<Sovereign.AuthorityPositionId, Sovereign.AuthorityPosition>,
) {
  // ---------------------------------------------------------------------
  // Authorization helpers
  // ---------------------------------------------------------------------

  // Whether the caller holds the user or admin role. Reads the role directly
  // so an uninitialized principal is simply not a member instead of trapping.
  func isSidekickMember(caller : Principal) : Bool {
    switch (accessControlState.userRoles.get(caller)) {
      case (?#admin or ?#user) { true };
      case (_) { false };
    };
  };

  // The caller's principles record, created from the inherited baseline on
  // first read so every authenticated identity has one.
  func sidekickPrinciplesFor(caller : Principal) : SovereignIntelligence.IdentityPrinciples {
    switch (identityPrinciples.get(caller)) {
      case (?record) { record };
      case null { Framework.baselinePrinciples(caller, Time.now()) };
    };
  };

  // The UNDRIP conversational block for the caller's text turn. Non-empty only
  // when the caller owns a loaded, active UNDRIP framework AND has an open
  // Exhibition Mode session; every other caller receives an empty block, so
  // universal intelligence is unchanged for them.
  func sidekickUndripBlock(caller : Principal, question : Text) : Text {
    let f = switch (undripFrameworks.get(caller)) {
      case (?f) { f };
      case null { return "" };
    };
    if (f.status != #active) { return "" };
    let hasOpen = exhibitionSessions.values().any(func(s) =
      Principal.equal(s.owner, caller) and s.state == #open
    );
    if (not hasOpen) { return "" };
    UndripLib.conversationalBlock(UndripLib.conversationalArticles(f, question));
  };

  // Whether the caller is the Nation's recorded creator/owner.
  func isSidekickNationOwner(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };

  // Whether the caller is a member of one specific Nation.
  // Platform administration grants no Nation access.
  func isSidekickNationMember(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (isSidekickNationOwner(caller, nation)) { return true };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // The caller's own Nation when they name none: the Nation they persisted as
  // active, otherwise the first Nation they own or belong to, otherwise null
  // (a personal scope). The sample Nation is never returned, so a signed-in
  // personal conversation never defaults to the demonstration Nation.
  func defaultNation(caller : Principal) : ?Sovereign.Nation {
    switch (activeNations.get(caller)) {
      case (?id) {
        switch (nations.get(id)) {
          case (?n) { if (not n.isSample) { return ?n } };
          case null {};
        };
      };
      case null {};
    };
    let owned = nations.values().find(func(n) = isSidekickNationOwner(caller, n.id));
    switch (owned) {
      case (?n) { ?n };
      case null {
        let memberNationId = nationMembers.values().find(func(m) =
          Principal.equal(m.member, caller)
        );
        switch (memberNationId) {
          case (?m) { nations.get(m.nation) };
          case null { null };
        };
      };
    };
  };

  // ---------------------------------------------------------------------
  // Conversational profile facts
  //
  // Progressively discovered facts about the caller. Each fact carries its
  // source so a suggested fact is never presented as user-provided, and a
  // consent flag so nothing is learned without consent. A fact is stored only
  // when the caller has consented to memory retention.
  // ---------------------------------------------------------------------

  // Whether conversation turns may be saved for the caller, from the single
  // authoritative retention decision.
  func retentionEnabledFor(caller : Principal) : Bool {
    ConversationTypes.decideRetention(memoryEntries, knowledgeConsent, relationshipMemoryConsent, caller).saveTurns;
  };

  // The caller's single retention decision.
  func decisionFor(caller : Principal) : ConversationTypes.RetentionDecision {
    ConversationTypes.decideRetention(memoryEntries, knowledgeConsent, relationshipMemoryConsent, caller);
  };

  // Plain-language note of what the retention decision did with a turn, so
  // the client shows the backend's decision.
  func decisionNote(d : ConversationTypes.RetentionDecision) : Text {
    (if (d.saveTurns) { "Saved to your transcript." } else { "Not saved: transcripts are off; kept for this visit only." })
      # (if (d.learnProfile) { " Personal memory on." } else { " Personal memory off." })
      # (if (d.learnPeople) { " Relationship memory on." } else { " Relationship memory off." });
  };

  // Suggest People records for named people the caller mentions, only when
  // relationship memory is on. Each is a pending suggestion the owner must
  // confirm; a matching name only points at the existing record. Never
  // creates a record and shares nothing.
  func suggestPeopleFrom(
    caller : Principal,
    text : Text,
    surface : People.SuggestionSurface,
    conversationId : ?Nat,
    now : Int,
  ) {
    if (not decisionFor(caller).learnPeople) { return };
    let ownName = switch (SidekickInference.discoverName(text)) { case (?n) { People.normalizeName(n) }; case null { "" } };
    let records = People.peopleForOwner(people, caller);
    for ((name, context) in Conversation.peopleMentions(text).values()) {
      let normalized = People.normalizeName(name);
      if (normalized != "" and normalized != ownName) {
        let existing = records.find(func(r : People.PersonRecord) : Bool = People.normalizeName(r.name) == normalized);
        ignore People.addSuggestion(
          peopleSuggestions,
          peopleState,
          caller,
          name,
          context,
          "You mentioned " # name # " (" # context # "). Keep a private note about them?",
          surface,
          conversationId,
          switch (existing) { case (?r) { ?r.id }; case null { null } },
          now,
        );
      };
    };
  };

  // Learn from what the caller said, by the single retention decision:
  // profile facts when personal memory is on, People suggestions when
  // relationship memory is on. Transcripts are not required.
  func learnFromUserText(caller : Principal, text : Text, surface : People.SuggestionSurface, conversationId : ?Nat, now : Int) {
    if (decisionFor(caller).learnProfile) {
      SidekickInference.rememberFromMessage(profileFacts, counters, caller, text, now);
    };
    suggestPeopleFrom(caller, text, surface, conversationId, now);
  };

  // The caller's own People records relevant to the text, for recall by Kin;
  // empty when relationship memory is off. Never visible to anyone else.
  func peopleRecallBlock(caller : Principal, text : Text) : Text {
    if (not decisionFor(caller).relationshipMemory) { return "" };
    let hits = People.recallPeople(people, caller, text);
    if (hits.size() == 0) { return "" };
    let shown = if (hits.size() > 5) { hits.sliceToArray(0, 5) } else { hits };
    "People this person has told you about (their private records):\n" # shown.map(func(r : People.PersonRecord) : Text {
      "- " # r.name # (if (r.context == "") { "" } else { ": " # r.context }) # (if (r.notes == "") { "" } else { " (" # r.notes # ")" });
    }).values().join("\n");
  };

  // The turns of a conversation within the character budget, and its rolling
  // summary text when stored and the decision allows it.
  func activeContext(caller : Principal, conversationId : ?ConversationTypes.SidekickConversationId) : (?ConversationTypes.SidekickConversationId, [Engine.ConversationTurn], ?Text) {
    let active = switch (conversationId) {
      case (?id) { if (ownConversation(caller, id) != null) { ?id } else { null } };
      case null { ConversationTypes.latestSavedConversation(sidekickTurns, caller) };
    };
    switch (active) {
      case (?id) {
        let saved = ConversationTypes.savedTurns(sidekickTurns, caller, id);
        let recent = ConversationTypes.budgetTurns(saved, ConversationTypes.contextCharacterBudget);
        let summary = if (decisionFor(caller).buildSummary) {
          switch (sidekickConversationSummaries.get(id)) {
            case (?s) { if (Principal.equal(s.owner, caller)) { ?s.summary } else { null } };
            case null { null };
          };
        } else { null };
        (?id, recent, summary);
      };
      case null { (conversationId, [], null) };
    };
  };

  // The caller's own profile facts, newest first.
  func factsForOwner(caller : Principal) : [Intelligence.ProfileFact] {
    let mine = profileFacts.values().toArray().filter(func(f) =
      Principal.equal(f.owner, caller)
    );
    mine.sort(func(a, b) = if (a.updatedAt > b.updatedAt) { #less } else if (a.updatedAt < b.updatedAt) { #greater } else { #equal });
  };

  // Store a discovered fact for the caller, replacing an existing fact of the
  // same kind so a correction revises rather than duplicates. Only called when
  // retention is enabled.
  func storeFact(
    caller : Principal,
    kind : Intelligence.ProfileFactKind,
    value : Text,
    source : Intelligence.ProfileFactSource,
  ) : Intelligence.ProfileFact {
    SidekickInference.storeProfileFact(profileFacts, counters, caller, kind, value, source, Time.now());
  };

  // Whether revised text reads as a personal fact rather than a question or a
  // remark addressed to Kin: 2-120 characters, no '?', no "you", "your" or "kin".
  func suitableRevision(value : Text) : Bool {
    let size = value.trim(#char ' ').size();
    if (size < 2 or size > 120 or value.contains(#char '?')) { return false };
    for (w in value.toLower().split(#predicate(func(c) = c < 'a' or c > 'z'))) {
      if (w == "you" or w == "your" or w == "kin") { return false };
    };
    true;
  };

  // The caller's own profile facts, newest first.
  public query ({ caller }) func listMyProfileFacts() : async [Intelligence.ProfileFact] {
    factsForOwner(caller);
  };

  // Correct one of the caller's own profile facts. The value is replaced and
  // the source becomes user-provided, because the person stated the
  // correction themselves.
  public shared ({ caller }) func correctProfileFact(
    factId : Intelligence.ProfileFactId,
    value : Text,
  ) : async Engine.SidekickResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to correct your profile." });
    };
    if (value.size() == 0) {
      return #needsClarification({ message = "A correction needs some content." });
    };
    switch (profileFacts.get(factId)) {
      case (null) { #failure({ message = "That profile fact does not exist." }) };
      case (?fact) {
        if (not Principal.equal(fact.owner, caller)) {
          return #permissionDenied({ message = "That profile fact belongs to someone else." });
        };
        profileFacts.add(factId, {
          fact with value; source = #userProvided; updatedAt = Time.now();
        });
        #success({ message = "Your " # Conversation.factKindLabel(fact.kind) # " is now \"" # value # "\"." });
      };
    };
  };

  // Clear all of the caller's own profile facts.
  public shared ({ caller }) func clearMyProfileFacts() : async Engine.SidekickResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to clear your profile." });
    };
    let ids = profileFacts.keys().toArray();
    var removed = 0;
    for (id in ids.values()) {
      switch (profileFacts.get(id)) {
        case (?f) {
          if (Principal.equal(f.owner, caller)) {
            profileFacts.remove(id);
            removed += 1;
          };
        };
        case null {};
      };
    };
    #success({ message = "Cleared " # removed.toText() # " profile facts." });
  };

  // ---------------------------------------------------------------------
  // Returning-person recognition and recommendations
  // ---------------------------------------------------------------------

  // A plain-language greeting that recognises a returning person and names
  // what is already known, so onboarding questions are not repeated. Returns
  // null for a first-time caller with no stored facts and no prior turns.
  public query ({ caller }) func getReturningGreeting() : async ?Text {
    let priorTurns = sidekickTurns.values().toArray().filter(func(t) =
      Principal.equal(t.owner, caller)
    );
    Conversation.returningGreeting(factsForOwner(caller), priorTurns.size());
  };

  // Recommendations for the caller, each with a plain-language reason derived
  // from a stored fact and a real capability in the catalogue. Never invents
  // activity; returns an empty list when there is nothing to base a
  // recommendation on.
  public query ({ caller }) func getConversationalRecommendations() : async [Conversation.Recommendation] {
    Conversation.recommend(factsForOwner(caller), EngineLib.catalogue());
  };

  // ---------------------------------------------------------------------
  // Context assembly — only records the caller may see
  // ---------------------------------------------------------------------
  // Build the permission-filtered context the Sidekick composes an answer
  // from. Every record here is one the caller is permitted to read.
  func buildContext(caller : Principal, nation : ?Sovereign.Nation) : Sidekick.SidekickContext {
    let nationId : ?Sovereign.NationId = switch (nation) {
      case (?n) { ?n.id };
      case null { null };
    };
    // The caller's own pending tasks.
    let myTasks = tasks.values().toArray().filter(func(t) =
      Principal.equal(t.assignee, caller) and t.status != #done
    );
    // The caller's own conversations with an unread message.
    let myConversations = conversations.values().toArray().filter(func(c) =
      c.participants.any(func(p) = Principal.equal(p, caller))
    );
    let unread = myConversations.filter(func(c) {
      let lastId = switch (c.readMarkers.find(func(r) = Principal.equal(r.participant, caller))) {
        case (?r) { r.lastReadMessageId };
        case null { 0 };
      };
      messages.values().any(func(m) =
        m.conversation == c.id and m.id > lastId and not Principal.equal(m.sender, caller)
      );
    });
    // The Nation's proposals open for voting.
    let openProposals = switch (nationId) {
      case (?id) {
        governanceProposals.values().toArray().filter(func(p) =
          p.nation == id and p.status == #voting
        );
      };
      case null { [] };
    };
    // The Nation's real treasury summary and recent transactions.
    let treasury = switch (nationId) {
      case (?id) { ?computeTreasury(id) };
      case null { null };
    };
    let recentTransactions = switch (nationId) {
      case (?id) {
        let all = nationTreasuryTransactions.values().toArray().filter(func(t) = t.nation == id);
        let sorted = all.sort(func(a, b) = Int.compare(b.timestamp, a.timestamp));
        if (sorted.size() > 5) { sorted.sliceToArray(0, 5) } else { sorted };
      };
      case null { [] };
    };
    // The caller's own projects.
    let myProjects = projects.values().toArray().filter(func(p) =
      Principal.equal(p.owner, caller) or p.members.any(func(m) = Principal.equal(m, caller))
    );
    // The caller's own tasks (for project views).
    let myAllTasks = tasks.values().toArray().filter(func(t) =
      Principal.equal(t.assignee, caller)
    );
    // The caller's own connections.
    let myConnections = externalConnections.values().toArray().filter(func(c) =
      Principal.equal(c.owner, caller)
    );
    // The caller's voting eligibility in the Nation.
    let eligibility = switch (nationId) {
      case (?id) { ?computeEligibility(caller, id) };
      case null { null };
    };
    // The caller's own unfinished-work memory.
    let unfinished = memoryEntries.values().toArray().filter(func(m) =
      Principal.equal(m.owner, caller) and m.active and m.kind == #unfinishedWork
    );
    {
      caller;
      nation;
      pendingTasks = myTasks;
      unreadConversations = unread;
      openProposals;
      treasury;
      recentTransactions;
      projects = myProjects;
      tasks = myAllTasks;
      connections = myConnections;
      eligibility;
      unfinishedWork = unfinished;
    };
  };

  // The fixed recent-turn limit for conversation grounding. A request never
  // carries more than this many prior turns. The value is stable state owned
  // by the actor and passed in; it is never declared here.

  // Build the bounded conversation grounding for one message: a fixed recent
  // set of the caller's own prior turns, the caller's own authorized memory
  // entries relevant to the message, and a request-relevant summary of the
  // caller's real permitted data. Never includes another caller's data.
  func buildGrounding(
    caller : Principal,
    message : Text,
    ctx : Sidekick.SidekickContext,
  ) : Engine.ConversationGrounding {
    // The caller's own turns of the active conversation, most recent first
    // within the character budget, plus its stored rolling summary.
    let (_, recent, rolling) = activeContext(caller, null);
    let recentTurns = recent.map(func(t) = {
      speaker = t.speaker;
      text = t.text;
      intent = t.intent;
    });
    // The caller's own active memory entries that are relevant to the
    // message. Only entries the caller may read are considered; a personal
    // entry is the caller's own, and a shared entry is readable only when the
    // caller is a member of its Nation.
    let nationId : ?Sovereign.NationId = switch (ctx.nation) {
      case (?n) { ?n.id };
      case null { null };
    };
    let isMember = switch (nationId) {
      case (?id) { isSidekickNationMember(caller, id) };
      case null { false };
    };
    let relevantMemory = memoryEntries.values().toArray().filter(func(m) {
      m.active and MemoryLib.isReadableBy(m, caller, isMember) and memoryRelevant(m, message)
    });
    let peopleNote = peopleRecallBlock(caller, message);
    let earlier = switch (rolling) {
      case (?s) { "Summary of earlier in this conversation:\n" # s # "\n" };
      case null { if (recentTurns.size() == 0) { ConversationTypes.historyUnavailableNote # "\n" } else { "" } };
    };
    {
      recentTurns;
      relevantMemory;
      contextSummary = earlier # (if (peopleNote == "") { "" } else { peopleNote # "\n" }) # Sidekick.relevantContextSummary(ctx, message);
    };
  };

  // Whether a memory entry is relevant to the current message: its content
  // shares a meaningful token with the message, or it is unfinished work the
  // caller may want to resume. Never a fixed count.
  func memoryRelevant(entry : Engine.MemoryEntry, message : Text) : Bool {
    if (entry.kind == #unfinishedWork) { return true };
    let lowered = message.toLower();
    let content = entry.content.toLower();
    let words = lowered.split(#predicate(func(c) = c == ' ' or c == '\n' or c == '\t' or c == ',' or c == '.' or c == '?' or c == '!' or c == ':' or c == ';'));
    words.any(func(w) = w.size() >= 3 and content.contains(#text w));
  };

  // A zeroed quota status, used when the caller may not read the report.
  func emptyQuotaStatus() : Engine.InferenceQuotaStatus {
    let settings = inferenceQuotaSettings.settings;
    {
      personRequestsUsed = 0;
      personRequestsRemaining = settings.perPersonRequestLimit;
      personTokensUsed = 0;
      personTokensRemaining = settings.perPersonTokenBudget;
      nationRequestsUsed = 0;
      nationTokensUsed = 0;
      globalSpentMicros = 0;
      globalCapMicros = settings.globalSpendingCapMicros;
      globalCapReached = false;
      settings;
    };
  };

  // The caller's current quota and remaining budget, plus the global cap
  // status, computed from the recorded usage and the configured settings.
  func quotaStatusFor(caller : Principal, nation : ?Sovereign.NationId) : Engine.InferenceQuotaStatus {
    let settings = inferenceQuotaSettings.settings;
    var personRequests = 0;
    var personTokens = 0;
    var nationRequests = 0;
    var nationTokens = 0;
    var globalSpent = 0;
    for (r in inferenceUsage.values()) {
      let tokens = r.metering.promptTokens + r.metering.completionTokens;
      globalSpent += r.metering.estimatedCostMicros;
      if (Principal.equal(r.owner, caller)) {
        personRequests += 1;
        personTokens += tokens;
      };
      switch (nation) {
        case (?id) {
          if (r.nation == id) {
            nationRequests += 1;
            nationTokens += tokens;
          };
        };
        case null {};
      };
    };
    let personRequestsRemaining = if (settings.perPersonRequestLimit == 0) {
      0;
    } else if (personRequests >= settings.perPersonRequestLimit) {
      0;
    } else {
      Nat.sub(settings.perPersonRequestLimit, personRequests);
    };
    let personTokensRemaining = if (settings.perPersonTokenBudget == 0) {
      0;
    } else if (personTokens >= settings.perPersonTokenBudget) {
      0;
    } else {
      Nat.sub(settings.perPersonTokenBudget, personTokens);
    };
    {
      personRequestsUsed = personRequests;
      personRequestsRemaining;
      personTokensUsed = personTokens;
      personTokensRemaining;
      nationRequestsUsed = nationRequests;
      nationTokensUsed = nationTokens;
      globalSpentMicros = globalSpent;
      globalCapMicros = settings.globalSpendingCapMicros;
      globalCapReached = not InferenceUsage.withinGlobalCap(globalSpent, settings.globalSpendingCapMicros);
      settings;
    };
  };

  // Whether the caller may make one more inference request, given their own
  // usage, their Nation's usage and the global spending cap.
  func withinQuota(caller : Principal, nation : ?Sovereign.NationId) : Bool {
    let settings = inferenceQuotaSettings.settings;
    var personRequests = 0;
    var personTokens = 0;
    var nationRequests = 0;
    var nationTokens = 0;
    var globalSpent = 0;
    for (r in inferenceUsage.values()) {
      let tokens = r.metering.promptTokens + r.metering.completionTokens;
      globalSpent += r.metering.estimatedCostMicros;
      if (Principal.equal(r.owner, caller)) {
        personRequests += 1;
        personTokens += tokens;
      };
      switch (nation) {
        case (?id) {
          if (r.nation == id) {
            nationRequests += 1;
            nationTokens += tokens;
          };
        };
        case null {};
      };
    };
    InferenceUsage.withinPersonQuota(personRequests, personTokens, settings.perPersonRequestLimit, settings.perPersonTokenBudget)
      and InferenceUsage.withinNationQuota(nationRequests, nationTokens, settings.perNationRequestLimit, settings.perNationTokenBudget)
      and InferenceUsage.withinGlobalCap(globalSpent, settings.globalSpendingCapMicros);
  };

  // Record one inference request's metering against the caller and the
  // Nation. The estimated cost is derived from the token count at the
  // configured rate when the transport did not report one.
  func recordUsage(
    caller : Principal,
    nation : ?Sovereign.NationId,
    capabilityKey : Text,
    metering : Engine.InferenceMetering,
  ) {
    let id = counters.nextInferenceUsageId;
    counters.nextInferenceUsageId += 1;
    let nationId : Nat = switch (nation) {
      case (?n) { n };
      case null { 0 };
    };
    let tokens = metering.promptTokens + metering.completionTokens;
    let cost = if (metering.estimatedCostMicros > 0) {
      metering.estimatedCostMicros;
    } else {
      InferenceUsage.estimateCostMicros(tokens, inferenceQuotaSettings.settings.estimatedCostPerThousandTokensMicros);
    };
    inferenceUsage.add(id, {
      id;
      owner = caller;
      nation = nationId;
      capabilityKey;
      metering = { metering with estimatedCostMicros = cost };
      timestamp = Time.now();
    });
  };

  // The Nation's real treasury summary, computed from its recorded
  // transactions.
  func computeTreasury(nation : Sovereign.NationId) : Sovereign.NationTreasurySummary {
    var income = 0;
    var expense = 0;
    var count = 0;
    for (t in nationTreasuryTransactions.values()) {
      if (t.nation == nation) {
        count += 1;
        switch (t.direction) {
          case (#income) { income += t.amount };
          case (#expense) { expense += t.amount };
        };
      };
    };
    let balance = if (income >= expense) { Nat.sub(income, expense) } else { 0 };
    {
      nation;
      totalIncome = income;
      totalExpense = expense;
      balance;
      transactionCount = count;
    };
  };

  // The caller's voting eligibility in the Nation. A member with no admission
  // record is reported as not admitted; an admitted member is eligible.
  func computeEligibility(caller : Principal, nation : Sovereign.NationId) : Sovereign.VotingEligibility {
    if (not isSidekickNationMember(caller, nation)) {
      return { eligible = false; restriction = ?#notAdmitted; eligibleFrom = null };
    };
    { eligible = true; restriction = null; eligibleFrom = null };
  };

  // ---------------------------------------------------------------------
  // Turn persistence
  // ---------------------------------------------------------------------

  // The fixed retention limit for a caller's stored conversation turns. Older
  // turns beyond this are pruned so the conversation never grows without
  // limit, while the most recent turns stay resumable. The value is stable
  // state owned by the actor and passed in; it is never declared here.

  // Persist one conversation turn for the caller and return it. After the
  // turn is stored, the caller's oldest turns beyond the retention limit are
  // pruned so storage stays bounded.
  func persistTurn(
    owner : Principal,
    speaker : Engine.SidekickSpeaker,
    text : Text,
    components : [Engine.ComponentDescriptor],
    proposedActions : [Engine.ProposedAction],
    intent : Text,
    answerSource : Engine.AnswerSource,
    fallbackReason : Engine.FallbackReason,
  ) : Engine.ConversationTurn {
    persistTurnIn(null, owner, speaker, text, components, proposedActions, intent, answerSource, fallbackReason);
  };

  // Resolve the logical conversation a new turn attaches to: the requested id
  // when the owner holds it, else the owner's most recently updated
  // conversation, else a new one.
  func resolveConversation(owner : Principal, requested : ?ConversationTypes.SidekickConversationId, now : Int) : ConversationTypes.SidekickConversationId {
    let mine = switch (sidekickConversations.get(owner)) {
      case (?m) { m };
      case null {
        let m = Map.empty<ConversationTypes.SidekickConversationId, ConversationTypes.SidekickConversation>();
        sidekickConversations.add(owner, m);
        m;
      };
    };
    switch (requested) {
      case (?id) {
        switch (mine.get(id)) {
          case (?c) {
            mine.add(id, { c with updatedAt = now });
            return id;
          };
          case null {};
        };
      };
      case null {};
    };
    var latest : ?ConversationTypes.SidekickConversation = null;
    for (c in mine.values()) {
      switch (latest) {
        case (?l) { if (c.updatedAt > l.updatedAt) { latest := ?c } };
        case null { latest := ?c };
      };
    };
    switch (latest) {
      case (?l) {
        mine.add(l.id, { l with updatedAt = now });
        l.id;
      };
      case null {
        let id = sidekickConversationState.nextSidekickConversationId;
        sidekickConversationState.nextSidekickConversationId += 1;
        mine.add(id, { id; owner; title = "Conversation"; createdAt = now; updatedAt = now });
        id;
      };
    };
  };

  // Persist one turn into a specific logical conversation (null: resolve the
  // owner's current conversation).
  func persistTurnIn(
    conversationId : ?ConversationTypes.SidekickConversationId,
    owner : Principal,
    speaker : Engine.SidekickSpeaker,
    text : Text,
    components : [Engine.ComponentDescriptor],
    proposedActions : [Engine.ProposedAction],
    intent : Text,
    answerSource : Engine.AnswerSource,
    fallbackReason : Engine.FallbackReason,
  ) : Engine.ConversationTurn {
    let id = counters.nextSidekickTurnId;
    counters.nextSidekickTurnId += 1;
    let now = Time.now();
    let saving = retentionEnabledFor(owner);
    let turn : Engine.ConversationTurn = {
      id;
      owner;
      speaker;
      text;
      components;
      proposedActions;
      timestamp = now;
      intent;
      answerSource;
      fallbackReason;
      conversationId = if (saving) { resolveConversation(owner, conversationId, now) } else {
        switch (conversationId) { case (?c) { c }; case null { 0 } };
      };
    };
    // With retention off the turn is returned for display but never stored,
    // and no summary is built.
    if (saving) {
      sidekickTurns.add(id, turn);
      pruneTurns(owner);
      // Fold older context into the rolling summary only when the saved
      // conversation overflows the character budget far enough; never on
      // every turn. Deterministic here; refreshRollingSummary may use the
      // configured text provider.
      let saved = ConversationTypes.savedTurns(sidekickTurns, owner, turn.conversationId);
      let existing = sidekickConversationSummaries.get(turn.conversationId);
      if (ConversationTypes.needsSummaryRefresh(saved, existing)) {
        let older = ConversationTypes.olderThanWindow(saved);
        let pending = ConversationTypes.unsummarized(older, existing);
        let previous = switch (existing) { case (?s) { ?s.summary }; case null { null } };
        let text = ConversationTypes.condenseSummary(previous, ConversationTypes.turnLines(pending));
        sidekickConversationSummaries.add(turn.conversationId, ConversationTypes.summaryRecord(owner, turn.conversationId, text, older, saved.size(), now));
      };
    };
    turn;
  };

  // Prune the caller's own turns beyond the retention limit, oldest first.
  func pruneTurns(owner : Principal) {
    let mine = sidekickTurns.values().toArray().filter(func(t) =
      Principal.equal(t.owner, owner)
    );
    if (mine.size() <= turnRetentionLimit) { return };
    let sorted = mine.sort(func(a, b) = Nat.compare(a.id, b.id));
    let excess = Nat.sub(sorted.size(), turnRetentionLimit);
    let toRemove = sorted.sliceToArray(0, excess.toInt());
    for (t in toRemove.values()) {
      sidekickTurns.remove(t.id);
    };
  };

  // The resume prompt and capability key of the most recent interrupted
  // workflow the caller recorded, if any, so a resume request can restore it.
  // The interrupted workflow is carried as an `interruptedWorkflow` component
  // on the turn.
  func latestInterruptedWorkflow(caller : Principal) : ?(Text, Text) {
    let mine = sidekickTurns.values().toArray().filter(func(t) =
      Principal.equal(t.owner, caller)
    );
    if (mine.size() == 0) { return null };
    let sorted = mine.sort(func(a, b) = Nat.compare(a.id, b.id));
    let latest = sorted[sorted.size() - 1];
    let found = latest.components.find(func(c) = c.componentKind == "interruptedWorkflow");
    switch (found) {
      case (?c) {
        switch (c.confirmation) {
          case (?payload) {
            let prompt = switch (payload.find(func((k, _)) = k == "resumePrompt")) {
              case (?(_, v)) { ?v };
              case null { null };
            };
            let capabilityKey = switch (payload.find(func((k, _)) = k == "capabilityKey")) {
              case (?(_, v)) { ?v };
              case null { null };
            };
            switch (prompt, capabilityKey) {
              case (?p, ?k) { ?(p, k) };
              case (_, _) { null };
            };
          };
          case null { null };
        };
      };
      case null { null };
    };
  };

  // ---------------------------------------------------------------------
  // Conversation
  // ---------------------------------------------------------------------

  // Send a natural-language message to the Sidekick. The message is resolved
  // against the real capability catalogue and the caller's real data, and the
  // reply is a persisted conversation turn. A consequential request is only
  // ever returned as a proposed action awaiting confirmation; nothing is
  // performed here.
  public shared ({ caller }) func sendSidekickMessage(
    message : Text,
    nation : ?Sovereign.NationId,
  ) : async Engine.SidekickResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to talk to the Sidekick." });
    };
    // External AI processing disclosure: authorized context is only ever
    // transmitted to an external provider after the member has acknowledged
    // the disclosure server-side. A member who has not acknowledged is asked
    // to acknowledge first; nothing is transmitted.
    if (not Providers.hasAcknowledgedDisclosure(externalAiDisclosures, caller)) {
      return #needsClarification({ message = "Before I can send anything to an external AI provider, please acknowledge the external AI processing disclosure in Settings. Only the context you authorize is transmitted." });
    };
    let trimmed = message.trim(#predicate(func(c) = c == ' ' or c == '\t' or c == '\n'));
    if (trimmed.size() == 0) {
      return #needsClarification({ message = "Tell me what you would like to do." });
    };
    // Resolve the Nation the conversation is scoped to. A named Nation the
    // caller is not a member of is refused.
    let scopedNation : ?Sovereign.Nation = switch (nation) {
      case (?id) {
        switch (nations.get(id)) {
          case (?n) {
            if (not isSidekickNationMember(caller, id)) {
              return #permissionDenied({ message = Sidekick.refusalMessage("you are not a member of that Nation") });
            };
            ?n;
          };
          case null { return #needsClarification({ message = "I could not find that Nation." }) };
        };
      };
      case null { defaultNation(caller) };
    };
    // Persist the caller's own turn first so the conversation is resumable.
    ignore persistTurn(caller, #user, trimmed, [], [], "user", #deterministicFallback, #none);
    let ctx = buildContext(caller, scopedNation);
    // Progressive discovery: extract a profile fact from a plain-language
    // statement and store it only when the caller has consented to memory
    // retention. A correction revises the earlier fact of the same kind rather
    // than duplicating it. The fact is advisory context only — it never grants
    // a permission or infers authority.
    let move = Conversation.classifyMove(trimmed);
    // Personal memory alone decides learning; transcripts are not required.
    let retained = decisionFor(caller).learnProfile;
    suggestPeopleFrom(caller, trimmed, #typed, null, Time.now());
    if (retained) {
      switch (SidekickInference.discoverName(trimmed)) {
        case (?name) { ignore storeFact(caller, #preference, SidekickInference.namePrefix # name, #userProvided) };
        case null {};
      };
    };
    var factNote : ?Text = null;
    // Questions, instructions to Kin, app commands and temporary intentions
    // never become profile facts; only an intentional personal disclosure does.
    let disclosure = Conversation.isIntentionalDisclosure(trimmed);
    switch (if (disclosure) { Conversation.discoverFact(trimmed) } else { null }) {
      case (?fact) {
        // An established fact of the same kind is replaced only when the
        // statement says it changes and the person had not confirmed it.
        let normalized = fact.value.trim(#char ' ').toLower();
        let established = factsForOwner(caller).find(func(f) =
          f.kind == fact.kind and f.status == #active and not f.value.startsWith(#text (SidekickInference.namePrefix))
        );
        let allowed = switch (established) {
          case (?existing) {
            existing.value.trim(#char ' ').toLower() != normalized and Conversation.statesChange(trimmed) and existing.source != #confirmed;
          };
          case null { true };
        };
        if (allowed) {
          if (retained) {
            ignore storeFact(caller, fact.kind, fact.value, fact.source);
          };
          factNote := ?Conversation.rememberNote(fact, retained);
        };
      };
      case null {
        // A correction that carries a revised value revises an earlier fact
        // only when it is an intentional disclosure, the fact is active and
        // unconfirmed, the revised text is itself a suitable fact, and the
        // message either names that fact's kind or mentions the stored value
        // together with a stated change. Otherwise nothing is revised.
        switch (if (disclosure) { Conversation.revisedValue(trimmed) } else { null }) {
          case (?revised) {
            if (suitableRevision(revised)) {
              let namedKinds = Conversation.discoverFacts(trimmed).map(func(d) = d.kind);
              let changes = Conversation.statesChange(trimmed);
              let target = factsForOwner(caller).find(func(f) =
                f.source != #suggested and f.source != #confirmed and f.status == #active
                and not f.value.startsWith(#text (SidekickInference.namePrefix))
                and (namedKinds.any(func(k) = k == f.kind) or (changes and Conversation.mentionsWhole(trimmed, f.value)))
              );
              switch (target) {
                case (?existing) {
                  if (retained) {
                    ignore storeFact(caller, existing.kind, revised, #userProvided);
                  };
                  factNote := ?("I updated your " # Conversation.factKindLabel(existing.kind) # " to \"" # revised # "\".");
                };
                case null {};
              };
            };
          };
          case null {};
        };
      };
    };
    // A resume request restores the most recent interrupted workflow instead
    // of classifying a new intent.
    if (Sidekick.isResumeRequest(trimmed)) {
      switch (latestInterruptedWorkflow(caller)) {
        case (?(prompt, capabilityKey)) {
          let note = Sidekick.resumeNote(prompt);
          // Restore the real proposed action for the interrupted workflow so
          // the person can confirm it. It is rebuilt from the stored workflow
          // and the capability catalogue, and is revalidated against backend
          // permissions when confirmed. No available-actions or next-actions
          // prompts are attached automatically.
          let restored = Sidekick.restoredWorkflowAction(ctx, prompt, capabilityKey);
          let actions : [Engine.ProposedAction] = switch (restored) {
            case (?a) { [a] };
            case null { [] };
          };
          ignore persistTurn(caller, #sidekick, note, [], actions, "resume", #deterministicFallback, #none);
          if (actions.size() > 0) {
            return #needsConfirmation({ message = note });
          };
          return #success({ message = note });
        };
        case null {
          let note = "There is no interrupted workflow to restore. Tell me what you would like to do.";
          ignore persistTurn(caller, #sidekick, note, [], [], "resume", #deterministicFallback, #none);
          return #success({ message = note });
        };
      };
    };
    // The configured model is the primary conversational coordinator. It
    // receives the shared capability registry as tool definitions, chooses
    // tools, and the authorized read-only ones are executed and returned to it
    // so it composes the final reply in its own words. The model's reply text
    // is shown for every turn, including turns that read real data.
    //
    // Sovereignty is enforced here, never by the model: a consequential
    // capability is never executed by the model — it is returned as a proposed
    // action awaiting explicit human confirmation, and only the existing
    // confirmSidekickAction path runs it. When the model is unavailable, over
    // quota, shut down or returns unusable output, the deterministic engine
    // answers and the turn records the real fallback reason.
    let deterministicIntent = Sidekick.classify(trimmed);
    let grounding : Engine.ConversationGrounding = buildGrounding(caller, trimmed, ctx);
    let toolSpecs = EngineLib.toolSpecs();
    let toolDefinitions = toolSpecs.map(func(s) : Transport.ToolDefinition {
      { name = s.name; description = s.description; parametersJson = s.parametersJson };
    });
    // Execute one authorized read-only tool call and return its result text.
    // A consequential capability is never executed: the model is told it needs
    // the person's confirmation. An unknown tool is reported as unavailable.
    let executeTool = func(name : Text, argumentsJson : Text) : Text {
      switch (EngineLib.toolSpecFor(name)) {
        case (null) { "That capability is not available." };
        case (?spec) {
          if (not spec.readOnly) {
            "This capability changes state and needs the person's explicit confirmation before it can run. Nothing was done.";
          } else {
            readOnlyToolResult(ctx, name, argumentsJson);
          };
        };
      };
    };
    // Enforce the per-person, per-Nation and global-cap limits before any
    // inference request. A request over any limit falls back to the
    // deterministic engine and the turn is marked as a fallback.
    let quotaAllows = withinQuota(caller, nation);
    var modelTurn : ?SidekickInference.ModelTurn = null;
    if (quotaAllows) {
      try {
        modelTurn := ?(await* SidekickInference.resolveWithReason<system>(
          trimmed,
          grounding,
          intelligenceProviderConfigs,
          intelligenceAssignments,
          intelligenceGatewayState,
          inferenceUsage,
          inferenceQuotaSettings.settings,
          caller,
          switch (nation) { case (?id) { id }; case null { 0 } },
          toolDefinitions,
          executeTool,
          transform,
          sidekickUndripBlock(caller, trimmed),
        ));
      } catch (_) {
        modelTurn := null;
      };
    };
    // Record the metering for this request against the caller and the Nation.
    switch (modelTurn) {
      case (?turn) { recordUsage(caller, nation, "sidekick", turn.metering) };
      case null {
        recordUsage(caller, nation, "sidekick", {
          source = #deterministicFallback;
          model = "";
          promptTokens = 0;
          completionTokens = 0;
          latencyMs = 0;
          estimatedCostMicros = 0;
        });
      };
    };
    let (answerSource, modelReply, fallbackReason) : (Engine.AnswerSource, ?Text, Engine.FallbackReason) = switch (modelTurn) {
      case (?turn) {
        switch (turn.fallbackReason) {
          case (#none) { (#inference, ?turn.reply, #none) };
          case (reason) { (#deterministicFallback, null, reason) };
        };
      };
      case null { (#deterministicFallback, null, #providerError) };
    };
    // The deterministic composer supplies the turn's trusted components and
    // any proposed action awaiting confirmation. It is never the answer: the
    // model is the only conversational responder. When the model did not
    // answer, the turn carries no deterministic components and no proposed
    // action, so nothing scripted is presented as a reply.
    let (_, components, actions, _) = composeForIntent(ctx, deterministicIntent, trimmed, scopedNation, caller);
    // When the model is unavailable, the Sidekick says so plainly and offers a
    // retry instead of answering from another engine. The deterministic answer
    // is never presented as the Sidekick's reply in that case.
    let modelUnavailable = modelReply == null;
    let answer = switch (modelReply) {
      case (?reply) { reply };
      case null { SidekickInference.unavailableMessage(fallbackReason) };
    };
    // One answer per turn: the reply text carries the guidance and the turn's
    // components carry the visuals. No available-actions, next-actions or
    // interrupted-workflow prompts are attached automatically; the model's own
    // reply is the whole answer.
    let answerWithFact = switch (factNote) {
      case (?note) { answer # "\n\n" # note };
      case null { answer };
    };
    // A model-unavailable turn never carries a proposed action: nothing was
    // prepared, so nothing can be confirmed.
    let turnComponents : [Engine.ComponentDescriptor] = if (modelUnavailable) { [] } else { components };
    let turnActions : [Engine.ProposedAction] = if (modelUnavailable) { [] } else { actions };
    ignore persistTurn(caller, #sidekick, answerWithFact, turnComponents, turnActions, Sidekick.intentKey(deterministicIntent), answerSource, fallbackReason);
    if (turnActions.size() > 0) {
      #needsConfirmation({ message = answerWithFact });
    } else {
      #success({ message = answerWithFact });
    };
  };

  // The result text for one authorized read-only tool call, built from the
  // caller's real, permission-filtered context. A read-only capability never
  // changes state; its result is the plain-language answer the deterministic
  // composer would give, so the model grounds its reply in real data.
  func readOnlyToolResult(ctx : Sidekick.SidekickContext, name : Text, argumentsJson : Text) : Text {
    ignore argumentsJson;
    switch (name) {
      case ("dashboard") {
        let (t, _, _) = Sidekick.composePending(ctx);
        t;
      };
      case ("governance") {
        let (t, _, _) = Sidekick.composeVoting(ctx);
        t;
      };
      case ("treasury") {
        let (t, _, _) = Sidekick.composeTreasury(ctx);
        t;
      };
      case ("messages") {
        let (t, _, _) = Sidekick.composeMessages(ctx);
        t;
      };
      case ("projects") {
        let (t, _, _) = Sidekick.composeProject(ctx);
        t;
      };
      case ("capabilities") {
        let (t, _, _) = Sidekick.composeCapabilities();
        t;
      };
      case ("principles") {
        let (t, _, _) = Sidekick.composePrinciples(sidekickPrinciplesFor(ctx.caller));
        t;
      };
      case ("living-profile") {
        let (t, _, _) = Sidekick.composeLivingProfile(
          Framework.observationsForSubject(discoveryObservations.values().toArray(), ctx.caller),
          Framework.reflectionsForSubject(reflections.values().toArray(), ctx.caller),
        );
        t;
      };
      case ("organization-framework") {
        let readable = organizationFrameworks.values().toArray().filter(func(f) =
          Framework.isFrameworkReadableBy(f, ctx.caller, isSidekickNationMember)
        );
        let (t, _, _) = Sidekick.composeOrganizationFrameworks(readable);
        t;
      };
      case (_) {
        // A read-only capability with no dedicated reader: report the
        // capability's own description rather than inventing data.
        EngineLib.displayNameOf(name) # " is available. " # (switch (EngineLib.descriptorFor(name)) {
          case (?d) { d.description };
          case null { "" };
        });
      };
    };
  };

  // Compose the deterministic answer for one intent from real, permission-
  // filtered data. This is the always-available fallback and the source of
  // every data-bearing answer, so the model can never fabricate data.
  func composeForIntent(
    ctx : Sidekick.SidekickContext,
    intent : Sidekick.SidekickIntent,
    trimmed : Text,
    scopedNation : ?Sovereign.Nation,
    caller : Principal,
  ) : (Text, [Engine.ComponentDescriptor], [Engine.ProposedAction], [(Text, Text)]) {
    switch (intent) {
      case (#pending) {
        let (t, c, n) = Sidekick.composePending(ctx);
        (t, c, [], n);
      };
      case (#treasury) {
        let (t, c, n) = Sidekick.composeTreasury(ctx);
        (t, c, [], n);
      };
      case (#voting) {
        let (t, c, n) = Sidekick.composeVoting(ctx);
        (t, c, [], n);
      };
      case (#vote) {
        let (t, c, a, n) = Sidekick.composeVote(ctx);
        (t, c, a, n);
      };
      case (#createProposal) {
        let (t, c, a, n) = Sidekick.composeCreateProposal(ctx, trimmed);
        (t, c, a, n);
      };
      case (#project) {
        let (t, c, n) = Sidekick.composeProject(ctx);
        (t, c, [], n);
      };
      case (#messageTeam) {
        let (t, c, a, n) = Sidekick.composeMessageTeam(ctx, trimmed);
        (t, c, a, n);
      };
      case (#share) {
        // Verify the recipients and permissions against real data. A caller
        // with no Nation or no project team cannot share.
        switch (scopedNation) {
          case (null) {
            (Sidekick.refusalMessage("I need to know which Nation this belongs to"), [], [], [Sidekick.readNext("Ask something else", "")]);
          };
          case (?_) {
            if (ctx.projects.size() == 0) {
              (Sidekick.refusalMessage("you are not on a project team to share with"), [], [], [Sidekick.readNext("Ask something else", "")]);
            } else {
              let (t, c, a, n) = Sidekick.composeShare(ctx, "the recipients are members of this Nation and the resource is readable by you", true);
              (t, c, a, n);
            };
          };
        };
      };
      case (#findHelp) {
        let matches = findHelpMatches(caller, trimmed);
        let (t, c, n) = Sidekick.composeFindHelp(matches);
        (t, c, [], n);
      };
      case (#conservation) {
        let (t, c, a, n) = Sidekick.composeConservation(ctx, trimmed);
        (t, c, a, n);
      };
      case (#connect) {
        let (t, c, a, n) = Sidekick.composeConnect(ctx);
        (t, c, a, n);
      };
      case (#disconnect) {
        let (t, c, a, n) = Sidekick.composeDisconnect(ctx);
        (t, c, a, n);
      };
      case (#showDesktop) {
        let (t, c, n) = Sidekick.composeShowDesktop();
        (t, c, [], n);
      };
      case (#livingMode) {
        let (t, c, n) = Sidekick.composeLivingMode();
        (t, c, [], n);
      };
      case (#messages) {
        let (t, c, n) = Sidekick.composeMessages(ctx);
        (t, c, [], n);
      };
      case (#capabilities) {
        let (t, c, n) = Sidekick.composeCapabilities();
        (t, c, [], n);
      };
      case (#onboarding) {
        let (t, c, n) = Sidekick.composeOnboarding();
        (t, c, [], n);
      };
      case (#createDao) {
        let (t, c, n) = Sidekick.composeCreateDao();
        (t, c, [], n);
      };
      case (#switchMode) {
        let (t, c, n) = Sidekick.composeSwitchMode(trimmed);
        (t, c, [], n);
      };
      case (#general) {
        let (t, c, n) = Sidekick.composeGeneral(trimmed);
        (t, c, [], n);
      };
    };
  };

  // Find people who can help, using the real permission-filtered matching
  // over the caller's visible Nations. Returns plain-language match lines.
  func findHelpMatches(caller : Principal, term : Text) : [Text] {
    let visible = nations.values().toArray().filter(func(n) =
      n.privacyLevel == #publiclyVisible or isSidekickNationMember(caller, n.id)
    );
    let visibleIds = visible.map(func(n) = n.id);
    let inVisible = func(n : Sovereign.NationId) : Bool { visibleIds.contains(n) };
    let inputs : Matching.MatchInputs = {
      nations = visible;
      members = nationMembers.values().toArray().filter(func(m) = inVisible(m.nation));
      expertise = expertiseEntries.values().toArray().filter(func(e) = inVisible(e.nation));
      availabilities = memberAvailabilities.values().toArray().filter(func(a) = inVisible(a.nation));
      affiliations = memberAffiliations.values().toArray().filter(func(a) = inVisible(a.nation));
      projects = projects.values().toArray().filter(func(p) = inVisible(p.nation));
      tasks = tasks.values().toArray().filter(func(t) = inVisible(t.nation));
      publishedExpertise = publishedExpertise.values().toArray().filter(func(p) = inVisible(p.nation));
    };
    let criteria : Matching.MatchCriteria = {
      term = ?term;
      skill = null;
      interest = null;
      region = null;
      availability = null;
      role = null;
    };
    let results = Matching.search(criteria, inputs, []);
    results.map(func(r) = r.title # " — " # r.explanation);
  };

  // ---------------------------------------------------------------------
  // Confirmation — perform a proposed action only after the human confirms
  // ---------------------------------------------------------------------

  // Confirm a proposed action the Sidekick returned. The action is revalidated
  // against the caller's real authority at confirmation time, then carried out
  // through the same permission-checked backend logic the capability's own app
  // uses. The actual outcome is recorded on the action's result and reported in
  // plain language. It never grants a permission, casts a vote, moves funds or
  // writes governance state on the model's behalf: the human's confirmation is
  // the authority, and every check runs here in the backend.
  public shared ({ caller }) func confirmSidekickAction(
    capabilityKey : Text,
    arguments : [(Text, Text)],
  ) : async Engine.SidekickResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to confirm an action." });
    };
    // A Kin organization action runs as the confirming caller under exactly
    // the rules of its manual endpoint, which carry their own membership,
    // founding and constitutional checks (a membership request or a founding
    // invitation is by definition made by someone not yet a member).
    switch (Sidekick.kinOrganizationAction(capabilityKey)) {
      case (?action) {
        let outcome = performKinOrganizationAction(caller, action, arguments);
        return recordConfirmedOutcome(caller, capabilityKey, arguments, Sidekick.kinOrganizationActionLabel(action), outcome);
      };
      case null {};
    };
    // The capability must be a real one.
    switch (EngineLib.descriptorFor(capabilityKey)) {
      case (null) {
        return #failure({ message = "That is not a real capability. Nothing was done." });
      };
      case (?_) {};
    };
    // A Nation-scoped action requires the caller to be a member of that Nation.
    let nationId : ?Sovereign.NationId = switch (arguments.find(func((k, _)) = k == "nationId")) {
      case (?(_, v)) { v.toNat() };
      case null { null };
    };
    switch (nationId) {
      case (?id) {
        if (id != 0 and not isSidekickNationMember(caller, id)) {
          return #permissionDenied({ message = Sidekick.refusalMessage("you are not a member of that Nation") });
        };
      };
      case null {};
    };
    // Carry out the real backend action for this capability and record its
    // actual outcome. A capability with no executable action, or an action
    // missing the information it needs, is reported plainly — never as done.
    let outcome = performConfirmedAction(caller, capabilityKey, arguments, nationId);
    recordConfirmedOutcome(caller, capabilityKey, arguments, EngineLib.displayNameOf(capabilityKey), outcome);
  };

  // Record a confirmed action and its real outcome on the persisted turn so the
  // conversation shows what actually happened, and report it.
  func recordConfirmedOutcome(
    caller : Principal,
    capabilityKey : Text,
    arguments : [(Text, Text)],
    description : Text,
    outcome : Engine.ActionExecutionResult,
  ) : Engine.SidekickResult {
    let (result, message) = switch (outcome) {
      case (#succeeded({ message })) { (#succeeded({ message }), message) };
      case (#failed({ message })) { (#failed({ message }), message) };
      case (#permissionDenied({ message })) { (#permissionDenied({ message }), message) };
      case (#notRun) {
        (#notRun, "Nothing was done. This action has no executable backend step yet.");
      };
    };
    let recorded : Engine.ProposedAction = {
      capabilityKey;
      arguments;
      description;
      readOnly = false;
      confirmationState = #confirmed;
      result;
    };
    ignore persistTurn(caller, #sidekick, message, [], [recorded], "capabilities", #deterministicFallback, #none);
    switch (result) {
      case (#succeeded(_)) { #success({ message }) };
      case (#permissionDenied(_)) { #permissionDenied({ message }) };
      case (#failed(_)) { #failure({ message }) };
      case (#notRun) { #failure({ message }) };
    };
  };

  // Decline a proposed action the Sidekick returned. The caller chose not to
  // proceed, so the proposal is recorded as declined and nothing is performed:
  // no permission is granted, no vote is cast, no message is sent, no funds
  // move and no governance state is written. The Nation's data is unchanged.
  public shared ({ caller }) func declineSidekickAction(
    capabilityKey : Text,
    arguments : [(Text, Text)],
  ) : async Engine.SidekickResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to decline an action." });
    };
    // The capability must be a real one: a capability-engine key or one of
    // Kin's organization actions.
    let description = switch (Sidekick.kinOrganizationAction(capabilityKey)) {
      case (?action) { Sidekick.kinOrganizationActionLabel(action) };
      case null {
        switch (EngineLib.descriptorFor(capabilityKey)) {
          case (null) {
            return #failure({ message = "That is not a real capability. Nothing was done." });
          };
          case (?_) { EngineLib.displayNameOf(capabilityKey) };
        };
      };
    };
    // Record the declined proposal on the persisted turn so the conversation
    // shows the person chose not to proceed. Nothing is executed.
    let message = "You declined this action. Nothing was done.";
    let recorded : Engine.ProposedAction = {
      capabilityKey;
      arguments;
      description;
      readOnly = false;
      confirmationState = #declined;
      result = #notRun;
    };
    ignore persistTurn(caller, #sidekick, message, [], [recorded], "capabilities", #deterministicFallback, #none);
    #success({ message });
  };

  // Read one argument value from a key/value list.
  func argValue(arguments : [(Text, Text)], key : Text) : ?Text {
    switch (arguments.find(func((k, _)) = k == key)) {
      case (?(_, v)) { ?v };
      case null { null };
    };
  };

  // Perform the real backend action for a confirmed capability. Every branch
  // re-checks the caller's authority and Nation membership against the real
  // state before it writes anything, and returns the actual outcome.
  func performConfirmedAction(
    caller : Principal,
    capabilityKey : Text,
    arguments : [(Text, Text)],
    nationId : ?Sovereign.NationId,
  ) : Engine.ActionExecutionResult {
    switch (capabilityKey) {
      case ("governance") {
        switch (argValue(arguments, "action")) {
          case (?"createProposal") { confirmCreateProposal(caller, arguments, nationId) };
          case (_) {
            // A vote confirmation must name the caller's own choice.
            switch (argValue(arguments, "proposalId")) {
              case (?pidText) { confirmCastVote(caller, pidText, arguments) };
              case null {
                #failed({ message = "I need to know which proposal and which choice before I can record a vote. Nothing was done." });
              };
            };
          };
        };
      };
      case ("messages") { confirmSendMessage(caller, arguments, nationId) };
      case ("conservation") { confirmCreateProject(caller, arguments, nationId) };
      case ("settings") {
        switch (argValue(arguments, "action")) {
          case (?"disconnect") { confirmRevokeConnection(caller, arguments) };
          case (_) {
            #failed({ message = "I need the provider you want to connect before I can begin a connection. Nothing was done." });
          };
        };
      };
      case (_) {
        #notRun;
      };
    };
  };

  // Create a real governance proposal in the Nation. Mirrors the permission
  // check and defaults of the governance app's createGovernanceProposal.
  func confirmCreateProposal(
    caller : Principal,
    arguments : [(Text, Text)],
    nationId : ?Sovereign.NationId,
  ) : Engine.ActionExecutionResult {
    let nation = switch (nationId) {
      case (?id) { id };
      case null { return #failed({ message = "I need to know which Nation this proposal belongs to. Nothing was done." }) };
    };
    if (not nations.containsKey(nation)) {
      return #failed({ message = "I could not find that Nation. Nothing was done." });
    };
    if (not isSidekickNationMember(caller, nation)) {
      return #permissionDenied({ message = Sidekick.refusalMessage("you are not a member of that Nation") });
    };
    let title = argValue(arguments, "title") ?? "";
    if (title.size() == 0) {
      return #failed({ message = "A proposal needs a title. Nothing was done." });
    };
    let summary = switch (argValue(arguments, "summary")) {
      case (?s) { if (s.size() == 0) { title } else { s } };
      case null { title };
    };
    let classification = argValue(arguments, "classification") ?? "general";
    switch (orgCreateProposal(caller, nation, title, summary, classification)) {
      case (#ok(id)) {
        recordSidekickAction(caller, nation, #aiSuggestedAction, "Proposal \"" # title # "\"", "Proposal created after confirmation");
        #succeeded({ message = "The proposal \"" # title # "\" (proposal #" # id.toText() # ") was created and is open for voting under the organization's constitutional quorum and threshold." });
      };
      case (#err(e)) { orgFail(e) };
    };
  };

  // Cast the caller's own vote on a governance proposal. Mirrors the
  // permission, status, eligibility and one-vote checks of castGovernanceVote.
  func confirmCastVote(
    caller : Principal,
    proposalIdText : Text,
    arguments : [(Text, Text)],
  ) : Engine.ActionExecutionResult {
    let proposalId = switch (proposalIdText.toNat()) {
      case (?n) { n };
      case null { return #failed({ message = "I could not read that proposal. Nothing was done." }) };
    };
    let choice : Common.VoteChoice = switch (orgVoteChoice(argValue(arguments, "choice"))) {
      case (?c) { c };
      case null {
        return #failed({ message = "I need your choice — in favour, against or abstain — before I can record a vote. Nothing was done." });
      };
    };
    let confidential = orgYes(argValue(arguments, "confidential")) == ?true;
    switch (orgCastVote(caller, proposalId, choice, confidential)) {
      case (#ok(_)) {
        let title = switch (governanceProposals.get(proposalId)) { case (?p) { p.title }; case null { "" } };
        let nation = switch (governanceProposals.get(proposalId)) { case (?p) { p.nation }; case null { 0 } };
        let choiceLabel = switch (choice) {
          case (#inFavor) { "in favour" };
          case (#against) { "against" };
          case (#abstain) { "abstain" };
        };
        recordSidekickAction(caller, nation, #aiSuggestedAction, "Vote on \"" # title # "\"", "Vote recorded: " # choiceLabel);
        #succeeded({ message = "Your own vote (" # choiceLabel # ") on \"" # title # "\" was recorded." });
      };
      case (#err(#notAuthorized)) {
        #permissionDenied({ message = "Not done: you are not a member, the proposal is not open for voting, or you are not yet eligible to vote under this organization's constitution (waiting period or activity requirement). Nothing was changed." });
      };
      case (#err(e)) { orgFail(e) };
    };
  };

  // ---------------------------------------------------------------------
  // Kin organization actions
  //
  // Each action runs as the confirming caller under exactly the rules of its
  // manual endpoint (constitution, launcher, roles, execution and census
  // mixins): the same authorization, founding requirements, constitutional
  // thresholds, waiting periods, organization isolation and lifecycle
  // checks, writing the same records. Nothing here acts for another
  // principal, grants a permission or changes authority beyond what the
  // manual endpoint allows.
  // ---------------------------------------------------------------------

  func orgNationArg(arguments : [(Text, Text)]) : ?Sovereign.NationId {
    switch (argValue(arguments, "nation")) {
      case (?v) { v.trim(#char ' ').toNat() };
      case null {
        switch (argValue(arguments, "nationId")) {
          case (?v) { v.trim(#char ' ').toNat() };
          case null { null };
        };
      };
    };
  };

  func orgText(arguments : [(Text, Text)], key : Text) : Text {
    switch (argValue(arguments, key)) {
      case (?v) { v.trim(#char ' ') };
      case null { "" };
    };
  };

  func orgYes(v : ?Text) : ?Bool {
    switch (v) {
      case (?t) {
        let l = t.trim(#char ' ').toLower();
        if (l == "yes" or l == "true" or l == "approve" or l == "approved" or l == "y") { ?true }
        else if (l == "no" or l == "false" or l == "reject" or l == "rejected" or l == "n") { ?false }
        else { null };
      };
      case null { null };
    };
  };

  func orgVoteChoice(v : ?Text) : ?Common.VoteChoice {
    switch (v) {
      case (?t) {
        let l = t.trim(#char ' ').toLower();
        if (l == "infavor" or l == "infavour" or l == "yes" or l == "for" or l == "in favour" or l == "in favor") { ?#inFavor }
        else if (l == "against" or l == "no") { ?#against }
        else if (l == "abstain") { ?#abstain }
        else { null };
      };
      case null { null };
    };
  };

  func orgMissing(what : Text) : Engine.ActionExecutionResult {
    #failed({ message = "I need " # what # " before I can do that. Nothing was changed." });
  };

  func orgFail(e : Sovereign.GovernanceError) : Engine.ActionExecutionResult {
    let message = "Not done: " # Sidekick.governanceErrorText(e) # ". Nothing was changed.";
    switch (e) {
      case (#notAuthorized or #notNationMember or #notFoundingAuthority) { #permissionDenied({ message }) };
      case (_) { #failed({ message }) };
    };
  };

  func orgLifecycleFail(e : Sovereign.LifecycleError) : Engine.ActionExecutionResult {
    switch (e) {
      case (#notAuthorized) { #permissionDenied({ message = "Not done: you are not authorized to do that in this organization's current state. Nothing was changed." }) };
      case (#missingTitle) { #failed({ message = "Not done: a title is required. Nothing was changed." }) };
      case (#missingSummary) { #failed({ message = "Not done: a summary is required. Nothing was changed." }) };
      case (#alreadyArchived) { #failed({ message = "Not done: the organization is archived. Nothing was changed." }) };
      case (#invalidLifecycleTransition) { #failed({ message = "Not done: there is no constitution in force to amend yet. Nothing was changed." }) };
      case (_) { #failed({ message = "Not done: the organization's lifecycle rules do not allow that now. Nothing was changed." }) };
    };
  };

  func orgAppointments(nation : Sovereign.NationId) : [Sovereign.FoundingAppointment] {
    foundingAppointments.values().toArray().filter(func(a) = a.nation == nation);
  };

  // Mirrors the constitution mixin's departure check: an effective member
  // departure, or an authority departure while holding no authority position.
  func orgFounderDeparted(nation : Sovereign.NationId, p : Principal) : Bool {
    if (memberDepartures.values().any(func(d) =
      d.nation == nation and Principal.equal(d.member, p) and d.status == #effective
    )) { return true };
    let leftAuthority = authorityTermEvents.values().any(func(e) =
      e.nation == nation and Principal.equal(e.subject, p) and e.kind != #appointment and e.kind != #acceptance
    );
    if (not leftAuthority) { return false };
    not authorityPositions.values().any(func(pos) =
      pos.nation == nation and pos.holder == ?p
    );
  };

  func orgConstitutionInForce(nation : Sovereign.NationId) : ?Sovereign.Constitution {
    constitutions.values().find(func(c) = c.nation == nation and c.active);
  };

  func orgLatestVersion(nation : Sovereign.NationId) : Nat {
    var version = 0;
    for (c in constitutions.values()) {
      if (c.nation == nation and c.version > version) { version := c.version };
    };
    version;
  };

  func orgActiveVersion(nation : Sovereign.NationId) : Nat {
    switch (orgConstitutionInForce(nation)) {
      case (?c) { c.version };
      case null { 0 };
    };
  };

  // Mirrors the constitution mixin's founding-authority write gate. A
  // departed founder holds no founding authority.
  func orgIsFoundingAuthority(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (orgFounderDeparted(nation, caller)) { return false };
    switch (foundingSetups.get(nation)) {
      case (?setup) { Principal.equal(setup.foundingAuthority, caller) };
      case null { isSidekickNationOwner(caller, nation) };
    };
  };

  func orgLifecycleState(nation : Sovereign.NationId) : Sovereign.NationLifecycleState {
    LifecycleLib.effectiveState(nationLifecycles.get(nation), foundingSetups.get(nation));
  };

  func orgHistory(
    nation : Sovereign.NationId,
    kind : Sovereign.GovernanceHistoryKind,
    actorPrincipal : Principal,
    referenceId : Nat,
    summary : Text,
    constitutionVersion : Nat,
  ) {
    let id = counters.nextGovernanceHistoryId;
    counters.nextGovernanceHistoryId += 1;
    governanceHistory.add(id, GovernanceAudit.newEntry(id, nation, kind, actorPrincipal, referenceId, summary, constitutionVersion, Time.now()));
  };

  func orgRatifiedByAll(nation : Sovereign.NationId, ratifications : [Sovereign.PlanRatification]) : Bool {
    let accepted = ConstitutionLib.acceptedFoundingAuthorities(orgAppointments(nation));
    if (accepted.size() == 0) { return false };
    let ratifiers = LifecycleLib.ratifiedAuthorities(ratifications);
    accepted.all(func(a) = ratifiers.any(func(p) = Principal.equal(p, a)));
  };

  // Mirrors the constitution mixin's automatic activation: only a satisfied
  // founding setup flips to Activated; otherwise nothing changes.
  func orgTryAutoActivate(nation : Sovereign.NationId, now : Sovereign.Timestamp) : Sovereign.ActivateFoundingResult {
    let setup = switch (foundingSetups.get(nation)) {
      case (?s) { s };
      case null { return #err(#notInFoundingSetup) };
    };
    // Every Kin acceptance runs through here, so each accepted founding
    // authority receives its single admission record (idempotent).
    orgAdmitFounders(nation, now);
    if (setup.status == #activated) { return #ok };
    if (setup.status != #foundingSetup) { return #err(#notInFoundingSetup) };
    let confirmed = orgConstitutionInForce(nation);
    // Every accepted founding authority must have ratified the same version,
    // and that version must be the one in force; the ratified version (never
    // the latest draft) becomes the lifecycle constitution version.
    let accepted = ConstitutionLib.acceptedFoundingAuthorities(orgAppointments(nation));
    let ratifiedVersion : ?Nat = switch (confirmed) {
      case (?c) {
        if (accepted.size() == 0) { null } else {
          switch (Sovereign.ratifiedVersionByAll(c.ratifications ?? [], accepted)) {
            case (?v) { if (v == c.version) { ?v } else { null } };
            case null { null };
          };
        };
      };
      case null { null };
    };
    let constitutionRatified = ratifiedVersion != null;
    let planRatified = switch (successionPlans.get(nation)) {
      case (?p) { orgRatifiedByAll(nation, p.ratifications) };
      case null { false };
    };
    if (not ConstitutionLib.activationRequirementsSatisfied(orgAppointments(nation), confirmed != null, constitutionRatified, planRatified)) {
      return #err(#notInFoundingSetup);
    };
    let version = ratifiedVersion ?? 0;
    foundingSetups.add(nation, { setup with status = #activated; activatedConstitutionVersion = ?version; timestamp = now });
    nationLifecycles.add(nation, {
      nation;
      state = #active;
      enteredAt = now;
      reason = "Activated: three founding authorities ratified the constitution and the succession plan.";
      causedBy = setup.foundingAuthority;
      constitutionVersion = version;
      timestamp = now;
    });
    orgHistory(nation, #approval, setup.foundingAuthority, 0, "Nation activated with three accepted founding authorities", version);
    #ok;
  };

  // The real founding progress, read from the stored records.
  func orgFoundingProgress(nation : Sovereign.NationId) : Text {
    let accepted = ConstitutionLib.acceptedFoundingAuthorities(orgAppointments(nation)).size();
    let state = switch (foundingSetups.get(nation)) {
      case (?s) { if (s.status == #activated) { "the organization is active" } else { "the organization is Pending Activation" } };
      case null { "no founding setup is recorded" };
    };
    "Founding council: " # accepted.toText() # " of 3 authorities accepted; " # state # ".";
  };

  // Mirrors the execution mixin's rule set: the constitution in force, or the
  // constitutional defaults when none is active.
  func orgRuleSet(nation : Sovereign.NationId) : Sovereign.GovernanceRuleSet {
    switch (orgConstitutionInForce(nation)) {
      case (?c) { c.rules };
      case null { SovereignLib.defaultRuleSet("customDao") };
    };
  };

  func orgExecutionVersion(nation : Sovereign.NationId) : Nat {
    ExecutionLib.activeConstitutionVersion(nation, constitutions.values().toArray());
  };

  func orgRecordCensus(
    nation : Sovereign.NationId,
    kind : Sovereign.CensusEventKind,
    subject : Principal,
    referenceId : Nat,
    summary : Text,
    confidential : Bool,
  ) {
    let id = counters.nextCensusEntryId;
    counters.nextCensusEntryId += 1;
    censusEntries.add(id, {
      id;
      nation;
      kind;
      subject;
      referenceId;
      summary;
      confidential;
      constitutionVersion = orgExecutionVersion(nation);
      timestamp = Time.now();
    });
  };

  // Mirrors createGovernanceProposal, with the review period, discussion
  // period, quorum, threshold, abstention and tie-break rules taken from the
  // organization's constitution in force.
  func orgCreateProposal(
    caller : Principal,
    nation : Sovereign.NationId,
    title : Text,
    summary : Text,
    classification : Text,
  ) : Sovereign.SaveGovernanceProposalResult {
    if (not isSidekickNationMember(caller, nation)) { return #err(#notAuthorized) };
    if (not nations.containsKey(nation)) { return #err(#unknownNation) };
    if (title.size() == 0) { return #err(#missingTitle) };
    if (summary.size() == 0) { return #err(#missingSummary) };
    if (summary.size() > 4000) { return #err(#textTooLong(4000)) };
    let rules = orgRuleSet(nation);
    if (rules.quorumPercent > 100 or rules.approvalThresholdPercent > 100) { return #err(#invalidThreshold) };
    let id = counters.nextGovernanceProposalId;
    counters.nextGovernanceProposalId += 1;
    governanceProposals.add(id, {
      id;
      nation;
      title;
      summary;
      classification;
      status = #voting;
      proposer = caller;
      constitutionVersion = orgExecutionVersion(nation);
      reviewPeriodDays = rules.proposalReviewPeriodDays;
      discussionPeriodDays = rules.proposalDiscussionPeriodDays;
      quorumPercent = rules.quorumPercent;
      approvalThresholdPercent = rules.approvalThresholdPercent;
      abstentionsCount = rules.abstentionsCount;
      tieBreakRule = rules.tieBreakRule;
      votesInFavor = 0;
      votesAgainst = 0;
      votesAbstain = 0;
      outcome = null;
      timestamp = Time.now();
    });
    orgRecordCensus(nation, #proposal, caller, id, "Proposal created: " # title, false);
    #ok(id);
  };

  // Mirrors castGovernanceVote: membership, open status, constitutional
  // eligibility (waiting period and activity) and one vote per member.
  func orgCastVote(
    caller : Principal,
    proposal : Sovereign.GovernanceProposalId,
    choice : Common.VoteChoice,
    confidential : Bool,
  ) : Sovereign.SaveGovernanceProposalResult {
    let p = switch (governanceProposals.get(proposal)) {
      case (?p) { p };
      case null { return #err(#unknownProposal) };
    };
    if (not isSidekickNationMember(caller, p.nation)) { return #err(#notAuthorized) };
    if (p.status != #voting) { return #err(#notAuthorized) };
    let now = Time.now();
    let admission = memberAdmissions.values().find(func(a) = a.nation == p.nation and Principal.equal(a.member, caller));
    let activity = censusEntries.values().toArray()
      .filter(func(e) = e.nation == p.nation and Principal.equal(e.subject, caller) and EligibilityLib.isQualifyingActivity(e.kind))
      .map(func(e) = e.timestamp);
    if (not EligibilityLib.votingEligibility(admission, orgRuleSet(p.nation), activity, now).eligible) {
      return #err(#notAuthorized);
    };
    let decision : Sovereign.DecisionKind = #governanceProposal(proposal);
    if (recordedVotes.values().any(func(v) =
      v.nation == p.nation and v.decision == decision and Principal.equal(v.voter, caller)
    )) {
      return #err(#alreadyVoted);
    };
    let voteId = counters.nextRecordedVoteId;
    counters.nextRecordedVoteId += 1;
    recordedVotes.add(voteId, { id = voteId; nation = p.nation; decision; voter = caller; choice; confidential; timestamp = now });
    let tallies = switch (choice) {
      case (#inFavor) { (p.votesInFavor + 1, p.votesAgainst, p.votesAbstain) };
      case (#against) { (p.votesInFavor, p.votesAgainst + 1, p.votesAbstain) };
      case (#abstain) { (p.votesInFavor, p.votesAgainst, p.votesAbstain + 1) };
    };
    governanceProposals.add(proposal, { p with votesInFavor = tallies.0; votesAgainst = tallies.1; votesAbstain = tallies.2; timestamp = now });
    orgRecordCensus(p.nation, #vote, caller, proposal, if (confidential) { "Confidential vote recorded" } else { "Vote recorded" }, confidential);
    orgHistory(p.nation, #vote, caller, proposal, "Vote cast on proposal " # proposal.toText(), orgExecutionVersion(p.nation));
    #ok(proposal);
  };

  // Run one confirmed Kin organization action as the caller.
  func performKinOrganizationAction(
    caller : Principal,
    action : Engine.KinOrganizationAction,
    arguments : [(Text, Text)],
  ) : Engine.ActionExecutionResult {
    switch (action) {
      case (#launchOrganization) { kinLaunchOrganization(caller, arguments) };
      case (#castVote) {
        let proposalId = switch (orgText(arguments, "proposalId").toNat()) {
          case (?n) { n };
          case null { return orgMissing("the proposal number") };
        };
        confirmCastVote(caller, proposalId.toText(), arguments);
      };
      case (_) {
        let nation = switch (orgNationArg(arguments)) {
          case (?n) { n };
          case null { return orgMissing("to know which organization this is for") };
        };
        switch (action) {
          case (#saveConstitution) { kinSaveConstitution(caller, nation, arguments) };
          case (#inviteFoundingAuthority) { kinInviteFoundingAuthority(caller, nation, arguments) };
          case (#acceptFoundingInvitation) { kinAcceptFoundingInvitation(caller, nation, arguments) };
          case (#ratifyConstitution) { kinRatifyConstitution(caller, nation) };
          case (#proposeAmendment) { kinProposeAmendment(caller, nation, arguments) };
          case (#requestMembership) { kinRequestMembership(caller, nation, arguments) };
          case (#reviewMembershipRequest) { kinReviewMembershipRequest(caller, nation, arguments) };
          case (#createProposal) {
            let title = orgText(arguments, "title");
            switch (orgCreateProposal(caller, nation, title, orgText(arguments, "summary"), switch (argValue(arguments, "classification")) {
              case (?c) { if (c.size() == 0) { "general" } else { c } };
              case null { "general" };
            })) {
              case (#ok(id)) {
                recordSidekickAction(caller, nation, #aiSuggestedAction, "Proposal \"" # title # "\"", "Proposal created after confirmation");
                #succeeded({ message = "Created proposal #" # id.toText() # " \"" # title # "\". It is open for voting under the organization's constitutional quorum and approval threshold." });
              };
              case (#err(e)) { orgFail(e) };
            };
          };
          case (#recordCensusEntry) { kinRecordCensusEntry(caller, nation, arguments) };
          case (#launchOrganization or #castVote) { #notRun };
        };
      };
    };
  };

  // Mirrors createNationFromLauncher, including its one-organization-per-
  // creator rule: a repeated launch returns the same organization and the
  // same Founding Authority #1 seat instead of creating another.
  func kinLaunchOrganization(caller : Principal, arguments : [(Text, Text)]) : Engine.ActionExecutionResult {
    if (caller.isAnonymous()) { return orgFail(#notAuthorized) };
    let orgType = orgText(arguments, "type").toLower();
    let name = orgText(arguments, "name");
    // The launch arguments are read through the shared organization field
    // schema, so "governance" and "governanceModelKey" both work.
    let fields = Organization.parseFields(arguments);
    let modelText = Organization.fieldValue(fields, #governanceModelKey) ?? "";
    let modelLower = modelText.toLower();
    let governanceModelKey = switch (SovereignLib.governanceModelOptions().find(func(o) = o.modelKey == modelText)) {
      case (?o) { o.modelKey };
      case null {
        if (modelLower.contains(#text "consensus")) { "consensusCouncil" }
        else if (modelLower.contains(#text "elder")) { "elderCouncil" }
        else if (modelLower.contains(#text "steward")) { "stewardship" }
        else if (modelLower.contains(#text "hybrid")) { "hybrid" }
        else { "directVote" };
      };
    };
    let defaults = SovereignLib.defaultMembershipVotingConfig();
    let membership = orgText(arguments, "membership").toLower();
    let voting = orgText(arguments, "voting").toLower();
    let membershipVoting : Sovereign.MembershipVotingConfig = {
      defaults with
      membershipModel = if (membership.contains(#text "invite")) { "inviteOnly" } else if (membership.contains(#text "open") or membership.contains(#text "anyone")) { "open" } else { defaults.membershipModel };
      votingModel = if (voting.contains(#text "consensus")) { "consensus" } else { defaults.votingModel };
    };
    let config : Sovereign.NationLauncherConfig = {
      name;
      shortDescription = orgText(arguments, "mission");
      region = orgText(arguments, "region");
      governanceModelKey;
      membershipVoting;
      selectedApps = SovereignLib.defaultSelectedApps();
      theme = SovereignLib.defaultNationTheme();
    };
    switch (SovereignLib.validateLauncherConfig(config)) {
      case (?#missingName) { return orgMissing("the organization's name") };
      case (?_) { return #failed({ message = "Not done: the launcher details are not valid. Nothing was changed." }) };
      case null {};
    };
    let now = Time.now();
    let windowNanos : Int = 30 * 24 * 60 * 60 * 1_000_000_000;
    if (not launchRegistrations.containsKey(caller)) {
      launchRegistrations.add(caller, { principal = caller; registeredAt = now });
    };
    let ownedNationIds = nationOwners.values().toArray()
      .filter(func(o) = Principal.equal(o.creator, caller))
      .map(func(o) = o.nation);
    switch (ConstitutionLib.existingLaunchNation(
      ownedNationIds,
      func(id) = switch (foundingSetups.get(id)) {
        case (?s) { s.status == #foundingSetup or s.status == #activated };
        case null { false };
      },
      func(id) = switch (nationLifecycles.get(id)) {
        case (?l) { l.state != #archived };
        case null { false };
      },
    )) {
      case (?existingId) {
        // Repair only what is missing on the same organization (idempotent).
        if (orgLifecycleState(existingId) != #active) {
          if (not foundingSetups.containsKey(existingId)) {
            foundingSetups.add(existingId, {
              nation = existingId;
              status = #foundingSetup;
              foundingAuthority = caller;
              setupExpiresAt = now + windowNanos;
              activatedConstitutionVersion = null;
              timestamp = now;
            });
          };
          if (not ConstitutionLib.holdsFoundingSeat(orgAppointments(existingId), caller)) {
            let appointmentId = counters.nextFoundingAppointmentId;
            counters.nextFoundingAppointmentId += 1;
            foundingAppointments.add(appointmentId, {
              id = appointmentId;
              nation = existingId;
              authority = caller;
              appointmentLabel = "Founding Authority #1";
              status = #accepted;
              expiresAt = now + windowNanos;
              invitationToken = "";
              invitedEmail = null;
              acceptedAt = ?now;
              timestamp = now;
            });
          };
          if (not nationLifecycles.containsKey(existingId)) {
            nationLifecycles.add(existingId, {
              nation = existingId;
              state = #pendingActivation;
              enteredAt = now;
              reason = "Created by the launcher; the creator is Founding Authority #1 and the Nation awaits two more authorities.";
              causedBy = caller;
              constitutionVersion = 0;
              timestamp = now;
            });
          };
        };
        // Repair a missing founder admission on the same organization.
        orgAdmitFounders(existingId, now);
        let existingName = switch (nations.get(existingId)) { case (?n) { n.name }; case null { "your organization" } };
        return #succeeded({
          message = "You already started \"" # existingName # "\" (organization #" # existingId.toText() # "), so no duplicate was created. Each person launches one organization through the launcher. " # orgFoundingProgress(existingId);
        });
      };
      case null {};
    };
    let governanceLabel = switch (SovereignLib.governanceModelOptions().find(func(o) = o.modelKey == config.governanceModelKey)) {
      case (?o) { o.labelText };
      case null { config.governanceModelKey };
    };
    let nationId = counters.nextNationId;
    counters.nextNationId += 1;
    nations.add(nationId, {
      id = nationId;
      name = config.name;
      shortDescription = config.shortDescription;
      region = config.region;
      governanceModel = governanceLabel;
      privacyLevel = #privateToMembers;
      isSample = false;
      openToCollaboration = false;
      timestamp = now;
    });
    nationOwners.add(nationId, { nation = nationId; creator = caller; timestamp = now });
    let memberId = counters.nextNationMemberId;
    counters.nextNationMemberId += 1;
    nationMembers.add(memberId, {
      id = memberId;
      nation = nationId;
      member = caller;
      displayName = "Administrator";
      roleLabel = "Administrator";
      permissionLabels = [
        "View workspace",
        "Create proposals",
        "Vote on proposals",
        "Post in discussions",
        "Edit documents",
        "Manage members",
        "Manage treasury",
      ];
      timestamp = now;
    });
    let workspaceId = counters.nextWorkspaceId;
    counters.nextWorkspaceId += 1;
    workspaces.add(workspaceId, {
      id = workspaceId;
      nation = nationId;
      name = config.name # " Workspace";
      description = config.shortDescription;
      timestamp = now;
    });
    var order = 0;
    for (app in config.selectedApps.values()) {
      let appId = counters.nextWorkspaceAppId;
      counters.nextWorkspaceAppId += 1;
      workspaceApps.add(appId, {
        id = appId;
        workspace = workspaceId;
        appKey = app.appKey;
        displayName = app.displayName;
        oneLineDescription = app.oneLineDescription;
        status = app.status;
        iconKey = app.iconKey;
        order;
      });
      order += 1;
    };
    nationThemes.add(nationId, config.theme);
    nationMembershipVoting.add(nationId, config.membershipVoting);
    privacySettings.add(nationId, SovereignLib.defaultPrivacySettings(nationId, now));
    foundingSetups.add(nationId, {
      nation = nationId;
      status = #foundingSetup;
      foundingAuthority = caller;
      setupExpiresAt = now + windowNanos;
      activatedConstitutionVersion = null;
      timestamp = now;
    });
    let appointmentId = counters.nextFoundingAppointmentId;
    counters.nextFoundingAppointmentId += 1;
    foundingAppointments.add(appointmentId, {
      id = appointmentId;
      nation = nationId;
      authority = caller;
      appointmentLabel = "Founding Authority #1";
      status = #accepted;
      expiresAt = now + windowNanos;
      invitationToken = "";
      invitedEmail = null;
      acceptedAt = ?now;
      timestamp = now;
    });
    nationLifecycles.add(nationId, {
      nation = nationId;
      state = #pendingActivation;
      enteredAt = now;
      reason = "Created by the launcher; the creator is Founding Authority #1 and the Nation awaits two more authorities.";
      causedBy = caller;
      constitutionVersion = 0;
      timestamp = now;
    });
    // The creator holds an accepted founding seat, so they are admitted now.
    orgAdmitFounders(nationId, now);
    let typeLabel = if (orgType.size() == 0) { "organization" } else { orgType };
    #succeeded({
      message = "Started the " # typeLabel # " \"" # config.name # "\" (organization #" # nationId.toText() # "), private to its members, governed by " # governanceLabel # ". You hold Founding Authority #1. " # orgFoundingProgress(nationId) # " Next: save a constitution and invite two more founding authorities.";
    });
  };

  // Mirrors saveConstitution, using the chosen template's default rule set.
  func kinSaveConstitution(caller : Principal, nation : Sovereign.NationId, arguments : [(Text, Text)]) : Engine.ActionExecutionResult {
    let templateKey = orgText(arguments, "templateKey");
    let keys = ConstitutionLib.templateKeys();
    if (not keys.any(func(k) = k == templateKey)) {
      return #failed({ message = "I need one of the Constitution Builder templates (" # keys.values().join(", ") # "). Nothing was changed." });
    };
    if (not orgIsFoundingAuthority(caller, nation)) { return orgFail(#notAuthorized) };
    if (not nations.containsKey(nation)) { return orgFail(#unknownNation) };
    let setup = switch (foundingSetups.get(nation)) {
      case (?s) { s };
      case null { return orgFail(#notInFoundingSetup) };
    };
    if (setup.status == #activated) { return orgFail(#alreadyActivated) };
    if (setup.status != #foundingSetup) { return orgFail(#notInFoundingSetup) };
    if (ConstitutionLib.isSetupExpired(setup, Time.now())) { return orgFail(#setupExpired) };
    let rules = ConstitutionLib.defaultRuleSet(templateKey);
    switch (ConstitutionLib.validateRuleSet(rules)) {
      case (?e) { return orgFail(e) };
      case null {};
    };
    let now = Time.now();
    for (c in constitutions.values()) {
      if (c.nation == nation and c.active) {
        constitutions.add(c.id, { c with active = false });
      };
    };
    let version = orgLatestVersion(nation) + 1;
    let id = counters.nextConstitutionId;
    counters.nextConstitutionId += 1;
    let accepted = ConstitutionLib.acceptedFoundingAuthorities(orgAppointments(nation));
    let ratifiedBySaver = LifecycleLib.containsPrincipal(accepted, caller);
    let ratifications : ?[Sovereign.ConstitutionRatification] = if (ratifiedBySaver) {
      ?[{ authority = caller; ratifiedAt = now; constitutionVersion = version }];
    } else {
      null;
    };
    constitutions.add(id, {
      id;
      nation;
      version;
      rules;
      templateKey;
      confirmedBy = caller;
      active = true;
      ratifications;
      timestamp = now;
    });
    let ratifiedCount = if (ratifiedBySaver) { 1 } else { 0 };
    #succeeded({
      message = "Saved constitution version " # version.toText() # " (record #" # id.toText() # ") from the " # templateKey # " template. Ratified by " # ratifiedCount.toText() # " of " # accepted.size().toText() # " accepted founding authorities; every founding authority must ratify it before activation. " # orgFoundingProgress(nation);
    });
  };

  // Mirrors inviteFoundingAuthority.
  func kinInviteFoundingAuthority(caller : Principal, nation : Sovereign.NationId, arguments : [(Text, Text)]) : Engine.ActionExecutionResult {
    if (not orgIsFoundingAuthority(caller, nation)) { return orgFail(#notAuthorized) };
    let setup = switch (foundingSetups.get(nation)) {
      case (?s) { s };
      case null { return orgFail(#notInFoundingSetup) };
    };
    if (setup.status != #foundingSetup) { return orgFail(#notInFoundingSetup) };
    if (ConstitutionLib.isSetupExpired(setup, Time.now())) { return orgFail(#setupExpired) };
    let appointmentLabel = orgText(arguments, "appointmentLabel");
    let invitedEmail = orgText(arguments, "invitedEmail");
    if (appointmentLabel.size() == 0) { return orgFail(#missingName) };
    if (invitedEmail.size() == 0) { return orgFail(#missingName) };
    let now = Time.now();
    let id = counters.nextFoundingAppointmentId;
    counters.nextFoundingAppointmentId += 1;
    foundingAppointments.add(id, {
      id;
      nation;
      authority = Principal.fromText("2vxsx-fae");
      appointmentLabel;
      status = #pending;
      expiresAt = setup.setupExpiresAt;
      invitationToken = GovernanceAudit.invitationToken(id, now);
      invitedEmail = ?invitedEmail;
      acceptedAt = null;
      timestamp = now;
    });
    orgHistory(nation, #appointment, caller, id, "Invited " # appointmentLabel, orgLatestVersion(nation));
    #succeeded({
      message = "Recorded the invitation for " # appointmentLabel # " (appointment #" # id.toText() # ") to " # invitedEmail # ". Share it from the founding council; the seat counts only after they accept with their own identity. " # orgFoundingProgress(nation);
    });
  };

  // Mirrors acceptFoundingInvitation: the seat binds to the caller.
  func kinAcceptFoundingInvitation(caller : Principal, nation : Sovereign.NationId, arguments : [(Text, Text)]) : Engine.ActionExecutionResult {
    let token = orgText(arguments, "token");
    let setup = switch (foundingSetups.get(nation)) {
      case (?s) { s };
      case null { return orgFail(#notInFoundingSetup) };
    };
    if (setup.status != #foundingSetup) { return orgFail(#notInFoundingSetup) };
    let a = switch (orgAppointments(nation).find(func(x) =
      x.status == #pending and GovernanceAudit.hasInvitationToken(x.invitationToken) and x.invitationToken == token
    )) {
      case (?a) { a };
      case null { return orgFail(#notAuthorized) };
    };
    let now = Time.now();
    if (now >= a.expiresAt) {
      foundingAppointments.add(a.id, { a with status = #expired; timestamp = now });
      return orgFail(#setupExpired);
    };
    let others = orgAppointments(nation).filter(func(o) = o.id != a.id);
    if (ConstitutionLib.holdsFoundingSeat(others, caller)) { return orgFail(#notAuthorized) };
    foundingAppointments.add(a.id, {
      a with
      authority = caller;
      status = #accepted;
      invitationToken = "";
      acceptedAt = ?now;
      timestamp = now;
    });
    orgHistory(nation, #acceptance, caller, a.id, "Accepted " # a.appointmentLabel, orgLatestVersion(nation));
    ignore orgTryAutoActivate(nation, now);
    #succeeded({ message = "You accepted " # a.appointmentLabel # " with your own identity. " # orgFoundingProgress(nation) });
  };

  // Mirrors ratifyConstitution: the caller's own ratification only.
  func kinRatifyConstitution(caller : Principal, nation : Sovereign.NationId) : Engine.ActionExecutionResult {
    let setup = switch (foundingSetups.get(nation)) {
      case (?s) { s };
      case null { return orgFail(#notInFoundingSetup) };
    };
    if (setup.status == #activated) {
      return #succeeded({ message = "The organization is already active; nothing needed ratifying. " # orgFoundingProgress(nation) });
    };
    if (setup.status != #foundingSetup) { return orgFail(#notInFoundingSetup) };
    let accepted = ConstitutionLib.acceptedFoundingAuthorities(orgAppointments(nation));
    if (not LifecycleLib.containsPrincipal(accepted, caller) or orgFounderDeparted(nation, caller)) { return orgFail(#notFoundingAuthority) };
    let current = switch (orgConstitutionInForce(nation)) {
      case (?c) { c };
      case null { return orgFail(#unknownConstitution) };
    };
    let now = Time.now();
    let existing = current.ratifications ?? [];
    if (LifecycleLib.containsPrincipal(LifecycleLib.ratifiedAuthorities(existing), caller)) {
      return orgFail(#alreadyVoted);
    };
    let updated = existing.concat([{ authority = caller; ratifiedAt = now; constitutionVersion = current.version }]);
    constitutions.add(current.id, { current with ratifications = ?updated; timestamp = now });
    orgHistory(nation, #approval, caller, current.id, "Ratified constitution version " # current.version.toText(), current.version);
    ignore orgTryAutoActivate(nation, now);
    #succeeded({
      message = "Your ratification of constitution version " # current.version.toText() # " was recorded (" # LifecycleLib.ratifiedAuthorities(updated).size().toText() # " of " # accepted.size().toText() # " accepted founding authorities). " # orgFoundingProgress(nation);
    });
  };

  // Mirrors proposeAmendment. The voting deadline follows the constitution's
  // own review and discussion periods (at least seven days).
  func kinProposeAmendment(caller : Principal, nation : Sovereign.NationId, arguments : [(Text, Text)]) : Engine.ActionExecutionResult {
    if (not isSidekickNationMember(caller, nation)) { return orgLifecycleFail(#notAuthorized) };
    switch (LifecycleLib.actionError(orgLifecycleState(nation), #amendConstitution)) {
      case (?#alreadyArchived) { return orgLifecycleFail(#alreadyArchived) };
      case (?_) { return orgLifecycleFail(#notAuthorized) };
      case null {};
    };
    let title = orgText(arguments, "title");
    let summary = orgText(arguments, "summary");
    if (title.size() == 0) { return orgLifecycleFail(#missingTitle) };
    if (summary.size() == 0) { return orgLifecycleFail(#missingSummary) };
    let current = switch (orgConstitutionInForce(nation)) {
      case (?c) { c };
      case null { return orgLifecycleFail(#invalidLifecycleTransition) };
    };
    let rule = orgText(arguments, "rule");
    let changes : [Sovereign.RuleChange] = if (rule.size() == 0) { [] } else {
      switch (AmendmentsLib.fieldValue(current.rules, rule)) {
        case (?before) { [{ fieldName = rule; beforeValue = before; afterValue = orgText(arguments, "value") }] };
        case null {
          return #failed({ message = "\"" # rule # "\" is not a rule in this constitution. Nothing was changed." });
        };
      };
    };
    let now = Time.now();
    let periodDays = current.rules.proposalReviewPeriodDays + current.rules.proposalDiscussionPeriodDays;
    let days = if (periodDays < 7) { 7 } else { periodDays };
    let id = counters.nextAmendmentProposalId;
    counters.nextAmendmentProposalId += 1;
    amendmentProposals.add(id, {
      id;
      nation;
      title;
      summary;
      baseConstitutionVersion = current.version;
      changes;
      discussionThread = null;
      votingEligibility = current.rules.votingEligibility;
      quorumPercent = current.rules.quorumPercent;
      approvalThresholdPercent = LifecycleLib.defaultAmendmentThresholdPercent();
      votingDeadline = now + days * 24 * 60 * 60 * 1_000_000_000;
      abstentionHandling = #excludedFromDenominator;
      status = #voting;
      ratifications = [];
      effectiveDate = null;
      proposer = caller;
      timestamp = now;
    });
    #succeeded({
      message = "Proposed amendment #" # id.toText() # " \"" # title # "\" to constitution version " # current.version.toText() # ". It is open for ratification for " # days.toText() # " days and changes nothing until the organization's own process approves it.";
    });
  };

  // Mirrors submitJoinRequest (the request is the caller's own).
  func kinRequestMembership(caller : Principal, nation : Sovereign.NationId, arguments : [(Text, Text)]) : Engine.ActionExecutionResult {
    if (not nations.containsKey(nation)) { return orgFail(#unknownNation) };
    let displayName = orgText(arguments, "displayName");
    if (displayName.size() == 0) { return orgFail(#missingName) };
    if (isSidekickNationMember(caller, nation)) {
      return #failed({ message = "You are already a member of that organization. Nothing was changed." });
    };
    if (joinRequests.values().any(func(r) = r.nation == nation and Principal.equal(r.applicant, caller) and RolesLib.joinRequestOpen(r.status))) {
      return #failed({ message = "You already have an open membership request there. Nothing was changed." });
    };
    let now = Time.now();
    let required = orgRequiredApprovals(nation);
    let id = counters.nextJoinRequestId;
    counters.nextJoinRequestId += 1;
    joinRequests.add(id, {
      id;
      nation;
      applicant = caller;
      displayName;
      message = orgText(arguments, "message");
      status = #pendingReview;
      approvers = [];
      requiredApprovals = required;
      constitutionVersion = orgActiveVersion(nation);
      expiresAt = now + (RolesLib.defaultJoinRequestWindowDays() * 24 * 60 * 60 * 1_000_000_000);
      timestamp = now;
    });
    #succeeded({
      message = "Your membership request #" # id.toText() # " was submitted and is Pending Review. It needs " # required.toText() # " distinct authorized approvals under the organization's constitution.";
    });
  };

  func orgRolesFor(nation : Sovereign.NationId) : [Sovereign.GovernanceRole] {
    governanceRoles.values().toArray().filter(func(r) = r.nation == nation);
  };

  func orgOwnerPrincipal(nation : Sovereign.NationId) : ?Principal {
    switch (nationOwners.get(nation)) {
      case (?o) { ?o.creator };
      case null { null };
    };
  };

  // Mirrors the roles mixin's required approvals.
  func orgRequiredApprovals(nation : Sovereign.NationId) : Nat {
    switch (orgConstitutionInForce(nation)) {
      case (?c) {
        RolesLib.requiredMembershipApprovalsFor(
          c.rules,
          RolesLib.eligibleApprovers(orgRolesFor(nation), roleAssignments.values().toArray().filter(func(a) = a.nation == nation), orgOwnerPrincipal(nation)),
        );
      };
      case null { RolesLib.requiredMembershipApprovals() };
    };
  };

  // Mirrors the roles mixin's capability check: the Nation owner holds every
  // capability; otherwise assigned roles and active delegations. Platform
  // administration grants no Nation capability.
  func orgHasCapability(caller : Principal, nation : Sovereign.NationId, capability : Sovereign.GovernanceCapability) : Bool {
    if (isSidekickNationOwner(caller, nation)) { return true };
    let now = Time.now();
    let roles = orgRolesFor(nation);
    for (a in roleAssignments.values()) {
      if (a.nation == nation and Principal.equal(a.member, caller)) {
        switch (roles.find(func(r) = r.id == a.role)) {
          case (?r) { if (r.capabilities.any(func(c) = c == capability)) { return true } };
          case null {};
        };
      };
    };
    roleDelegations.values().any(func(d) =
      d.nation == nation and Principal.equal(d.delegate, caller) and RolesLib.delegationActive(d, now) and d.capabilities.any(func(c) = c == capability)
    );
  };

  // Mirrors the constitution mixin's founder admission: a roster entry when
  // missing and exactly one admission record dated at the founder's real
  // acceptance (the owner at the recorded ownership time). Existing
  // admissions are never overwritten, so the normal waiting period applies.
  func orgAdmitFounder(nation : Sovereign.NationId, member : Principal, displayName : Text, admittedAt : Sovereign.Timestamp) {
    if (member.isAnonymous()) { return };
    if (orgFounderDeparted(nation, member)) { return };
    if (not nationMembers.values().any(func(m) = m.nation == nation and Principal.equal(m.member, member))) {
      let id = counters.nextNationMemberId;
      counters.nextNationMemberId += 1;
      nationMembers.add(id, {
        id;
        nation;
        member;
        displayName;
        roleLabel = "Founding Authority";
        permissionLabels = ["View workspace", "Create proposals", "Vote on proposals"];
        timestamp = admittedAt;
      });
    };
    if (not memberAdmissions.values().any(func(a) = a.nation == nation and Principal.equal(a.member, member))) {
      let id = counters.nextMemberAdmissionId;
      counters.nextMemberAdmissionId += 1;
      memberAdmissions.add(id, {
        id;
        nation;
        member;
        admittedAt;
        constitutionVersion = orgActiveVersion(nation);
        timestamp = Time.now();
      });
    };
  };

  // Admit every accepted founding authority and the recorded owner of a
  // Nation that has no admission yet. Idempotent.
  func orgAdmitFounders(nation : Sovereign.NationId, now : Sovereign.Timestamp) {
    for (a in orgAppointments(nation).values()) {
      if (a.status == #accepted) { orgAdmitFounder(nation, a.authority, a.appointmentLabel, a.acceptedAt ?? now) };
    };
    switch (nationOwners.get(nation)) {
      case (?o) { orgAdmitFounder(nation, o.creator, "Founding Authority", o.timestamp) };
      case null {};
    };
  };

  // Mirrors the roles mixin's admission: roster entry, admission record and
  // the built-in member role, each written once.
  func orgAdmitMember(nation : Sovereign.NationId, member : Principal, displayName : Text) {
    let now = Time.now();
    if (not nationMembers.values().any(func(m) = m.nation == nation and Principal.equal(m.member, member))) {
      let id = counters.nextNationMemberId;
      counters.nextNationMemberId += 1;
      nationMembers.add(id, {
        id;
        nation;
        member;
        displayName;
        roleLabel = "Member";
        permissionLabels = ["View workspace", "Create proposals", "Vote on proposals"];
        timestamp = now;
      });
    };
    if (not memberAdmissions.values().any(func(a) = a.nation == nation and Principal.equal(a.member, member))) {
      let id = counters.nextMemberAdmissionId;
      counters.nextMemberAdmissionId += 1;
      memberAdmissions.add(id, {
        id;
        nation;
        member;
        admittedAt = now;
        constitutionVersion = orgActiveVersion(nation);
        timestamp = now;
      });
    };
    switch (orgRolesFor(nation).find(func(r) = r.kind == #member)) {
      case (?r) {
        let already = roleAssignments.values().any(func(a) =
          a.nation == nation and Principal.equal(a.member, member) and a.role == r.id
        );
        if (not already) {
          let aid = counters.nextRoleAssignmentId;
          counters.nextRoleAssignmentId += 1;
          roleAssignments.add(aid, { id = aid; nation; member; role = r.id; grantedBy = member; timestamp = now });
        };
      };
      case null {};
    };
  };

  // Mirrors reviewJoinRequest: the caller's own approval or rejection.
  func kinReviewMembershipRequest(caller : Principal, nation : Sovereign.NationId, arguments : [(Text, Text)]) : Engine.ActionExecutionResult {
    let request = switch (orgText(arguments, "requestId").toNat()) {
      case (?n) { n };
      case null { return orgMissing("the membership request number") };
    };
    let approve = switch (orgYes(argValue(arguments, "approve"))) {
      case (?b) { b };
      case null { return orgMissing("whether you approve or reject the request") };
    };
    if (not isSidekickNationMember(caller, nation) or not orgHasCapability(caller, nation, #approve)) { return orgFail(#notAuthorized) };
    let r = switch (joinRequests.get(request)) {
      case (?r) { r };
      case null { return orgFail(#unknownProposal) };
    };
    if (r.nation != nation) { return orgFail(#notAuthorized) };
    if (not RolesLib.joinRequestOpen(r.status)) {
      return #failed({ message = "That membership request is no longer open. Nothing was changed." });
    };
    let now = Time.now();
    if (now > r.expiresAt) {
      joinRequests.add(request, { r with status = #expired });
      return #failed({ message = "That membership request had expired, so it was closed as expired. No approval was recorded." });
    };
    if (not approve) {
      joinRequests.add(request, { r with status = #rejected });
      orgHistory(nation, #rejection, caller, request, "Join request rejected", orgActiveVersion(nation));
      return #succeeded({ message = "You rejected membership request #" # request.toText() # " from " # r.displayName # "." });
    };
    if (Principal.equal(caller, r.applicant)) {
      return #permissionDenied({ message = "Not done: nobody may approve their own membership request. Nothing was changed." });
    };
    if (RolesLib.containsPrincipal(r.approvers, caller)) {
      return #failed({ message = "You have already approved that request. Nothing was changed." });
    };
    let approvers = r.approvers.concat([caller]);
    let satisfied = RolesLib.approvalsSatisfied(r.requiredApprovals, approvers.size());
    let status : Sovereign.JoinRequestStatus = if (satisfied) { #approved } else { #underReview };
    joinRequests.add(request, { r with approvers; status });
    orgHistory(nation, #approval, caller, request, "Join request approval recorded", orgActiveVersion(nation));
    if (satisfied) {
      orgAdmitMember(nation, r.applicant, r.displayName);
      joinRequests.add(request, { r with approvers; status = #active });
      return #succeeded({ message = "Your approval completed membership request #" # request.toText() # " (" # approvers.size().toText() # " of " # r.requiredApprovals.toText() # "); " # r.displayName # " is now an active member." });
    };
    #succeeded({ message = "Your approval of membership request #" # request.toText() # " was recorded (" # approvers.size().toText() # " of " # r.requiredApprovals.toText() # " required approvals)." });
  };

  // Mirrors recordCensusEntry with the caller as the entry's subject.
  func kinRecordCensusEntry(caller : Principal, nation : Sovereign.NationId, arguments : [(Text, Text)]) : Engine.ActionExecutionResult {
    let kind : Sovereign.CensusEventKind = switch (orgText(arguments, "kind").toLower()) {
      case ("activity") { #activity };
      case ("proposal") { #proposal };
      case ("vote") { #vote };
      case ("delegation") { #delegation };
      case ("dispute") { #dispute };
      case ("executionoutcome") { #executionOutcome };
      case (_) {
        return #failed({ message = "I need the census event kind: activity, proposal, vote, delegation, dispute or executionOutcome. Membership approvals and permission changes are recorded by their own workflows. Nothing was changed." });
      };
    };
    let n = switch (nations.get(nation)) {
      case (?n) { n };
      case null { return orgFail(#unknownNation) };
    };
    if (not n.isSample and not isSidekickNationMember(caller, nation)) { return orgFail(#notAuthorized) };
    let given = orgText(arguments, "summary");
    let summary = if (given.size() == 0) { "Participation recorded with Kin" } else { given };
    switch (Census.validateSummary(summary)) {
      case (?e) { return orgFail(e) };
      case null {};
    };
    let referenceId = switch (orgText(arguments, "referenceId").toNat()) {
      case (?r) { r };
      case null { 0 };
    };
    let id = counters.nextCensusEntryId;
    counters.nextCensusEntryId += 1;
    censusEntries.add(id, {
      id;
      nation;
      kind;
      subject = caller;
      referenceId;
      summary;
      confidential = false;
      constitutionVersion = orgExecutionVersion(nation);
      timestamp = Time.now();
    });
    #succeeded({ message = "Recorded your Participation Census entry #" # id.toText() # " in " # n.name # "." });
  };

  // Send a real message to the project team's conversation. Mirrors the
  // participant, Nation-membership and body checks of sendMessage.
  func confirmSendMessage(
    caller : Principal,
    arguments : [(Text, Text)],
    nationId : ?Sovereign.NationId,
  ) : Engine.ActionExecutionResult {
    let nation = switch (nationId) {
      case (?id) { id };
      case null { return #failed({ message = "I need to know which Nation this message belongs to. Nothing was done." }) };
    };
    if (not isSidekickNationMember(caller, nation)) {
      return #permissionDenied({ message = Sidekick.refusalMessage("you are not a member of that Nation") });
    };
    let body = argValue(arguments, "body") ?? "";
    switch (MessagingLib.validateBody(body)) {
      case (?#bodyTooLong(max)) { return #failed({ message = "The message is too long; it can be at most " # max.toText() # " characters. Nothing was sent." }) };
      case (?_) { return #failed({ message = "The message is empty. Nothing was sent." }) };
      case null {};
    };
    let projectId : ?Collective.ProjectId = switch (argValue(arguments, "projectId")) {
      case (?t) { switch (t.toNat()) { case (?n) { ?n }; case null { null } } };
      case null { null };
    };
    // Find the project team's group conversation, or create one for the team.
    let existing = conversations.values().find(func(c) =
      c.nation == nation and
      (switch (c.kind) { case (#group) { true }; case (#direct) { false } }) and
      (switch (projectId) {
        case (?pid) { switch (c.project) { case (?cp) { cp == pid }; case null { false } } };
        case null { false };
      }) and
      MessagingLib.isParticipant(c, caller)
    );
    let conversationId = switch (existing) {
      case (?c) { c.id };
      case null {
        // Create a group conversation for the project team the caller belongs to.
        let team = switch (projectId) {
          case (?pid) { projects.get(pid) };
          case null { null };
        };
        let members = switch (team) {
          case (?p) {
            if (not ProjectsLib.isProjectMember(p, caller)) {
              return #permissionDenied({ message = Sidekick.refusalMessage("you are not on that project team") });
            };
            MessagingLib.dedupeParticipants(p.members.concat([p.owner, caller]));
          };
          case null { [caller] };
        };
        let cid = counters.nextConversationId;
        counters.nextConversationId += 1;
        let now = Time.now();
        conversations.add(cid, {
          id = cid;
          nation;
          kind = #group;
          title = switch (team) { case (?p) { p.title }; case null { "Project team" } };
          participants = members;
          project = projectId;
          readMarkers = members.map(func(p) = { participant = p; lastReadMessageId = 0; timestamp = now });
          timestamp = now;
        });
        cid;
      };
    };
    let c = switch (conversations.get(conversationId)) {
      case (?c) { c };
      case null { return #failed({ message = "I could not open the team conversation. Nothing was sent." }) };
    };
    if (not MessagingLib.isParticipant(c, caller)) {
      return #permissionDenied({ message = Sidekick.refusalMessage("you are not a participant of that conversation") });
    };
    let now = Time.now();
    let id = counters.nextMessageId;
    counters.nextMessageId += 1;
    messages.add(id, {
      id;
      nation;
      conversation = conversationId;
      sender = caller;
      body;
      timestamp = now;
    });
    conversations.add(conversationId, MessagingLib.markRead(c, caller, id, now));
    #succeeded({ message = "Your message was sent to the team." });
  };

  // Create a real project in the Nation. Mirrors the permission check and
  // validation of createProject.
  func confirmCreateProject(
    caller : Principal,
    arguments : [(Text, Text)],
    nationId : ?Sovereign.NationId,
  ) : Engine.ActionExecutionResult {
    let nation = switch (nationId) {
      case (?id) { id };
      case null { return #failed({ message = "I need to know which Nation this project belongs to. Nothing was done." }) };
    };
    if (not nations.containsKey(nation)) {
      return #failed({ message = "I could not find that Nation. Nothing was done." });
    };
    if (not isSidekickNationMember(caller, nation)) {
      return #permissionDenied({ message = Sidekick.refusalMessage("you are not a member of that Nation") });
    };
    let title = argValue(arguments, "title") ?? "";
    switch (ProjectsLib.validateProject(title, "")) {
      case (?_) { return #failed({ message = "A project needs a title. Nothing was done." }) };
      case null {};
    };
    let id = counters.nextProjectId;
    counters.nextProjectId += 1;
    projects.add(id, {
      id;
      nation;
      title;
      description = "";
      owner = caller;
      members = [];
      contextNote = "";
      timestamp = Time.now();
    });
    #succeeded({ message = "The project \"" # title # "\" was created." });
  };

  // Revoke one of the caller's own external connections. Mirrors the
  // owner-only check of revokeConnection.
  func confirmRevokeConnection(
    caller : Principal,
    arguments : [(Text, Text)],
  ) : Engine.ActionExecutionResult {
    let connectionId = switch (argValue(arguments, "connectionId")) {
      case (?t) {
        switch (t.toNat()) {
          case (?n) { n };
          case null { return #failed({ message = "I could not read that connection. Nothing was done." }) };
        };
      };
      case null { return #failed({ message = "I need to know which connection to revoke. Nothing was done." }) };
    };
    let c = switch (externalConnections.get(connectionId)) {
      case (?c) { c };
      case null { return #failed({ message = "I could not find that connection. Nothing was done." }) };
    };
    if (not Principal.equal(c.owner, caller)) {
      return #permissionDenied({ message = "You can only revoke your own connections. Nothing was done." });
    };
    if (c.status == #revoked) {
      return #succeeded({ message = "That connection was already revoked." });
    };
    externalConnections.add(connectionId, { c with status = #revoked; updatedAt = Time.now() });
    recordSidekickAction(caller, 0, #roleChange, "Connection " # c.providerKey, "Connection revoked after confirmation");
    #succeeded({ message = "The connection \"" # c.displayName # "\" was revoked." });
  };

  // Append one entry to the append-only action log for a confirmed action.
  func recordSidekickAction(
    caller : Principal,
    nation : Sovereign.NationId,
    kind : Collective.ActionKind,
    targetDescription : Text,
    outcome : Text,
  ) {
    let id = counters.nextActionLogId;
    counters.nextActionLogId += 1;
    actionLog.add(id, ActionLogLib.newEntry(id, caller, nation, kind, targetDescription, outcome, Time.now()));
  };

  // ---------------------------------------------------------------------
  // Reads
  // ---------------------------------------------------------------------

  // The caller's own conversation turns, oldest first, so the conversation can
  // be resumed. A turn belongs to the caller when it is theirs; the Sidekick
  // stores one conversation per caller, so the caller's turns are the ones
  // recorded under their own principal.
  public query ({ caller }) func listMySidekickTurns() : async [Engine.ConversationTurn] {
    let mine = sidekickTurns.values().toArray().filter(func(t) =
      Principal.equal(t.owner, caller)
    );
    mine.sort(func(a, b) = Nat.compare(a.id, b.id));
  };

  // The caller's recent turns, memory facts and conversation summaries for the
  // realtime session instructions, so the realtime conversation continues the
  // same persistent conversation. Everything is the caller's own data.
  // The caller's continuity for the realtime session instructions, built
  // from the active conversation (`conversationId`, else the latest saved)
  // plus the client's temporary visit context. Everything is the caller's own.
  public query ({ caller }) func getRealtimeContinuity(
    conversationId : ?ConversationTypes.SidekickConversationId,
    visit : ?Common.VisitContext,
  ) : async Intelligence.RealtimeContinuity {
    if (not isSidekickMember(caller)) {
      return {
        recentTurns = [];
        memoryFacts = [];
        summaries = [];
        memoryEntries = [];
        conversationId = null;
        rollingSummary = null;
        visitContext = null;
        historyAvailable = false;
      };
    };
    let (active, recentTurns, rolling) = activeContext(caller, conversationId);
    let facts = profileFacts.values().toArray().filter(func(f) =
      Principal.equal(f.owner, caller) and f.consent
    );
    let topic = switch (visit) { case (?v) { v.recentExchanges }; case null { "" } };
    let memoryFacts = SidekickInference.selectProfileFacts(facts, topic, 24);
    let memory = memoryEntries.values().toArray().filter(func(m) =
      m.active and MemoryLib.isReadableBy(m, caller, false) and not m.content.startsWith(#text "retention:")
    );
    let visitHas = switch (visit) { case (?v) { v.recentExchanges.size() > 0 or v.visitSummary.size() > 0 }; case null { false } };
    {
      recentTurns;
      memoryFacts;
      summaries = [];
      memoryEntries = memory;
      conversationId = active;
      rollingSummary = rolling;
      visitContext = visit;
      historyAvailable = recentTurns.size() > 0 or rolling != null or visitHas;
    };
  };

  // Append a completed realtime exchange to the caller's persistent
  // conversation history, so the text and voice surfaces share one
  // conversation. The user turn and the assistant turn are persisted in order.
  // `turnId` (provider item/response id) dedupes repeats; `context` other than
  // `#personal` is refused so projection, exhibition and visitor turns never
  // enter personal history. Both are optional for older clients.
  public shared ({ caller }) func appendRealtimeExchange(
    exchange : Intelligence.RealtimeExchange,
    turnId : ?Text,
    context : ?ExhibitionLib.ConversationContext,
    conversationId : ?ConversationTypes.SidekickConversationId,
  ) : async Intelligence.RealtimeExchangeResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = if (caller.isAnonymous()) { "Sign in to keep your conversation." } else {
        "Personal initialization is not finished: ensurePersonalContext must complete after sign-in before your conversation can be kept. Retry once it finishes."
      } });
    };
    // Projection, exhibition and visitor turns never enter personal history
    // or memory.
    switch (context) {
      case (?#projection or ?#exhibition or ?#visitor) {
        return #success({ message = "Not saved: projection, exhibition and visitor conversations are never kept in personal history." });
      };
      case _ {};
    };
    if (exchange.userText.size() == 0 and exchange.assistantText.size() == 0) {
      return #needsClarification({ message = "The exchange was empty." });
    };
    let now = Time.now();
    let decision = decisionFor(caller);
    let seen = switch (realtimeExchangeTurnIds.get(caller)) {
      case (?m) { m };
      case null {
        let m = Map.empty<Text, Int>();
        realtimeExchangeTurnIds.add(caller, m);
        m;
      };
    };
    switch (turnId) {
      case (?id) {
        if (id.size() > 0 and seen.containsKey(id)) {
          return #success({ message = "The exchange was already saved." });
        };
      };
      case null {
        // Older clients without a turn id: skip an exact repeat of the latest
        // stored exchange only.
        let mine = sidekickTurns.values().toArray().filter(func(t) = Principal.equal(t.owner, caller));
        let sorted = mine.sort(func(a, b) = Nat.compare(a.id, b.id));
        let n = sorted.size();
        let repeatUser = exchange.userText.size() == 0 or (n >= 2 and sorted[n - 2].text == exchange.userText);
        let repeatAssistant = exchange.assistantText.size() == 0 or (n >= 1 and sorted[n - 1].text == exchange.assistantText);
        if (decision.saveTurns and n > 0 and repeatUser and repeatAssistant) {
          return #success({ message = "The exchange was already saved." });
        };
      };
    };
    // One retention decision shared with typed turns: turns are saved only
    // when transcripts are on; learning follows its own switches.
    if (exchange.userText.size() > 0) {
      if (decision.saveTurns) {
        ignore persistTurnIn(conversationId, caller, #user, exchange.userText, [], [], "", #inference, #none);
      };
      learnFromUserText(caller, exchange.userText, #voice, conversationId, now);
      // Knowledge follows its own switch, whether or not transcripts are
      // saved; the turn-id dedupe above keeps it to one packet per exchange.
      if (decision.extractKnowledge) {
        ignore SidekickInference.retainConversationPacket(knowledgePackets, null, counters, caller, "", SidekickInference.knowledgeTopic(exchange.userText), exchange.userText, #aiInferred, now);
      };
    };
    if (exchange.assistantText.size() > 0 and decision.saveTurns) {
      ignore persistTurnIn(conversationId, caller, #sidekick, exchange.assistantText, [], [], "", #inference, #none);
    };
    switch (turnId) {
      case (?id) {
        if (id.size() > 0) {
          seen.add(id, now);
          // Keep the dedupe window bounded: drop the oldest ids beyond 500.
          if (seen.size() > 500) {
            let oldest = seen.entries().toArray().sort(func(a, b) = Int.compare(a.1, b.1));
            for ((k, _) in oldest.sliceToArray(0, (oldest.size() - 500 : Nat).toInt()).values()) { seen.remove(k) };
          };
        };
      };
      case null {};
    };
    #success({ message = decisionNote(decision) });
  };

  // ---------------------------------------------------------------------
  // Logical conversation identity. Every call is restricted to the owning
  // signed-in identity.
  // ---------------------------------------------------------------------

  // Create a new logical conversation for the caller.
  public shared ({ caller }) func startConversation(title : ?Text) : async ConversationTypes.ConversationResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to start a conversation." });
    };
    let now = Time.now();
    let mine = ownConversations(caller);
    let id = sidekickConversationState.nextSidekickConversationId;
    sidekickConversationState.nextSidekickConversationId += 1;
    let trimmed = switch (title) { case (?t) { t.trim(#char ' ') }; case null { "" } };
    let conversation : ConversationTypes.SidekickConversation = {
      id;
      owner = caller;
      title = if (trimmed == "") { "Conversation" } else { trimmed };
      createdAt = now;
      updatedAt = now;
    };
    mine.add(id, conversation);
    #success(conversation);
  };

  // The caller's conversations, most recently updated first.
  public query ({ caller }) func listConversations() : async ConversationTypes.ConversationListResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to see your conversations." });
    };
    let list = switch (sidekickConversations.get(caller)) {
      case (?m) { m.values().toArray() };
      case null { [] };
    };
    #success(list.sort(func(a, b) = Int.compare(b.updatedAt, a.updatedAt)));
  };

  // The caller's saved turns in one conversation, oldest first.
  public query ({ caller }) func getConversationTurns(conversationId : ConversationTypes.SidekickConversationId) : async ConversationTypes.ConversationTurnsResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to see your conversations." });
    };
    switch (ownConversation(caller, conversationId)) {
      case null { #notFound({ message = "No conversation #" # conversationId.toText() # " of yours exists." }) };
      case (?_) { #success(ConversationTypes.savedTurns(sidekickTurns, caller, conversationId)) };
    };
  };

  // Resume one of the caller's conversations: marks it current and returns
  // its recent turns and rolling summary.
  public shared ({ caller }) func resumeConversation(conversationId : ConversationTypes.SidekickConversationId) : async ConversationTypes.ResumeConversationResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to resume a conversation." });
    };
    let ?c = ownConversation(caller, conversationId) else {
      return #notFound({ message = "No conversation #" # conversationId.toText() # " of yours exists." });
    };
    let now = Time.now();
    let conversation = { c with updatedAt = now };
    ownConversations(caller).add(conversationId, conversation);
    let decision = ConversationTypes.decideRetention(memoryEntries, knowledgeConsent, relationshipMemoryConsent, caller);
    // With retention off the client grounds on its in-visit context only.
    if (not decision.saveTurns) {
      return #success({ conversation; recentTurns = []; summary = null });
    };
    let saved = ConversationTypes.savedTurns(sidekickTurns, caller, conversationId);
    let summary = switch (sidekickConversationSummaries.get(conversationId)) {
      case (?s) { ?s };
      case null { ConversationTypes.buildSummary(saved, caller, conversationId, now) };
    };
    #success({ conversation; recentTurns = ConversationTypes.lastTurns(saved, 20); summary });
  };

  // The rolling summary of one conversation, built only from saved turns;
  // null when retention is off or nothing is saved.
  public query ({ caller }) func getConversationSummary(conversationId : ConversationTypes.SidekickConversationId) : async ConversationTypes.ConversationSummaryResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to see your conversations." });
    };
    switch (ownConversation(caller, conversationId)) {
      case null { return #notFound({ message = "No conversation #" # conversationId.toText() # " of yours exists." }) };
      case (?_) {};
    };
    if (not ConversationTypes.decideRetention(memoryEntries, knowledgeConsent, relationshipMemoryConsent, caller).buildSummary) {
      return #success(null);
    };
    switch (sidekickConversationSummaries.get(conversationId)) {
      case (?s) { #success(?s) };
      case null {
        #success(ConversationTypes.buildSummary(ConversationTypes.savedTurns(sidekickTurns, caller, conversationId), caller, conversationId, Time.now()));
      };
    };
  };

  // Refresh the active conversation's rolling summary when its context
  // overflows `contextCharacterBudget`: one small model call folds the older
  // context (saved turns, or the client's `visit` context) into a summary
  // that keeps introductions, objectives and decisions. Stored only when
  // transcript retention is on; otherwise returned for the visit only.
  public shared ({ caller }) func refreshRollingSummary(
    conversationId : ConversationTypes.SidekickConversationId,
    visit : ?Common.VisitContext,
  ) : async ConversationTypes.RollingSummaryResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to keep a conversation summary." });
    };
    let now = Time.now();
    let decision = decisionFor(caller);
    let owned = ownConversation(caller, conversationId) != null;
    let saved = if (owned and decision.saveTurns) { ConversationTypes.savedTurns(sidekickTurns, caller, conversationId) } else { [] };
    let existing = if (owned and decision.buildSummary) { sidekickConversationSummaries.get(conversationId) } else { null };
    // Older saved turns past the window, plus the visit's exchanges once they
    // overflow the budget. Nothing overflowing means nothing is refreshed.
    let pending = ConversationTypes.unsummarized(ConversationTypes.olderThanWindow(saved), existing);
    let storedOverflow = ConversationTypes.needsSummaryRefresh(saved, existing);
    let visitLines = switch (visit) {
      case (?v) { if (v.recentExchanges.size() > ConversationTypes.contextCharacterBudget) { ConversationTypes.visitLines(v) } else { [] } };
      case null { [] };
    };
    let previous : ?Text = switch (existing) {
      case (?s) { ?s.summary };
      case null {
        switch (visit) { case (?v) { if (v.visitSummary.size() > 0) { ?v.visitSummary } else { null } }; case null { null } };
      };
    };
    if (not storedOverflow and visitLines.size() == 0) {
      // Within budget: return the current summary unchanged, no model call.
      let current = switch (existing) {
        case (?s) { ?s };
        case null {
          switch (previous) {
            case (?p) { ?ConversationTypes.summaryRecord(caller, conversationId, p, [], saved.size(), now) };
            case null { null };
          };
        };
      };
      return #success({ summary = current; saved = false });
    };
    let lines = ConversationTypes.turnLines(if (storedOverflow) { pending } else { [] }).concat(visitLines);
    // One small call to the configured text provider; deterministic
    // condensation when it is unavailable or over quota.
    var text : ?Text = null;
    if (withinQuota(caller, null)) {
      try {
        text := await* SidekickInference.summarize<system>(
          previous,
          ConversationTypes.linesText(lines),
          intelligenceProviderConfigs,
          intelligenceAssignments,
          intelligenceGatewayState,
          inferenceUsage,
          inferenceQuotaSettings.settings,
          caller,
          transform,
        );
      } catch (_) { text := null };
    };
    let summaryText = switch (text) {
      case (?t) { t };
      case null { ConversationTypes.condenseSummary(previous, lines) };
    };
    let covered = if (storedOverflow) { ConversationTypes.olderThanWindow(saved) } else { switch (existing) { case (?_) { ConversationTypes.olderThanWindow(saved) }; case null { [] } } };
    let record = ConversationTypes.summaryRecord(caller, conversationId, summaryText, covered, saved.size(), now);
    // Stored only with transcript retention; otherwise for this visit only.
    if (owned and decision.buildSummary) {
      sidekickConversationSummaries.add(conversationId, record);
      #success({ summary = ?record; saved = true });
    } else {
      #success({ summary = ?record; saved = false });
    };
  };

  // Attach a captured camera image's analysis text to a conversation as a
  // saved turn (subject to the retention decision). The image itself is not
  // stored here. With retention off nothing is saved and `message` carries
  // the analysis text for the current visit's context.
  public shared ({ caller }) func attachCapturedImageAnalysis(
    conversationId : ?ConversationTypes.SidekickConversationId,
    analysis : Text,
    metadata : ConversationTypes.CapturedImageMetadata,
  ) : async ConversationTypes.AttachImageAnalysisResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to share a photo with Kin." });
    };
    let text = analysis.trim(#char ' ');
    if (text == "") {
      return #needsClarification({ message = "The photo analysis is empty; capture the photo again." });
    };
    switch (conversationId) {
      case (?id) {
        if (ownConversation(caller, id) == null) {
          return #notFound({ message = "No conversation #" # id.toText() # " of yours exists." });
        };
      };
      case null {};
    };
    let size = switch (metadata.width, metadata.height) {
      case (?w, ?h) { ", " # w.toText() # "x" # h.toText() };
      case _ { "" };
    };
    let turnText = "Photo captured with the camera (" # metadata.mimeType # size # "). Analysis: " # text;
    if (not retentionEnabledFor(caller)) {
      return #success({ turn = null; message = turnText });
    };
    let turn = persistTurnIn(conversationId, caller, #user, turnText, [], [], "cameraImageAnalysis", #inference, #none);
    #success({ turn = ?turn; message = "The photo analysis was added to the conversation." });
  };

  // The caller's conversation index, created on first use.
  func ownConversations(owner : Principal) : Map.Map<ConversationTypes.SidekickConversationId, ConversationTypes.SidekickConversation> {
    switch (sidekickConversations.get(owner)) {
      case (?m) { m };
      case null {
        let m = Map.empty<ConversationTypes.SidekickConversationId, ConversationTypes.SidekickConversation>();
        sidekickConversations.add(owner, m);
        m;
      };
    };
  };

  func ownConversation(owner : Principal, id : ConversationTypes.SidekickConversationId) : ?ConversationTypes.SidekickConversation {
    switch (sidekickConversations.get(owner)) {
      case (?m) { m.get(id) };
      case null { null };
    };
  };

  // The plain-language capability report: for each capability, its real
  // status (real, model-assisted, deterministic fallback or simulated), the
  // model it uses, how memory and tool execution work, how it integrates with
  // the backend, what it costs and its known limitations. Reachable through
  // Settings, never in ordinary conversation. Member-gated so it is never
  // exposed to anonymous visitors.
  public query ({ caller }) func getCapabilityReport() : async Engine.CapabilityReport {
    if (not isSidekickMember(caller)) {
      return {
        entries = [];
        generatedAt = Time.now();
        inferenceSource = #deterministicFallback;
        inferenceModel = "";
        promptTokens = 0;
        completionTokens = 0;
        latencyMs = 0;
        estimatedCostMicros = 0;
        quota = emptyQuotaStatus();
        limitations = "Sign in to see the capability report.";
      };
    };
    // The caller's most recent inference usage record, so the report shows the
    // actual source, model, tokens, latency and cost of the last request.
    let mine = inferenceUsage.values().toArray().filter(func(r) =
      Principal.equal(r.owner, caller)
    );
    let latest : ?Engine.InferenceUsageRecord = if (mine.size() == 0) {
      null;
    } else {
      let sorted = mine.sort(func(a, b) = Nat.compare(a.id, b.id));
      ?sorted[sorted.size() - 1];
    };
    let (source, model, promptTokens, completionTokens, latencyMs, cost) = switch (latest) {
      case (?r) {
        (r.metering.source, r.metering.model, r.metering.promptTokens, r.metering.completionTokens, r.metering.latencyMs, r.metering.estimatedCostMicros);
      };
      case null { (#deterministicFallback, "", 0, 0, 0, 0) };
    };
    CapabilityReport.build(
      source,
      model,
      promptTokens,
      completionTokens,
      latencyMs,
      cost,
      quotaStatusFor(caller, defaultNationId(caller)),
      "",
    );
  };

  // The caller's default Nation id, or null when they belong to none.
  func defaultNationId(caller : Principal) : ?Sovereign.NationId {
    switch (defaultNation(caller)) {
      case (?n) { ?n.id };
      case null { null };
    };
  };

  // Clear the caller's own conversation turns.
  public shared ({ caller }) func clearMySidekickTurns() : async Engine.SidekickResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to clear your conversation." });
    };
    let ids = sidekickTurns.keys().toArray();
    for (id in ids.values()) {
      switch (sidekickTurns.get(id)) {
        case (?t) {
          if (Principal.equal(t.owner, caller)) { sidekickTurns.remove(id) };
        };
        case null {};
      };
    };
    #success({ message = "Your conversation was cleared." });
  };

  // ---------------------------------------------------------------------
  // Retry — re-run the caller's most recent message against the model
  // ---------------------------------------------------------------------

  // Retry the caller's most recent message. When the model was unavailable,
  // the person can retry the same message without retyping it. The retry
  // re-sends the last user turn through the same model-led path, so a
  // recovered provider produces a real model answer. Returns
  // #needsClarification when there is no prior message to retry.
  public shared ({ caller }) func retrySidekickMessage(
    nation : ?Sovereign.NationId,
  ) : async Engine.SidekickResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to retry." });
    };
    // Find the caller's most recent user turn to retry.
    let mine = sidekickTurns.values().toArray().filter(func(t) =
      Principal.equal(t.owner, caller) and (switch (t.speaker) { case (#user) { true }; case (#sidekick) { false } })
    );
    if (mine.size() == 0) {
      return #needsClarification({ message = "There is no message to retry. Tell me what you would like to do." });
    };
    let sorted = mine.sort(func(a, b) = Nat.compare(a.id, b.id));
    let last = sorted[sorted.size() - 1];
    await sendSidekickMessage(last.text, nation);
  };

  // ---------------------------------------------------------------------
  // Conversation resume — continue across sessions and devices
  // ---------------------------------------------------------------------

  // The resumable state of the caller's conversation: the most recent turns,
  // the interrupted workflow (if any) and the persisted summaries. Everything
  // is the caller's own data, so an unfinished conversation and its work
  // continue across sessions and devices.
  public query ({ caller }) func getMyConversationResume() : async Engine.ConversationResume {
    let mine = sidekickTurns.values().toArray().filter(func(t) =
      Principal.equal(t.owner, caller)
    );
    let sorted = mine.sort(func(a, b) = Nat.compare(a.id, b.id));
    let start = if (sorted.size() > recentTurnLimit) { Nat.sub(sorted.size(), recentTurnLimit) } else { 0 };
    let recentTurns = sorted.sliceToArray(start.toInt(), sorted.size().toInt());
    let (prompt, capability) : (?Text, ?Text) = switch (latestInterruptedWorkflow(caller)) {
      case (?(p, k)) { (?p, ?k) };
      case null { (null, null) };
    };
    let summaries = MemoryLib.summariesForOwner(memoryEntries.values().toArray(), caller).map(func(s) = s.summary);
    {
      recentTurns;
      interruptedWorkflowPrompt = prompt;
      interruptedWorkflowCapability = capability;
      summaries;
      hasResume = recentTurns.size() > 0 or prompt != null or summaries.size() > 0;
    };
  };

  // ---------------------------------------------------------------------
  // Connection status — the honest Settings view
  // ---------------------------------------------------------------------

  // The real connection status of the Sidekick's provider, for Settings: the
  // provider and model serving the Sidekick surface, whether it is active, the
  // last real error, the caller's usage and a stable session identifier. Never
  // carries a credential.
  public query ({ caller }) func getSidekickConnectionStatus() : async Engine.SidekickConnectionStatus {
    let assignment = Providers.ensureAssignment(intelligenceAssignments, #sidekick);
    let provider = assignment.provider;
    let model = assignment.model;
    let active = Providers.isActive(intelligenceProviderConfigs, provider);
    // The caller's most recent usage record, so the status reflects the real
    // last request.
    let mine = inferenceUsage.values().toArray().filter(func(r) =
      Principal.equal(r.owner, caller)
    );
    let latest : ?Engine.InferenceUsageRecord = if (mine.size() == 0) {
      null;
    } else {
      let sorted = mine.sort(func(a, b) = Nat.compare(a.id, b.id));
      ?sorted[sorted.size() - 1];
    };
    let (lastSource, lastReason, lastError) : (Engine.AnswerSource, Engine.FallbackReason, Text) = switch (latest) {
      case (?r) {
        let reason = switch (r.metering.source) {
          case (#inference) { #none };
          case (#deterministicFallback) { #providerError };
        };
        let err = switch (reason) {
          case (#none) { "" };
          case (_) { SidekickInference.unavailableMessage(reason) };
        };
        (r.metering.source, reason, err);
      };
      case null { (#deterministicFallback, #none, "") };
    };
    let state : Engine.SidekickConnectionState = if (intelligenceGatewayState.emergencyShutdown) {
      #shutdown;
    } else if (not active) {
      #notConfigured;
    } else {
      switch (lastSource) {
        case (#inference) { #connected };
        case (#deterministicFallback) { #error };
      };
    };
    let statusLabel = switch (state) {
      case (#connected) { Providers.providerLabel(provider) # " (" # model # ") is connected and answering." };
      case (#notConfigured) { Providers.providerLabel(provider) # " is not active. An administrator must configure it." };
      case (#error) { Providers.providerLabel(provider) # " did not answer the last request." };
      case (#shutdown) { "The administrator emergency shutdown is active." };
      case (#quotaReached) { "Your inference quota or the spending limit has been reached." };
    };
    let quota = quotaStatusFor(caller, defaultNationId(caller));
    {
      provider = Providers.providerLabel(provider);
      model;
      state;
      statusLabel;
      lastError;
      lastAnswerSource = lastSource;
      lastFallbackReason = lastReason;
      requestsUsed = quota.personRequestsUsed;
      tokensUsed = quota.personTokensUsed;
      requestsRemaining = quota.personRequestsRemaining;
      tokensRemaining = quota.personTokensRemaining;
      sessionId = caller.toText() # ":" # (switch (latest) { case (?r) { r.id.toText() }; case null { "0" } });
      generatedAt = Time.now();
    };
  };

  // ---------------------------------------------------------------------
  // General-purpose intelligence
  // ---------------------------------------------------------------------

  // A general-purpose chat request: the Sidekick is a general-purpose
  // intelligent companion, not a Nation-specific chatbot. It accepts any
  // topic — general knowledge, education, reasoning, brainstorming, personal
  // assistance and research — and returns the model answer with trusted visual
  // descriptors for maps, charts, tables, diagrams and images, and reports
  // whether a record query returned an empty result or was denied. Ordinary
  // questions are never restricted to Nation records.
  public shared ({ caller }) func chatGeneral(
    message : Text,
    nation : ?Sovereign.NationId,
  ) : async Intelligence.ChatAnswerResult {
    if (not isSidekickMember(caller)) {
      return #permissionDenied({ message = "Sign in to talk to the Sidekick." });
    };
    if (not Providers.hasAcknowledgedDisclosure(externalAiDisclosures, caller)) {
      return #needsClarification({ message = "Before I can send anything to an external AI provider, please acknowledge the external AI processing disclosure in Settings. Only the context you authorize is transmitted." });
    };
    let trimmed = message.trim(#predicate(func(c) = c == ' ' or c == '\t' or c == '\n'));
    if (trimmed.size() == 0) {
      return #needsClarification({ message = "Tell me what you would like to know." });
    };
    // Resolve the Nation the conversation is scoped to. A named Nation the
    // caller is not a member of is refused.
    let scopedNation : ?Sovereign.Nation = switch (nation) {
      case (?id) {
        switch (nations.get(id)) {
          case (?n) {
            if (not isSidekickNationMember(caller, id)) {
              return #permissionDenied({ message = Sidekick.refusalMessage("you are not a member of that Nation") });
            };
            ?n;
          };
          case null { return #needsClarification({ message = "I could not find that Nation." }) };
        };
      };
      case null { defaultNation(caller) };
    };
    let ctx = buildContext(caller, scopedNation);
    // The model is the only conversational responder. It receives the shared
    // capability registry as tool definitions and may read authorized records
    // through the read-only tools; a consequential capability is never run.
    let grounding : Engine.ConversationGrounding = buildGrounding(caller, trimmed, ctx);
    let toolSpecs = EngineLib.toolSpecs();
    let toolDefinitions = toolSpecs.map(func(s) : Transport.ToolDefinition {
      { name = s.name; description = s.description; parametersJson = s.parametersJson };
    });
    let executeTool = func(name : Text, argumentsJson : Text) : Text {
      switch (EngineLib.toolSpecFor(name)) {
        case (null) { "That capability is not available." };
        case (?spec) {
          if (not spec.readOnly) {
            "This capability changes state and needs the person's explicit confirmation before it can run. Nothing was done.";
          } else {
            readOnlyToolResult(ctx, name, argumentsJson);
          };
        };
      };
    };
    let quotaAllows = withinQuota(caller, nation);
    var modelTurn : ?SidekickInference.ModelTurn = null;
    if (quotaAllows) {
      try {
        modelTurn := ?(await* SidekickInference.resolveWithReason<system>(
          trimmed,
          grounding,
          intelligenceProviderConfigs,
          intelligenceAssignments,
          intelligenceGatewayState,
          inferenceUsage,
          inferenceQuotaSettings.settings,
          caller,
          switch (nation) { case (?id) { id }; case null { 0 } },
          toolDefinitions,
          executeTool,
          transform,
          sidekickUndripBlock(caller, trimmed),
        ));
      } catch (_) {
        modelTurn := null;
      };
    };
    switch (modelTurn) {
      case (?turn) { recordUsage(caller, nation, "chat", turn.metering) };
      case null {
        recordUsage(caller, nation, "chat", {
          source = #deterministicFallback;
          model = "";
          promptTokens = 0;
          completionTokens = 0;
          latencyMs = 0;
          estimatedCostMicros = 0;
        });
      };
    };
    switch (modelTurn) {
      case (?turn) {
        switch (turn.fallbackReason) {
          case (#none) {
            let assignment = Providers.ensureAssignment(intelligenceAssignments, #sidekick);
            #success({
              text = turn.reply;
              visuals = Sidekick.visualsFor(ctx, trimmed);
              recordQuery = Sidekick.recordQueryOutcome(ctx, trimmed);
              provider = assignment.provider;
              model = if (turn.metering.model.size() > 0) { turn.metering.model } else { assignment.model };
            });
          };
          case (reason) {
            #failure({ message = SidekickInference.unavailableMessage(reason) });
          };
        };
      };
      case null {
        #failure({ message = SidekickInference.unavailableMessage(#providerError) });
      };
    };
  };
};
