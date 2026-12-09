import AccessControl "mo:caffeineai-authorization/access-control";
import MixinAuthorization "mo:caffeineai-authorization/MixinAuthorization";
import MixinObjectStorage "mo:caffeineai-object-storage/Mixin";
import Expose "mo:caffeineai-oql/Expose";
import OQL "mo:caffeineai-oql";
import Entity "mo:caffeineai-oql/Entity";
import NatValue "mo:caffeineai-oql/NatValue";
import TextValue "mo:caffeineai-oql/TextValue";
import PrincipalValue "mo:caffeineai-oql/PrincipalValue";
import IntValue "mo:caffeineai-oql/IntValue";
import BoolValue "mo:caffeineai-oql/BoolValue";
import ApiDocMixin "mixins/api-doc";
import ResearchCreditsMixin "domains/researchCredits";
import TreasuryMixin "domains/treasury";
import TokenomicsMixin "domains/tokenomics";
import GovernanceMixin "domains/governance";
import StakingMixin "domains/staking";
import WaitlistMixin "domains/waitlist";
import VisitorApiMixin "mixins/visitor-api";
import DiscoveryApiMixin "mixins/discovery-api";
import SovereignApiMixin "mixins/sovereign-api";
import CensusApiMixin "mixins/census-api";
import RolesApiMixin "mixins/roles-api";
import ExecutionApiMixin "mixins/execution-api";
import ConstitutionApiMixin "mixins/constitution-api";
import DepartureApiMixin "mixins/departure-api";
import DissolutionApiMixin "mixins/dissolution-api";
import MatchingApiMixin "mixins/matching-api";
import ProjectsApiMixin "mixins/projects-api";
import ExpertiseApiMixin "mixins/expertise-api";
import MessagingApiMixin "mixins/messaging-api";
import SharingApiMixin "mixins/sharing-api";
import NationCollabApiMixin "mixins/nation-collab-api";
import ActionLogApiMixin "mixins/action-log-api";
import CapabilityApiMixin "mixins/capability-api";
import CapabilityEngineApiMixin "mixins/capability-engine-api";
import OnboardingApiMixin "mixins/onboarding-api";
import MemoryApiMixin "mixins/memory-api";
import ConnectionsApiMixin "mixins/connections-api";
import SidekickApiMixin "mixins/sidekick-api";
import InferenceUsageApiMixin "mixins/inference-usage-api";
import InferenceUsage "domains/inference-usage";
import Providers "domains/intelligence-providers";
import IntelligenceGatewayApiMixin "mixins/intelligence-gateway-api";
import DraftsApiMixin "mixins/drafts-api";
import LivingApiMixin "mixins/living-api";
import IntelligenceFrameworkApiMixin "mixins/intelligence-framework-api";
import UndripApiMixin "mixins/undrip-api";
import ExhibitionApiMixin "mixins/exhibition-api";
import VisualConceptsApiMixin "mixins/visual-concepts-api";
import KnowledgeApiMixin "mixins/knowledge-api";
import RealtimeProviderApiMixin "mixins/realtime-provider-api";
import NationSwitchApiMixin "mixins/nation-switch-api";
import RetentionConsentApiMixin "mixins/retention-consent-api";
import VoiceTurnApiMixin "mixins/voice-turn-api";
import BuildIdentityApiMixin "mixins/build-identity-api";
import KinApiMixin "mixins/kin-api";
import ProductivityApiMixin "mixins/productivity-api";
import PeopleApiMixin "mixins/people-api";
import InvitationsApiMixin "mixins/invitations-api";
import InvitationTypes "types/invitations";
import People "domains/people";
import KinTypes "types/kin";
import Productivity "types/productivity";
import Timer "mo:core/Timer";
import Common "types/common";
import Discovery "types/discovery";
import Sovereign "types/sovereign";
import Collective "types/collective";
import Engine "types/engine";
import Living "types/living";
import Intelligence "types/intelligence";
import Knowledge "types/knowledge";
import SovereignIntelligence "types/sovereign-intelligence";
import ConstitutionLib "domains/constitution";
import MemoryLib "domains/memory";
import Map "mo:core/Map";
import Set "mo:core/Set";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import Nat "mo:core/Nat";
import List "mo:core/List";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import VisitorConversationLib "lib/visitor";
import Text "mo:core/Text";
import ConversationTypes "types/conversation";
import LanguageTypes "types/languages";
import LanguagesApiMixin "mixins/languages-api";

