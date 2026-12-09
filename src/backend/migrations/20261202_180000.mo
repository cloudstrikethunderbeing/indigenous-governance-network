import Map "mo:core/Map";
import Principal "mo:core/Principal";

module {
  // Living Intelligence, Discovery & Exhibition — administrator-bound UNDRIP
  // knowledge framework, exhibition sessions and consent-based visitor
  // profiles, the universal intelligence framework, and the restricted
  // visitor capability boundary.
  //
  // Adds new stable fields only; every existing field carries through
  // unchanged. This migration uses the subset form: it lists only the new
  // top-level fields, so every other stable field is preserved. Migrations
  // must be self-contained (no project imports), so these mirror — but do not
  // import from — the project types in types/sovereign-intelligence.mo.

  // --- UNDRIP framework types (mirrored) ---

  type UndripTheme = {
    #selfDetermination;
    #economicSovereignty;
    #traditionalGovernance;
    #sevenGenerationStewardship;
    #other;
  };

  type UndripArticle = {
    articleNumber : Nat;
    title : Text;
    fullText : Text;
    themes : [UndripTheme];
  };

  type UndripFrameworkStatus = {
    #notLoaded;
    #loaded;
    #active;
  };

  type LegislativeInitiativeActivation = {
    #notActivated;
    #activated;
  };

  type UndripAuthorizationStage = {
    #communityAuthorization;
    #collectiveGovernanceAuthorization;
    #formalCollectiveConsent;
  };

  type UndripAuthorizationStageState = {
    #pending;
    #inProgress;
    #complete;
  };

  type UndripAuthorizationStageRecord = {
    stage : UndripAuthorizationStage;
    state : UndripAuthorizationStageState;
    recordedBy : ?Principal;
    recordedAt : ?Int;
    note : ?Text;
  };

  type UndripAuthorizationRecord = {
    id : Nat;
    owner : Principal;
    initiativeTitle : Text;
    stages : [UndripAuthorizationStageRecord];
    activation : LegislativeInitiativeActivation;
    createdAt : Int;
    updatedAt : Int;
  };

  type UndripFramework = {
    owner : Principal;
    status : UndripFrameworkStatus;
    articles : [UndripArticle];
    authorizations : [UndripAuthorizationRecord];
    loadedAt : ?Int;
    updatedAt : Int;
  };

  // --- Exhibition and visitor profile types (mirrored) ---

  type ExhibitionSessionState = {
    #open;
    #paused;
    #closed;
  };

  type VisitorConsentState = {
    #notAsked;
    #granted;
    #declined;
  };

  type ExhibitionSession = {
    id : Nat;
    owner : Principal;
    context : Text;
    state : ExhibitionSessionState;
    activeVisitor : ?Nat;
    startedAt : Int;
    endedAt : ?Int;
  };

  type VisitorTransition = {
    id : Nat;
    sessionId : Nat;
    sequence : Nat;
    startedAt : Int;
    endedAt : ?Int;
  };

  type VisitorProfile = {
    id : Nat;
    sessionId : Nat;
    transitionId : Nat;
    owner : Principal;
    displayName : ?Text;
    confirmedFacts : [(Text, Text)];
    suggestedFacts : [(Text, Text)];
    consent : VisitorConsentState;
    createdAt : Int;
    updatedAt : Int;
  };

  // --- Universal intelligence framework types (mirrored) ---

  type FoundationalPrinciple = {
    #serve;
    #protect;
    #discover;
    #connect;
    #empower;
    #evolve;
  };

  type IdentityPrinciples = {
    owner : Principal;
    foundational : [FoundationalPrinciple];
    additional : [Text];
    updatedAt : Int;
  };

  type OrganizationFramework = {
    id : Nat;
    owner : Principal;
    scopeId : Nat;
    name : Text;
    principles : [Text];
    knowledgeTopics : [Text];
    createdAt : Int;
    updatedAt : Int;
  };

  type DiscoveryObservation = {
    id : Nat;
    subject : Principal;
    recordedBy : Principal;
    sessionId : ?Nat;
    observation : Text;
    confidence : Nat;
    createdAt : Int;
  };

  type ReflectionKind = {
    #confirmation;
    #clarification;
    #correction;
  };

  type Reflection = {
    id : Nat;
    subject : Principal;
    kind : ReflectionKind;
    text : Text;
    resolved : Bool;
    createdAt : Int;
    resolvedAt : ?Int;
  };

  // --- Restricted visitor capability boundary (mirrored) ---

  type VisitorCapabilityBoundary = {
    owner : Principal;
    allowedKeys : [Text];
    enforced : Bool;
    updatedAt : Int;
  };

  // The deployed counters record (the shape before this migration). It ends
  // at nextProfileFactId; the six counters below are introduced here.
  type OldCounters = {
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
  };

  type Counters = {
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
  };

  public type OldActor = {
    counters : OldCounters;
  };

  public type NewActor = {
    // Administrator-bound UNDRIP framework, keyed by the administrator
    // principal it belongs to.
    undripFrameworks : Map.Map<Principal, UndripFramework>;
    // Exhibition sessions, keyed by session id.
    exhibitionSessions : Map.Map<Nat, ExhibitionSession>;
    // Visitor transition markers, keyed by transition id.
    visitorTransitions : Map.Map<Nat, VisitorTransition>;
    // Consent-based visitor profiles, keyed by profile id.
    visitorProfiles : Map.Map<Nat, VisitorProfile>;
    // Per-identity principles records, keyed by the identity principal.
    identityPrinciples : Map.Map<Principal, IdentityPrinciples>;
    // Organization-defined principles and knowledge frameworks, keyed by id.
    organizationFrameworks : Map.Map<Nat, OrganizationFramework>;
    // Discovery observations, keyed by id.
    discoveryObservations : Map.Map<Nat, DiscoveryObservation>;
    // Reflections used to confirm, clarify or correct understanding.
    reflections : Map.Map<Nat, Reflection>;
    // Restricted visitor capability boundary, keyed by the administrator
    // principal that owns it.
    visitorCapabilityBoundaries : Map.Map<Principal, VisitorCapabilityBoundary>;
    counters : Counters;
  };

  public func migration(old : OldActor) : NewActor {
    {
      undripFrameworks = Map.empty();
      exhibitionSessions = Map.empty();
      visitorTransitions = Map.empty();
      visitorProfiles = Map.empty();
      identityPrinciples = Map.empty();
      organizationFrameworks = Map.empty();
      discoveryObservations = Map.empty();
      reflections = Map.empty();
      visitorCapabilityBoundaries = Map.empty();
      counters = {
        var nextSrcTransactionId = old.counters.nextSrcTransactionId;
        var nextContributionId = old.counters.nextContributionId;
        var nextAssignmentId = old.counters.nextAssignmentId;
        var nextTreasuryTransactionId = old.counters.nextTreasuryTransactionId;
        var nextProposalId = old.counters.nextProposalId;
        var nextStakingId = old.counters.nextStakingId;
        var nextWaitlistEntryId = old.counters.nextWaitlistEntryId;
        var nextChallengeImpressionId = old.counters.nextChallengeImpressionId;
        var nextChallengeStartId = old.counters.nextChallengeStartId;
        var nextChallengeResponseId = old.counters.nextChallengeResponseId;
        var nextCommentId = old.counters.nextCommentId;
        var nextCommentReportId = old.counters.nextCommentReportId;
        var nextLeadId = old.counters.nextLeadId;
        var nextCommunityId = old.counters.nextCommunityId;
        var nextSubmissionId = old.counters.nextSubmissionId;
        var nextPipelineItemId = old.counters.nextPipelineItemId;
        var nextPipelineInteractionId = old.counters.nextPipelineInteractionId;
        var nextCollaborationProfileId = old.counters.nextCollaborationProfileId;
        var nextIntroductionRequestId = old.counters.nextIntroductionRequestId;
        var nextActivityEntryId = old.counters.nextActivityEntryId;
        var nextNationId = old.counters.nextNationId;
        var nextWorkspaceId = old.counters.nextWorkspaceId;
        var nextWorkspaceAppId = old.counters.nextWorkspaceAppId;
        var nextNationProposalId = old.counters.nextNationProposalId;
        var nextDiscussionThreadId = old.counters.nextDiscussionThreadId;
        var nextDiscussionPostId = old.counters.nextDiscussionPostId;
        var nextNationMemberId = old.counters.nextNationMemberId;
        var nextNationDocumentId = old.counters.nextNationDocumentId;
        var nextCalendarEventId = old.counters.nextCalendarEventId;
        var nextNationTreasuryTransactionId = old.counters.nextNationTreasuryTransactionId;
        var nextNationFolderId = old.counters.nextNationFolderId;
        var nextNationFileId = old.counters.nextNationFileId;
        var nextFileAttachmentId = old.counters.nextFileAttachmentId;
        var nextConstitutionId = old.counters.nextConstitutionId;
        var nextAmendmentId = old.counters.nextAmendmentId;
        var nextGovernanceRoleId = old.counters.nextGovernanceRoleId;
        var nextRoleAssignmentId = old.counters.nextRoleAssignmentId;
        var nextRoleDelegationId = old.counters.nextRoleDelegationId;
        var nextGovernanceProposalId = old.counters.nextGovernanceProposalId;
        var nextExecutionRequestId = old.counters.nextExecutionRequestId;
        var nextExecutionAuditId = old.counters.nextExecutionAuditId;
        var nextAppealId = old.counters.nextAppealId;
        var nextCensusEntryId = old.counters.nextCensusEntryId;
        var nextFoundingAppointmentId = old.counters.nextFoundingAppointmentId;
        var nextJoinRequestId = old.counters.nextJoinRequestId;
        var nextMembershipInvitationId = old.counters.nextMembershipInvitationId;
        var nextMemberAdmissionId = old.counters.nextMemberAdmissionId;
        var nextRecordedVoteId = old.counters.nextRecordedVoteId;
        var nextGovernanceHistoryId = old.counters.nextGovernanceHistoryId;
        var nextAuthorityPositionId = old.counters.nextAuthorityPositionId;
        var nextAuthorityTermEventId = old.counters.nextAuthorityTermEventId;
        var nextConstitutionVersionId = old.counters.nextConstitutionVersionId;
        var nextAmendmentProposalId = old.counters.nextAmendmentProposalId;
        var nextMemberDepartureId = old.counters.nextMemberDepartureId;
        var nextEmergencySuspensionId = old.counters.nextEmergencySuspensionId;
        var nextDissolutionId = old.counters.nextDissolutionId;
        var nextExpertiseEntryId = old.counters.nextExpertiseEntryId;
        var nextExpertiseCorrectionId = old.counters.nextExpertiseCorrectionId;
        var nextMemberAvailabilityId = old.counters.nextMemberAvailabilityId;
        var nextMemberAffiliationId = old.counters.nextMemberAffiliationId;
        var nextRelationshipId = old.counters.nextRelationshipId;
        var nextProjectId = old.counters.nextProjectId;
        var nextTaskId = old.counters.nextTaskId;
        var nextProjectHistoryId = old.counters.nextProjectHistoryId;
        var nextConversationId = old.counters.nextConversationId;
        var nextMessageId = old.counters.nextMessageId;
        var nextShareRecordId = old.counters.nextShareRecordId;
        var nextPublishedExpertiseId = old.counters.nextPublishedExpertiseId;
        var nextCollaborationRequestId = old.counters.nextCollaborationRequestId;
        var nextActionLogId = old.counters.nextActionLogId;
        var nextCapabilityRegistryId = old.counters.nextCapabilityRegistryId;
        var nextCapabilityInvocationId = old.counters.nextCapabilityInvocationId;
        var nextWorkflowPlanId = old.counters.nextWorkflowPlanId;
        var nextOnboardingSessionId = old.counters.nextOnboardingSessionId;
        var nextOnboardingAnswerId = old.counters.nextOnboardingAnswerId;
        var nextMemoryEntryId = old.counters.nextMemoryEntryId;
        var nextExternalConnectionId = old.counters.nextExternalConnectionId;
        var nextSidekickTurnId = old.counters.nextSidekickTurnId;
        var nextCaptureId = old.counters.nextCaptureId;
        var nextFindingId = old.counters.nextFindingId;
        var nextWorkflowStateId = old.counters.nextWorkflowStateId;
        var nextFoundingInvitationLinkId = old.counters.nextFoundingInvitationLinkId;
        var nextInferenceUsageId = old.counters.nextInferenceUsageId;
        var nextDraftId = old.counters.nextDraftId;
        var nextProfileFactId = old.counters.nextProfileFactId;
        var nextOrganizationFrameworkId = 0;
        var nextDiscoveryObservationId = 0;
        var nextReflectionId = 0;
        var nextExhibitionSessionId = 0;
        var nextVisitorTransitionId = 0;
        var nextVisitorProfileId = 0;
      };
    };
  };
};
