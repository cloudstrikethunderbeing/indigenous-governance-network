import Map "mo:core/Map";
import Principal "mo:core/Principal";

module {
  // Knowledge in Packets (KIP) — consent-based transcript persistence and the
  // provider-independent knowledge packets extracted from authorized
  // conversations.
  //
  // This migration adds the transcript, knowledge-packet and consent
  // collections plus three id counters. Every other stable field carries
  // through unchanged. Migrations must be self-contained (no project imports),
  // so these mirror — but do not import from — the project types.

  type TranscriptSurface = {
    #sidekick;
    #realtime;
  };

  type SidekickSpeaker = {
    #user;
    #sidekick;
  };

  type TranscriptMessage = {
    id : Nat;
    speaker : SidekickSpeaker;
    text : Text;
    timestamp : Int;
  };

  type Transcript = {
    id : Nat;
    sessionId : Text;
    owner : Principal;
    surface : TranscriptSurface;
    nation : Nat;
    messages : [TranscriptMessage];
    createdAt : Int;
    updatedAt : Int;
  };

  type KnowledgeLabel = {
    #userConfirmed;
    #verified;
    #aiInferred;
  };

  type KnowledgeSource = {
    transcriptId : Nat;
    sessionId : Text;
    messageId : ?Nat;
    extractedAt : Int;
  };

  type KnowledgeVisibility = {
    #personal;
    #nation : Nat;
  };

  type KnowledgePacket = {
    id : Nat;
    owner : Principal;
    topic : Text;
    content : Text;
    labelText : KnowledgeLabel;
    source : KnowledgeSource;
    visibility : KnowledgeVisibility;
    active : Bool;
    createdAt : Int;
    updatedAt : Int;
  };

  type KnowledgeConsent = {
    transcriptRetention : Bool;
    knowledgeExtraction : Bool;
    updatedAt : Int;
  };

  // The deployed counters record (the shape before this migration). It ends
  // at nextVisitorProfileId; the three counters below are introduced here.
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
    var nextOrganizationFrameworkId : Nat;
    var nextDiscoveryObservationId : Nat;
    var nextReflectionId : Nat;
    var nextExhibitionSessionId : Nat;
    var nextVisitorTransitionId : Nat;
    var nextVisitorProfileId : Nat;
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
    var nextTranscriptId : Nat;
    var nextTranscriptMessageId : Nat;
    var nextKnowledgePacketId : Nat;
  };

  public type OldActor = {
    counters : OldCounters;
  };

  public type NewActor = {
    transcripts : Map.Map<Nat, Transcript>;
    knowledgePackets : Map.Map<Nat, KnowledgePacket>;
    knowledgeConsent : Map.Map<Principal, KnowledgeConsent>;
    counters : Counters;
  };

  public func migration(old : OldActor) : NewActor {
    {
      transcripts = Map.empty();
      knowledgePackets = Map.empty();
      knowledgeConsent = Map.empty();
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
        var nextOrganizationFrameworkId = old.counters.nextOrganizationFrameworkId;
        var nextDiscoveryObservationId = old.counters.nextDiscoveryObservationId;
        var nextReflectionId = old.counters.nextReflectionId;
        var nextExhibitionSessionId = old.counters.nextExhibitionSessionId;
        var nextVisitorTransitionId = old.counters.nextVisitorTransitionId;
        var nextVisitorProfileId = old.counters.nextVisitorProfileId;
        var nextTranscriptId = 0;
        var nextTranscriptMessageId = 0;
        var nextKnowledgePacketId = 0;
      };
    };
  };
};
