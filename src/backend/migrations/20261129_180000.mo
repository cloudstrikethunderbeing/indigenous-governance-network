import Map "mo:core/Map";

module {
  // Living Intelligence Engine — inference usage metering and quota settings.
  //
  // Adds three stable fields:
  //   * inferenceUsage — one usage record per inference request, attributed to
  //     the person and the Nation.
  //   * inferenceQuotaSettings — the administrator-configurable per-person and
  //     per-Nation limits, token budgets and the global spending cap.
  //   * counters.nextInferenceUsageId — the usage-record id counter.
  //
  // This migration uses the subset form: it lists only the changed top-level
  // fields, so every other stable field carries through unchanged. The
  // counters record is listed in full because a nested record cannot be
  // partially listed. Migrations must be self-contained (no project imports),
  // so these mirror — but do not import from — the project types.

  // ---------------------------------------------------------------------
  // Inference usage shapes
  // ---------------------------------------------------------------------

  type AnswerSource = {
    #inference;
    #deterministicFallback;
  };

  type InferenceMetering = {
    source : AnswerSource;
    model : Text;
    promptTokens : Nat;
    completionTokens : Nat;
    latencyMs : Nat;
    estimatedCostMicros : Nat;
  };

  type InferenceUsageRecord = {
    id : Nat;
    owner : Principal;
    nation : Nat;
    capabilityKey : Text;
    metering : InferenceMetering;
    timestamp : Int;
  };

  type InferenceQuotaSettings = {
    perPersonRequestLimit : Nat;
    perPersonTokenBudget : Nat;
    perNationRequestLimit : Nat;
    perNationTokenBudget : Nat;
    globalSpendingCapMicros : Nat;
    estimatedCostPerThousandTokensMicros : Nat;
  };

  // ---------------------------------------------------------------------
  // Actor shapes (subset form: only the changed top-level fields)
  // ---------------------------------------------------------------------

  public type OldActor = {
    counters : {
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
    };
  };

  public type NewActor = {
    inferenceUsage : Map.Map<Nat, InferenceUsageRecord>;
    inferenceQuotaSettings : { var settings : InferenceQuotaSettings };
    recentTurnLimit : Nat;
    turnRetentionLimit : Nat;
    counters : {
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
    };
  };

  public func migration(old : OldActor) : NewActor {
    {
      inferenceUsage = Map.empty();
      inferenceQuotaSettings = {
        var settings = {
          perPersonRequestLimit = 200;
          perPersonTokenBudget = 400000;
          perNationRequestLimit = 2000;
          perNationTokenBudget = 4000000;
          globalSpendingCapMicros = 50000000;
          estimatedCostPerThousandTokensMicros = 1000;
        };
      };
      recentTurnLimit = 8;
      turnRetentionLimit = 60;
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
        var nextInferenceUsageId = 0;
      };
    };
  };
};
