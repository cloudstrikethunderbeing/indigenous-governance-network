import Map "mo:core/Map";

module {
  // Administrator Intelligence Gateway — provider-independent intelligence
  // configuration, write-only credentials, per-surface assignment, metering
  // and the synchronized draft / conversational profile records.
  //
  // Adds these stable fields:
  //   * intelligenceProviderConfigs — one administrator configuration per
  //     provider (model, activation, last test, write-only credential).
  //   * intelligenceAssignments — the active provider and model per surface.
  //   * intelligenceGatewayState — the emergency shutdown flag and the
  //     configuration update timestamp.
  //   * intelligenceVoiceMetering — per-person voice session and minute
  //     counts.
  //   * drafts — synchronized draft records shared by Living and Work Mode.
  //   * profileFacts — progressively discovered conversational profile facts.
  //   * counters.nextDraftId / counters.nextProfileFactId — id counters.
  //
  // This migration uses the subset form: it lists only the changed top-level
  // fields, so every other stable field carries through unchanged. The
  // counters record is listed in full because a nested record cannot be
  // partially listed. Migrations must be self-contained (no project imports),
  // so these mirror — but do not import from — the project types.

  // ---------------------------------------------------------------------
  // Intelligence gateway shapes
  // ---------------------------------------------------------------------

  type ProviderId = {
    #caffeineInference;
    #openAI;
    #anthropic;
  };

  type IntelligenceSurface = {
    #sidekick;
    #discovery;
  };

  type ProviderActivationState = {
    #active;
    #inactive;
    #unconfigured;
  };

  type ConnectionTestResult = {
    #succeeded : { message : Text };
    #failed : { message : Text };
  };

  type CredentialView = {
    stored : Bool;
    maskedHint : Text;
    setAt : ?Int;
    rotatedAt : ?Int;
  };

  type ProviderConfig = {
    provider : ProviderId;
    var model : Text;
    var activation : ProviderActivationState;
    var lastTest : ?ConnectionTestResult;
    var statusLabel : Text;
    var credential : CredentialView;
    // The stored secret is write-only: it is never returned by any type or
    // endpoint. It is held here so a future provider call can use it.
    var secret : ?Text;
  };

  type SurfaceAssignment = {
    surface : IntelligenceSurface;
    var provider : ProviderId;
    var model : Text;
  };

  type IntelligenceGatewayState = {
    var emergencyShutdown : Bool;
    var updatedAt : Int;
  };

  type VoiceMetering = {
    var voiceSessions : Nat;
    var voiceMinutes : Nat;
  };

  type DraftLifecycle = {
    #draft;
    #confirmed;
    #executed;
  };

  type Draft = {
    id : Nat;
    owner : Principal;
    nation : Nat;
    capabilityKey : Text;
    fields : [(Text, Text)];
    lifecycle : DraftLifecycle;
    revision : Nat;
    updatedAt : Int;
  };

  type ProfileFactSource = {
    #userProvided;
    #confirmed;
    #suggested;
  };

  type ProfileFactKind = {
    #profession;
    #interest;
    #goal;
    #challenge;
    #expertise;
    #preference;
  };

  type ProfileFact = {
    id : Nat;
    owner : Principal;
    kind : ProfileFactKind;
    value : Text;
    source : ProfileFactSource;
    consent : Bool;
    updatedAt : Int;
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
      var nextInferenceUsageId : Nat;
    };
  };

  public type NewActor = {
    intelligenceProviderConfigs : Map.Map<Text, ProviderConfig>;
    intelligenceAssignments : Map.Map<Text, SurfaceAssignment>;
    intelligenceGatewayState : IntelligenceGatewayState;
    intelligenceVoiceMetering : Map.Map<Principal, VoiceMetering>;
    drafts : Map.Map<Nat, Draft>;
    profileFacts : Map.Map<Nat, ProfileFact>;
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
      var nextDraftId : Nat;
      var nextProfileFactId : Nat;
    };
  };

  public func migration(old : OldActor) : NewActor {
    {
      intelligenceProviderConfigs = Map.empty();
      intelligenceAssignments = Map.empty();
      intelligenceGatewayState = {
        var emergencyShutdown = false;
        var updatedAt = 0;
      };
      intelligenceVoiceMetering = Map.empty();
      drafts = Map.empty();
      profileFacts = Map.empty();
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
        var nextDraftId = 0;
        var nextProfileFactId = 0;
      };
    };
  };
};