actor {
  let accessControlState : AccessControl.AccessControlState;

  // Additive to AccessControl's #admin/#user/#guest roles: tracks which
  // registered members also hold reviewer privileges (contribution
  // approval/rejection). Admin status still comes from accessControlState.
  let reviewers : Set.Set<Principal>;

  // SOVEREIGN Research Credits (SRC) ledger — separate from the proposed
  // token and from treasury funds.
  let srcBalances : Map.Map<Principal, Common.SrcBalance>;
  let srcTransactions : Map.Map<Common.SrcTransactionId, Common.SrcTransaction>;

  // Verified research contributions awaiting / having received review.
  let contributions : Map.Map<Common.ContributionId, Common.Contribution>;

  // Research assignments commissioned or prioritized with SRC.
  let assignments : Map.Map<Common.AssignmentId, Common.Assignment>;

  // Transparent treasury ledger of real operating funds.
  let treasuryTransactions : Map.Map<Common.TreasuryTransactionId, Common.TreasuryTransaction>;

  // Proposed SOVEREIGN token design — not an issued or available token.
  let tokenomicsConfigState : { var config : Common.TokenomicsConfig };

  // Proposed four-month halving emission schedule design.
  let emissionScheduleState : { var config : Common.EmissionScheduleConfig };

  // DAO governance: proposals, one-vote-per-member-per-proposal records
  // (nested by proposal then voter), and vote delegation.
  let proposals : Map.Map<Common.ProposalId, Common.Proposal>;
  let votes : Map.Map<Common.ProposalId, Map.Map<Principal, Common.Vote>>;
  let delegations : Map.Map<Principal, Common.VoteDelegation>;

  // Voluntary, non-custodial staking / governance-maturity records.
  let stakingRecords : Map.Map<Common.StakingId, Common.StakingRecord>;

  // SOVEREIGN early access waitlist submissions.
  let waitlistEntries : Map.Map<Common.WaitlistEntryId, Common.WaitlistEntry>;

  // Visitor participation experience — additive demonstration layer.
  let challengeImpressions : Map.Map<Nat, Common.ChallengeImpression>;
  let challengeStarts : Map.Map<Nat, Common.ChallengeStart>;
  let challengeResponses : Map.Map<Nat, Common.ChallengeResponse>;
  let publicComments : Map.Map<Nat, Common.PublicComment>;
  let commentReports : Map.Map<Nat, Common.CommentReport>;
  let weeklyChallengeState : { var challenge : ?Common.WeeklyChallenge };

  // Lead-capture pathways: Free Early Access, Founding Organization and
  // Strategic Funding Partner. Private contact data — admin-only reads.
  let leads : Map.Map<Common.LeadId, Common.Lead>;

  // Discovery — Collective Intelligence & Collaboration Network. Additive
  // to every domain above; community-level isolation is enforced against
  // each record's `community` field.
  let communityProfiles : Map.Map<Common.CommunityId, Discovery.CommunityProfile>;
  let discoverySubmissions : Map.Map<Discovery.SubmissionId, Discovery.DiscoverySubmission>;
  let pipelineItems : Map.Map<Discovery.PipelineItemId, Discovery.PipelineItem>;
  let pipelineInteractions : Map.Map<Discovery.PipelineItemId, [Discovery.PipelineInteraction]>;
  let collaborationProfiles : Map.Map<Discovery.CollaborationProfileId, Discovery.CollaborationProfile>;
  let introductionRequests : Map.Map<Discovery.IntroductionRequestId, Discovery.IntroductionRequest>;
  let networkActivity : Map.Map<Discovery.ActivityEntryId, Discovery.NetworkActivityEntry>;

  // SOVEREIGN OS — Nation workspaces. Additive to every domain above; the
  // data contract lives in types/sovereign.mo and the stable fields are
  // introduced by migrations/20261117_120000.mo. Nation-scoped isolation is
  // enforced against each record's `nation` field.
  let nations : Map.Map<Sovereign.NationId, Sovereign.Nation>;
  let workspaces : Map.Map<Sovereign.WorkspaceId, Sovereign.Workspace>;
  let workspaceApps : Map.Map<Sovereign.WorkspaceAppId, Sovereign.WorkspaceApp>;
  let nationProposals : Map.Map<Sovereign.NationProposalId, Sovereign.NationProposal>;
  let discussionThreads : Map.Map<Sovereign.DiscussionThreadId, Sovereign.DiscussionThread>;
  let discussionPosts : Map.Map<Sovereign.DiscussionPostId, Sovereign.DiscussionPost>;
  let nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>;
  let nationDocuments : Map.Map<Sovereign.NationDocumentId, Sovereign.NationDocument>;
  let calendarEvents : Map.Map<Sovereign.CalendarEventId, Sovereign.CalendarEvent>;
  let nationTreasuryTransactions : Map.Map<Sovereign.NationTreasuryTransactionId, Sovereign.NationTreasuryTransaction>;
  let privacySettings : Map.Map<Sovereign.NationId, Sovereign.PrivacySettings>;
  let networkNationProfiles : Map.Map<Sovereign.NationId, Sovereign.NetworkNationProfile>;
  let nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>;
  let nationThemes : Map.Map<Sovereign.NationId, Sovereign.NationTheme>;
  let nationMembershipVoting : Map.Map<Sovereign.NationId, Sovereign.MembershipVotingConfig>;

  // Nation Files — the shared document storage layer. Each Nation has its
  // own independent file namespace; folders and files are scoped to exactly
  // one Nation and are private by default. File bytes live off-chain and are
  // referenced by an `ExternalBlob`; both metadata and content reference are
  // access-controlled on the backend. Introduced by
  // migrations/20261117_200000.mo.
  let nationFolders : Map.Map<Sovereign.NationFolderId, Sovereign.NationFolder>;
  let nationFiles : Map.Map<Sovereign.NationFileId, Sovereign.NationFile>;
  let fileAttachments : Map.Map<Sovereign.FileAttachmentId, Sovereign.FileAttachment>;

  // The caller's persisted active Nation selection, so a Nation switch
  // survives a reload and scopes what the companion can read and do. A caller
  // with no selection resolves to a personal scope (0), never the sample
  // Nation. Introduced by migrations/20261203_180000.mo.
  let activeNations : Map.Map<Principal, Sovereign.NationId>;

  // Personal identity is independent of platform role and Nation membership.
  // The map is initialized in the pending migration and keyed by its owner.
  let personalProfiles : Map.Map<Principal, Common.PersonalProfile>;

  // DAO Constitution & Governance — additive to the Nation workspace layer
  // above. A Nation's constitution is a versioned governance policy; roles,
  // decisions, execution, appeals and the Participation Census are all
  // Nation-scoped and private by default. Introduced by
  // migrations/20261118_120000.mo.
  let foundingSetups : Map.Map<Sovereign.NationId, Sovereign.FoundingSetup>;
  let foundingAppointments : Map.Map<Nat, Sovereign.FoundingAppointment>;
  let constitutions : Map.Map<Sovereign.ConstitutionId, Sovereign.Constitution>;
  let amendments : Map.Map<Sovereign.AmendmentId, Sovereign.Amendment>;
  let governanceRoles : Map.Map<Sovereign.GovernanceRoleId, Sovereign.GovernanceRole>;
  let roleAssignments : Map.Map<Sovereign.RoleAssignmentId, Sovereign.RoleAssignment>;
  let roleDelegations : Map.Map<Sovereign.RoleDelegationId, Sovereign.RoleDelegation>;
  let governanceProposals : Map.Map<Sovereign.GovernanceProposalId, Sovereign.GovernanceProposal>;
  let governanceVotes : Map.Map<Nat, Sovereign.GovernanceVote>;
  let executionRequests : Map.Map<Sovereign.ExecutionRequestId, Sovereign.ExecutionRequest>;
  let executionAudit : Map.Map<Nat, Sovereign.ExecutionAuditEntry>;
  let appeals : Map.Map<Sovereign.AppealId, Sovereign.Appeal>;
  let censusEntries : Map.Map<Sovereign.CensusEntryId, Sovereign.CensusEntry>;

  // Constitutional enforcement — membership onboarding, per-member admission,
  // one recorded vote per member per decision, and the append-only per-Nation
  // governance history. Introduced by migrations/20261124_120000.mo.
  let joinRequests : Map.Map<Sovereign.JoinRequestId, Sovereign.JoinRequest>;
  let membershipInvitations : Map.Map<Sovereign.MembershipInvitationId, Sovereign.MembershipInvitation>;
  let memberAdmissions : Map.Map<Sovereign.MemberAdmissionId, Sovereign.MemberAdmission>;
  let recordedVotes : Map.Map<Sovereign.RecordedVoteId, Sovereign.RecordedVote>;
  let governanceHistory : Map.Map<Sovereign.GovernanceHistoryId, Sovereign.GovernanceHistoryEntry>;

  // DAO lifecycle & constitutional continuity — backend-enforced lifecycle
  // states, authority positions separated from their holders, succession and
  // recovery plans, constitution versions, amendment proposals, member
  // departures, emergency suspensions and dissolution workflows. Introduced
  // by migrations/20261124_180000.mo.
  let nationLifecycles : Map.Map<Sovereign.NationId, Sovereign.NationLifecycle>;
  let authorityPositions : Map.Map<Sovereign.AuthorityPositionId, Sovereign.AuthorityPosition>;
  let authorityTermEvents : Map.Map<Sovereign.AuthorityTermEventId, Sovereign.AuthorityTermEvent>;
  let successionPlans : Map.Map<Sovereign.NationId, Sovereign.SuccessionRecoveryPlan>;
  let constitutionVersions : Map.Map<Sovereign.ConstitutionVersionId, Sovereign.ConstitutionVersion>;
  let amendmentProposals : Map.Map<Sovereign.AmendmentProposalId, Sovereign.AmendmentProposal>;
  let memberDepartures : Map.Map<Sovereign.MemberDepartureId, Sovereign.MemberDeparture>;
  let emergencySuspensions : Map.Map<Sovereign.EmergencySuspensionId, Sovereign.EmergencySuspension>;
  let dissolutions : Map.Map<Sovereign.DissolutionId, Sovereign.Dissolution>;

  // Collective intelligence & collaboration — permission-aware expertise,
  // relationships, projects, messaging, secure sharing, cross-Nation
  // collaboration requests, an action log and a capability registry. Additive
  // to every domain above; Nation-scoped and private by default. Introduced by
  // migrations/20261128_120000.mo.
  let expertiseEntries : Map.Map<Collective.ExpertiseEntryId, Collective.ExpertiseEntry>;
  let expertiseCorrections : Map.Map<Collective.ExpertiseCorrectionId, Collective.ExpertiseCorrection>;
  let memberAvailabilities : Map.Map<Collective.MemberAvailabilityId, Collective.MemberAvailability>;
  let memberAffiliations : Map.Map<Collective.MemberAffiliationId, Collective.MemberAffiliation>;
  let relationships : Map.Map<Collective.RelationshipId, Collective.Relationship>;
  let projects : Map.Map<Collective.ProjectId, Collective.Project>;
  let tasks : Map.Map<Collective.TaskId, Collective.Task>;
  let projectHistory : Map.Map<Collective.ProjectHistoryId, Collective.ProjectHistory>;
  let conversations : Map.Map<Collective.ConversationId, Collective.Conversation>;
  let messages : Map.Map<Collective.MessageId, Collective.Message>;
  let shareRecords : Map.Map<Collective.ShareRecordId, Collective.ShareRecord>;
  let publishedExpertise : Map.Map<Collective.PublishedExpertiseId, Collective.PublishedExpertise>;
  let collaborationRequests : Map.Map<Collective.CollaborationRequestId, Collective.CollaborationRequest>;
  let actionLog : Map.Map<Collective.ActionLogId, Collective.ActionLogEntry>;
  let capabilityRegistry : Map.Map<Collective.CapabilityRegistryId, Collective.CapabilityRegistryEntry>;

  // Phase 2 capability engine — capability descriptors, invocations, workflow
  // plans, onboarding sessions and answers, persistent memory, external
  // connections and Sidekick conversation turns. Additive to every domain
  // above; the data contract lives in types/engine.mo and the stable fields
  // are introduced by migrations/20261128_180000.mo.
  let capabilityDescriptors : Map.Map<Text, Engine.CapabilityDescriptor>;
  let capabilityInvocations : Map.Map<Engine.CapabilityInvocationId, Engine.CapabilityInvocation>;
  let workflowPlans : Map.Map<Engine.WorkflowPlanId, Engine.WorkflowPlan>;
  let onboardingSessions : Map.Map<Engine.OnboardingSessionId, Engine.OnboardingSession>;
  let onboardingAnswers : Map.Map<Engine.OnboardingAnswerId, Engine.OnboardingAnswer>;
  let memoryEntries : Map.Map<Engine.MemoryEntryId, Engine.MemoryEntry>;
  let externalConnections : Map.Map<Engine.ExternalConnectionId, Engine.ExternalConnection>;
  let sidekickTurns : Map.Map<Engine.SidekickTurnId, Engine.ConversationTurn>;

  // Living Intelligence Engine — inference usage metering and quota settings.
  // Additive to every domain above; introduced by the newest migration.
  let inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>;
  let inferenceQuotaSettings : { var settings : Engine.InferenceQuotaSettings };

  // Conversation grounding bounds — the fixed recent-turn window carried into
  // an inference request and the fixed per-caller turn retention limit. Stable
  // so the values survive upgrades; initial values come from the migration.
  let recentTurnLimit : Engine.RecentTurnLimit;
  let turnRetentionLimit : Nat;

  // Phase 3 Living Sidekick state — captures (photos, documents, field
  // observations), findings (AI suggestions kept distinct from verified
  // labels) and shared per-owner workflow state. Additive to every domain
  // above; the data contract lives in types/living.mo and the stable fields
  // are introduced by migrations/20261128_210000.mo.
  let captures : Map.Map<Living.CaptureId, Living.Capture>;
  let findings : Map.Map<Living.FindingId, Living.Finding>;
  let workflowStates : Map.Map<Living.WorkflowStateId, Living.WorkflowState>;

  // Sign-in to launcher to founding council — launch flow repair. Records
  // which principals have registered so the launcher accepts them. Additive
  // to every domain above; introduced by migrations/20261128_220000.mo.
  let launchRegistrations : Map.Map<Principal, Sovereign.LaunchRegistration>;

  // Invitation links — founding seats and general membership. Additive to
  // every domain above; introduced by migrations/20261128_230000.mo.
  // Single-use founding invitation links keyed by link id, and one reusable
  // general membership link per Nation keyed by Nation id.
  let foundingInvitationLinks : Map.Map<Nat, Sovereign.FoundingInvitationLink>;
  let generalInvitationLinks : Map.Map<Nat, Sovereign.GeneralInvitationLink>;

  // Administrator Intelligence Gateway — provider-independent intelligence
  // configuration, write-only credentials, per-surface assignment, metering
  // and the synchronized draft / conversational profile records. Additive to
  // every domain above; introduced by migrations/20261130_120000.mo.
  let intelligenceProviderConfigs : Map.Map<Text, Intelligence.ProviderConfig>;
  let intelligenceAssignments : Map.Map<Text, Intelligence.SurfaceAssignmentState>;
  let intelligenceGatewayState : Intelligence.IntelligenceGatewayState;
  let intelligenceVoiceMetering : Map.Map<Principal, Intelligence.VoiceMeteringState>;
  let intelligenceVoiceSessions : Map.Map<Text, Intelligence.VoiceSessionRecord>;
  // Server-minted realtime sessions, keyed by provider session id. Introduced
  // by migrations/20261202_120000.mo.
  let intelligenceRealtimeSessions : Map.Map<Text, Intelligence.VoiceSessionRecord>;
  let intelligenceRealtimeSelection : Intelligence.RealtimeVoiceSelectionState;
  let externalAiDisclosures : Map.Map<Principal, Intelligence.ExternalAiDisclosureState>;
  let drafts : Map.Map<Intelligence.DraftId, Intelligence.Draft>;
  let profileFacts : Map.Map<Intelligence.ProfileFactId, Intelligence.ProfileFact>;

  // Living Intelligence, Discovery & Exhibition — administrator-bound UNDRIP
  // knowledge framework, exhibition sessions and consent-based visitor
  // profiles, the universal intelligence framework, and the restricted
  // visitor capability boundary. Additive to every domain above; the data
  // contract lives in types/sovereign-intelligence.mo and the stable fields
  // are introduced by migrations/20261202_180000.mo.
  let undripFrameworks : Map.Map<Principal, SovereignIntelligence.UndripFramework>;
  let exhibitionSessions : Map.Map<SovereignIntelligence.ExhibitionSessionId, SovereignIntelligence.ExhibitionSession>;
  let visitorTransitions : Map.Map<SovereignIntelligence.VisitorTransitionId, SovereignIntelligence.VisitorTransition>;
  let visitorProfiles : Map.Map<SovereignIntelligence.VisitorProfileId, SovereignIntelligence.VisitorProfile>;
  let identityPrinciples : Map.Map<Principal, SovereignIntelligence.IdentityPrinciples>;
  let organizationFrameworks : Map.Map<SovereignIntelligence.OrganizationFrameworkId, SovereignIntelligence.OrganizationFramework>;
  let discoveryObservations : Map.Map<SovereignIntelligence.DiscoveryObservationId, SovereignIntelligence.DiscoveryObservation>;
  let reflections : Map.Map<SovereignIntelligence.ReflectionId, SovereignIntelligence.Reflection>;
  let visitorCapabilityBoundaries : Map.Map<Principal, SovereignIntelligence.VisitorCapabilityBoundary>;

  // Knowledge in Packets (KIP) — consent-based transcript persistence and the
  // provider-independent knowledge packets extracted from authorized
  // conversations. Every record is owner-scoped; a transcript is only stored
  // after the owner consents, and every packet carries its epistemic label and
  // a source reference to the originating conversation. The data contract
  // lives in types/knowledge.mo and the stable fields are introduced by
  // migrations/20261202_220000.mo.
  let transcripts : Map.Map<Knowledge.TranscriptId, Knowledge.Transcript>;
  let knowledgePackets : Map.Map<Knowledge.KnowledgePacketId, Knowledge.KnowledgePacket>;
  let knowledgeConsent : Map.Map<Principal, Knowledge.KnowledgeConsent>;
  // Owner-controlled privacy per Living Profile fact id; absent = private.
  // Introduced by migrations/20261203_230000.mo.
  let profileFactPrivacy : Map.Map<Engine.MemoryEntryId, Common.KnowledgePrivacy>;

  // Idempotent voice-turn persistence — the turn keys already persisted per
  // caller, so a repeated write for the same voice turn is a no-op.
  // Introduced by migrations/20261203_120000.mo.
  let voiceTurnKeys : Map.Map<Principal, Map.Map<Text, Knowledge.VoiceTurnKey>>;

  // Kin — per-identity Companion settings, and personal productivity: notes,
  // tasks, scheduled items, recurring objectives with check-ins, quiet hours,
  // the activity record and per-caller client request ids for duplicate
  // prevention. Every record is private to its owner and independent of
  // Nation membership. verifiedEmails holds the signed II verified_email
  // captured at sign-in. Introduced by migrations/20261203_200000.mo.
  let kinSettings : Map.Map<Principal, KinTypes.KinSettings>;
  let notes : Map.Map<Productivity.NoteId, Productivity.Note>;
  let personalTasks : Map.Map<Productivity.PersonalTaskId, Productivity.PersonalTask>;
  let scheduledItems : Map.Map<Productivity.ScheduledItemId, Productivity.ScheduledItem>;
  let recurringObjectives : Map.Map<Productivity.ObjectiveId, Productivity.RecurringObjective>;
  let objectiveCheckIns : Map.Map<Productivity.CheckInId, Productivity.ObjectiveCheckIn>;
  let quietHours : Map.Map<Principal, Productivity.QuietHours>;
  let productivityActivity : Map.Map<Productivity.ActivityId, Productivity.ActivityEntry>;
  let productivityRequestKeys : Map.Map<Principal, Map.Map<Text, Productivity.ProductivityRef>>;
  let verifiedEmails : Map.Map<Principal, Text>;
  let productivityCounters : Productivity.ProductivityCounters;

  // Per-identity IANA time zones, the recurring per-person usage window and
  // the public-form email sending limiter. Introduced by
  // migrations/20261203_220000.mo.
  let userTimeZones : Map.Map<Principal, Productivity.TimeZoneSetting>;
  let inferenceUsageWindow : { var settings : Engine.UsageWindowSettings };
  let publicFormLimiter : Common.PublicFormLimiter;

  // Unsigned visitor conversation caps and live sessions, and the realtime
  // exchange turn ids persisted per caller for dedupe. Introduced by
  // migrations/20261204_120000.mo.
  let visitorConversation : VisitorConversationLib.VisitorConversationState;
  let realtimeExchangeTurnIds : Map.Map<Principal, Map.Map<Text, Int>>;

  // Logical conversation identity: the per-owner conversation index, rolling
  // summaries built only from saved turns, and the conversation id counter.
  // Introduced by migrations/20261205_120000.mo.
  let sidekickConversations : ConversationTypes.ConversationIndex;
  let sidekickConversationSummaries : ConversationTypes.ConversationSummaries;
  let sidekickConversationState : ConversationTypes.ConversationState;

  // Unified intelligence: the independent relationship-memory switch,
  // replaced Living Profile facts (absent = active), and the private People
  // records, Kin suggestions and invitation associations of each owner.
  // Introduced by migrations/20261206_120000.mo.
  let relationshipMemoryConsent : ConversationTypes.RelationshipMemoryConsent;
  let livingProfileFactStatus : Map.Map<Engine.MemoryEntryId, Common.ProfileFactStatus>;
  let people : People.PeopleStore;
  let peopleSuggestions : People.PeopleSuggestionStore;
  let peopleInvitationLinks : People.InvitationLinkStore;
  let peopleState : People.PeopleState;

  // Visual Intelligence: image generation settings, saved Future Concept
  // images, pending generated concept images awaiting object storage and
  // per-caller image usage. Introduced by migrations/20261207_180000.mo.
  let imageGenerationState : { var settings : Intelligence.ImageGenerationSettings };
  let futureConceptImages : Map.Map<Text, Intelligence.FutureConceptImage>;
  let pendingConceptImages : Map.Map<Text, Intelligence.GeneratedImage>;
  let imageUsage : Map.Map<Principal, Intelligence.ImageUsageState>;

  // Frictionless invitations (introduction, workspace collaborator, referral
  // conversions) and the administrator's pre-Exhibition conversation id.
  // Introduced by migrations/20261208_120000.mo.
  let invitationStore : InvitationTypes.InvitationStore;
  let exhibitionReturnConversations : Map.Map<Principal, ConversationTypes.SidekickConversationId>;

  // Living Languages entries, limits and saved vocabulary, and consequential
  // Kin actions awaiting owner approval. Introduced by
  // migrations/20261210_120000.mo.
  let languageStore : LanguageTypes.LanguageStore;
  let kinPendingStore : Common.KinPendingStore;

  // Companion answers use the administrator-configured provider and model for
  // the Sidekick surface, and every answer carries a typed fallback reason.
  // The Sidekick mixin reads the provider configuration, the per-surface
  // assignment, the emergency shutdown flag and the usage ledger to resolve
  // the active provider and name the real fallback cause. These are the same
  // stable fields the intelligence gateway owns; no new state is introduced.

  // Shared id counters, wrapped in a record so a future mixin's mutations
  // propagate back to this actor's stable state.
  let counters : {
    var nextSrcTransactionId : Nat;
    var nextContributionId : Nat;
    var nextAssignmentId : Nat;
    var nextTreasuryTransactionId : Nat;
    var nextProposalId : Nat;
    var nextStakingId : Nat;
    var nextWaitlistEntryId : Nat;
    var nextChallengeImpressionId : Nat;
    var nextChallengeStartId : Nat;
    var nextChallengeResponseId : Nat;
    var nextCommentId : Nat;
    var nextCommentReportId : Nat;
    var nextLeadId : Nat;
    var nextCommunityId : Nat;
    var nextSubmissionId : Nat;
    var nextPipelineItemId : Nat;
    var nextPipelineInteractionId : Nat;
    var nextCollaborationProfileId : Nat;
    var nextIntroductionRequestId : Nat;
    var nextActivityEntryId : Nat;
    var nextNationId : Nat;
    var nextWorkspaceId : Nat;
    var nextWorkspaceAppId : Nat;
    var nextNationProposalId : Nat;
    var nextDiscussionThreadId : Nat;
    var nextDiscussionPostId : Nat;
    var nextNationMemberId : Nat;
    var nextNationDocumentId : Nat;
    var nextCalendarEventId : Nat;
    var nextNationTreasuryTransactionId : Nat;
    var nextNationFolderId : Nat;
    var nextNationFileId : Nat;
    var nextFileAttachmentId : Nat;
    var nextConstitutionId : Nat;
    var nextAmendmentId : Nat;
    var nextGovernanceRoleId : Nat;
    var nextRoleAssignmentId : Nat;
    var nextRoleDelegationId : Nat;
    var nextGovernanceProposalId : Nat;
    var nextExecutionRequestId : Nat;
    var nextExecutionAuditId : Nat;
    var nextAppealId : Nat;
    var nextCensusEntryId : Nat;
    var nextFoundingAppointmentId : Nat;
    var nextJoinRequestId : Nat;
    var nextMembershipInvitationId : Nat;
    var nextMemberAdmissionId : Nat;
    var nextRecordedVoteId : Nat;
    var nextGovernanceHistoryId : Nat;
    var nextAuthorityPositionId : Nat;
    var nextAuthorityTermEventId : Nat;
    var nextConstitutionVersionId : Nat;
    var nextAmendmentProposalId : Nat;
    var nextMemberDepartureId : Nat;
    var nextEmergencySuspensionId : Nat;
    var nextDissolutionId : Nat;
    var nextExpertiseEntryId : Nat;
    var nextExpertiseCorrectionId : Nat;
    var nextMemberAvailabilityId : Nat;
    var nextMemberAffiliationId : Nat;
    var nextRelationshipId : Nat;
    var nextProjectId : Nat;
    var nextTaskId : Nat;
    var nextProjectHistoryId : Nat;
    var nextConversationId : Nat;
    var nextMessageId : Nat;
    var nextShareRecordId : Nat;
    var nextPublishedExpertiseId : Nat;
    var nextCollaborationRequestId : Nat;
    var nextActionLogId : Nat;
    var nextCapabilityRegistryId : Nat;
    var nextCapabilityInvocationId : Nat;
    var nextWorkflowPlanId : Nat;
    var nextOnboardingSessionId : Nat;
    var nextOnboardingAnswerId : Nat;
    var nextMemoryEntryId : Nat;
    var nextExternalConnectionId : Nat;
    var nextSidekickTurnId : Nat;
    var nextCaptureId : Nat;
    var nextFindingId : Nat;
    var nextWorkflowStateId : Nat;
    var nextFoundingInvitationLinkId : Nat;
    var nextInferenceUsageId : Nat;
    var nextDraftId : Nat;
    var nextProfileFactId : Nat;
    var nextOrganizationFrameworkId : Nat;
    var nextDiscoveryObservationId : Nat;
    var nextReflectionId : Nat;
    var nextExhibitionSessionId : Nat;
    var nextVisitorTransitionId : Nat;
    var nextVisitorProfileId : Nat;
    var nextTranscriptId : Nat;
    var nextTranscriptMessageId : Nat;
    var nextKnowledgePacketId : Nat;
    var nextVoiceTurnKeyId : Nat;
    var nextActiveNationId : Nat;
  };

  // Platform role registration remains inside the authorization mixin. Its
  // verified sign-in callback also creates the caller's personal profile; the
  // owner and role are the same authenticated principal, not a Nation ID.
  include MixinAuthorization(
    accessControlState,
    ?(func(caller : Principal, attrs : { name : ?Text; email : ?Text; sso : ?Text }) {
      switch (attrs.email) {
        case (?email) { verifiedEmails.add(caller, email) };
        case null {};
      };
      if (not personalProfiles.containsKey(caller)) {
        personalProfiles.add(caller, { principal = caller; createdAt = Time.now() });
      };
    }),
  );
  include MixinObjectStorage();

  // The HTTP outcall transform callback for the Anthropic provider path. It
  // is a shared query actor member, passed into the intelligence gateway
  // mixin and the transport.
  public query func transform(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    OutCall.transform(input);
  };

  include VisualConceptsApiMixin(
    accessControlState,
    intelligenceProviderConfigs,
    intelligenceGatewayState,
    externalAiDisclosures,
    exhibitionSessions,
    visitorTransitions,
    inferenceUsage,
    inferenceQuotaSettings,
    inferenceUsageWindow,
    counters,
    imageGenerationState,
    futureConceptImages,
    pendingConceptImages,
    imageUsage,
    transform,
    invitationStore,
  );

  include ResearchCreditsMixin(accessControlState, reviewers, srcBalances, srcTransactions, contributions, assignments, counters);
  include TreasuryMixin(accessControlState, treasuryTransactions, counters);
  include TokenomicsMixin(accessControlState, tokenomicsConfigState, emissionScheduleState);
  include GovernanceMixin(accessControlState, proposals, votes, delegations, counters);
  include StakingMixin(stakingRecords, counters, accessControlState);
  include WaitlistMixin(waitlistEntries, counters, publicFormLimiter, accessControlState);
  include VisitorApiMixin(
    accessControlState,
    challengeImpressions,
    challengeStarts,
    challengeResponses,
    publicComments,
    commentReports,
    weeklyChallengeState,
    leads,
    counters,
    publicFormLimiter,
  );
  include DiscoveryApiMixin(
    accessControlState,
    communityProfiles,
    discoverySubmissions,
    pipelineItems,
    pipelineInteractions,
    collaborationProfiles,
    introductionRequests,
    networkActivity,
    proposals,
    counters,
    memoryEntries,
    profileFactPrivacy,
  );
  include SovereignApiMixin(
    accessControlState,
    nations,
    workspaces,
    workspaceApps,
    nationProposals,
    discussionThreads,
    discussionPosts,
    nationMembers,
    nationDocuments,
    calendarEvents,
    nationTreasuryTransactions,
    privacySettings,
    networkNationProfiles,
    nationOwners,
    nationThemes,
    nationMembershipVoting,
    nationFolders,
    nationFiles,
    fileAttachments,
    memberAdmissions,
    recordedVotes,
    censusEntries,
    foundingSetups,
    foundingAppointments,
    constitutions,
    nationLifecycles,
    launchRegistrations,
    personalProfiles,
    activeNations,
    counters,
    memberDepartures,
    authorityTermEvents,
    authorityPositions,
  );
  include CensusApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    censusEntries,
    counters,
  );
  include RolesApiMixin(
    accessControlState,
    nations,
    governanceRoles,
    roleAssignments,
    roleDelegations,
    censusEntries,
    nationOwners,
    nationMembers,
    joinRequests,
    membershipInvitations,
    generalInvitationLinks,
    memberAdmissions,
    governanceHistory,
    constitutions,
    counters,
  );
  include ExecutionApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    constitutions,
    governanceProposals,
    governanceVotes,
    executionRequests,
    executionAudit,
    appeals,
    censusEntries,
    memberAdmissions,
    recordedVotes,
    governanceHistory,
    counters,
  );
  include ConstitutionApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    foundingSetups,
    foundingAppointments,
    constitutions,
    amendments,
    governanceHistory,
    nationLifecycles,
    authorityPositions,
    authorityTermEvents,
    successionPlans,
    constitutionVersions,
    amendmentProposals,
    foundingInvitationLinks,
    memberAdmissions,
    counters,
    memberDepartures,
  );

  // One-time founder admission backfill. Idempotent: founders who already
  // hold an admission record are skipped, so running on every upgrade is
  // safe and needs no stored flag.
  system func postupgrade() {
    ignore constitutionBackfillFounderAdmissions();
  };

  // DAO lifecycle & constitutional continuity — member departure and
  // emergency governance. Additive to the constitution and enforcement
  // layers above; every record is Nation-scoped and private by default.
  include DepartureApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    governanceRoles,
    roleAssignments,
    roleDelegations,
    memberAdmissions,
    censusEntries,
    recordedVotes,
    governanceHistory,
    nationLifecycles,
    memberDepartures,
    emergencySuspensions,
    counters,
  );
  include DissolutionApiMixin(
    nations,
    nationOwners,
    nationMembers,
    nationLifecycles,
    foundingSetups,
    foundingAppointments,
    constitutions,
    dissolutions,
    governanceHistory,
    memberAdmissions,
    censusEntries,
    counters,
    memberDepartures,
    authorityTermEvents,
    authorityPositions,
  );

  // SOVEREIGN OS — permission-aware matching. Additive to the collective
  // intelligence layer above; reads the Nation, member, expertise, project
  // and task state and returns only what the caller may see.
  include MatchingApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    networkNationProfiles,
    expertiseEntries,
    expertiseCorrections,
    memberAvailabilities,
    memberAffiliations,
    projects,
    tasks,
    publishedExpertise,
    counters,
  );

  // Collective intelligence — projects and tasks. Additive to every domain
  // above; Nation-scoped and private by default. A member sees only the
  // projects they belong to and the tasks they are assigned.
  include ProjectsApiMixin(
    accessControlState,
    nationMembers,
    nationOwners,
    projects,
    tasks,
    projectHistory,
    counters,
  );

  // Collective intelligence — expertise & relationship network. Additive to
  // every domain above; Nation-scoped and private by default. A member edits
  // only their own profile records; a Verified entry requires an
  // authority-confirmed credential reference and an AI-suggested entry is
  // advisory only.
  include ExpertiseApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    expertiseEntries,
    expertiseCorrections,
    memberAvailabilities,
    memberAffiliations,
    relationships,
    counters,
  );

  // Collective intelligence — messaging. Direct and group conversations
  // between members of the same Nation, readable only by their participants.
  include MessagingApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    conversations,
    messages,
    counters,
  );

  // Collective intelligence — secure sharing. Every share re-checks the
  // recipient's identity, membership, authority and resource permission before
  // it is recorded, and every share, permission check and revocation is
  // appended to the action log.
  include SharingApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    nationFiles,
    nationDocuments,
    projects,
    shareRecords,
    actionLog,
    counters,
  );

  // Collective intelligence — opt-in Nation-to-Nation collaboration. A Nation
  // appears in cross-Nation discovery only after an authorized administrator
  // opts it in, and a collaboration request shares nothing until an authorized
  // member of each Nation approves it.
  include NationCollabApiMixin(
    accessControlState,
    nations,
    networkNationProfiles,
    nationOwners,
    publishedExpertise,
    collaborationRequests,
    actionLog,
    counters,
  );

  // Collective intelligence — append-only action log. Nation-scoped and
  // readable only by a member of that Nation; entries are never updated or
  // deleted.
  include ActionLogApiMixin(
    accessControlState,
    actionLog,
    nationMembers,
    nationOwners,
    counters,
  );

  // SOVEREIGN OS — capability registry. A stored entry per existing
  // application, readable by any signed-in member.
  include CapabilityApiMixin(
    accessControlState,
    capabilityRegistry,
    counters,
  );

  // Phase 2 capability engine — the conversational layer's bridge to the real
  // backend. Resolving a plan never executes anything; execution revalidates
  // the caller's authority at execution time and a consequential step needs
  // explicit human confirmation.
  include CapabilityEngineApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    governanceRoles,
    roleAssignments,
    roleDelegations,
    nationLifecycles,
    foundingSetups,
    capabilityDescriptors,
    capabilityInvocations,
    workflowPlans,
    actionLog,
    counters,
  );

  // Phase 2 conversational onboarding — no forced onboarding, no loss of
  // progress, and a suggested default stays a suggestion until accepted.
  include OnboardingApiMixin(
    accessControlState,
    onboardingSessions,
    onboardingAnswers,
    nations,
    nationOwners,
    joinRequests,
    counters,
  );

  // Phase 2 persistent memory — scoped per owner, provenance kept distinct,
  // and memory never grants authority.
  include MemoryApiMixin(
    accessControlState,
    memoryEntries,
    nationMembers,
    nationOwners,
    transcripts,
    knowledgePackets,
    knowledgeConsent,
    profileFactPrivacy,
    livingProfileFactStatus,
    counters,
    profileFacts,
  );

  // Phase 2 external connections — a generic connect / disconnect / revoke
  // surface that never stores a password or a raw provider secret.
  include ConnectionsApiMixin(
    accessControlState,
    externalConnections,
    actionLog,
    counters,
  );

  // Phase 2 Living Sidekick — the temporary conversational interface. It
  // answers only from real data, returns consequential requests as proposed
  // actions awaiting confirmation, and refuses unauthorized requests in the
  // backend.
  include SidekickApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    governanceProposals,
    recordedVotes,
    nationTreasuryTransactions,
    projects,
    tasks,
    conversations,
    messages,
    shareRecords,
    actionLog,
    externalConnections,
    memoryEntries,
    expertiseEntries,
    memberAvailabilities,
    memberAffiliations,
    publishedExpertise,
    sidekickTurns,
    inferenceUsage,
    inferenceQuotaSettings,
    profileFacts,
    drafts,
    intelligenceProviderConfigs,
    intelligenceAssignments,
    intelligenceGatewayState,
    externalAiDisclosures,
    identityPrinciples,
    organizationFrameworks,
    discoveryObservations,
    reflections,
    undripFrameworks,
    exhibitionSessions,
    recentTurnLimit,
    turnRetentionLimit,
    activeNations,
    foundingSetups,
    foundingAppointments,
    constitutions,
    governanceHistory,
    nationLifecycles,
    successionPlans,
    amendmentProposals,
    launchRegistrations,
    workspaces,
    workspaceApps,
    nationThemes,
    nationMembershipVoting,
    privacySettings,
    joinRequests,
    governanceRoles,
    roleAssignments,
    roleDelegations,
    memberAdmissions,
    censusEntries,
    counters,
    transform,
    realtimeExchangeTurnIds,
    sidekickConversations,
    sidekickConversationSummaries,
    sidekickConversationState,
    knowledgeConsent,
    relationshipMemoryConsent,
    peopleSuggestions,
    people,
    peopleState,
    livingProfileFactStatus,
    knowledgePackets,
    memberDepartures,
    authorityTermEvents,
    authorityPositions,
  );

  // Living Intelligence Engine — inference usage metering, per-person and
  // per-Nation quota, and the global spending cap. Ordinary members read their
  // own usage and quota; only an administrator can change any limit or cap.
  include InferenceUsageApiMixin(
    accessControlState,
    inferenceUsage,
    inferenceQuotaSettings,
    nationMembers,
    nationOwners,
    counters,
    inferenceUsageWindow,
  );

  // Administrator Intelligence Gateway — the provider-independent gateway
  // both the Sidekick and Discovery call, plus administrator-only provider
  // configuration, write-only credentials, per-surface assignment, connection
  // testing, quota and shutdown settings, and the metering summary.
  include IntelligenceGatewayApiMixin(
    accessControlState,
    intelligenceProviderConfigs,
    intelligenceAssignments,
    intelligenceGatewayState,
    intelligenceVoiceMetering,
    intelligenceVoiceSessions,
    intelligenceRealtimeSessions,
    intelligenceRealtimeSelection,
    externalAiDisclosures,
    identityPrinciples,
    organizationFrameworks,
    discoveryObservations,
    reflections,
    undripFrameworks,
    exhibitionSessions,
    inferenceUsage,
    inferenceQuotaSettings,
    nationMembers,
    nationOwners,
    nations,
    governanceProposals,
    nationTreasuryTransactions,
    projects,
    tasks,
    conversations,
    messages,
    externalConnections,
    expertiseEntries,
    memberAvailabilities,
    memberAffiliations,
    publishedExpertise,
    sidekickTurns,
    profileFacts,
    memoryEntries,
    recentTurnLimit,
    counters,
    nationFolders,
    nationFiles,
    activeNations,
    kinSettings,
    notes,
    personalTasks,
    scheduledItems,
    recurringObjectives,
    quietHours,
    objectiveCheckIns,
    productivityActivity,
    productivityRequestKeys,
    verifiedEmails,
    productivityCounters,
    drafts,
    userTimeZones,
    inferenceUsageWindow,
    transform,
    profileFactPrivacy,
    knowledgePackets,
    foundingSetups,
    foundingAppointments,
    constitutions,
    censusEntries,
    visitorConversation,
    knowledgeConsent,
    relationshipMemoryConsent,
    sidekickConversationSummaries,
    livingProfileFactStatus,
    people,
    peopleSuggestions,
    peopleState,
    futureConceptImages,
    invitationStore,
    kinPendingStore,
    languageStore,
  );

  // Synchronized draft records — the single record Living Mode and Work Mode
  // both read and write. Conversation creates and updates it, the person edits
  // it manually, and a manual edit bumps the revision so the next
  // conversational turn continues from the edited state. Confirming a draft
  // never executes anything.
  include DraftsApiMixin(
    accessControlState,
    drafts,
    nationMembers,
    nationOwners,
    counters,
  );

  // Phase 3 Living Sidekick — captures, findings and shared workflow state.
  // Every record is owner-scoped; a capture is never stored without explicit
  // consent, an AI suggestion is never returned as a verified label, and a
  // consequential next action is always marked readOnly = false.
  include LivingApiMixin(
    accessControlState,
    captures,
    findings,
    workflowStates,
    nationMembers,
    nationOwners,
    counters,
  );

  // Universal Intelligence Framework — the six inherited foundational
  // principles, per-identity additional principles, organization frameworks,
  // discovery observations and reflections. Every record is caller-scoped.
  include IntelligenceFrameworkApiMixin(
    accessControlState,
    identityPrinciples,
    organizationFrameworks,
    discoveryObservations,
    reflections,
    nationMembers,
    nationOwners,
    counters,
  );

  // Administrator-bound UNDRIP knowledge framework — the complete 46-article
  // corpus, indexed and bound to the specific administrator principal, with
  // the three-stage collective authorization record for any legislative
  // initiative. Every read and write is scoped to that exact principal.
  include UndripApiMixin(
    accessControlState,
    undripFrameworks,
    exhibitionSessions,
  );

  // Exhibition Mode — administrator-owned sessions, visitor transitions and
  // consent-based visitor profiles, plus the backend-enforced restricted
  // visitor capability boundary. A visitor never inherits the administrator's
  // authority.
  include ExhibitionApiMixin(
    accessControlState,
    exhibitionSessions,
    visitorTransitions,
    visitorProfiles,
    visitorCapabilityBoundaries,
    counters,
    sidekickConversations,
    exhibitionReturnConversations,
    invitationStore,
  );

  include InvitationsApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    nationFiles,
    nationDocuments,
    projects,
    shareRecords,
    foundingAppointments,
    foundingInvitationLinks,
    invitationStore,
    counters,
    exhibitionSessions,
    visitorTransitions,
  );

  // Living Languages — community-controlled language entries with consent,
  // custodian review, correction history, limits and saved vocabulary.
  include LanguagesApiMixin(
    accessControlState,
    nations,
    nationMembers,
    nationOwners,
    governanceRoles,
    roleAssignments,
    languageStore,
  );

  // Knowledge in Packets (KIP) — consent-based transcript persistence,
  // transcript search, download and export, and the provider-independent
  // knowledge packets labelled user-confirmed, verified or AI-inferred with a
  // source reference to the originating conversation. Every record is
  // owner-scoped; a person can inspect, correct, export, delete and disable
  // both their transcripts and their knowledge packets.
  include KnowledgeApiMixin(
    accessControlState,
    transcripts,
    knowledgePackets,
    knowledgeConsent,
    memoryEntries,
    counters,
  );

  // Realtime provider assignment and consent-gated session creation — the
  // explicit OpenAI realtime assignment, the resolved provider with its real
  // reason, and a session that refuses without external AI consent.
  include RealtimeProviderApiMixin(
    accessControlState,
    intelligenceProviderConfigs,
    intelligenceAssignments,
    externalAiDisclosures,
    transform,
  );

  // Backend-authorized Nation switching — validates the caller's access to a
  // Nation and returns the authorized active Nation or a typed refusal.
  include NationSwitchApiMixin(
    accessControlState,
    nations,
    nationOwners,
    nationMembers,
    activeNations,
  );

  // Authoritative retention consent — one consent state covering memory
  // retention, transcript retention and knowledge extraction.
  include RetentionConsentApiMixin(
    accessControlState,
    memoryEntries,
    knowledgeConsent,
    relationshipMemoryConsent,
    counters,
  );

  // Private People records and invitation associations — owner-scoped from
  // the caller; linking shares nothing and grants no authority.
  include PeopleApiMixin(
    accessControlState,
    people,
    peopleSuggestions,
    peopleInvitationLinks,
    peopleState,
    relationshipMemoryConsent,
    membershipInvitations,
    foundingInvitationLinks,
    generalInvitationLinks,
    nationMembers,
  );

  // Idempotent voice-turn persistence — each voice turn persisted exactly
  // once, keyed by a turn key.
  include VoiceTurnApiMixin(
    accessControlState,
    transcripts,
    knowledgeConsent,
    voiceTurnKeys,
    counters,
  );

  // Backend build identifier — the deployed version label and build
  // timestamp exposed to the frontend alongside the diagnostics payload.
  // The values match the stable fields the intelligence gateway owns
  // (initialized by migrations/20261201_200000.mo).
  // Kin — the caller's personal Companion settings.
  include KinApiMixin(kinSettings);

  // Personal productivity — private per caller identity.
  include ProductivityApiMixin(
    notes,
    personalTasks,
    scheduledItems,
    recurringObjectives,
    objectiveCheckIns,
    quietHours,
    productivityActivity,
    productivityRequestKeys,
    verifiedEmails,
    productivityCounters,
    userTimeZones,
  );

  // Persistent scheduler — upgrades cancel timers and re-run this actor body,
  // so the recurring timer re-arms; due times live in stable state.
  ignore Timer.recurringTimer<system>(
    #seconds(30),
    func() : async () {
      await* Productivity.runSchedulerTickInZones(
        {
          scheduledItems;
          recurringObjectives;
          quietHours;
          activity = productivityActivity;
          verifiedEmails;
          counters = productivityCounters;
        },
        userTimeZones,
        Time.now(),
      );
    },
  );

  include BuildIdentityApiMixin(
    "sov-backend-2026.12.03-kin",
    1_796_256_000_000_000_000,
  );

  // ---------------------------------------------------------------------
  // OQL registration — one queryable entity per persisted, non-transient
  // field introduced by the five DAO economy domains above. Every entity
  // here uses manual-mode row extraction (Entity.manual) because the
  // underlying records carry variant and nested-map fields that auto-
  // derivation does not support; variant fields are projected as Text
  // tags, and the `links : [Text]` array field on Contribution is simply
  // omitted from the projected columns (arrays are not a supported OQL
  // column type).
  // ---------------------------------------------------------------------

  // Sample owner principal for .sample(...) dummy rows only — the value
  // itself is never read.
  transient let anyP = Principal.fromText("aaaaa-aa");

  // sidekickConversations is a nested Map<Principal, Map<Id, Conversation>>;
  // flatten it into a plain array of conversation index rows.
  func allSidekickConversations() : [ConversationTypes.SidekickConversation] {
    let acc = List.empty<ConversationTypes.SidekickConversation>();
    for (mine in sidekickConversations.values()) {
      for (c in mine.values()) {
        acc.add(c);
      };
    };
    acc.toArray();
  };

  // votes is a nested Map<ProposalId, Map<Principal, Vote>>; flatten it
  // into a plain array of Vote rows for the manual entity iterator.
  func allVotes() : [Common.Vote] {
    let acc = List.empty<Common.Vote>();
    for (voterMap in votes.values()) {
      for (vote in voterMap.values()) {
        acc.add(vote);
      };
    };
    acc.toArray();
  };

  // pipelineInteractions is a Map<PipelineItemId, [PipelineInteraction]>;
  // flatten it into a plain array of interaction rows for the manual entity
  // iterator.
  func allPipelineInteractions() : [Discovery.PipelineInteraction] {
    let acc = List.empty<Discovery.PipelineInteraction>();
    for (interactions in pipelineInteractions.values()) {
      for (interaction in interactions.values()) {
        acc.add(interaction);
      };
    };
    acc.toArray();
  };

  // Plain-text delivery status for OQL rows.
  func productivityStatusText(status : Productivity.DeliveryStatus) : Text {
    switch (status) {
      case (#scheduled) { "scheduled" };
      case (#deliveredInApp) { "deliveredInApp" };
      case (#emailed) { "emailed" };
      case (#snoozed) { "snoozed" };
      case (#dismissed) { "dismissed" };
      case (#cancelled) { "cancelled" };
      case (#heldForQuietHours) { "heldForQuietHours" };
      case (#failed(reason)) { "failed: " # reason };
    };
  };

  // Plain-text image quality for OQL rows.
  func imageQualityText(quality : Intelligence.ImageQuality) : Text {
    switch (quality) {
      case (#low) { "low" };
      case (#medium) { "medium" };
      case (#high) { "high" };
    };
  };

  // Flatten referral conversions to (referrer, conversion) rows.
  func allReferralConversions() : [(Principal, InvitationTypes.ReferralConversion)] {
    let acc = List.empty<(Principal, InvitationTypes.ReferralConversion)>();
    for ((referrer, mine) in invitationStore.referralConversions.entries()) {
      for (c in mine.values()) {
        acc.add((referrer, c));
      };
    };
    acc.toArray();
  };

  func invitationPurposeText(p : InvitationTypes.InvitationPurpose) : Text {
    switch (p) {
      case (#introduction) { "introduction" };
      case (#workspaceCollaborator) { "workspaceCollaborator" };
    };
  };

  func invitationStatusText(s : InvitationTypes.InvitationStatus) : Text {
    switch (s) {
      case (#pending) { "pending" };
      case (#accepted) { "accepted" };
      case (#expired) { "expired" };
      case (#revoked) { "revoked" };
    };
  };

  include Expose({
    entities = [
      // Registration identity is not a governance role; each caller sees
      // only their own persistent profile through the scoped OQL view.
      OQL.Entity.manual<Common.PersonalProfile>("personalProfile", func () = personalProfiles.values(), "PersonalProfile", "principal")
        .sample({ principal = anyP; createdAt = 0 })
        .payload("principal", func p = p.principal)
        .payload("createdAt", func p = p.createdAt)
        .ownedBy("principal")
        .scopedPerUser()
        .build(),
      // Owner-scoped with controller/admin oversight: the contributor sees
      // only their own contributions, while the controller (and the Data
      // Intelligence agent acting as controller) can still answer
      // aggregate questions over all contributions.
      OQL.Entity.manual<Common.Contribution>("contribution", func () = contributions.values(), "Contribution", "id")
        .sample({
          id = 0;
          contributor = anyP;
          contributionType = #legalLegislativeResearch;
          notes = "";
          links = [];
          status = #pending;
          reviewer = null;
          rationale = null;
          srcAwarded = null;
          timestamp = 0;
        })
        .payload("id", func c = c.id)
        .payload("contributor", func c = c.contributor)
        .payload(
          "contributionType",
          func c = switch (c.contributionType) {
            case (#legalLegislativeResearch) "legalLegislativeResearch";
            case (#courtTreatyResearch) "courtTreatyResearch";
            case (#undripAnalysis) "undripAnalysis";
            case (#sourceVerificationCitationCorrection) "sourceVerificationCitationCorrection";
            case (#expertPeerReview) "expertPeerReview";
            case (#acceptedChallengeOrCorrection) "acceptedChallengeOrCorrection";
          },
        )
        .payload("notes", func c = c.notes)
        .payload(
          "status",
          func c = switch (c.status) {
            case (#pending) "pending";
            case (#approved) "approved";
            case (#rejected) "rejected";
          },
        )
        .payload("reviewer", func c = c.reviewer)
        .payload("rationale", func c = c.rationale)
        .payload("srcAwarded", func c = c.srcAwarded)
        .payload("timestamp", func c = c.timestamp)
        .ownedBy("contributor")
        .controllerOrScoped()
        .build(),

      OQL.Entity.manual<Common.Assignment>("assignment", func () = assignments.values(), "Assignment", "id")
        .sample({
          id = 0;
          title = "";
          description = "";
          requestedBy = anyP;
          priority = #low;
          srcSpent = 0;
          status = #queuedAwaitingFunding;
          timestamp = 0;
        })
        .payload("id", func a = a.id)
        .payload("title", func a = a.title)
        .payload("description", func a = a.description)
        .payload("requestedBy", func a = a.requestedBy)
        .payload(
          "priority",
          func a = switch (a.priority) {
            case (#low) "low";
            case (#medium) "medium";
            case (#high) "high";
            case (#urgent) "urgent";
          },
        )
        .payload("srcSpent", func a = a.srcSpent)
        .payload(
          "status",
          func a = switch (a.status) {
            case (#queuedAwaitingFunding) "queuedAwaitingFunding";
            case (#queued) "queued";
            case (#inProgress) "inProgress";
            case (#completed) "completed";
          },
        )
        .payload("timestamp", func a = a.timestamp)
        .ownedBy("requestedBy")
        .controllerOrScoped()
        .build(),

      OQL.Entity.manual<Common.SrcTransaction>("srcTransaction", func () = srcTransactions.values(), "SrcTransaction", "id")
        .sample({
          id = 0;
          member = anyP;
          txType = #earn;
          amount = 0;
          reference = #none;
          timestamp = 0;
        })
        .payload("id", func t = t.id)
        .payload("member", func t = t.member)
        .payload(
          "txType",
          func t = switch (t.txType) {
            case (#earn) "earn";
            case (#spend) "spend";
          },
        )
        .payload("amount", func t = t.amount)
        .payload(
          "reference",
          func t = switch (t.reference) {
            case (#contribution(id)) "contribution:" # id.toText();
            case (#assignment(id)) "assignment:" # id.toText();
            case (#none) "none";
          },
        )
        .payload("timestamp", func t = t.timestamp)
        .ownedBy("member")
        .controllerOrScoped()
        .build(),

      // Treasury transparency is public — matches listTreasuryTransactions /
      // getTreasurySummary, which require no sign-in.
      OQL.Entity.manual<Common.TreasuryTransaction>("treasuryTransaction", func () = treasuryTransactions.values(), "TreasuryTransaction", "id")
        .sample({
          id = 0;
          category = #fundingReceived;
          direction = #income;
          amount = 0;
          description = "";
          recordedBy = anyP;
          timestamp = 0;
        })
        .payload("id", func t = t.id)
        .payload(
          "category",
          func t = switch (t.category) {
            case (#fundingReceived) "fundingReceived";
            case (#grantOrDonation) "grantOrDonation";
            case (#institutionalResearchContract) "institutionalResearchContract";
            case (#serviceRevenue) "serviceRevenue";
            case (#aiApiSpend) "aiApiSpend";
            case (#infrastructureOrStorageCost) "infrastructureOrStorageCost";
            case (#approvedResearchBounty) "approvedResearchBounty";
            case (#otherOperatingCost) "otherOperatingCost";
          },
        )
        .payload(
          "direction",
          func t = switch (t.direction) {
            case (#income) "income";
            case (#expense) "expense";
          },
        )
        .payload("amount", func t = t.amount)
        .payload("description", func t = t.description)
        .payload("recordedBy", func t = t.recordedBy)
        .payload("timestamp", func t = t.timestamp)
        .public_()
        .build(),

      // DAO proposal transparency is public — matches listProposals /
      // getProposal, which require no sign-in.
      OQL.Entity.manual<Common.Proposal>("proposal", func () = proposals.values(), "Proposal", "id")
        .sample({
          id = 0;
          title = "";
          description = "";
          category = #treasuryExpenditure;
          proposer = anyP;
          status = #open;
          openTimestamp = 0;
          closeTimestamp = null;
        })
        .payload("id", func p = p.id)
        .payload("title", func p = p.title)
        .payload("description", func p = p.description)
        .payload(
          "category",
          func p = switch (p.category) {
            case (#treasuryExpenditure) "treasuryExpenditure";
            case (#researchPriority) "researchPriority";
            case (#platformDevelopment) "platformDevelopment";
            case (#technicalUpgrade) "technicalUpgrade";
            case (#grantsAndRewards) "grantsAndRewards";
            case (#governanceParameters) "governanceParameters";
          },
        )
        .payload("proposer", func p = p.proposer)
        .payload(
          "status",
          func p = switch (p.status) {
            case (#open) "open";
            case (#closed) "closed";
            case (#passed) "passed";
            case (#rejected) "rejected";
          },
        )
        .payload("openTimestamp", func p = p.openTimestamp)
        .payload("closeTimestamp", func p = p.closeTimestamp)
        .public_()
        .build(),

      // Individual vote records — public, matching the DAO's transparent
      // voting-history goal (NNS/SNS-style public governance records).
      OQL.Entity.manual<Common.Vote>("vote", func () = allVotes().values(), "Vote", "voteKey")
        .sample({ proposalId = 0; voter = anyP; choice = #inFavor; timestamp = 0 })
        .payload("voteKey", func v = v.proposalId.toText() # ":" # v.voter.toText())
        .payload("proposalId", func v = v.proposalId)
        .payload("voter", func v = v.voter)
        .payload(
          "choice",
          func v = switch (v.choice) {
            case (#inFavor) "inFavor";
            case (#against) "against";
            case (#abstain) "abstain";
          },
        )
        .payload("timestamp", func v = v.timestamp)
        .public_()
        .build(),

      // Delegation records — public, for the same voting-transparency
      // reason as `vote` above.
      OQL.Entity.manual<Common.VoteDelegation>("voteDelegation", func () = delegations.values(), "VoteDelegation", "delegator")
        .sample({ delegator = anyP; delegate = anyP; active = true; timestamp = 0 })
        .payload("delegator", func d = d.delegator)
        .payload("delegate", func d = d.delegate)
        .payload("active", func d = d.active)
        .payload("timestamp", func d = d.timestamp)
        .public_()
        .build(),

      // Staking records are strictly private per member — matches
      // listMyStakes, which never lets one member see another's stakes.
      OQL.Entity.manual<Common.StakingRecord>("stakingRecord", func () = stakingRecords.values(), "StakingRecord", "id")
        .sample({
          id = 0;
          member = anyP;
          lockedAmount = 0;
          lockTermSeconds = 0;
          lockStart = 0;
          unlockTime = 0;
          maturityRateBps = 0;
          status = #active;
        })
        .payload("id", func s = s.id)
        .payload("member", func s = s.member)
        .payload("lockedAmount", func s = s.lockedAmount)
        .payload("lockTermSeconds", func s = s.lockTermSeconds)
        .payload("lockStart", func s = s.lockStart)
        .payload("unlockTime", func s = s.unlockTime)
        .payload("maturityRateBps", func s = s.maturityRateBps)
        .payload(
          "status",
          func s = switch (s.status) {
            case (#active) "active";
            case (#matured) "matured";
            case (#unlocked) "unlocked";
          },
        )
        .ownedBy("member")
        .scopedPerUser()
        .build(),

      // Waitlist submissions are private interest-list data: no end user
      // reads them directly, but the Data Intelligence agent (acting as
      // controller) can answer aggregate questions over them.
      OQL.Entity.manual<Common.WaitlistEntry>("waitlistEntry", func () = waitlistEntries.values(), "WaitlistEntry", "id")
        .sample({
          id = 0;
          name = "";
          email = "";
          organization = ?"";
          interestArea = ?#indigenousLeadershipAndGovernance;
          timestamp = 0;
        })
        .payload("id", func w = w.id)
        .payload("name", func w = w.name)
        .payload("email", func w = w.email)
        .payload("organization", func w = w.organization)
        .payload(
          "interestArea",
          func w = switch (w.interestArea) {
            case (null) "none";
            case (?area) switch (area) {
              case (#indigenousLeadershipAndGovernance) "indigenousLeadershipAndGovernance";
              case (#legalResearchAndPolicy) "legalResearchAndPolicy";
              case (#aiAndTechnology) "aiAndTechnology";
              case (#digitalSovereigntyAndDataGovernance) "digitalSovereigntyAndDataGovernance";
              case (#researchParticipation) "researchParticipation";
              case (#daoAndEcosystemDevelopment) "daoAndEcosystemDevelopment";
              case (#fundingAndStrategicPartnerships) "fundingAndStrategicPartnerships";
            };
          },
        )
        .payload("timestamp", func w = w.timestamp)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // Visitor participation experience — additive demonstration layer.
      // Impressions, starts and completions are pseudonymous analytics
      // events (a client-generated session id, no personal data), so they
      // are controller-only: the Data Intelligence agent can answer
      // aggregate questions while no end user reads raw event rows.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Common.ChallengeImpression>("challengeImpression", func () = challengeImpressions.values(), "ChallengeImpression", "id")
        .sample({ id = 0; sessionId = ""; participant = null; weekKey = ""; timestamp = 0 })
        .payload("id", func c = c.id)
        .payload("sessionId", func c = c.sessionId)
        .payload("participant", func c = c.participant)
        .payload("weekKey", func c = c.weekKey)
        .payload("timestamp", func c = c.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Common.ChallengeStart>("challengeStart", func () = challengeStarts.values(), "ChallengeStart", "id")
        .sample({ id = 0; sessionId = ""; participant = null; weekKey = ""; timestamp = 0 })
        .payload("id", func c = c.id)
        .payload("sessionId", func c = c.sessionId)
        .payload("participant", func c = c.participant)
        .payload("weekKey", func c = c.weekKey)
        .payload("timestamp", func c = c.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Common.ChallengeResponse>("challengeResponse", func () = challengeResponses.values(), "ChallengeResponse", "id")
        .sample({ id = 0; sessionId = ""; participant = null; weekKey = ""; optionId = 0; reasoning = null; timestamp = 0 })
        .payload("id", func c = c.id)
        .payload("sessionId", func c = c.sessionId)
        .payload("participant", func c = c.participant)
        .payload("weekKey", func c = c.weekKey)
        .payload("optionId", func c = c.optionId)
        .payload("reasoning", func c = c.reasoning)
        .payload("timestamp", func c = c.timestamp)
        .controllerOnly()
        .build(),

      // Public comments are world-readable — matches listPublicComments,
      // which requires no sign-in. Moderation status is projected as a
      // Text tag so a query can filter visible vs hidden vs removed.
      OQL.Entity.manual<Common.PublicComment>("publicComment", func () = publicComments.values(), "PublicComment", "id")
        .sample({ id = 0; sessionId = ""; participant = null; displayName = null; body = ""; moderationStatus = #visible; reported = false; timestamp = 0 })
        .payload("id", func c = c.id)
        .payload("sessionId", func c = c.sessionId)
        .payload("participant", func c = c.participant)
        .payload("displayName", func c = c.displayName)
        .payload("body", func c = c.body)
        .payload(
          "moderationStatus",
          func c = switch (c.moderationStatus) {
            case (#visible) "visible";
            case (#hidden) "hidden";
            case (#removed) "removed";
          },
        )
        .payload("reported", func c = c.reported)
        .payload("timestamp", func c = c.timestamp)
        .public_()
        .build(),

      // Comment reports are moderation data for administrators only.
      OQL.Entity.manual<Common.CommentReport>("commentReport", func () = commentReports.values(), "CommentReport", "id")
        .sample({ id = 0; commentId = 0; sessionId = ""; reason = null; timestamp = 0 })
        .payload("id", func r = r.id)
        .payload("commentId", func r = r.commentId)
        .payload("sessionId", func r = r.sessionId)
        .payload("reason", func r = r.reason)
        .payload("timestamp", func r = r.timestamp)
        .controllerOnly()
        .build(),

      // Lead records carry private contact details and are admin-only
      // (listLeads / getLeadAnalytics both require an admin caller). The
      // Data Intelligence agent, acting as controller, can still answer
      // aggregate questions over them.
      OQL.Entity.manual<Common.Lead>("lead", func () = leads.values(), "Lead", "id")
        .sample({
          id = 0;
          pathway = #freeEarlyAccess;
          name = "";
          email = "";
          organization = null;
          organizationType = null;
          intendedDaoUseCase = null;
          intendedDeployment = null;
          prepaidInterest = null;
          budgetRange = null;
          intendedSupport = null;
          consentToContact = false;
          status = #new;
          adminNote = null;
          timestamp = 0;
        })
        .payload("id", func l = l.id)
        .payload(
          "pathway",
          func l = switch (l.pathway) {
            case (#freeEarlyAccess) "freeEarlyAccess";
            case (#foundingOrganization) "foundingOrganization";
            case (#strategicFundingPartner) "strategicFundingPartner";
          },
        )
        .payload("name", func l = l.name)
        .payload("email", func l = l.email)
        .payload("organization", func l = l.organization)
        .payload(
          "organizationType",
          func l = switch (l.organizationType) {
            case (null) "none";
            case (?t) switch (t) {
              case (#indigenousNationOrCommunity) "indigenousNationOrCommunity";
              case (#nonProfitOrCharity) "nonProfitOrCharity";
              case (#cooperative) "cooperative";
              case (#smallBusiness) "smallBusiness";
              case (#enterprise) "enterprise";
              case (#governmentOrPublicSector) "governmentOrPublicSector";
              case (#educationalInstitution) "educationalInstitution";
              case (#other) "other";
            };
          },
        )
        .payload("intendedDaoUseCase", func l = l.intendedDaoUseCase)
        .payload("intendedDeployment", func l = l.intendedDeployment)
        .payload("prepaidInterest", func l = l.prepaidInterest)
        .payload("budgetRange", func l = l.budgetRange)
        .payload(
          "intendedSupport",
          func l = switch (l.intendedSupport) {
            case (null) "none";
            case (?t) switch (t) {
              case (#grantOrPhilanthropy) "grantOrPhilanthropy";
              case (#strategicPartnership) "strategicPartnership";
              case (#sponsorship) "sponsorship";
              case (#investmentInterest) "investmentInterest";
              case (#other) "other";
            };
          },
        )
        .payload("consentToContact", func l = l.consentToContact)
        .payload(
          "status",
          func l = switch (l.status) {
            case (#new) "new";
            case (#contacted) "contacted";
            case (#interested) "interested";
            case (#foundingOrganizationProspect) "foundingOrganizationProspect";
            case (#strategicPartner) "strategicPartner";
            case (#converted) "converted";
            case (#notProceeding) "notProceeding";
          },
        )
        .payload("adminNote", func l = l.adminNote)
        .payload("timestamp", func l = l.timestamp)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // Discovery — Collective Intelligence & Collaboration Network.
      // Community profiles are public when the community opted in and
      // published them; the entity is public_ so the Data Intelligence
      // agent and any visitor can answer over the published directory.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Discovery.CommunityProfile>("communityProfile", func () = communityProfiles.values(), "CommunityProfile", "id")
        .sample({
          id = 0;
          owner = anyP;
          name = "";
          description = "";
          region = "";
          objectives = [];
          skills = [];
          interests = [];
          projectNeeds = [];
          partnershipOpportunities = [];
          discoveryOptIn = false;
          visibility = #publicVisible;
          timestamp = 0;
        })
        .payload("id", func c = c.id)
        .payload("owner", func c = c.owner)
        .payload("name", func c = c.name)
        .payload("description", func c = c.description)
        .payload("region", func c = c.region)
        .payload(
          "visibility",
          func c = switch (c.visibility) {
            case (#publicVisible) "public";
            case (#privateVisible) "private";
          },
        )
        .payload("discoveryOptIn", func c = c.discoveryOptIn)
        .payload("timestamp", func c = c.timestamp)
        .public_()
        .build(),

      // Public discovery submissions are world-readable; community-only
      // submissions are scoped to their author. The entity is
      // controllerOrScoped so the agent can answer aggregate questions
      // while a signed-in caller reads only their own rows.
      OQL.Entity.manual<Discovery.DiscoverySubmission>("discoverySubmission", func () = discoverySubmissions.values(), "DiscoverySubmission", "id")
        .sample({
          id = 0;
          author = anyP;
          community = 0;
          body = "";
          classification = #idea;
          category = "";
          interestTags = [];
          visibility = #publicVisible;
          timestamp = 0;
        })
        .payload("id", func s = s.id)
        .payload("author", func s = s.author)
        .payload("community", func s = s.community)
        .payload("body", func s = s.body)
        .payload(
          "classification",
          func s = switch (s.classification) {
            case (#idea) "idea";
            case (#feedback) "feedback";
            case (#need) "need";
            case (#opportunity) "opportunity";
            case (#potentialProposal) "potentialProposal";
          },
        )
        .payload("category", func s = s.category)
        .payload(
          "visibility",
          func s = switch (s.visibility) {
            case (#publicVisible) "public";
            case (#communityOnly) "communityOnly";
          },
        )
        .payload("timestamp", func s = s.timestamp)
        .ownedBy("author")
        .controllerOrScoped()
        .build(),

      // Pipeline items are public: the idea-to-proposal progression is a
      // visible community process.
      OQL.Entity.manual<Discovery.PipelineItem>("pipelineItem", func () = pipelineItems.values(), "PipelineItem", "id")
        .sample({
          id = 0;
          community = 0;
          submissionId = 0;
          title = "";
          stage = #idea;
          proposalId = null;
          timestamp = 0;
        })
        .payload("id", func p = p.id)
        .payload("community", func p = p.community)
        .payload("submissionId", func p = p.submissionId)
        .payload("title", func p = p.title)
        .payload(
          "stage",
          func p = switch (p.stage) {
            case (#idea) "idea";
            case (#communityFeedback) "communityFeedback";
            case (#collaboration) "collaboration";
            case (#draftProposal) "draftProposal";
            case (#governanceVote) "governanceVote";
            case (#approvedAction) "approvedAction";
            case (#results) "results";
          },
        )
        .payload("proposalId", func p = p.proposalId)
        .payload("timestamp", func p = p.timestamp)
        .public_()
        .build(),

      // Pipeline interactions (comments, support, improvement suggestions)
      // are public: the idea-to-proposal progression is a visible community
      // process. The stored value is a Map<PipelineItemId,
      // [PipelineInteraction]>, flattened into one row per interaction.
      OQL.Entity.manual<Discovery.PipelineInteraction>("pipelineInteraction", func () = allPipelineInteractions().values(), "PipelineInteraction", "id")
        .sample({
          id = 0;
          pipelineItemId = 0;
          author = anyP;
          kind = #comment;
          body = "";
          timestamp = 0;
        })
        .payload("id", func i = i.id)
        .payload("pipelineItemId", func i = i.pipelineItemId)
        .payload("author", func i = i.author)
        .payload(
          "kind",
          func i = switch (i.kind) {
            case (#comment) "comment";
            case (#support) "support";
            case (#improvement) "improvement";
          },
        )
        .payload("body", func i = i.body)
        .payload("timestamp", func i = i.timestamp)
        .public_()
        .build(),

      // Collaboration profiles are opt-in discovery data; the entity is
      // public_ so opted-in parties are discoverable.
      OQL.Entity.manual<Discovery.CollaborationProfile>("collaborationProfile", func () = collaborationProfiles.values(), "CollaborationProfile", "id")
        .sample({
          id = 0;
          party = #member(anyP);
          displayName = "";
          skills = [];
          interests = [];
          needs = [];
          partnershipOpportunities = [];
          discoveryOptIn = false;
          timestamp = 0;
        })
        .payload("id", func c = c.id)
        .payload(
          "party",
          func c = switch (c.party) {
            case (#member(p)) "member:" # p.toText();
            case (#community(id)) "community:" # id.toText();
          },
        )
        .payload("displayName", func c = c.displayName)
        .payload("discoveryOptIn", func c = c.discoveryOptIn)
        .payload("timestamp", func c = c.timestamp)
        .public_()
        .build(),

      // Introduction requests carry private contact intent and are
      // controller-only: the agent can answer aggregate questions while no
      // end user reads raw request rows.
      OQL.Entity.manual<Discovery.IntroductionRequest>("introductionRequest", func () = introductionRequests.values(), "IntroductionRequest", "id")
        .sample({
          id = 0;
          requester = #member(anyP);
          target = #member(anyP);
          message = "";
          requesterApproved = false;
          targetApproved = false;
          status = #pending;
          timestamp = 0;
        })
        .payload("id", func r = r.id)
        .payload(
          "requester",
          func r = switch (r.requester) {
            case (#member(p)) "member:" # p.toText();
            case (#community(id)) "community:" # id.toText();
          },
        )
        .payload(
          "target",
          func r = switch (r.target) {
            case (#member(p)) "member:" # p.toText();
            case (#community(id)) "community:" # id.toText();
          },
        )
        .payload("requesterApproved", func r = r.requesterApproved)
        .payload("targetApproved", func r = r.targetApproved)
        .payload(
          "status",
          func r = switch (r.status) {
            case (#pending) "pending";
            case (#approved) "approved";
            case (#declined) "declined";
          },
        )
        .payload("timestamp", func r = r.timestamp)
        .controllerOnly()
        .build(),

      // Network activity is public: it is the visible feed of real recorded
      // events.
      OQL.Entity.manual<Discovery.NetworkActivityEntry>("networkActivity", func () = networkActivity.values(), "NetworkActivityEntry", "id")
        .sample({
          id = 0;
          kind = #publicIdea;
          community = 0;
          summary = "";
          timestamp = 0;
        })
        .payload("id", func a = a.id)
        .payload(
          "kind",
          func a = switch (a.kind) {
            case (#publicIdea) "publicIdea";
            case (#proposal) "proposal";
            case (#partnership) "partnership";
            case (#communityMilestone) "communityMilestone";
          },
        )
        .payload("community", func a = a.community)
        .payload("summary", func a = a.summary)
        .payload("timestamp", func a = a.timestamp)
        .public_()
        .build(),

      // -----------------------------------------------------------------
      // SOVEREIGN OS — Nation workspaces. Nation-scoped isolation is
      // enforced against each record's `nation` field. Workspace content is
      // community-controlled: the Nation listing and its workspace registry
      // are public so a visitor can explore the demonstration workspace,
      // while the community's own records are controller-only so the Data
      // Intelligence agent can answer aggregate questions without exposing
      // one Nation's private content to another.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Sovereign.Nation>("nation", func () = nations.values(), "Nation", "id")
        .sample({
          id = 0;
          name = "";
          shortDescription = "";
          region = "";
          governanceModel = "";
          privacyLevel = #privateToMembers;
          isSample = false;
          openToCollaboration = false;
          timestamp = 0;
        })
        .payload("id", func n = n.id)
        .payload("name", func n = n.name)
        .payload("shortDescription", func n = n.shortDescription)
        .payload("region", func n = n.region)
        .payload("governanceModel", func n = n.governanceModel)
        .payload(
          "privacyLevel",
          func n = switch (n.privacyLevel) {
            case (#privateToMembers) "privateToMembers";
            case (#openToCollaboration) "openToCollaboration";
            case (#publiclyVisible) "publiclyVisible";
          },
        )
        .payload("isSample", func n = n.isSample)
        .payload("openToCollaboration", func n = n.openToCollaboration)
        .payload("timestamp", func n = n.timestamp)
        .public_()
        .build(),

      OQL.Entity.manual<Sovereign.Workspace>("workspace", func () = workspaces.values(), "Workspace", "id")
        .sample({ id = 0; nation = 0; name = ""; description = ""; timestamp = 0 })
        .payload("id", func w = w.id)
        .payload("nation", func w = w.nation)
        .payload("name", func w = w.name)
        .payload("description", func w = w.description)
        .payload("timestamp", func w = w.timestamp)
        .public_()
        .build(),

      OQL.Entity.manual<Sovereign.WorkspaceApp>("workspaceApp", func () = workspaceApps.values(), "WorkspaceApp", "id")
        .sample({
          id = 0;
          workspace = 0;
          appKey = "";
          displayName = "";
          oneLineDescription = "";
          status = #working;
          iconKey = "";
          order = 0;
        })
        .payload("id", func a = a.id)
        .payload("workspace", func a = a.workspace)
        .payload("appKey", func a = a.appKey)
        .payload("displayName", func a = a.displayName)
        .payload("oneLineDescription", func a = a.oneLineDescription)
        .payload(
          "status",
          func a = switch (a.status) {
            case (#working) "working";
            case (#preview) "preview";
          },
        )
        .payload("iconKey", func a = a.iconKey)
        .payload("order", func a = a.order)
        .public_()
        .build(),

      OQL.Entity.manual<Sovereign.NationProposal>("nationProposal", func () = nationProposals.values(), "NationProposal", "id")
        .sample({
          id = 0;
          nation = 0;
          title = "";
          summary = "";
          status = #draft;
          votesInFavor = 0;
          votesAgainst = 0;
          votesAbstain = 0;
          timestamp = 0;
        })
        .payload("id", func p = p.id)
        .payload("nation", func p = p.nation)
        .payload("title", func p = p.title)
        .payload("summary", func p = p.summary)
        .payload(
          "status",
          func p = switch (p.status) {
            case (#draft) "draft";
            case (#open) "open";
            case (#passed) "passed";
            case (#rejected) "rejected";
            case (#withdrawn) "withdrawn";
          },
        )
        .payload("votesInFavor", func p = p.votesInFavor)
        .payload("votesAgainst", func p = p.votesAgainst)
        .payload("votesAbstain", func p = p.votesAbstain)
        .payload("timestamp", func p = p.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.DiscussionThread>("discussionThread", func () = discussionThreads.values(), "DiscussionThread", "id")
        .sample({ id = 0; nation = 0; title = ""; author = anyP; timestamp = 0 })
        .payload("id", func t = t.id)
        .payload("nation", func t = t.nation)
        .payload("title", func t = t.title)
        .payload("author", func t = t.author)
        .payload("timestamp", func t = t.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.DiscussionPost>("discussionPost", func () = discussionPosts.values(), "DiscussionPost", "id")
        .sample({ id = 0; thread = 0; author = anyP; body = ""; timestamp = 0 })
        .payload("id", func p = p.id)
        .payload("thread", func p = p.thread)
        .payload("author", func p = p.author)
        .payload("body", func p = p.body)
        .payload("timestamp", func p = p.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.NationMember>("nationMember", func () = nationMembers.values(), "NationMember", "id")
        .sample({
          id = 0;
          nation = 0;
          member = anyP;
          displayName = "";
          roleLabel = "";
          permissionLabels = [];
          timestamp = 0;
        })
        .payload("id", func m = m.id)
        .payload("nation", func m = m.nation)
        .payload("member", func m = m.member)
        .payload("displayName", func m = m.displayName)
        .payload("roleLabel", func m = m.roleLabel)
        .payload("timestamp", func m = m.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.NationDocument>("nationDocument", func () = nationDocuments.values(), "NationDocument", "id")
        .sample({ id = 0; nation = 0; title = ""; body = ""; author = anyP; timestamp = 0 })
        .payload("id", func d = d.id)
        .payload("nation", func d = d.nation)
        .payload("title", func d = d.title)
        .payload("body", func d = d.body)
        .payload("author", func d = d.author)
        .payload("timestamp", func d = d.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.CalendarEvent>("calendarEvent", func () = calendarEvents.values(), "CalendarEvent", "id")
        .sample({
          id = 0;
          nation = 0;
          title = "";
          description = "";
          startTime = 0;
          endTime = 0;
          location = "";
          timestamp = 0;
        })
        .payload("id", func e = e.id)
        .payload("nation", func e = e.nation)
        .payload("title", func e = e.title)
        .payload("description", func e = e.description)
        .payload("startTime", func e = e.startTime)
        .payload("endTime", func e = e.endTime)
        .payload("location", func e = e.location)
        .payload("timestamp", func e = e.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.NationTreasuryTransaction>("nationTreasuryTransaction", func () = nationTreasuryTransactions.values(), "NationTreasuryTransaction", "id")
        .sample({
          id = 0;
          nation = 0;
          direction = #income;
          category = "";
          amount = 0;
          description = "";
          timestamp = 0;
        })
        .payload("id", func t = t.id)
        .payload("nation", func t = t.nation)
        .payload(
          "direction",
          func t = switch (t.direction) {
            case (#income) "income";
            case (#expense) "expense";
          },
        )
        .payload("category", func t = t.category)
        .payload("amount", func t = t.amount)
        .payload("description", func t = t.description)
        .payload("timestamp", func t = t.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.PrivacySettings>("privacySettings", func () = privacySettings.values(), "PrivacySettings", "nation")
        .sample({
          nation = 0;
          proposalsVisible = false;
          discussionsVisible = false;
          documentsVisible = false;
          calendarVisible = false;
          treasuryVisible = false;
          timestamp = 0;
        })
        .payload("nation", func s = s.nation)
        .payload("proposalsVisible", func s = s.proposalsVisible)
        .payload("discussionsVisible", func s = s.discussionsVisible)
        .payload("documentsVisible", func s = s.documentsVisible)
        .payload("calendarVisible", func s = s.calendarVisible)
        .payload("treasuryVisible", func s = s.treasuryVisible)
        .payload("timestamp", func s = s.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.NetworkNationProfile>("networkNationProfile", func () = networkNationProfiles.values(), "NetworkNationProfile", "nation")
        .sample({
          nation = 0;
          name = "";
          shortDescription = "";
          region = "";
          collaborationInterests = [];
          networkOptIn = false;
          timestamp = 0;
        })
        .payload("nation", func p = p.nation)
        .payload("name", func p = p.name)
        .payload("shortDescription", func p = p.shortDescription)
        .payload("region", func p = p.region)
        .payload("networkOptIn", func p = p.networkOptIn)
        .payload("timestamp", func p = p.timestamp)
        .public_()
        .build(),

      // Nation ownership records — which principal created each Nation. This
      // is the write gate for Nation configuration, so it is controller-only:
      // the Data Intelligence agent can answer aggregate questions while no
      // end user reads raw ownership rows.
      OQL.Entity.manual<Sovereign.NationOwnership>("nationOwnership", func () = nationOwners.values(), "NationOwnership", "nation")
        .sample({ nation = 0; creator = anyP; timestamp = 0 })
        .payload("nation", func o = o.nation)
        .payload("creator", func o = o.creator)
        .payload("timestamp", func o = o.timestamp)
        .controllerOnly()
        .build(),

      // Nation visual themes — wallpaper and theme preferences, kept separate
      // from governance and identity settings. The Nation id lives in the map
      // key, so iterate entries and promote it. Controller-only.
      OQL.Entity.manual<(Sovereign.NationId, Sovereign.NationTheme)>("nationTheme", func () = nationThemes.entries(), "NationTheme", "nation")
        .sample((0, { themeKey = ""; wallpaperKey = ""; blurEnabled = false }))
        .payload("nation", func ((nation, _)) = nation)
        .payload("themeKey", func ((_, t)) = t.themeKey)
        .payload("wallpaperKey", func ((_, t)) = t.wallpaperKey)
        .payload("blurEnabled", func ((_, t)) = t.blurEnabled)
        .controllerOnly()
        .build(),

      // Nation membership and voting configuration from the launcher. The
      // Nation id lives in the map key, so iterate entries and promote it.
      // Controller-only.
      OQL.Entity.manual<(Sovereign.NationId, Sovereign.MembershipVotingConfig)>("nationMembershipVoting", func () = nationMembershipVoting.entries(), "MembershipVotingConfig", "nation")
        .sample((0, { membershipModel = ""; votingModel = ""; quorumPercent = 0; approvalThresholdPercent = 0 }))
        .payload("nation", func ((nation, _)) = nation)
        .payload("membershipModel", func ((_, c)) = c.membershipModel)
        .payload("votingModel", func ((_, c)) = c.votingModel)
        .payload("quorumPercent", func ((_, c)) = c.quorumPercent)
        .payload("approvalThresholdPercent", func ((_, c)) = c.approvalThresholdPercent)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // Nation Files — the shared document storage layer. Each Nation has
      // its own independent file namespace and files are private by
      // default, so every Files entity is controller-only: the Data
      // Intelligence agent (acting as controller) can answer aggregate
      // questions while no end user reads another Nation's file metadata.
      // The off-chain content reference (`content : ExternalBlob`) is an
      // opaque blob handle, not queryable data, so it is omitted from the
      // projected columns; the metadata that describes a file is exposed.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Sovereign.NationFolder>("nationFolder", func () = nationFolders.values(), "NationFolder", "id")
        .sample({
          id = 0;
          nation = 0;
          parent = null;
          name = "";
          createdBy = anyP;
          timestamp = 0;
        })
        .payload("id", func f = f.id)
        .payload("nation", func f = f.nation)
        .payload("parent", func f = f.parent)
        .payload("name", func f = f.name)
        .payload("createdBy", func f = f.createdBy)
        .payload("timestamp", func f = f.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.NationFile>("nationFile", func () = nationFiles.values(), "NationFile", "id")
        .sample({
          id = 0;
          nation = 0;
          folder = null;
          name = "";
          size = 0;
          contentType = "";
          uploadedBy = anyP;
          content = "" : Sovereign.ExternalBlob;
          timestamp = 0;
        })
        .payload("id", func f = f.id)
        .payload("nation", func f = f.nation)
        .payload("folder", func f = f.folder)
        .payload("name", func f = f.name)
        .payload("size", func f = f.size)
        .payload("contentType", func f = f.contentType)
        .payload("uploadedBy", func f = f.uploadedBy)
        .payload("timestamp", func f = f.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.FileAttachment>("fileAttachment", func () = fileAttachments.values(), "FileAttachment", "id")
        .sample({
          id = 0;
          nation = 0;
          file = 0;
          target = #project(0);
          attachedBy = anyP;
          timestamp = 0;
        })
        .payload("id", func a = a.id)
        .payload("nation", func a = a.nation)
        .payload("file", func a = a.file)
        .payload(
          "target",
          func a = switch (a.target) {
            case (#proposal(id)) "proposal:" # id.toText();
            case (#discussionPost(id)) "discussionPost:" # id.toText();
            case (#project(id)) "project:" # id.toText();
            case (#calendarEvent(id)) "calendarEvent:" # id.toText();
            case (#document(id)) "document:" # id.toText();
          },
        )
        .payload("attachedBy", func a = a.attachedBy)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // DAO Constitution & Governance — additive to the Nation workspace
      // layer. A Nation's constitution, its amendment history, its roles
      // and delegations, its governance proposals and votes, its execution
      // requests and audit trail, its appeals and its Participation Census
      // are all Nation-scoped and private by default, so every entity here
      // is controller-only: the Data Intelligence agent (acting as
      // controller) can answer aggregate questions while no end user reads
      // another Nation's governance records. Variant fields are projected
      // as Text tags; nested rule sets and evidence arrays are omitted from
      // the projected columns (arrays and nested records are not supported
      // OQL column types).
      // -----------------------------------------------------------------

      OQL.Entity.manual<Sovereign.Constitution>("constitution", func () = constitutions.values(), "Constitution", "id")
        .sample({
          id = 0;
          nation = 0;
          version = 0;
          rules = ConstitutionLib.defaultRuleSet("custom");
          templateKey = "";
          confirmedBy = anyP;
          active = false;
          ratifications = null;
          timestamp = 0;
        })
        .payload("id", func c = c.id)
        .payload("nation", func c = c.nation)
        .payload("version", func c = c.version)
        .payload("templateKey", func c = c.templateKey)
        .payload("confirmedBy", func c = c.confirmedBy)
        .payload("active", func c = c.active)
        .payload("timestamp", func c = c.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.Amendment>("amendment", func () = amendments.values(), "Amendment", "id")
        .sample({
          id = 0;
          nation = 0;
          resultingVersion = 0;
          previousVersion = 0;
          summary = "";
          previousRules = ConstitutionLib.defaultRuleSet("custom");
          newRules = ConstitutionLib.defaultRuleSet("custom");
          authorizedBy = anyP;
          timestamp = 0;
        })
        .payload("id", func a = a.id)
        .payload("nation", func a = a.nation)
        .payload("resultingVersion", func a = a.resultingVersion)
        .payload("previousVersion", func a = a.previousVersion)
        .payload("summary", func a = a.summary)
        .payload("authorizedBy", func a = a.authorizedBy)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.GovernanceRole>("governanceRole", func () = governanceRoles.values(), "GovernanceRole", "id")
        .sample({
          id = 0;
          nation = 0;
          kind = #member;
          roleName = "";
          description = "";
          capabilities = [];
          isCustom = false;
          timestamp = 0;
        })
        .payload("id", func r = r.id)
        .payload("nation", func r = r.nation)
        .payload(
          "kind",
          func r = switch (r.kind) {
            case (#foundingAuthority) "foundingAuthority";
            case (#membershipAuthority) "membershipAuthority";
            case (#member) "member";
            case (#governanceDelegate) "governanceDelegate";
            case (#proposalSteward) "proposalSteward";
            case (#executionAuthority) "executionAuthority";
            case (#treasurySteward) "treasurySteward";
            case (#documentSteward) "documentSteward";
            case (#auditor) "auditor";
            case (#observer) "observer";
            case (#custom(id)) "custom:" # id.toText();
          },
        )
        .payload("roleName", func r = r.roleName)
        .payload("description", func r = r.description)
        .payload("isCustom", func r = r.isCustom)
        .payload("timestamp", func r = r.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.RoleAssignment>("roleAssignment", func () = roleAssignments.values(), "RoleAssignment", "id")
        .sample({ id = 0; nation = 0; member = anyP; role = 0; grantedBy = anyP; timestamp = 0 })
        .payload("id", func a = a.id)
        .payload("nation", func a = a.nation)
        .payload("member", func a = a.member)
        .payload("role", func a = a.role)
        .payload("grantedBy", func a = a.grantedBy)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.RoleDelegation>("roleDelegation", func () = roleDelegations.values(), "RoleDelegation", "id")
        .sample({
          id = 0;
          nation = 0;
          delegator = anyP;
          delegate = anyP;
          role = 0;
          capabilities = [];
          expiresAt = 0;
          active = false;
          timestamp = 0;
        })
        .payload("id", func d = d.id)
        .payload("nation", func d = d.nation)
        .payload("delegator", func d = d.delegator)
        .payload("delegate", func d = d.delegate)
        .payload("role", func d = d.role)
        .payload("expiresAt", func d = d.expiresAt)
        .payload("active", func d = d.active)
        .payload("timestamp", func d = d.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.GovernanceProposal>("governanceProposal", func () = governanceProposals.values(), "GovernanceProposal", "id")
        .sample({
          id = 0;
          nation = 0;
          title = "";
          summary = "";
          classification = "";
          status = #draft;
          proposer = anyP;
          constitutionVersion = 0;
          reviewPeriodDays = 0;
          discussionPeriodDays = 0;
          quorumPercent = 0;
          approvalThresholdPercent = 0;
          abstentionsCount = false;
          tieBreakRule = "";
          votesInFavor = 0;
          votesAgainst = 0;
          votesAbstain = 0;
          outcome = null;
          timestamp = 0;
        })
        .payload("id", func p = p.id)
        .payload("nation", func p = p.nation)
        .payload("title", func p = p.title)
        .payload("summary", func p = p.summary)
        .payload("classification", func p = p.classification)
        .payload(
          "status",
          func p = switch (p.status) {
            case (#draft) "draft";
            case (#review) "review";
            case (#discussion) "discussion";
            case (#voting) "voting";
            case (#passed) "passed";
            case (#rejected) "rejected";
            case (#withdrawn) "withdrawn";
          },
        )
        .payload("proposer", func p = p.proposer)
        .payload("constitutionVersion", func p = p.constitutionVersion)
        .payload("quorumPercent", func p = p.quorumPercent)
        .payload("approvalThresholdPercent", func p = p.approvalThresholdPercent)
        .payload("votesInFavor", func p = p.votesInFavor)
        .payload("votesAgainst", func p = p.votesAgainst)
        .payload("votesAbstain", func p = p.votesAbstain)
        .payload(
          "outcome",
          func p = switch (p.outcome) {
            case (null) "none";
            case (?o) switch (o) {
              case (#approved) "approved";
              case (#rejected) "rejected";
              case (#noQuorum) "noQuorum";
              case (#tied) "tied";
            };
          },
        )
        .payload("timestamp", func p = p.timestamp)
        .controllerOnly()
        .build(),

      // Confidential votes are counted but their voter is withheld from
      // public reads; this entity is controller-only, so the Data
      // Intelligence agent can answer aggregate questions while no end user
      // reads another Nation's vote records.
      OQL.Entity.manual<Sovereign.GovernanceVote>("governanceVote", func () = governanceVotes.values(), "GovernanceVote", "voteKey")
        .sample({ proposal = 0; nation = 0; voter = anyP; choice = #inFavor; confidential = false; timestamp = 0 })
        .payload("voteKey", func v = v.proposal.toText() # ":" # v.voter.toText())
        .payload("proposal", func v = v.proposal)
        .payload("nation", func v = v.nation)
        .payload("voter", func v = v.voter)
        .payload(
          "choice",
          func v = switch (v.choice) {
            case (#inFavor) "inFavor";
            case (#against) "against";
            case (#abstain) "abstain";
          },
        )
        .payload("confidential", func v = v.confidential)
        .payload("timestamp", func v = v.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.ExecutionRequest>("executionRequest", func () = executionRequests.values(), "ExecutionRequest", "id")
        .sample({
          id = 0;
          nation = 0;
          proposal = 0;
          status = #pendingAuthorization;
          requestedBy = anyP;
          authorizedBy = null;
          highRisk = false;
          timelockUntil = null;
          cancelledBy = null;
          constitutionVersion = 0;
          timestamp = 0;
        })
        .payload("id", func e = e.id)
        .payload("nation", func e = e.nation)
        .payload("proposal", func e = e.proposal)
        .payload(
          "status",
          func e = switch (e.status) {
            case (#pendingAuthorization) "pendingAuthorization";
            case (#timelocked) "timelocked";
            case (#executed) "executed";
            case (#cancelled) "cancelled";
            case (#paused) "paused";
            case (#rejected) "rejected";
          },
        )
        .payload("requestedBy", func e = e.requestedBy)
        .payload("authorizedBy", func e = e.authorizedBy)
        .payload("highRisk", func e = e.highRisk)
        .payload("timelockUntil", func e = e.timelockUntil)
        .payload("cancelledBy", func e = e.cancelledBy)
        .payload("constitutionVersion", func e = e.constitutionVersion)
        .payload("timestamp", func e = e.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.ExecutionAuditEntry>("executionAudit", func () = executionAudit.values(), "ExecutionAuditEntry", "id")
        .sample({ id = 0; nation = 0; request = 0; action = ""; actorPrincipal = anyP; note = ""; timestamp = 0 })
        .payload("id", func a = a.id)
        .payload("nation", func a = a.nation)
        .payload("request", func a = a.request)
        .payload("action", func a = a.action)
        .payload("actorPrincipal", func a = a.actorPrincipal)
        .payload("note", func a = a.note)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.Appeal>("appeal", func () = appeals.values(), "Appeal", "id")
        .sample({
          id = 0;
          nation = 0;
          kind = #membershipRejection;
          status = #submitted;
          appellant = anyP;
          subjectId = 0;
          summary = "";
          evidence = [];
          recusals = [];
          decidedBy = null;
          decisionNote = null;
          timestamp = 0;
        })
        .payload("id", func a = a.id)
        .payload("nation", func a = a.nation)
        .payload(
          "kind",
          func a = switch (a.kind) {
            case (#membershipRejection) "membershipRejection";
            case (#inactivity) "inactivity";
            case (#governanceDecision) "governanceDecision";
          },
        )
        .payload(
          "status",
          func a = switch (a.status) {
            case (#submitted) "submitted";
            case (#underReview) "underReview";
            case (#upheld) "upheld";
            case (#denied) "denied";
            case (#withdrawn) "withdrawn";
          },
        )
        .payload("appellant", func a = a.appellant)
        .payload("subjectId", func a = a.subjectId)
        .payload("summary", func a = a.summary)
        .payload("decidedBy", func a = a.decidedBy)
        .payload("decisionNote", func a = a.decisionNote)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      // The Participation Census is a privacy-aware accountability record:
      // confidential entries are recorded as participation without exposing
      // the detail. The entity is controller-only so the Data Intelligence
      // agent can answer aggregate questions while no end user reads another
      // Nation's census rows.
      OQL.Entity.manual<Sovereign.CensusEntry>("censusEntry", func () = censusEntries.values(), "CensusEntry", "id")
        .sample({
          id = 0;
          nation = 0;
          kind = #activity;
          subject = anyP;
          referenceId = 0;
          summary = "";
          confidential = false;
          constitutionVersion = 0;
          timestamp = 0;
        })
        .payload("id", func c = c.id)
        .payload("nation", func c = c.nation)
        .payload(
          "kind",
          func c = switch (c.kind) {
            case (#membershipApproval) "membershipApproval";
            case (#activity) "activity";
            case (#proposal) "proposal";
            case (#vote) "vote";
            case (#delegation) "delegation";
            case (#permissionChange) "permissionChange";
            case (#dispute) "dispute";
            case (#executionOutcome) "executionOutcome";
          },
        )
        .payload("subject", func c = c.subject)
        .payload("referenceId", func c = c.referenceId)
        .payload("summary", func c = c.summary)
        .payload("confidential", func c = c.confidential)
        .payload("constitutionVersion", func c = c.constitutionVersion)
        .payload("timestamp", func c = c.timestamp)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // Constitutional enforcement — membership onboarding, per-member
      // admission, one recorded vote per member per decision, and the
      // append-only per-Nation governance history. Every record is
      // Nation-scoped and private by default, so every entity here is
      // controller-only: the Data Intelligence agent (acting as controller)
      // can answer aggregate questions while no end user reads another
      // Nation's onboarding or governance records. Variant fields are
      // projected as Text tags; the `approvers : [Principal]` array on
      // JoinRequest is omitted (arrays are not a supported OQL column type).
      // -----------------------------------------------------------------

      OQL.Entity.manual<Sovereign.JoinRequest>("joinRequest", func () = joinRequests.values(), "JoinRequest", "id")
        .sample({
          id = 0;
          nation = 0;
          applicant = anyP;
          displayName = "";
          message = "";
          status = #pendingReview;
          approvers = [];
          requiredApprovals = 0;
          constitutionVersion = 0;
          expiresAt = 0;
          timestamp = 0;
        })
        .payload("id", func r = r.id)
        .payload("nation", func r = r.nation)
        .payload("applicant", func r = r.applicant)
        .payload("displayName", func r = r.displayName)
        .payload("message", func r = r.message)
        .payload(
          "status",
          func r = switch (r.status) {
            case (#pendingReview) "pendingReview";
            case (#underReview) "underReview";
            case (#approved) "approved";
            case (#active) "active";
            case (#rejected) "rejected";
            case (#withdrawn) "withdrawn";
            case (#expired) "expired";
          },
        )
        .payload("requiredApprovals", func r = r.requiredApprovals)
        .payload("constitutionVersion", func r = r.constitutionVersion)
        .payload("expiresAt", func r = r.expiresAt)
        .payload("timestamp", func r = r.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.MembershipInvitation>("membershipInvitation", func () = membershipInvitations.values(), "MembershipInvitation", "id")
        .sample({
          id = 0;
          nation = 0;
          token = "";
          invitedEmail = ?"";
          acceptedBy = null;
          issuedBy = anyP;
          expiresAt = 0;
          active = false;
          timestamp = 0;
        })
        .payload("id", func i = i.id)
        .payload("nation", func i = i.nation)
        .payload("invitedEmail", func i = i.invitedEmail)
        .payload("acceptedBy", func i = i.acceptedBy)
        .payload("issuedBy", func i = i.issuedBy)
        .payload("expiresAt", func i = i.expiresAt)
        .payload("active", func i = i.active)
        .payload("timestamp", func i = i.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.MemberAdmission>("memberAdmission", func () = memberAdmissions.values(), "MemberAdmission", "id")
        .sample({
          id = 0;
          nation = 0;
          member = anyP;
          admittedAt = 0;
          constitutionVersion = 0;
          timestamp = 0;
        })
        .payload("id", func a = a.id)
        .payload("nation", func a = a.nation)
        .payload("member", func a = a.member)
        .payload("admittedAt", func a = a.admittedAt)
        .payload("constitutionVersion", func a = a.constitutionVersion)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.RecordedVote>("recordedVote", func () = recordedVotes.values(), "RecordedVote", "id")
        .sample({
          id = 0;
          nation = 0;
          decision = #governanceProposal(0);
          voter = anyP;
          choice = #inFavor;
          confidential = false;
          timestamp = 0;
        })
        .payload("id", func v = v.id)
        .payload("nation", func v = v.nation)
        .payload(
          "decision",
          func v = switch (v.decision) {
            case (#governanceProposal(id)) "governanceProposal:" # id.toText();
            case (#nationProposal(id)) "nationProposal:" # id.toText();
          },
        )
        .payload("voter", func v = v.voter)
        .payload(
          "choice",
          func v = switch (v.choice) {
            case (#inFavor) "inFavor";
            case (#against) "against";
            case (#abstain) "abstain";
          },
        )
        .payload("confidential", func v = v.confidential)
        .payload("timestamp", func v = v.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.GovernanceHistoryEntry>("governanceHistory", func () = governanceHistory.values(), "GovernanceHistoryEntry", "id")
        .sample({
          id = 0;
          nation = 0;
          kind = #appointment;
          actorPrincipal = anyP;
          referenceId = 0;
          summary = "";
          constitutionVersion = 0;
          timestamp = 0;
        })
        .payload("id", func h = h.id)
        .payload("nation", func h = h.nation)
        .payload(
          "kind",
          func h = switch (h.kind) {
            case (#appointment) "appointment";
            case (#acceptance) "acceptance";
            case (#approval) "approval";
            case (#rejection) "rejection";
            case (#vote) "vote";
            case (#amendment) "amendment";
          },
        )
        .payload("actorPrincipal", func h = h.actorPrincipal)
        .payload("referenceId", func h = h.referenceId)
        .payload("summary", func h = h.summary)
        .payload("constitutionVersion", func h = h.constitutionVersion)
        .payload("timestamp", func h = h.timestamp)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // DAO lifecycle & constitutional continuity — member departures and
      // emergency suspensions. Both are Nation-scoped and private by
      // default, so each entity is controller-only: the Data Intelligence
      // agent (acting as controller) can answer aggregate questions while no
      // end user reads another Nation's departure or emergency records.
      // Variant fields are projected as Text tags; the `affectedAccounts`
      // and `affectedFunctions` arrays and the `auditTrail` array on
      // EmergencySuspension are omitted (arrays are not a supported OQL
      // column type).
      // -----------------------------------------------------------------

      OQL.Entity.manual<Sovereign.MemberDeparture>("memberDeparture", func () = memberDepartures.values(), "MemberDeparture", "id")
        .sample({
          id = 0;
          nation = 0;
          member = anyP;
          kind = #voluntaryDeparture;
          status = #notice;
          notice = "";
          reviewNote = "";
          appealReference = null;
          effectiveAt = 0;
          permissionRevokedAt = null;
          recordedBy = anyP;
          timestamp = 0;
        })
        .payload("id", func d = d.id)
        .payload("nation", func d = d.nation)
        .payload("member", func d = d.member)
        .payload(
          "kind",
          func d = switch (d.kind) {
            case (#voluntaryDeparture) "voluntaryDeparture";
            case (#retirement) "retirement";
            case (#suspension) "suspension";
            case (#constitutionalRemoval) "constitutionalRemoval";
          },
        )
        .payload(
          "status",
          func d = switch (d.status) {
            case (#notice) "notice";
            case (#underReview) "underReview";
            case (#effective) "effective";
            case (#appealed) "appealed";
            case (#withdrawn) "withdrawn";
          },
        )
        .payload("notice", func d = d.notice)
        .payload("reviewNote", func d = d.reviewNote)
        .payload("appealReference", func d = d.appealReference)
        .payload("effectiveAt", func d = d.effectiveAt)
        .payload("permissionRevokedAt", func d = d.permissionRevokedAt)
        .payload("recordedBy", func d = d.recordedBy)
        .payload("timestamp", func d = d.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.EmergencySuspension>("emergencySuspension", func () = emergencySuspensions.values(), "EmergencySuspension", "id")
        .sample({
          id = 0;
          nation = 0;
          reason = "";
          affectedAccounts = [];
          affectedFunctions = [];
          approvingAuthorities = [];
          status = #active;
          expiresAt = 0;
          auditTrail = [];
          restoration = null;
          requestedBy = anyP;
          timestamp = 0;
        })
        .payload("id", func s = s.id)
        .payload("nation", func s = s.nation)
        .payload("reason", func s = s.reason)
        .payload(
          "status",
          func s = switch (s.status) {
            case (#active) "active";
            case (#restored) "restored";
            case (#expired) "expired";
          },
        )
        .payload("expiresAt", func s = s.expiresAt)
        .payload("requestedBy", func s = s.requestedBy)
        .payload("timestamp", func s = s.timestamp)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // DAO lifecycle & constitutional continuity — lifecycle state,
      // authority positions and term events, the succession and recovery
      // plan, constitution versions, amendment proposals and dissolutions.
      // Every record is Nation-scoped and private by default, so each
      // entity is controller-only: the Data Intelligence agent (acting as
      // controller) can answer aggregate questions while no end user reads
      // another Nation's continuity records. Variant fields are projected
      // as Text tags; nested rule sets, change lists, ratification lists
      // and other arrays are omitted (arrays and nested records are not
      // supported OQL column types).
      // -----------------------------------------------------------------

      OQL.Entity.manual<Sovereign.NationLifecycle>("nationLifecycle", func () = nationLifecycles.values(), "NationLifecycle", "nation")
        .sample({
          nation = 0;
          state = #draft;
          enteredAt = 0;
          reason = "";
          causedBy = anyP;
          constitutionVersion = 0;
          timestamp = 0;
        })
        .payload("nation", func l = l.nation)
        .payload(
          "state",
          func l = switch (l.state) {
            case (#draft) "draft";
            case (#pendingActivation) "pendingActivation";
            case (#active) "active";
            case (#restrictedGovernance) "restrictedGovernance";
            case (#temporarilySuspended) "temporarilySuspended";
            case (#pendingDissolution) "pendingDissolution";
            case (#archived) "archived";
          },
        )
        .payload("enteredAt", func l = l.enteredAt)
        .payload("reason", func l = l.reason)
        .payload("causedBy", func l = l.causedBy)
        .payload("constitutionVersion", func l = l.constitutionVersion)
        .payload("timestamp", func l = l.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.AuthorityPosition>("authorityPosition", func () = authorityPositions.values(), "AuthorityPosition", "id")
        .sample({
          id = 0;
          nation = 0;
          seatLabel = "";
          termStart = 0;
          termEnd = 0;
          holder = null;
          holderDisplayLabel = "";
          status = #vacant;
          timestamp = 0;
        })
        .payload("id", func p = p.id)
        .payload("nation", func p = p.nation)
        .payload("seatLabel", func p = p.seatLabel)
        .payload("termStart", func p = p.termStart)
        .payload("termEnd", func p = p.termEnd)
        .payload("holder", func p = p.holder)
        .payload("holderDisplayLabel", func p = p.holderDisplayLabel)
        .payload(
          "status",
          func p = switch (p.status) {
            case (#vacant) "vacant";
            case (#filled) "filled";
            case (#suspended) "suspended";
            case (#retired) "retired";
          },
        )
        .payload("timestamp", func p = p.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.AuthorityTermEvent>("authorityTermEvent", func () = authorityTermEvents.values(), "AuthorityTermEvent", "id")
        .sample({
          id = 0;
          nation = 0;
          position = 0;
          kind = #appointment;
          subject = anyP;
          actingPrincipal = anyP;
          reason = "";
          approvals = [];
          constitutionVersion = 0;
          timestamp = 0;
        })
        .payload("id", func e = e.id)
        .payload("nation", func e = e.nation)
        .payload("position", func e = e.position)
        .payload(
          "kind",
          func e = switch (e.kind) {
            case (#appointment) "appointment";
            case (#acceptance) "acceptance";
            case (#resignation) "resignation";
            case (#retirement) "retirement";
            case (#replacement) "replacement";
            case (#removal) "removal";
          },
        )
        .payload("subject", func e = e.subject)
        .payload("actingPrincipal", func e = e.actingPrincipal)
        .payload("reason", func e = e.reason)
        .payload("constitutionVersion", func e = e.constitutionVersion)
        .payload("timestamp", func e = e.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.SuccessionRecoveryPlan>("successionPlan", func () = successionPlans.values(), "SuccessionRecoveryPlan", "nation")
        .sample({
          nation = 0;
          designatedSuccessors = [];
          alternateAuthorities = [];
          membershipCouncil = [];
          recoveryTrustees = [];
          recoveryApprovalThreshold = 0;
          identityRecoveryProcedure = "";
          ratifications = [];
          ratified = false;
          timestamp = 0;
        })
        .payload("nation", func p = p.nation)
        .payload("recoveryApprovalThreshold", func p = p.recoveryApprovalThreshold)
        .payload("identityRecoveryProcedure", func p = p.identityRecoveryProcedure)
        .payload("ratified", func p = p.ratified)
        .payload("timestamp", func p = p.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.ConstitutionVersion>("constitutionVersion", func () = constitutionVersions.values(), "ConstitutionVersion", "id")
        .sample({
          id = 0;
          nation = 0;
          version = 0;
          rules = ConstitutionLib.defaultRuleSet("custom");
          producedByAmendment = null;
          authorizingAuthority = anyP;
          effectiveDate = 0;
          ratifications = [];
          timestamp = 0;
        })
        .payload("id", func v = v.id)
        .payload("nation", func v = v.nation)
        .payload("version", func v = v.version)
        .payload("producedByAmendment", func v = v.producedByAmendment)
        .payload("authorizingAuthority", func v = v.authorizingAuthority)
        .payload("effectiveDate", func v = v.effectiveDate)
        .payload("timestamp", func v = v.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.AmendmentProposal>("amendmentProposal", func () = amendmentProposals.values(), "AmendmentProposal", "id")
        .sample({
          id = 0;
          nation = 0;
          title = "";
          summary = "";
          baseConstitutionVersion = 0;
          changes = [];
          discussionThread = null;
          votingEligibility = "";
          quorumPercent = 0;
          approvalThresholdPercent = 0;
          votingDeadline = 0;
          abstentionHandling = #excludedFromDenominator;
          status = #discussion;
          ratifications = [];
          effectiveDate = null;
          proposer = anyP;
          timestamp = 0;
        })
        .payload("id", func a = a.id)
        .payload("nation", func a = a.nation)
        .payload("title", func a = a.title)
        .payload("summary", func a = a.summary)
        .payload("baseConstitutionVersion", func a = a.baseConstitutionVersion)
        .payload("votingEligibility", func a = a.votingEligibility)
        .payload("quorumPercent", func a = a.quorumPercent)
        .payload("approvalThresholdPercent", func a = a.approvalThresholdPercent)
        .payload("votingDeadline", func a = a.votingDeadline)
        .payload(
          "abstentionHandling",
          func a = switch (a.abstentionHandling) {
            case (#countTowardQuorum) "countTowardQuorum";
            case (#excludedFromDenominator) "excludedFromDenominator";
          },
        )
        .payload(
          "status",
          func a = switch (a.status) {
            case (#discussion) "discussion";
            case (#voting) "voting";
            case (#ratified) "ratified";
            case (#rejected) "rejected";
            case (#withdrawn) "withdrawn";
          },
        )
        .payload("effectiveDate", func a = a.effectiveDate)
        .payload("proposer", func a = a.proposer)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.Dissolution>("dissolution", func () = dissolutions.values(), "Dissolution", "id")
        .sample({
          id = 0;
          nation = 0;
          proposal = "";
          explanation = "";
          memberNotifiedAt = null;
          status = #proposed;
          tally = {
            votesInFavor = 0;
            votesAgainst = 0;
            votesAbstain = 0;
            quorumPercent = 0;
            approvalThresholdPercent = 0;
          };
          coolingOffEnd = 0;
          obligationsReview = null;
          dataExportReference = null;
          finalConfirmation = null;
          archivedAt = null;
          proposer = anyP;
          timestamp = 0;
        })
        .payload("id", func d = d.id)
        .payload("nation", func d = d.nation)
        .payload("proposal", func d = d.proposal)
        .payload("explanation", func d = d.explanation)
        .payload("memberNotifiedAt", func d = d.memberNotifiedAt)
        .payload(
          "status",
          func d = switch (d.status) {
            case (#proposed) "proposed";
            case (#coolingOff) "coolingOff";
            case (#voting) "voting";
            case (#approved) "approved";
            case (#archived) "archived";
            case (#rejected) "rejected";
            case (#withdrawn) "withdrawn";
          },
        )
        .payload("votesInFavor", func d = d.tally.votesInFavor)
        .payload("votesAgainst", func d = d.tally.votesAgainst)
        .payload("votesAbstain", func d = d.tally.votesAbstain)
        .payload("coolingOffEnd", func d = d.coolingOffEnd)
        .payload("dataExportReference", func d = d.dataExportReference)
        .payload("archivedAt", func d = d.archivedAt)
        .payload("proposer", func d = d.proposer)
        .payload("timestamp", func d = d.timestamp)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // Founding council — the founding setup and the founding authority
      // appointments. Both are Nation-scoped and private by default, so each
      // entity is controller-only. Variant fields are projected as Text tags.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Sovereign.FoundingSetup>("foundingSetup", func () = foundingSetups.values(), "FoundingSetup", "nation")
        .sample({
          nation = 0;
          status = #foundingSetup;
          foundingAuthority = anyP;
          setupExpiresAt = 0;
          activatedConstitutionVersion = null;
          timestamp = 0;
        })
        .payload("nation", func s = s.nation)
        .payload(
          "status",
          func s = switch (s.status) {
            case (#foundingSetup) "foundingSetup";
            case (#activated) "activated";
            case (#cancelled) "cancelled";
            case (#expired) "expired";
          },
        )
        .payload("foundingAuthority", func s = s.foundingAuthority)
        .payload("setupExpiresAt", func s = s.setupExpiresAt)
        .payload("activatedConstitutionVersion", func s = s.activatedConstitutionVersion)
        .payload("timestamp", func s = s.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Sovereign.FoundingAppointment>("foundingAppointment", func () = foundingAppointments.values(), "FoundingAppointment", "id")
        .sample({
          id = 0;
          nation = 0;
          authority = anyP;
          appointmentLabel = "";
          status = #pending;
          expiresAt = 0;
          invitationToken = "";
          invitedEmail = null;
          acceptedAt = null;
          timestamp = 0;
        })
        .payload("id", func a = a.id)
        .payload("nation", func a = a.nation)
        .payload("authority", func a = a.authority)
        .payload("appointmentLabel", func a = a.appointmentLabel)
        .payload(
          "status",
          func a = switch (a.status) {
            case (#pending) "pending";
            case (#accepted) "accepted";
            case (#declined) "declined";
            case (#expired) "expired";
            case (#replaced) "replaced";
          },
        )
        .payload("expiresAt", func a = a.expiresAt)
        .payload("invitedEmail", func a = a.invitedEmail)
        .payload("acceptedAt", func a = a.acceptedAt)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // Collective intelligence & collaboration — expertise, relationships,
      // projects, tasks, messaging, secure sharing, published expertise,
      // cross-Nation collaboration requests, the append-only action log and
      // the capability registry. Every record is Nation-scoped and private by
      // default, so each entity is controller-only: the Data Intelligence
      // agent (acting as controller) can answer aggregate questions while no
      // end user reads another Nation's collective records. Variant fields
      // are projected as Text tags; array fields (project members, project
      // participants, conversation participants and read markers) are omitted
      // because arrays are not a supported OQL column type.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Collective.ExpertiseEntry>("expertiseEntry", func () = expertiseEntries.values(), "ExpertiseEntry", "id")
        .sample({
          id = 0;
          nation = 0;
          member = anyP;
          labelText = "";
          provenance = #selfReported;
          credentialReference = null;
          timestamp = 0;
        })
        .payload("id", func e = e.id)
        .payload("nation", func e = e.nation)
        .payload("member", func e = e.member)
        .payload("labelText", func e = e.labelText)
        .payload(
          "provenance",
          func e = switch (e.provenance) {
            case (#verified) "verified";
            case (#selfReported) "selfReported";
            case (#aiSuggested) "aiSuggested";
          },
        )
        .payload("credentialReference", func e = e.credentialReference)
        .payload("timestamp", func e = e.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.ExpertiseCorrection>("expertiseCorrection", func () = expertiseCorrections.values(), "ExpertiseCorrection", "id")
        .sample({
          id = 0;
          nation = 0;
          member = anyP;
          labelText = "";
          kind = #corrected;
          note = null;
          correctedBy = anyP;
          timestamp = 0;
        })
        .payload("id", func c = c.id)
        .payload("nation", func c = c.nation)
        .payload("member", func c = c.member)
        .payload("labelText", func c = c.labelText)
        .payload(
          "kind",
          func c = switch (c.kind) {
            case (#corrected) "corrected";
            case (#removed) "removed";
          },
        )
        .payload("note", func c = c.note)
        .payload("correctedBy", func c = c.correctedBy)
        .payload("timestamp", func c = c.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.MemberAvailability>("memberAvailability", func () = memberAvailabilities.values(), "MemberAvailability", "id")
        .sample({ id = 0; nation = 0; member = anyP; availabilityLabel = ""; hoursPerWeek = null; timestamp = 0 })
        .payload("id", func a = a.id)
        .payload("nation", func a = a.nation)
        .payload("member", func a = a.member)
        .payload("availabilityLabel", func a = a.availabilityLabel)
        .payload("hoursPerWeek", func a = a.hoursPerWeek)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.MemberAffiliation>("memberAffiliation", func () = memberAffiliations.values(), "MemberAffiliation", "id")
        .sample({ id = 0; nation = 0; member = anyP; organizationName = ""; roleLabel = ""; timestamp = 0 })
        .payload("id", func a = a.id)
        .payload("nation", func a = a.nation)
        .payload("member", func a = a.member)
        .payload("organizationName", func a = a.organizationName)
        .payload("roleLabel", func a = a.roleLabel)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.Relationship>("relationship", func () = relationships.values(), "Relationship", "id")
        .sample({
          id = 0;
          nation = 0;
          memberA = anyP;
          memberB = anyP;
          kind = #colleague;
          confirmedByA = false;
          confirmedByB = false;
          contextNote = "";
          timestamp = 0;
        })
        .payload("id", func r = r.id)
        .payload("nation", func r = r.nation)
        .payload("memberA", func r = r.memberA)
        .payload("memberB", func r = r.memberB)
        .payload(
          "kind",
          func r = switch (r.kind) {
            case (#colleague) "colleague";
            case (#mentor) "mentor";
            case (#collaborator) "collaborator";
          },
        )
        .payload("confirmedByA", func r = r.confirmedByA)
        .payload("confirmedByB", func r = r.confirmedByB)
        .payload("contextNote", func r = r.contextNote)
        .payload("timestamp", func r = r.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.Project>("project", func () = projects.values(), "Project", "id")
        .sample({
          id = 0;
          nation = 0;
          title = "";
          description = "";
          owner = anyP;
          members = [];
          contextNote = "";
          timestamp = 0;
        })
        .payload("id", func p = p.id)
        .payload("nation", func p = p.nation)
        .payload("title", func p = p.title)
        .payload("description", func p = p.description)
        .payload("owner", func p = p.owner)
        .payload("contextNote", func p = p.contextNote)
        .payload("timestamp", func p = p.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.Task>("task", func () = tasks.values(), "Task", "id")
        .sample({
          id = 0;
          nation = 0;
          project = 0;
          title = "";
          assignee = anyP;
          dueDate = 0;
          status = #open;
          timestamp = 0;
        })
        .payload("id", func t = t.id)
        .payload("nation", func t = t.nation)
        .payload("project", func t = t.project)
        .payload("title", func t = t.title)
        .payload("assignee", func t = t.assignee)
        .payload("dueDate", func t = t.dueDate)
        .payload(
          "status",
          func t = switch (t.status) {
            case (#open) "open";
            case (#inProgress) "inProgress";
            case (#done) "done";
          },
        )
        .payload("timestamp", func t = t.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.ProjectHistory>("projectHistory", func () = projectHistory.values(), "ProjectHistory", "id")
        .sample({
          id = 0;
          nation = 0;
          project = 0;
          title = "";
          participants = [];
          summary = "";
          completedAt = 0;
          timestamp = 0;
        })
        .payload("id", func h = h.id)
        .payload("nation", func h = h.nation)
        .payload("project", func h = h.project)
        .payload("title", func h = h.title)
        .payload("summary", func h = h.summary)
        .payload("completedAt", func h = h.completedAt)
        .payload("timestamp", func h = h.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.Conversation>("conversation", func () = conversations.values(), "Conversation", "id")
        .sample({
          id = 0;
          nation = 0;
          kind = #direct;
          title = "";
          participants = [];
          project = null;
          readMarkers = [];
          timestamp = 0;
        })
        .payload("id", func c = c.id)
        .payload("nation", func c = c.nation)
        .payload(
          "kind",
          func c = switch (c.kind) {
            case (#direct) "direct";
            case (#group) "group";
          },
        )
        .payload("title", func c = c.title)
        .payload("project", func c = c.project)
        .payload("timestamp", func c = c.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.Message>("message", func () = messages.values(), "Message", "id")
        .sample({ id = 0; nation = 0; conversation = 0; sender = anyP; body = ""; timestamp = 0 })
        .payload("id", func m = m.id)
        .payload("nation", func m = m.nation)
        .payload("conversation", func m = m.conversation)
        .payload("sender", func m = m.sender)
        .payload("body", func m = m.body)
        .payload("timestamp", func m = m.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.ShareRecord>("shareRecord", func () = shareRecords.values(), "ShareRecord", "id")
        .sample({
          id = 0;
          nation = 0;
          resourceKind = #document;
          resourceId = 0;
          recipient = #member(anyP);
          grantedBy = anyP;
          outcome = #allowed;
          reason = "";
          revoked = false;
          timestamp = 0;
        })
        .payload("id", func s = s.id)
        .payload("nation", func s = s.nation)
        .payload(
          "resourceKind",
          func s = switch (s.resourceKind) {
            case (#document) "document";
            case (#file) "file";
            case (#project) "project";
            case (#task) "task";
            case (#conversation) "conversation";
          },
        )
        .payload("resourceId", func s = s.resourceId)
        .payload(
          "recipient",
          func s = switch (s.recipient) {
            case (#member(p)) "member:" # p.toText();
            case (#team(id)) "team:" # id.toText();
            case (#nation(id)) "nation:" # id.toText();
          },
        )
        .payload("grantedBy", func s = s.grantedBy)
        .payload(
          "outcome",
          func s = switch (s.outcome) {
            case (#allowed) "allowed";
            case (#denied) "denied";
          },
        )
        .payload("reason", func s = s.reason)
        .payload("revoked", func s = s.revoked)
        .payload("timestamp", func s = s.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.PublishedExpertise>("publishedExpertise", func () = publishedExpertise.values(), "PublishedExpertise", "id")
        .sample({
          id = 0;
          nation = 0;
          labelText = "";
          description = "";
          member = null;
          published = false;
          timestamp = 0;
        })
        .payload("id", func e = e.id)
        .payload("nation", func e = e.nation)
        .payload("labelText", func e = e.labelText)
        .payload("description", func e = e.description)
        .payload("member", func e = e.member)
        .payload("published", func e = e.published)
        .payload("timestamp", func e = e.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.CollaborationRequest>("collaborationRequest", func () = collaborationRequests.values(), "CollaborationRequest", "id")
        .sample({
          id = 0;
          requestingNation = 0;
          targetNation = 0;
          requestingPrincipal = anyP;
          requestingApprover = null;
          targetApprover = null;
          status = #pending;
          sharedScope = "";
          timestamp = 0;
        })
        .payload("id", func r = r.id)
        .payload("requestingNation", func r = r.requestingNation)
        .payload("targetNation", func r = r.targetNation)
        .payload("requestingPrincipal", func r = r.requestingPrincipal)
        .payload("requestingApprover", func r = r.requestingApprover)
        .payload("targetApprover", func r = r.targetApprover)
        .payload(
          "status",
          func r = switch (r.status) {
            case (#pending) "pending";
            case (#approved) "approved";
            case (#declined) "declined";
          },
        )
        .payload("sharedScope", func r = r.sharedScope)
        .payload("timestamp", func r = r.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Collective.ActionLogEntry>("actionLog", func () = actionLog.values(), "ActionLogEntry", "id")
        .sample({
          id = 0;
          actorPrincipal = anyP;
          nation = 0;
          kind = #share;
          targetDescription = "";
          outcome = "";
          timestamp = 0;
        })
        .payload("id", func a = a.id)
        .payload("actorPrincipal", func a = a.actorPrincipal)
        .payload("nation", func a = a.nation)
        .payload(
          "kind",
          func a = switch (a.kind) {
            case (#share) "share";
            case (#permissionCheck) "permissionCheck";
            case (#crossNationApproval) "crossNationApproval";
            case (#roleChange) "roleChange";
            case (#aiSuggestedAction) "aiSuggestedAction";
          },
        )
        .payload("targetDescription", func a = a.targetDescription)
        .payload("outcome", func a = a.outcome)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      // The capability registry is a catalogue of what the operating system
      // can do, not of anyone's data, so it is public: any signed-in member
      // reads it through listCapabilities / getCapability.
      OQL.Entity.manual<Collective.CapabilityRegistryEntry>("capabilityRegistry", func () = capabilityRegistry.values(), "CapabilityRegistryEntry", "id")
        .sample({
          id = 0;
          capabilityKey = "";
          displayName = "";
          description = "";
          requiredPermission = "";
          availability = #available;
          route = "";
          timestamp = 0;
        })
        .payload("id", func e = e.id)
        .payload("capabilityKey", func e = e.capabilityKey)
        .payload("displayName", func e = e.displayName)
        .payload("description", func e = e.description)
        .payload("requiredPermission", func e = e.requiredPermission)
        .payload(
          "availability",
          func e = switch (e.availability) {
            case (#available) "available";
            case (#preview) "preview";
            case (#unavailable) "unavailable";
          },
        )
        .payload("route", func e = e.route)
        .payload("timestamp", func e = e.timestamp)
        .public_()
        .build(),

      // -----------------------------------------------------------------
      // Living Intelligence Engine — inference usage metering and quota
      // settings. Usage records are strictly private per owner, matching the
      // owner-scoped usage endpoints. The quota settings are a single
      // administrator-configured record, so they are controller-only.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Engine.InferenceUsageRecord>("inferenceUsage", func () = inferenceUsage.values(), "InferenceUsageRecord", "id")
        .sample({
          id = 0;
          owner = anyP;
          nation = 0;
          capabilityKey = "";
          metering = {
            source = #deterministicFallback;
            model = "";
            promptTokens = 0;
            completionTokens = 0;
            latencyMs = 0;
            estimatedCostMicros = 0;
          };
          timestamp = 0;
        })
        .payload("id", func r = r.id)
        .payload("owner", func r = r.owner)
        .payload("nation", func r = r.nation)
        .payload("capabilityKey", func r = r.capabilityKey)
        .payload(
          "source",
          func r = switch (r.metering.source) {
            case (#inference) "inference";
            case (#deterministicFallback) "deterministicFallback";
          },
        )
        .payload("model", func r = r.metering.model)
        .payload("promptTokens", func r = r.metering.promptTokens)
        .payload("completionTokens", func r = r.metering.completionTokens)
        .payload("latencyMs", func r = r.metering.latencyMs)
        .payload("estimatedCostMicros", func r = r.metering.estimatedCostMicros)
        .payload("timestamp", func r = r.timestamp)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      OQL.Entity.manual<Engine.InferenceQuotaSettings>("inferenceQuotaSettings", func () = [inferenceQuotaSettings.settings].values(), "InferenceQuotaSettings", "perPersonRequestLimit")
        .sample({
          perPersonRequestLimit = 0;
          perPersonTokenBudget = 0;
          perNationRequestLimit = 0;
          perNationTokenBudget = 0;
          globalSpendingCapMicros = 0;
          estimatedCostPerThousandTokensMicros = 0;
        })
        .payload("perPersonRequestLimit", func s = s.perPersonRequestLimit)
        .payload("perPersonTokenBudget", func s = s.perPersonTokenBudget)
        .payload("perNationRequestLimit", func s = s.perNationRequestLimit)
        .payload("perNationTokenBudget", func s = s.perNationTokenBudget)
        .payload("globalSpendingCapMicros", func s = s.globalSpendingCapMicros)
        .payload("estimatedCostPerThousandTokensMicros", func s = s.estimatedCostPerThousandTokensMicros)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // Administrator Intelligence Gateway — provider configuration,
      // per-surface assignment, the gateway state, voice metering, the
      // synchronized drafts and the conversational profile facts. Provider
      // configuration and the gateway state are administrator-only, so they
      // are controller-only. A stored credential secret is never projected:
      // only the write-only credential view (stored flag, masked hint and
      // timestamps) is exposed. Drafts and profile facts are strictly private
      // per owner, matching the owner-scoped endpoints.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Intelligence.ProviderConfig>("intelligenceProviderConfig", func () = intelligenceProviderConfigs.values(), "ProviderConfig", "provider")
        .sample({
          provider = #caffeineInference : Intelligence.ProviderId;
          var model = "";
          var activation = #unconfigured : Intelligence.ProviderActivationState;
          var lastTest = null : ?Intelligence.ConnectionTestResult;
          var lastTestAt = null : ?Intelligence.Timestamp;
          var lastFailureReason = null : ?Text;
          var statusLabel = "";
          var credential = { stored = false; maskedHint = ""; setAt = null; rotatedAt = null } : Intelligence.CredentialView;
          var secret = null : ?Text;
        })
        .payload(
          "provider",
          func c = switch (c.provider) {
            case (#caffeineInference) "caffeineInference";
            case (#openAI) "openAI";
            case (#anthropic) "anthropic";
          },
        )
        .payload("model", func c = c.model)
        .payload(
          "activation",
          func c = switch (c.activation) {
            case (#active) "active";
            case (#inactive) "inactive";
            case (#unconfigured) "unconfigured";
          },
        )
        .payload("statusLabel", func c = c.statusLabel)
        .payload("credentialStored", func c = c.credential.stored)
        .payload("credentialMaskedHint", func c = c.credential.maskedHint)
        .payload("credentialSetAt", func c = c.credential.setAt)
        .payload("credentialRotatedAt", func c = c.credential.rotatedAt)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Intelligence.SurfaceAssignmentState>("intelligenceAssignment", func () = intelligenceAssignments.values(), "SurfaceAssignmentState", "surface")
        .sample({
          surface = #sidekick : Intelligence.IntelligenceSurface;
          var provider = #caffeineInference : Intelligence.ProviderId;
          var model = "";
        })
        .payload(
          "surface",
          func a = switch (a.surface) {
            case (#sidekick) "sidekick";
            case (#discovery) "discovery";
          },
        )
        .payload(
          "provider",
          func a = switch (a.provider) {
            case (#caffeineInference) "caffeineInference";
            case (#openAI) "openAI";
            case (#anthropic) "anthropic";
          },
        )
        .payload("model", func a = a.model)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Intelligence.IntelligenceGatewayState>("intelligenceGatewayState", func () = [intelligenceGatewayState].values(), "IntelligenceGatewayState", "emergencyShutdown")
        .sample({ var emergencyShutdown = false; var updatedAt = 0 : Intelligence.Timestamp })
        .payload("emergencyShutdown", func s = s.emergencyShutdown)
        .payload("updatedAt", func s = s.updatedAt)
        .controllerOnly()
        .build(),

      // Voice metering is keyed by principal, so the owner column is promoted
      // from the map key. Each caller reads only their own row.
      OQL.Entity.manual<(Principal, Intelligence.VoiceMeteringState)>("intelligenceVoiceMetering", func () = intelligenceVoiceMetering.entries(), "VoiceMeteringState", "owner")
        .sample((anyP, { var voiceSessions = 0; var voiceMinutes = 0 }))
        .payload("owner", func ((p, _)) = p)
        .payload("voiceSessions", func ((_, m)) = m.voiceSessions)
        .payload("voiceMinutes", func ((_, m)) = m.voiceMinutes)
        .payload("voiceSessionsRemaining", func ((_, m)) = InferenceUsage.remaining(InferenceUsage.voiceSessionLimit(inferenceQuotaSettings.settings), m.voiceSessions))
        .payload("voiceMinutesRemaining", func ((_, m)) = InferenceUsage.remaining(InferenceUsage.voiceMinuteLimit(inferenceQuotaSettings.settings), m.voiceMinutes))
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Tracked realtime voice sessions are keyed by provider session id and
      // owned by the caller, so each caller reads only their own rows.
      OQL.Entity.manual<Intelligence.VoiceSessionRecord>("intelligenceVoiceSession", func () = intelligenceVoiceSessions.values(), "VoiceSessionRecord", "sessionId")
        .sample({
          sessionId = "";
          owner = anyP;
          model = "";
          voice = "";
          state = #active : Intelligence.VoiceSessionState;
          terminationReason = null : ?Intelligence.VoiceTerminationReason;
          startedAt = 0;
          endedAt = null : ?Intelligence.Timestamp;
        })
        .payload("sessionId", func s = s.sessionId)
        .payload("owner", func s = s.owner)
        .payload("model", func s = s.model)
        .payload("voice", func s = s.voice)
        .payload(
          "state",
          func s = switch (s.state) {
            case (#active) "active";
            case (#ended) "ended";
            case (#terminated) "terminated";
          },
        )
        .payload("startedAt", func s = s.startedAt)
        .payload("endedAt", func s = s.endedAt)
        .payload(
          "terminationReason",
          func s = switch (s.terminationReason) {
            case (null) "none";
            case (?r) switch (r) {
              case (#emergencyShutdown) "emergencyShutdown";
              case (#allowanceExhausted) "allowanceExhausted";
              case (#providerRevoked) "providerRevoked";
            };
          },
        )
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Server-minted realtime sessions are keyed by provider session id and
      // owned by the caller, so each caller reads only their own rows.
      OQL.Entity.manual<Intelligence.VoiceSessionRecord>("intelligenceRealtimeSession", func () = intelligenceRealtimeSessions.values(), "VoiceSessionRecord", "sessionId")
        .sample({
          sessionId = "";
          owner = anyP;
          model = "";
          voice = "";
          state = #active : Intelligence.VoiceSessionState;
          terminationReason = null : ?Intelligence.VoiceTerminationReason;
          startedAt = 0;
          endedAt = null : ?Intelligence.Timestamp;
        })
        .payload("sessionId", func s = s.sessionId)
        .payload("owner", func s = s.owner)
        .payload("model", func s = s.model)
        .payload("voice", func s = s.voice)
        .payload(
          "state",
          func s = switch (s.state) {
            case (#active) "active";
            case (#ended) "ended";
            case (#terminated) "terminated";
          },
        )
        .payload("startedAt", func s = s.startedAt)
        .payload("endedAt", func s = s.endedAt)
        .payload(
          "terminationReason",
          func s = switch (s.terminationReason) {
            case (null) "none";
            case (?r) switch (r) {
              case (#emergencyShutdown) "emergencyShutdown";
              case (#allowanceExhausted) "allowanceExhausted";
              case (#providerRevoked) "providerRevoked";
            };
          },
        )
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // The realtime voice selection is administrator-only configuration.
      OQL.Entity.manual<Intelligence.RealtimeVoiceSelectionState>("intelligenceRealtimeSelection", func () = [intelligenceRealtimeSelection].values(), "RealtimeVoiceSelectionState", "model")
        .sample({ var model = ""; var voice = "" })
        .payload("model", func s = s.model)
        .payload("voice", func s = s.voice)
        .controllerOnly()
        .build(),

      // The realtime voice model catalogue is public reference data: the
      // curated models an administrator may select, each with its label. The
      // list is static, so it is projected from a fixed array rather than a
      // domain helper.
      OQL.Entity.manual<Intelligence.RealtimeVoiceModelOption>("realtimeVoiceModel", func () = [
        { model = "gpt-realtime"; labelText = "GPT Realtime (default)" },
        { model = "gpt-realtime-mini"; labelText = "GPT Realtime Mini" },
        { model = "gpt-4o-realtime-preview"; labelText = "GPT-4o Realtime Preview" },
        { model = "gpt-4o-mini-realtime-preview"; labelText = "GPT-4o Mini Realtime Preview" },
      ].values(), "RealtimeVoiceModelOption", "model")
        .sample({ model = ""; labelText = "" })
        .payload("model", func m = m.model)
        .payload("labelText", func m = m.labelText)
        .public_()
        .build(),

      // The realtime provider status the server-minted session path enforces:
      // the provider assigned to the Sidekick surface, whether it is active,
      // the emergency shutdown flag and the caller's remaining voice allowance.
      // Administrator-only configuration, so controller-only.
      OQL.Entity.manual<Intelligence.ProviderId>("realtimeProviderStatus", func () = [Providers.resolveRealtimeProvider(intelligenceProviderConfigs, intelligenceAssignments)].values(), "RealtimeProviderStatus", "provider")
        .sample(#caffeineInference : Intelligence.ProviderId)
        .payload(
          "provider",
          func p = switch (p) {
            case (#caffeineInference) "caffeineInference";
            case (#openAI) "openAI";
            case (#anthropic) "anthropic";
          },
        )
        .payload("active", func p = Providers.realtimeProviderActive(intelligenceProviderConfigs, p))
        .payload("emergencyShutdown", func _ = intelligenceGatewayState.emergencyShutdown)
        .payload("voiceSessionLimit", func _ = InferenceUsage.voiceSessionLimit(inferenceQuotaSettings.settings))
        .payload("voiceMinuteLimit", func _ = InferenceUsage.voiceMinuteLimit(inferenceQuotaSettings.settings))
        .payload("globalSpendingCapMicros", func _ = inferenceQuotaSettings.settings.globalSpendingCapMicros)
        .payload("globalSpentMicros", func _ = InferenceUsage.globalSpentMicros(inferenceUsage))
        .controllerOnly()
        .build(),

      // External AI processing acknowledgements are private per member.
      OQL.Entity.manual<(Principal, Intelligence.ExternalAiDisclosureState)>("externalAiDisclosure", func () = externalAiDisclosures.entries(), "ExternalAiDisclosureState", "owner")
        .sample((anyP, { var acknowledged = false; var acknowledgedAt = null : ?Intelligence.Timestamp }))
        .payload("owner", func ((p, _)) = p)
        .payload("acknowledged", func ((_, d)) = d.acknowledged)
        .payload("acknowledgedAt", func ((_, d)) = d.acknowledgedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Synchronized drafts are strictly private per owner.
      OQL.Entity.manual<Intelligence.Draft>("draft", func () = drafts.values(), "Draft", "id")
        .sample({
          id = 0;
          owner = anyP;
          nation = 0;
          capabilityKey = "";
          fields = [];
          lifecycle = #draft;
          revision = 0;
          updatedAt = 0;
        })
        .payload("id", func d = d.id)
        .payload("owner", func d = d.owner)
        .payload("nation", func d = d.nation)
        .payload("capabilityKey", func d = d.capabilityKey)
        .payload("fieldCount", func d = d.fields.size())
        .payload(
          "lifecycle",
          func d = switch (d.lifecycle) {
            case (#draft) "draft";
            case (#confirmed) "confirmed";
            case (#executed) "executed";
          },
        )
        .payload("revision", func d = d.revision)
        .payload("updatedAt", func d = d.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Conversational profile facts are strictly private per owner.
      OQL.Entity.manual<Intelligence.ProfileFact>("profileFact", func () = profileFacts.values(), "ProfileFact", "id")
        .sample({
          id = 0;
          owner = anyP;
          kind = #profession;
          value = "";
          source = #userProvided;
          consent = true;
          createdAt = 0;
          updatedAt = 0;
          status = #active;
        })
        .payload("id", func f = f.id)
        .payload("owner", func f = f.owner)
        .payload(
          "kind",
          func f = switch (f.kind) {
            case (#profession) "profession";
            case (#interest) "interest";
            case (#goal) "goal";
            case (#challenge) "challenge";
            case (#expertise) "expertise";
            case (#preference) "preference";
            case (#identity) "identity";
            case (#mission) "mission";
            case (#values) "values";
            case (#objective) "objective";
            case (#organization) "organization";
            case (#decision) "decision";
          },
        )
        .payload("value", func f = f.value)
        .payload(
          "source",
          func f = switch (f.source) {
            case (#userProvided) "userProvided";
            case (#confirmed) "confirmed";
            case (#suggested) "suggested";
          },
        )
        .payload("consent", func f = f.consent)
        .payload("updatedAt", func f = f.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Living Profile facts — the category-tagged profile entries stored in
      // the same memory map as `memoryEntry`. Only entries that decode as a
      // profile fact appear here; the category is projected as its stable
      // text tag and the value is the decoded fact text. Strictly private per
      // owner.
      OQL.Entity.manual<Engine.MemoryEntry>(
        "livingProfileFact",
        func () = memoryEntries.values().filter(func(e) = MemoryLib.isProfileFact(e)),
        "LivingProfileFact",
        "id",
      )
        .sample({
          id = 0;
          owner = anyP;
          scope = #personal;
          scopeId = 0;
          kind = #expertise;
          source = #userProvided;
          content = "profession|";
          active = true;
          createdAt = 0;
          updatedAt = 0;
        })
        .payload("id", func m = m.id)
        .payload("owner", func m = m.owner)
        .payload(
          "category",
          func m = switch (MemoryLib.decodeFact(m.content)) {
            case (?(category, _)) MemoryLib.categoryTag(category);
            case null "";
          },
        )
        .payload(
          "value",
          func m = switch (MemoryLib.decodeFact(m.content)) {
            case (?(_, value)) value;
            case null "";
          },
        )
        .payload(
          "privacy",
          func m = switch (profileFactPrivacy.get(m.id)) {
            case (?#discoverable) "discoverable";
            case (?#restricted) "restricted";
            case (?#private_) "private";
            case null "private";
          },
        )
        .payload(
          "source",
          func m = switch (m.source) {
            case (#verified) "verified";
            case (#userProvided) "userProvided";
            case (#suggested) "suggested";
          },
        )
        .payload("active", func m = m.active)
        .payload("createdAt", func m = m.createdAt)
        .payload("updatedAt", func m = m.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Conversation summaries — the persisted summaries stored in the same
      // memory map, so a returning person resumes meaningful conversation
      // across devices and sessions. Strictly private per owner.
      OQL.Entity.manual<Engine.MemoryEntry>(
        "conversationSummary",
        func () = memoryEntries.values().filter(func(e) = MemoryLib.isSummary(e)),
        "ConversationSummary",
        "id",
      )
        .sample({
          id = 0;
          owner = anyP;
          scope = #personal;
          scopeId = 0;
          kind = #preference;
          source = #userProvided;
          content = "summary|";
          active = true;
          createdAt = 0;
          updatedAt = 0;
        })
        .payload("id", func m = m.id)
        .payload("owner", func m = m.owner)
        .payload(
          "summary",
          func m = switch (MemoryLib.decodeSummary(m.content)) {
            case (?text) text;
            case null "";
          },
        )
        .payload("active", func m = m.active)
        .payload("createdAt", func m = m.createdAt)
        .payload("updatedAt", func m = m.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // -----------------------------------------------------------------
      // Phase 2 capability engine — capability descriptors, invocations,
      // workflow plans, onboarding sessions and answers, and external
      // connections. Descriptors are public reference data; invocations,
      // plans, onboarding and connections are strictly private per owner.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Engine.CapabilityDescriptor>("capabilityDescriptor", func () = capabilityDescriptors.values(), "CapabilityDescriptor", "capabilityKey")
        .sample({
          capabilityKey = "";
          displayName = "";
          description = "";
          category = "";
          requiredPermission = "";
          requiresConfirmation = false;
          inputs = [];
          outputs = [];
          dependencies = [];
          renderableComponents = [];
          availability = #available;
        })
        .payload("capabilityKey", func c = c.capabilityKey)
        .payload("displayName", func c = c.displayName)
        .payload("description", func c = c.description)
        .payload("category", func c = c.category)
        .payload("requiredPermission", func c = c.requiredPermission)
        .payload("requiresConfirmation", func c = c.requiresConfirmation)
        .payload("inputCount", func c = c.inputs.size())
        .payload("outputCount", func c = c.outputs.size())
        .payload(
          "availability",
          func c = switch (c.availability) {
            case (#available) "available";
            case (#preview) "preview";
            case (#unavailable) "unavailable";
          },
        )
        .public_()
        .build(),

      OQL.Entity.manual<Engine.CapabilityInvocation>("capabilityInvocation", func () = capabilityInvocations.values(), "CapabilityInvocation", "id")
        .sample({
          id = 0;
          caller = anyP;
          capabilityKey = "";
          arguments = [];
          outcome = #succeeded;
          explanation = "";
          timestamp = 0;
          deduplicationKey = "";
        })
        .payload("id", func i = i.id)
        .payload("caller", func i = i.caller)
        .payload("capabilityKey", func i = i.capabilityKey)
        .payload(
          "outcome",
          func i = switch (i.outcome) {
            case (#succeeded) "succeeded";
            case (#permissionDenied) "permissionDenied";
            case (#needsConfirmation) "needsConfirmation";
            case (#needsClarification) "needsClarification";
            case (#duplicateSuppressed) "duplicateSuppressed";
            case (#failed) "failed";
          },
        )
        .payload("explanation", func i = i.explanation)
        .payload("timestamp", func i = i.timestamp)
        .ownedBy("caller")
        .scopedPerUser()
        .build(),

      OQL.Entity.manual<Engine.WorkflowPlan>("workflowPlan", func () = workflowPlans.values(), "WorkflowPlan", "id")
        .sample({
          id = 0;
          caller = anyP;
          title = "";
          steps = [];
          requiresConfirmation = false;
          timestamp = 0;
        })
        .payload("id", func p = p.id)
        .payload("caller", func p = p.caller)
        .payload("title", func p = p.title)
        .payload("stepCount", func p = p.steps.size())
        .payload("requiresConfirmation", func p = p.requiresConfirmation)
        .payload("timestamp", func p = p.timestamp)
        .ownedBy("caller")
        .scopedPerUser()
        .build(),

      OQL.Entity.manual<Engine.OnboardingSession>("onboardingSession", func () = onboardingSessions.values(), "OnboardingSession", "id")
        .sample({
          id = 0;
          owner = anyP;
          kind = #individual;
          path = #personalWorkspace;
          steps = [];
          currentStep = 0;
          resumeToken = "";
          timestamp = 0;
        })
        .payload("id", func s = s.id)
        .payload("owner", func s = s.owner)
        .payload(
          "kind",
          func s = switch (s.kind) {
            case (#individual) "individual";
            case (#nation) "nation";
            case (#business) "business";
            case (#nonprofit) "nonprofit";
            case (#cooperative) "cooperative";
            case (#team) "team";
            case (#community) "community";
          },
        )
        .payload(
          "path",
          func s = switch (s.path) {
            case (#personalWorkspace) "personalWorkspace";
            case (#joinOrganization) "joinOrganization";
            case (#establishOwn) "establishOwn";
          },
        )
        .payload("stepCount", func s = s.steps.size())
        .payload("currentStep", func s = s.currentStep)
        .payload("timestamp", func s = s.timestamp)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      OQL.Entity.manual<Engine.OnboardingAnswer>("onboardingAnswer", func () = onboardingAnswers.values(), "OnboardingAnswer", "id")
        .sample({ id = 0; session = 0; stepKey = ""; answerValue = ""; timestamp = 0 })
        .payload("id", func a = a.id)
        .payload("session", func a = a.session)
        .payload("stepKey", func a = a.stepKey)
        .payload("answerValue", func a = a.answerValue)
        .payload("timestamp", func a = a.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<Engine.ExternalConnection>("externalConnection", func () = externalConnections.values(), "ExternalConnection", "id")
        .sample({
          id = 0;
          owner = anyP;
          providerKey = "";
          displayName = "";
          grantedScopes = [];
          status = #pending;
          connectedAt = 0;
          updatedAt = 0;
        })
        .payload("id", func c = c.id)
        .payload("owner", func c = c.owner)
        .payload("providerKey", func c = c.providerKey)
        .payload("displayName", func c = c.displayName)
        .payload("scopeCount", func c = c.grantedScopes.size())
        .payload(
          "status",
          func c = switch (c.status) {
            case (#connected) "connected";
            case (#revoked) "revoked";
            case (#pending) "pending";
          },
        )
        .payload("connectedAt", func c = c.connectedAt)
        .payload("updatedAt", func c = c.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // -----------------------------------------------------------------
      // Collective intelligence — the capability registry. Readable by any
      // signed-in member, so it is public reference data.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Collective.CapabilityRegistryEntry>("capabilityRegistryEntry", func () = capabilityRegistry.values(), "CapabilityRegistryEntry", "id")
        .sample({
          id = 0;
          capabilityKey = "";
          displayName = "";
          description = "";
          requiredPermission = "";
          availability = #available;
          route = "";
          timestamp = 0;
        })
        .payload("id", func e = e.id)
        .payload("capabilityKey", func e = e.capabilityKey)
        .payload("displayName", func e = e.displayName)
        .payload("description", func e = e.description)
        .payload("requiredPermission", func e = e.requiredPermission)
        .payload(
          "availability",
          func e = switch (e.availability) {
            case (#available) "available";
            case (#preview) "preview";
            case (#unavailable) "unavailable";
          },
        )
        .payload("route", func e = e.route)
        .payload("timestamp", func e = e.timestamp)
        .public_()
        .build(),

      // -----------------------------------------------------------------
      // Phase 3 Living Sidekick — captures, findings and shared workflow
      // state. Every record is strictly private per owner.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Living.Capture>("capture", func () = captures.values(), "Capture", "id")
        .sample({
          id = 0;
          owner = anyP;
          kind = #photo;
          fileHash = "";
          metadata = [];
          location = null;
          consent = false;
          timestamp = 0;
        })
        .payload("id", func c = c.id)
        .payload("owner", func c = c.owner)
        .payload(
          "kind",
          func c = switch (c.kind) {
            case (#photo) "photo";
            case (#document) "document";
            case (#fieldObservation) "fieldObservation";
          },
        )
        .payload("fileHash", func c = c.fileHash)
        .payload("metadataCount", func c = c.metadata.size())
        .payload("hasLocation", func c = c.location != null)
        .payload("consent", func c = c.consent)
        .payload("timestamp", func c = c.timestamp)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      OQL.Entity.manual<Living.Finding>("finding", func () = findings.values(), "Finding", "id")
        .sample({
          id = 0;
          owner = anyP;
          capture = 0;
          title = "";
          verifiedLabels = [];
          suggestions = [];
          timestamp = 0;
        })
        .payload("id", func f = f.id)
        .payload("owner", func f = f.owner)
        .payload("capture", func f = f.capture)
        .payload("title", func f = f.title)
        .payload("verifiedLabelCount", func f = f.verifiedLabels.size())
        .payload("suggestionCount", func f = f.suggestions.size())
        .payload("timestamp", func f = f.timestamp)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      OQL.Entity.manual<Living.WorkflowState>("workflowState", func () = workflowStates.values(), "WorkflowState", "id")
        .sample({
          id = 0;
          owner = anyP;
          workflowKey = "";
          kind = #custom;
          currentStep = 0;
          fields = [];
          status = #active;
          capabilityKey = "";
          updatedAt = 0;
          lifecycle = #active;
          currentStepKey = "";
          stepCount = 0;
        })
        .payload("id", func w = w.id)
        .payload("owner", func w = w.owner)
        .payload("workflowKey", func w = w.workflowKey)
        .payload(
          "kind",
          func w = switch (w.kind) {
            case (#onboarding) "onboarding";
            case (#proposal) "proposal";
            case (#vote) "vote";
            case (#message) "message";
            case (#share) "share";
            case (#capture) "capture";
            case (#custom) "custom";
          },
        )
        .payload("currentStep", func w = w.currentStep)
        .payload("fieldCount", func w = w.fields.size())
        .payload(
          "status",
          func w = switch (w.status) {
            case (#active) "active";
            case (#paused) "paused";
            case (#saved) "saved";
            case (#completed) "completed";
            case (#dismissed) "dismissed";
          },
        )
        .payload("capabilityKey", func w = w.capabilityKey)
        .payload("updatedAt", func w = w.updatedAt)
        .payload(
          "lifecycle",
          func w = switch (w.lifecycle) {
            case (#active) "active";
            case (#deferred) "deferred";
            case (#saved) "saved";
            case (#complete) "complete";
          },
        )
        .payload("currentStepKey", func w = w.currentStepKey)
        .payload("stepCount", func w = w.stepCount)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // -----------------------------------------------------------------
      // Launch registrations and invitation links. Registrations are keyed
      // by principal; invitation links carry single-use tokens, so they are
      // controller-only and never expose the token.
      // -----------------------------------------------------------------

      OQL.Entity.manual<(Principal, Sovereign.LaunchRegistration)>("launchRegistration", func () = launchRegistrations.entries(), "LaunchRegistration", "principal")
        .sample((anyP, { principal = anyP; registeredAt = 0 }))
        .payload("principal", func ((p, _)) = p)
        .payload("registeredAt", func ((_, r)) = r.registeredAt)
        .ownedBy("principal")
        .scopedPerUser()
        .build(),

      OQL.Entity.manual<Sovereign.FoundingInvitationLink>("foundingInvitationLink", func () = foundingInvitationLinks.values(), "FoundingInvitationLink", "id")
        .sample({
          id = 0;
          nation = 0;
          appointmentId = 0;
          appointmentLabel = "";
          token = "";
          status = #active;
          acceptedBy = null;
          expiresAt = 0;
          createdBy = anyP;
          timestamp = 0;
        })
        .payload("id", func l = l.id)
        .payload("nation", func l = l.nation)
        .payload("appointmentId", func l = l.appointmentId)
        .payload("appointmentLabel", func l = l.appointmentLabel)
        .payload(
          "status",
          func l = switch (l.status) {
            case (#active) "active";
            case (#accepted) "accepted";
            case (#revoked) "revoked";
            case (#expired) "expired";
          },
        )
        .payload("acceptedBy", func l = l.acceptedBy)
        .payload("expiresAt", func l = l.expiresAt)
        .payload("createdBy", func l = l.createdBy)
        .payload("timestamp", func l = l.timestamp)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<(Sovereign.NationId, Sovereign.GeneralInvitationLink)>("generalInvitationLink", func () = generalInvitationLinks.entries(), "GeneralInvitationLink", "nation")
        .sample((0, { nation = 0; token = ""; status = #active; createdBy = anyP; timestamp = 0 }))
        .payload("nation", func ((nation, _)) = nation)
        .payload(
          "status",
          func ((_, l)) = switch (l.status) {
            case (#active) "active";
            case (#accepted) "accepted";
            case (#revoked) "revoked";
            case (#expired) "expired";
          },
        )
        .payload("createdBy", func ((_, l)) = l.createdBy)
        .payload("timestamp", func ((_, l)) = l.timestamp)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // Living Intelligence, Discovery & Exhibition — administrator-bound
      // UNDRIP framework, exhibition sessions, visitor transitions and
      // consent-based visitor profiles, the universal intelligence framework
      // and the restricted visitor capability boundary. Every record is
      // private to its owner, so each entity is controller-only: the Data
      // Intelligence agent (acting as controller) can answer aggregate
      // questions while no end user reads another person's rows. Variant
      // fields are projected as Text tags; array fields (articles, themes,
      // stages, facts, principles) are omitted because arrays are not a
      // supported OQL column type.
      // -----------------------------------------------------------------

      OQL.Entity.manual<SovereignIntelligence.UndripFramework>("undripFramework", func () = undripFrameworks.values(), "UndripFramework", "owner")
        .sample({
          owner = anyP;
          status = #notLoaded;
          articles = [];
          authorizations = [];
          loadedAt = null;
          updatedAt = 0;
        })
        .payload("owner", func f = f.owner)
        .payload(
          "status",
          func f = switch (f.status) {
            case (#notLoaded) "notLoaded";
            case (#loaded) "loaded";
            case (#active) "active";
          },
        )
        .payload("articleCount", func f = f.articles.size())
        .payload("authorizationCount", func f = f.authorizations.size())
        .payload("loadedAt", func f = f.loadedAt)
        .payload("updatedAt", func f = f.updatedAt)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<SovereignIntelligence.ExhibitionSession>("exhibitionSession", func () = exhibitionSessions.values(), "ExhibitionSession", "id")
        .sample({
          id = 0;
          owner = anyP;
          context = "";
          state = #open;
          activeVisitor = null;
          startedAt = 0;
          endedAt = null;
        })
        .payload("id", func s = s.id)
        .payload("owner", func s = s.owner)
        .payload("context", func s = s.context)
        .payload(
          "state",
          func s = switch (s.state) {
            case (#open) "open";
            case (#paused) "paused";
            case (#closed) "closed";
          },
        )
        .payload("activeVisitor", func s = s.activeVisitor)
        .payload("startedAt", func s = s.startedAt)
        .payload("endedAt", func s = s.endedAt)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<SovereignIntelligence.VisitorTransition>("visitorTransition", func () = visitorTransitions.values(), "VisitorTransition", "id")
        .sample({ id = 0; sessionId = 0; sequence = 0; startedAt = 0; endedAt = null })
        .payload("id", func t = t.id)
        .payload("sessionId", func t = t.sessionId)
        .payload("sequence", func t = t.sequence)
        .payload("startedAt", func t = t.startedAt)
        .payload("endedAt", func t = t.endedAt)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<SovereignIntelligence.VisitorProfile>("visitorProfile", func () = visitorProfiles.values(), "VisitorProfile", "id")
        .sample({
          id = 0;
          sessionId = 0;
          transitionId = 0;
          owner = anyP;
          displayName = ?"";
          confirmedFacts = [];
          suggestedFacts = [];
          consent = #notAsked;
          createdAt = 0;
          updatedAt = 0;
        })
        .payload("id", func p = p.id)
        .payload("sessionId", func p = p.sessionId)
        .payload("transitionId", func p = p.transitionId)
        .payload("owner", func p = p.owner)
        .payload("displayName", func p = p.displayName)
        .payload("confirmedFactCount", func p = p.confirmedFacts.size())
        .payload("suggestedFactCount", func p = p.suggestedFacts.size())
        .payload(
          "consent",
          func p = switch (p.consent) {
            case (#notAsked) "notAsked";
            case (#granted) "granted";
            case (#declined) "declined";
          },
        )
        .payload("createdAt", func p = p.createdAt)
        .payload("updatedAt", func p = p.updatedAt)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<SovereignIntelligence.IdentityPrinciples>("identityPrinciples", func () = identityPrinciples.values(), "IdentityPrinciples", "owner")
        .sample({ owner = anyP; foundational = []; additional = []; updatedAt = 0 })
        .payload("owner", func p = p.owner)
        .payload("foundationalCount", func p = p.foundational.size())
        .payload("additionalCount", func p = p.additional.size())
        .payload("updatedAt", func p = p.updatedAt)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<SovereignIntelligence.OrganizationFramework>("organizationFramework", func () = organizationFrameworks.values(), "OrganizationFramework", "id")
        .sample({
          id = 0;
          owner = anyP;
          scopeId = 0;
          name = "";
          principles = [];
          knowledgeTopics = [];
          createdAt = 0;
          updatedAt = 0;
        })
        .payload("id", func f = f.id)
        .payload("owner", func f = f.owner)
        .payload("scopeId", func f = f.scopeId)
        .payload("name", func f = f.name)
        .payload("principleCount", func f = f.principles.size())
        .payload("knowledgeTopicCount", func f = f.knowledgeTopics.size())
        .payload("createdAt", func f = f.createdAt)
        .payload("updatedAt", func f = f.updatedAt)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<SovereignIntelligence.DiscoveryObservation>("discoveryObservation", func () = discoveryObservations.values(), "DiscoveryObservation", "id")
        .sample({
          id = 0;
          subject = anyP;
          recordedBy = anyP;
          sessionId = null;
          observation = "";
          confidence = 0;
          createdAt = 0;
        })
        .payload("id", func o = o.id)
        .payload("subject", func o = o.subject)
        .payload("recordedBy", func o = o.recordedBy)
        .payload("sessionId", func o = o.sessionId)
        .payload("observation", func o = o.observation)
        .payload("confidence", func o = o.confidence)
        .payload("createdAt", func o = o.createdAt)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<SovereignIntelligence.Reflection>("reflection", func () = reflections.values(), "Reflection", "id")
        .sample({
          id = 0;
          subject = anyP;
          kind = #confirmation;
          text = "";
          resolved = false;
          createdAt = 0;
          resolvedAt = null;
        })
        .payload("id", func r = r.id)
        .payload("subject", func r = r.subject)
        .payload(
          "kind",
          func r = switch (r.kind) {
            case (#confirmation) "confirmation";
            case (#clarification) "clarification";
            case (#correction) "correction";
          },
        )
        .payload("text", func r = r.text)
        .payload("resolved", func r = r.resolved)
        .payload("createdAt", func r = r.createdAt)
        .payload("resolvedAt", func r = r.resolvedAt)
        .controllerOnly()
        .build(),

      OQL.Entity.manual<SovereignIntelligence.VisitorCapabilityBoundary>("visitorCapabilityBoundary", func () = visitorCapabilityBoundaries.values(), "VisitorCapabilityBoundary", "owner")
        .sample({ owner = anyP; allowedKeys = []; enforced = false; updatedAt = 0 })
        .payload("owner", func b = b.owner)
        .payload("allowedKeyCount", func b = b.allowedKeys.size())
        .payload("enforced", func b = b.enforced)
        .payload("updatedAt", func b = b.updatedAt)
        .controllerOnly()
        .build(),

      // -----------------------------------------------------------------
      // Knowledge in Packets (KIP) — consent-based conversation transcripts
      // and the provider-independent knowledge packets extracted from them.
      // Both are strictly private per owner.
      // -----------------------------------------------------------------

      OQL.Entity.manual<Knowledge.Transcript>("transcript", func () = transcripts.values(), "Transcript", "id")
        .sample({
          id = 0;
          sessionId = "";
          owner = anyP;
          surface = #sidekick;
          nation = 0;
          messages = [];
          createdAt = 0;
          updatedAt = 0;
        })
        .payload("id", func t = t.id)
        .payload("sessionId", func t = t.sessionId)
        .payload("owner", func t = t.owner)
        .payload(
          "surface",
          func t = switch (t.surface) {
            case (#sidekick) "sidekick";
            case (#realtime) "realtime";
          },
        )
        .payload("nation", func t = t.nation)
        .payload("messageCount", func t = t.messages.size())
        .payload("createdAt", func t = t.createdAt)
        .payload("updatedAt", func t = t.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      OQL.Entity.manual<Knowledge.KnowledgePacket>("knowledgePacket", func () = knowledgePackets.values(), "KnowledgePacket", "id")
        .sample({
          id = 0;
          owner = anyP;
          topic = "";
          content = "";
          labelText = #aiInferred;
          source = { transcriptId = null; sessionId = ""; messageId = null; extractedAt = 0 };
          visibility = #personal;
          privacy = #private_;
          active = true;
          createdAt = 0;
          updatedAt = 0;
        })
        .payload("id", func p = p.id)
        .payload("owner", func p = p.owner)
        .payload("topic", func p = p.topic)
        .payload(
          "privacy",
          func p = switch (p.privacy) {
            case (#private_) "private";
            case (#discoverable) "discoverable";
            case (#restricted) "restricted";
          },
        )
        .payload("content", func p = p.content)
        .payload(
          "label",
          func p = switch (p.labelText) {
            case (#userConfirmed) "userConfirmed";
            case (#verified) "verified";
            case (#aiInferred) "aiInferred";
          },
        )
        .payload("sourceSessionId", func p = p.source.sessionId)
        .payload("sourceTranscriptId", func p = p.source.transcriptId)
        .payload(
          "visibility",
          func p = switch (p.visibility) {
            case (#personal) "personal";
            case (#nation(n)) "nation:" # n.toText();
          },
        )
        .payload("active", func p = p.active)
        .payload("createdAt", func p = p.createdAt)
        .payload("updatedAt", func p = p.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // The caller's persisted active Nation selection is private per owner.
      OQL.Entity.manual<(Principal, Sovereign.NationId)>("activeNation", func () = activeNations.entries(), "ActiveNation", "owner")
        .sample((anyP, 0))
        .payload("owner", func ((p, _)) = p)
        .payload("nation", func ((_, n)) = n)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Persisted voice-turn keys are private per owner; each row records the
      // transcript message a turn produced so a repeated write is a no-op.
      OQL.Entity.manual<(Principal, Map.Map<Text, Knowledge.VoiceTurnKey>)>("voiceTurnKey", func () = voiceTurnKeys.entries(), "VoiceTurnKey", "owner")
        .sample((anyP, Map.empty<Text, Knowledge.VoiceTurnKey>()))
        .payload("owner", func ((p, _)) = p)
        .payload("turnCount", func ((_, m)) = m.size())
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Kin settings are private per identity, keyed by principal.
      OQL.Entity.manual<(Principal, KinTypes.KinSettings)>("kinSettings", func () = kinSettings.entries(), "KinSettings", "owner")
        .sample((anyP, KinTypes.defaultSettings()))
        .payload("owner", func ((p, _)) = p)
        .payload("name", func ((_, s)) = s.name)
        .payload("voice", func ((_, s)) = KinTypes.voiceId(s.voice))
        .payload(
          "personality",
          func ((_, s)) = switch (s.personality) {
            case (#warm) "warm";
            case (#curious) "curious";
            case (#calm) "calm";
            case (#direct) "direct";
            case (#playful) "playful";
          },
        )
        .payload(
          "avatar",
          func ((_, s)) = switch (s.avatar) {
            case (#earth) "earth";
            case (#water) "water";
            case (#fire) "fire";
            case (#air) "air";
          },
        )
        .payload(
          "environment",
          func ((_, s)) = switch (s.environment) {
            case (#riverbank) "riverbank";
            case (#forest) "forest";
            case (#meadow) "meadow";
            case (#mountain) "mountain";
            case (#ocean) "ocean";
            case (#desert) "desert";
            case (#night) "night";
          },
        )
        .payload(
          "onboarding",
          func ((_, s)) = switch (s.onboarding) {
            case (#notStarted) "notStarted";
            case (#skipped) "skipped";
            case (#completed) "completed";
          },
        )
        .payload(
          "micSensitivity",
          func ((_, s)) = switch (s.micSensitivity) {
            case (#natural) "natural";
            case (#reducedSensitivity) "reducedSensitivity";
            case (#exhibition) "exhibition";
          },
        )
        .payload("pushToTalk", func ((_, s)) = s.pushToTalk)
        .payload("firstPerson", func ((_, s)) = s.firstPerson)
        .payload(
          "conversationalStyle",
          func ((_, s)) = switch (s.conversationalStyle) {
            case (#balanced) "balanced";
            case (#concise) "concise";
            case (#detailed) "detailed";
            case (#reflective) "reflective";
            case (#conversational) "conversational";
          },
        )
        .payload("relationshipContext", func ((_, s)) = s.relationshipContext)
        .payload("updatedAt", func ((_, s)) = s.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Personal notes, private to their owner.
      OQL.Entity.manual<Productivity.Note>("note", func () = notes.values(), "Note", "id")
        .sample({ id = 0; owner = anyP; title = ""; body = ""; clientRequestId = ""; createdAt = 0; updatedAt = 0 })
        .payload("id", func n = n.id)
        .payload("owner", func n = n.owner)
        .payload("title", func n = n.title)
        .payload("body", func n = n.body)
        .payload("createdAt", func n = n.createdAt)
        .payload("updatedAt", func n = n.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Personal tasks, private to their owner.
      OQL.Entity.manual<Productivity.PersonalTask>("personalTask", func () = personalTasks.values(), "PersonalTask", "id")
        .sample({
          id = 0;
          owner = anyP;
          title = "";
          notes = "";
          dueAt = null : ?Int;
          done = false;
          completedAt = null : ?Int;
          clientRequestId = "";
          createdAt = 0;
          updatedAt = 0;
        })
        .payload("id", func t = t.id)
        .payload("owner", func t = t.owner)
        .payload("title", func t = t.title)
        .payload("notes", func t = t.notes)
        .payload("dueAt", func t = t.dueAt)
        .payload("done", func t = t.done)
        .payload("completedAt", func t = t.completedAt)
        .payload("createdAt", func t = t.createdAt)
        .payload("updatedAt", func t = t.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Reminders, alarms and appointments, private to their owner.
      OQL.Entity.manual<Productivity.ScheduledItem>("scheduledItem", func () = scheduledItems.values(), "ScheduledItem", "id")
        .sample({
          id = 0;
          owner = anyP;
          kind = #reminder : Productivity.ScheduledKind;
          title = "";
          details = "";
          fireAt = 0;
          endAt = null : ?Int;
          emailOptIn = false;
          status = #scheduled : Productivity.DeliveryStatus;
          firedAt = null : ?Int;
          deliveredAt = null : ?Int;
          snoozeCount = 0;
          clientRequestId = "";
          createdAt = 0;
          updatedAt = 0;
          timeZone = "";
        })
        .payload("id", func s = s.id)
        .payload("owner", func s = s.owner)
        .payload(
          "kind",
          func s = switch (s.kind) {
            case (#reminder) "reminder";
            case (#alarm) "alarm";
            case (#appointment) "appointment";
          },
        )
        .payload("title", func s = s.title)
        .payload("details", func s = s.details)
        .payload("fireAt", func s = s.fireAt)
        .payload("endAt", func s = s.endAt)
        .payload("emailOptIn", func s = s.emailOptIn)
        .payload("status", func s = productivityStatusText(s.status))
        .payload("firedAt", func s = s.firedAt)
        .payload("deliveredAt", func s = s.deliveredAt)
        .payload("snoozeCount", func s = s.snoozeCount)
        .payload("createdAt", func s = s.createdAt)
        .payload("updatedAt", func s = s.updatedAt)
        .payload("timeZone", func s = s.timeZone)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Recurring objectives with check-in cadence, private to their owner.
      OQL.Entity.manual<Productivity.RecurringObjective>("recurringObjective", func () = recurringObjectives.values(), "RecurringObjective", "id")
        .sample({
          id = 0;
          owner = anyP;
          title = "";
          details = "";
          cadence = #daily : Productivity.Cadence;
          state = #active : Productivity.ObjectiveState;
          nextCheckInAt = 0;
          lastFiredAt = null : ?Int;
          checkInPending = false;
          emailOptIn = false;
          status = #scheduled : Productivity.DeliveryStatus;
          deliveredAt = null : ?Int;
          clientRequestId = "";
          createdAt = 0;
          updatedAt = 0;
        })
        .payload("id", func o = o.id)
        .payload("owner", func o = o.owner)
        .payload("title", func o = o.title)
        .payload("details", func o = o.details)
        .payload(
          "cadence",
          func o = switch (o.cadence) {
            case (#daily) "daily";
            case (#weekly) "weekly";
            case (#monthly) "monthly";
          },
        )
        .payload(
          "state",
          func o = switch (o.state) {
            case (#active) "active";
            case (#cancelled) "cancelled";
          },
        )
        .payload("nextCheckInAt", func o = o.nextCheckInAt)
        .payload("lastFiredAt", func o = o.lastFiredAt)
        .payload("checkInPending", func o = o.checkInPending)
        .payload("emailOptIn", func o = o.emailOptIn)
        .payload("status", func o = productivityStatusText(o.status))
        .payload("deliveredAt", func o = o.deliveredAt)
        .payload("createdAt", func o = o.createdAt)
        .payload("updatedAt", func o = o.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Objective check-ins, private to their owner.
      OQL.Entity.manual<Productivity.ObjectiveCheckIn>("objectiveCheckIn", func () = objectiveCheckIns.values(), "ObjectiveCheckIn", "id")
        .sample({ id = 0; objectiveId = 0; owner = anyP; note = ""; progress = null : ?Nat; clientRequestId = ""; at = 0 })
        .payload("id", func c = c.id)
        .payload("objectiveId", func c = c.objectiveId)
        .payload("owner", func c = c.owner)
        .payload("note", func c = c.note)
        .payload("progress", func c = c.progress)
        .payload("at", func c = c.at)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Quiet hours are keyed by principal, private to their owner.
      OQL.Entity.manual<(Principal, Productivity.QuietHours)>("quietHours", func () = quietHours.entries(), "QuietHours", "owner")
        .sample((anyP, { enabled = false; startMinute = 0; endMinute = 0; timezoneOffsetMinutes = 0; updatedAt = null : ?Int }))
        .payload("owner", func ((p, _)) = p)
        .payload("enabled", func ((_, q)) = q.enabled)
        .payload("startMinute", func ((_, q)) = q.startMinute)
        .payload("endMinute", func ((_, q)) = q.endMinute)
        .payload("timezoneOffsetMinutes", func ((_, q)) = q.timezoneOffsetMinutes)
        .payload("updatedAt", func ((_, q)) = q.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // The transparent personal productivity activity record.
      OQL.Entity.manual<Productivity.ActivityEntry>("productivityActivity", func () = productivityActivity.values(), "ActivityEntry", "id")
        .sample({
          id = 0;
          owner = anyP;
          action = #created : Productivity.ActivityAction;
          subject = #quietHours : Productivity.ActivitySubject;
          detail = "";
          at = 0;
        })
        .payload("id", func a = a.id)
        .payload("owner", func a = a.owner)
        .payload(
          "action",
          func a = switch (a.action) {
            case (#created) "created";
            case (#fired) "fired";
            case (#delivered) "delivered";
            case (#emailed) "emailed";
            case (#snoozed) "snoozed";
            case (#dismissed) "dismissed";
            case (#rescheduled) "rescheduled";
            case (#cancelled) "cancelled";
            case (#edited) "edited";
            case (#completed) "completed";
            case (#deleted) "deleted";
            case (#checkedIn) "checkedIn";
          },
        )
        .payload(
          "subject",
          func a = switch (a.subject) {
            case (#note(n)) "note:" # n.toText();
            case (#task(n)) "task:" # n.toText();
            case (#scheduledItem(n)) "scheduledItem:" # n.toText();
            case (#objective(n)) "objective:" # n.toText();
            case (#quietHours) "quietHours";
          },
        )
        .payload("detail", func a = a.detail)
        .payload("at", func a = a.at)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Per-caller duplicate-prevention keys; only the count is exposed.
      OQL.Entity.manual<(Principal, Map.Map<Text, Productivity.ProductivityRef>)>("productivityRequestKey", func () = productivityRequestKeys.entries(), "ProductivityRequestKey", "owner")
        .sample((anyP, Map.empty<Text, Productivity.ProductivityRef>()))
        .payload("owner", func ((p, _)) = p)
        .payload("keyCount", func ((_, m)) = m.size())
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // The verified sign-in email captured for each identity; owner-only.
      OQL.Entity.manual<(Principal, Text)>("verifiedEmail", func () = verifiedEmails.entries(), "VerifiedEmail", "owner")
        .sample((anyP, ""))
        .payload("owner", func ((p, _)) = p)
        .payload("email", func ((_, e)) = e)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Productivity id counters — operational state, controller-only.
      OQL.Entity.manual<Productivity.ProductivityCounters>("productivityCounters", func () = [productivityCounters].values(), "ProductivityCounters", "nextNoteId")
        .sample(productivityCounters)
        .payload("nextNoteId", func c = c.nextNoteId)
        .payload("nextPersonalTaskId", func c = c.nextPersonalTaskId)
        .payload("nextScheduledItemId", func c = c.nextScheduledItemId)
        .payload("nextObjectiveId", func c = c.nextObjectiveId)
        .payload("nextCheckInId", func c = c.nextCheckInId)
        .payload("nextActivityId", func c = c.nextActivityId)
        .controllerOnly()
        .build(),

      // Each identity's IANA time zone for reminders; owner-only.
      OQL.Entity.manual<(Principal, Productivity.TimeZoneSetting)>("userTimeZone", func () = userTimeZones.entries(), "TimeZoneSetting", "owner")
        .sample((anyP, { ianaName = ""; manualOverride = false; updatedAt = 0 }))
        .payload("owner", func ((p, _)) = p)
        .payload("ianaName", func ((_, z)) = z.ianaName)
        .payload("manualOverride", func ((_, z)) = z.manualOverride)
        .payload("updatedAt", func ((_, z)) = z.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // The administrator-configured inference usage window; controller-only.
      OQL.Entity.manual<Engine.UsageWindowSettings>("inferenceUsageWindow", func () = [inferenceUsageWindow.settings].values(), "UsageWindowSettings", "window")
        .sample({ window = #daily : Engine.UsageWindowKind; updatedAt = null : ?Int })
        .payload(
          "window",
          func w = switch (w.window) {
            case (#daily) "daily";
            case (#monthly) "monthly";
            case (#hours(h)) "hours:" # h.toText();
          },
        )
        .payload("updatedAt", func w = w.updatedAt)
        .controllerOnly()
        .build(),

      // Public-form sending limit settings and overall window; controller-only.
      // Per-sender email windows are not projected.
      OQL.Entity.manual<Common.PublicFormLimitSettings>("publicFormLimit", func () = [publicFormLimiter.settings].values(), "PublicFormLimitSettings", "perSenderLimit")
        .sample({ perSenderLimit = 0; overallLimit = 0; windowNanos = 0 })
        .payload("perSenderLimit", func s = s.perSenderLimit)
        .payload("overallLimit", func s = s.overallLimit)
        .payload("windowNanos", func s = s.windowNanos)
        .payload("overallWindowStart", func _ = publicFormLimiter.overall.windowStart)
        .payload("overallCount", func _ = publicFormLimiter.overall.count)
        .payload("trackedSenders", func _ = publicFormLimiter.senders.size())
        .controllerOnly()
        .build(),

      // Visitor conversation sessions; the provider session id is omitted.
      OQL.Entity.manual<VisitorConversationLib.VisitorConversationRecord>("visitorConversationSession", func () = visitorConversation.sessions.values(), "VisitorConversationRecord", "visitorSessionId")
        .sample({ visitorSessionId = ""; providerSessionId = ""; startedAt = 0; expiresAt = 0 })
        .payload("visitorSessionId", func r = r.visitorSessionId)
        .payload("startedAt", func r = r.startedAt)
        .payload("expiresAt", func r = r.expiresAt)
        .controllerOnly()
        .build(),

      // Visitor conversation settings and daily counters; controller-only.
      OQL.Entity.manual<VisitorConversationLib.VisitorConversationSettings>("visitorConversationSettings", func () = [visitorConversation.settings].values(), "VisitorConversationSettings", "enabled")
        .sample({ enabled = false; maxConcurrentSessions = 0; maxSessionsPerDay = 0; sessionLifetimeSeconds = 0 })
        .payload("enabled", func s = s.enabled)
        .payload("maxConcurrentSessions", func s = s.maxConcurrentSessions)
        .payload("maxSessionsPerDay", func s = s.maxSessionsPerDay)
        .payload("sessionLifetimeSeconds", func s = s.sessionLifetimeSeconds)
        .payload("sessionsToday", func _ = visitorConversation.sessionsToday)
        .controllerOnly()
        .build(),

      // Realtime exchange turn ids, per owner; only the count is projected.
      OQL.Entity.manual<(Principal, Map.Map<Text, Int>)>("realtimeExchangeTurnIds", func () = realtimeExchangeTurnIds.entries(), "RealtimeExchangeTurnIds", "owner")
        .sample((anyP, Map.empty<Text, Int>()))
        .payload("owner", func ((p, _)) = p)
        .payload("turnCount", func ((_, m)) = m.size())
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Kin conversation index, per owner; each owner sees only their own.
      OQL.Entity.manual<ConversationTypes.SidekickConversation>("sidekickConversation", func () = allSidekickConversations().values(), "SidekickConversation", "id")
        .sample({ id = 0; owner = anyP; title = ""; createdAt = 0; updatedAt = 0 })
        .payload("id", func c = c.id)
        .payload("owner", func c = c.owner)
        .payload("title", func c = c.title)
        .payload("createdAt", func c = c.createdAt)
        .payload("updatedAt", func c = c.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Rolling conversation summaries built from saved turns; owner-scoped.
      OQL.Entity.manual<ConversationTypes.ConversationSummary>("conversationSummary", func () = sidekickConversationSummaries.values(), "ConversationSummary", "conversationId")
        .sample({ conversationId = 0; owner = anyP; summary = ""; turnCount = 0; lastTurnId = null; updatedAt = 0 })
        .payload("conversationId", func s = s.conversationId)
        .payload("owner", func s = s.owner)
        .payload("summary", func s = s.summary)
        .payload("turnCount", func s = s.turnCount)
        .payload("lastTurnId", func s = s.lastTurnId)
        .payload("updatedAt", func s = s.updatedAt)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Conversation id counter; controller-only.
      OQL.Entity.manual<ConversationTypes.ConversationState>("sidekickConversationState", func () = [sidekickConversationState].values(), "SidekickConversationState", "nextSidekickConversationId")
        .sample({ var nextSidekickConversationId = 0 })
        .payload("nextSidekickConversationId", func s = s.nextSidekickConversationId)
        .controllerOnly()
        .build(),

      // Saved Future Concept images by concept id; image bytes and the
      // generating principal are not projected. Controller-only.
      OQL.Entity.manual<(Text, Intelligence.FutureConceptImage)>("futureConceptImage", func () = futureConceptImages.entries(), "FutureConceptImage", "conceptId")
        .sample(("", { image = ("" : Blob); contentType = ""; model = ""; quality = #high; size = ""; generatedAt = 0; generatedBy = anyP; source = #uploaded; width = ?0; height = ?0; byteSize = ?0 }))
        .payload("conceptId", func ((id, _)) = id)
        .payload("contentType", func ((_, i)) = i.contentType)
        .payload("model", func ((_, i)) = i.model)
        .payload("quality", func ((_, i)) = imageQualityText(i.quality))
        .payload("size", func ((_, i)) = i.size)
        .payload("generatedAt", func ((_, i)) = i.generatedAt)
        .payload("source", func ((_, i)) = switch (i.source) { case (#generated) "generated"; case (#uploaded) "uploaded" })
        .payload("width", func ((_, i)) = i.width)
        .payload("height", func ((_, i)) = i.height)
        .payload("byteSize", func ((_, i)) = i.byteSize)
        .controllerOnly()
        .build(),

      // Invitations, scoped to the inviter; the secret token is not projected.
      OQL.Entity.manual<InvitationTypes.Invitation>("invitation", func () = invitationStore.invitations.values(), "Invitation", "id")
        .sample({ id = 0; purpose = #introduction; token = ""; inviter = anyP; recipientLabel = ""; recipientEmail = ?""; message = ?""; workspace = ?0; requestedPermissions = []; createdAt = 0; expiresAt = 0; status = #pending; acceptedBy = ?anyP; acceptedAt = ?0; revokedAt = ?0; lastSentAt = ?0; sendCount = 0; lastDelivery = ?#link; appliedShareIds = []; exhibitionAccess = false })
        .payload("id", func i = i.id)
        .payload("purpose", func i = invitationPurposeText(i.purpose))
        .payload("inviter", func i = i.inviter)
        .payload("recipientLabel", func i = i.recipientLabel)
        .payload("recipientEmail", func i = i.recipientEmail)
        .payload("workspace", func i = i.workspace)
        .payload("permissionCount", func i = i.requestedPermissions.size())
        .payload("createdAt", func i = i.createdAt)
        .payload("expiresAt", func i = i.expiresAt)
        .payload("status", func i = invitationStatusText(i.status))
        .payload("acceptedBy", func i = i.acceptedBy)
        .payload("acceptedAt", func i = i.acceptedAt)
        .payload("revokedAt", func i = i.revokedAt)
        .payload("lastSentAt", func i = i.lastSentAt)
        .payload("sendCount", func i = i.sendCount)
        .payload("appliedShareCount", func i = i.appliedShareIds.size())
        .payload("exhibitionAccess", func i = i.exhibitionAccess)
        .ownedBy("inviter")
        .scopedPerUser()
        .build(),

      // Personal referral codes, per owner.
      OQL.Entity.manual<(Principal, Text)>("referralCode", func () = invitationStore.referralCodes.entries(), "ReferralCode", "owner")
        .sample((anyP, ""))
        .payload("owner", func ((p, _)) = p)
        .payload("code", func ((_, c)) = c)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Referral conversions, scoped to the referrer.
      OQL.Entity.manual<(Principal, InvitationTypes.ReferralConversion)>("referralConversion", func () = allReferralConversions().values(), "ReferralConversion", "recipient")
        .sample((anyP, { recipient = anyP; invitationId = ?0; acceptedAt = 0 }))
        .payload("referrer", func ((r, _)) = r)
        .payload("recipient", func ((_, c)) = c.recipient)
        .payload("invitationId", func ((_, c)) = c.invitationId)
        .payload("acceptedAt", func ((_, c)) = c.acceptedAt)
        .ownedBy("referrer")
        .scopedPerUser()
        .build(),

      // The administrator conversation to restore after Exhibition; per owner.
      OQL.Entity.manual<(Principal, ConversationTypes.SidekickConversationId)>("exhibitionReturnConversation", func () = exhibitionReturnConversations.entries(), "ExhibitionReturnConversation", "owner")
        .sample((anyP, 0))
        .payload("owner", func ((p, _)) = p)
        .payload("conversationId", func ((_, c)) = c)
        .ownedBy("owner")
        .scopedPerUser()
        .build(),

      // Generated Future Concept images awaiting storage; bytes omitted.
      OQL.Entity.manual<(Text, Intelligence.GeneratedImage)>("pendingConceptImage", func () = pendingConceptImages.entries(), "PendingConceptImage", "conceptId")
        .sample(("", { imageId = ""; bytes = ("" : Blob); image = null; contentType = ""; model = ""; quality = #high; size = ""; generatedAt = 0 }))
        .payload("conceptId", func ((id, _)) = id)
        .payload("imageId", func ((_, i)) = i.imageId)
        .payload("contentType", func ((_, i)) = i.contentType)
        .payload("model", func ((_, i)) = i.model)
        .payload("quality", func ((_, i)) = imageQualityText(i.quality))
        .payload("size", func ((_, i)) = i.size)
        .payload("byteCount", func ((_, i)) = i.bytes.size())
        .payload("generatedAt", func ((_, i)) = i.generatedAt)
        .controllerOnly()
        .build(),

      // Per-identity image generation usage counters; owner-scoped.
      OQL.Entity.manual<(Principal, Intelligence.ImageUsageState)>("imageUsage", func () = imageUsage.entries(), "ImageUsageState", "owner")
        .sample((anyP, { dayIndex = 0; dailyCount = 0; sessionKey = ""; sessionCount = 0 }))
        .payload("owner", func ((p, _)) = p)
        .payload("dayIndex", func ((_, u)) = u.dayIndex)
        .payload("dailyCount", func ((_, u)) = u.dailyCount)
        .payload("sessionCount", func ((_, u)) = u.sessionCount)
        .ownedBy("owner")
        .controllerOrScoped()
        .build(),

      // Administrator image generation settings; the key is never here.
      OQL.Entity.manual<Intelligence.ImageGenerationSettings>("imageGenerationSettings", func () = [imageGenerationState.settings].values(), "ImageGenerationSettings", "model")
        .sample({ imageGenerationState.settings with checkedModel = ?""; lastCheckAt = ?0; lastFailureReason = ?""; updatedAt = ?0 })
        .payload("model", func s = s.model)
        .payload("enabled", func s = s.enabled)
        .payload("checkedModel", func s = s.checkedModel)
        .payload("lastCheckAt", func s = s.lastCheckAt)
        .payload("lastFailureReason", func s = s.lastFailureReason)
        .payload("visitorImagesEnabled", func s = s.visitorImagesEnabled)
        .payload("perSessionCap", func s = s.perSessionCap)
        .payload("dailyCap", func s = s.dailyCap)
        .payload("updatedAt", func s = s.updatedAt)
        .controllerOnly()
        .build(),
    ];
  });

  include ApiDocMixin();
};
