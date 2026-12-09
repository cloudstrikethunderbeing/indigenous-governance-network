import AccessControl "mo:caffeineai-authorization/access-control";
import Map "mo:core/Map";
import Set "mo:core/Set";

module {
  // Sign-in to launcher to founding council — launch flow repair migration.
  // Carries every existing map and counter over unchanged and initializes the
  // new launch-registration map. No existing record is changed. Migrations
  // must be self-contained (no project imports), so these mirror — but do not
  // import from — the project types.

  type SrcTransactionType = { #earn; #spend };
  type SrcReference = { #contribution : Nat; #assignment : Nat; #none };
  type SrcTransaction = {
    id : Nat;
    member : Principal;
    txType : SrcTransactionType;
    amount : Nat;
    reference : SrcReference;
    timestamp : Int;
  };

  type ContributionType = {
    #legalLegislativeResearch;
    #courtTreatyResearch;
    #undripAnalysis;
    #sourceVerificationCitationCorrection;
    #expertPeerReview;
    #acceptedChallengeOrCorrection;
  };
  type ContributionStatus = { #pending; #approved; #rejected };
  type Contribution = {
    id : Nat;
    contributor : Principal;
    contributionType : ContributionType;
    notes : Text;
    links : [Text];
    status : ContributionStatus;
    reviewer : ?Principal;
    rationale : ?Text;
    srcAwarded : ?Nat;
    timestamp : Int;
  };

  type AssignmentPriority = { #low; #medium; #high; #urgent };
  type AssignmentStatus = {
    #queuedAwaitingFunding;
    #queued;
    #inProgress;
    #completed;
  };
  type Assignment = {
    id : Nat;
    title : Text;
    description : Text;
    requestedBy : Principal;
    priority : AssignmentPriority;
    srcSpent : Nat;
    status : AssignmentStatus;
    timestamp : Int;
  };

  type TreasuryCategory = {
    #fundingReceived;
    #grantOrDonation;
    #institutionalResearchContract;
    #serviceRevenue;
    #aiApiSpend;
    #infrastructureOrStorageCost;
    #approvedResearchBounty;
    #otherOperatingCost;
  };
  type TreasuryDirection = { #income; #expense };
  type TreasuryTransaction = {
    id : Nat;
    category : TreasuryCategory;
    direction : TreasuryDirection;
    amount : Nat;
    description : Text;
    recordedBy : Principal;
    timestamp : Int;
  };

  type AllocationCategory = {
    #daoTreasuryEcosystemReserve;
    #communityAirdrop;
    #researchParticipationRewards;
    #governanceParticipationRewards;
    #stakingNeuronParticipation;
    #adminDeveloperAllocation;
  };
  type TokenAllocation = {
    category : AllocationCategory;
    percentage : Float;
    tokenAmount : Nat;
    vestingSchedule : Text;
    lockupPeriod : Text;
    releaseConditions : Text;
    treasuryOversight : Text;
  };
  type TokenomicsConfig = { maxSupply : Nat; allocations : [TokenAllocation] };

  type EmissionScheduleEntry = {
    periodIndex : Nat;
    startDate : Int;
    emission : Nat;
    cumulativeReleased : Nat;
    remainingSupply : Nat;
  };
  type EmissionScheduleConfig = {
    initialEmission : Nat;
    halvingIntervalMonths : Nat;
    maxSupply : Nat;
    schedule : [EmissionScheduleEntry];
  };

  type ProposalCategory = {
    #treasuryExpenditure;
    #researchPriority;
    #platformDevelopment;
    #technicalUpgrade;
    #grantsAndRewards;
    #governanceParameters;
  };
  type ProposalStatus = { #open; #closed; #passed; #rejected };
  type Proposal = {
    id : Nat;
    title : Text;
    description : Text;
    category : ProposalCategory;
    proposer : Principal;
    status : ProposalStatus;
    openTimestamp : Int;
    closeTimestamp : ?Int;
  };

  type VoteChoice = { #inFavor; #against; #abstain };
  type Vote = {
    proposalId : Nat;
    voter : Principal;
    choice : VoteChoice;
    timestamp : Int;
  };
  type VoteDelegation = {
    delegator : Principal;
    delegate : Principal;
    active : Bool;
    timestamp : Int;
  };

  type StakingStatus = { #active; #matured; #unlocked };
  type StakingRecord = {
    id : Nat;
    member : Principal;
    lockedAmount : Nat;
    lockTermSeconds : Nat;
    lockStart : Int;
    unlockTime : Int;
    maturityRateBps : Nat;
    status : StakingStatus;
  };

  type WaitlistInterestArea = {
    #indigenousLeadershipAndGovernance;
    #legalResearchAndPolicy;
    #aiAndTechnology;
    #digitalSovereigntyAndDataGovernance;
    #researchParticipation;
    #daoAndEcosystemDevelopment;
    #fundingAndStrategicPartnerships;
  };
  type WaitlistEntry = {
    id : Nat;
    name : Text;
    email : Text;
    organization : ?Text;
    interestArea : ?WaitlistInterestArea;
    timestamp : Int;
  };

  type ChallengeOption = { optionId : Nat; labelText : Text };
  type WeeklyChallenge = {
    weekKey : Text;
    question : Text;
    options : [ChallengeOption];
    updatedAt : Int;
  };

  type ChallengeImpression = {
    id : Nat;
    sessionId : Text;
    participant : ?Principal;
    weekKey : Text;
    timestamp : Int;
  };

  type ChallengeStart = {
    id : Nat;
    sessionId : Text;
    participant : ?Principal;
    weekKey : Text;
    timestamp : Int;
  };

  type ChallengeResponse = {
    id : Nat;
    sessionId : Text;
    participant : ?Principal;
    weekKey : Text;
    optionId : Nat;
    reasoning : ?Text;
    timestamp : Int;
  };

  type CommentModerationStatus = { #visible; #hidden; #removed };
  type PublicComment = {
    id : Nat;
    sessionId : Text;
    participant : ?Principal;
    displayName : ?Text;
    body : Text;
    moderationStatus : CommentModerationStatus;
    reported : Bool;
    timestamp : Int;
  };

  type CommentReport = {
    id : Nat;
    commentId : Nat;
    sessionId : Text;
    reason : ?Text;
    timestamp : Int;
  };

  type LeadStatus = {
    #new;
    #contacted;
    #interested;
    #foundingOrganizationProspect;
    #strategicPartner;
    #converted;
    #notProceeding;
  };
  type LeadPathway = {
    #freeEarlyAccess;
    #foundingOrganization;
    #strategicFundingPartner;
  };
  type OrganizationType = {
    #indigenousNationOrCommunity;
    #nonProfitOrCharity;
    #cooperative;
    #smallBusiness;
    #enterprise;
    #governmentOrPublicSector;
    #educationalInstitution;
    #other;
  };
  type FundingSupportType = {
    #grantOrPhilanthropy;
    #strategicPartnership;
    #sponsorship;
    #investmentInterest;
    #other;
  };
  type Lead = {
    id : Nat;
    pathway : LeadPathway;
    name : Text;
    email : Text;
    organization : ?Text;
    organizationType : ?OrganizationType;
    intendedDaoUseCase : ?Text;
    intendedDeployment : ?Text;
    prepaidInterest : ?Bool;
    budgetRange : ?Text;
    intendedSupport : ?FundingSupportType;
    consentToContact : Bool;
    status : LeadStatus;
    adminNote : ?Text;
    timestamp : Int;
  };

  type CommunityVisibility = { #publicVisible; #privateVisible };
  type CommunityProfile = {
    id : Nat;
    owner : Principal;
    name : Text;
    description : Text;
    region : Text;
    objectives : [Text];
    skills : [Text];
    interests : [Text];
    projectNeeds : [Text];
    partnershipOpportunities : [Text];
    discoveryOptIn : Bool;
    visibility : CommunityVisibility;
    timestamp : Int;
  };

  type SubmissionClassification = {
    #idea;
    #feedback;
    #need;
    #opportunity;
    #potentialProposal;
  };
  type SubmissionVisibility = { #publicVisible; #communityOnly };
  type DiscoverySubmission = {
    id : Nat;
    author : Principal;
    community : Nat;
    body : Text;
    classification : SubmissionClassification;
    category : Text;
    interestTags : [Text];
    visibility : SubmissionVisibility;
    timestamp : Int;
  };

  type PipelineStage = {
    #idea;
    #communityFeedback;
    #collaboration;
    #draftProposal;
    #governanceVote;
    #approvedAction;
    #results;
  };
  type PipelineItem = {
    id : Nat;
    community : Nat;
    submissionId : Nat;
    title : Text;
    stage : PipelineStage;
    proposalId : ?Nat;
    timestamp : Int;
  };

  type PipelineInteractionKind = { #comment; #support; #improvement };
  type PipelineInteraction = {
    id : Nat;
    pipelineItemId : Nat;
    author : Principal;
    kind : PipelineInteractionKind;
    body : Text;
    timestamp : Int;
  };

  type CollaborationParty = { #member : Principal; #community : Nat };
  type CollaborationProfile = {
    id : Nat;
    party : CollaborationParty;
    displayName : Text;
    skills : [Text];
    interests : [Text];
    needs : [Text];
    partnershipOpportunities : [Text];
    discoveryOptIn : Bool;
    timestamp : Int;
  };

  type IntroductionStatus = { #pending; #approved; #declined };
  type IntroductionRequest = {
    id : Nat;
    requester : CollaborationParty;
    target : CollaborationParty;
    message : Text;
    requesterApproved : Bool;
    targetApproved : Bool;
    status : IntroductionStatus;
    timestamp : Int;
  };

  type ActivityKind = {
    #publicIdea;
    #proposal;
    #partnership;
    #communityMilestone;
  };
  type NetworkActivityEntry = {
    id : Nat;
    kind : ActivityKind;
    community : Nat;
    summary : Text;
    timestamp : Int;
  };

  type PrivacyLevel = {
    #privateToMembers;
    #openToCollaboration;
    #publiclyVisible;
  };
  type Nation = {
    id : Nat;
    name : Text;
    shortDescription : Text;
    region : Text;
    governanceModel : Text;
    privacyLevel : PrivacyLevel;
    isSample : Bool;
    openToCollaboration : Bool;
    timestamp : Int;
  };

  type Workspace = {
    id : Nat;
    nation : Nat;
    name : Text;
    description : Text;
    timestamp : Int;
  };

  type WorkspaceAppStatus = { #working; #preview };
  type WorkspaceApp = {
    id : Nat;
    workspace : Nat;
    appKey : Text;
    displayName : Text;
    oneLineDescription : Text;
    status : WorkspaceAppStatus;
    iconKey : Text;
    order : Nat;
  };

  type NationProposalStatus = {
    #draft;
    #open;
    #passed;
    #rejected;
    #withdrawn;
  };
  type NationProposal = {
    id : Nat;
    nation : Nat;
    title : Text;
    summary : Text;
    status : NationProposalStatus;
    votesInFavor : Nat;
    votesAgainst : Nat;
    votesAbstain : Nat;
    timestamp : Int;
  };

  type DiscussionThread = {
    id : Nat;
    nation : Nat;
    title : Text;
    author : Principal;
    timestamp : Int;
  };

  type DiscussionPost = {
    id : Nat;
    thread : Nat;
    author : Principal;
    body : Text;
    timestamp : Int;
  };

  type NationMember = {
    id : Nat;
    nation : Nat;
    member : Principal;
    displayName : Text;
    roleLabel : Text;
    permissionLabels : [Text];
    timestamp : Int;
  };

  type NationDocument = {
    id : Nat;
    nation : Nat;
    title : Text;
    body : Text;
    author : Principal;
    timestamp : Int;
  };

  type CalendarEvent = {
    id : Nat;
    nation : Nat;
    title : Text;
    description : Text;
    startTime : Int;
    endTime : Int;
    location : Text;
    timestamp : Int;
  };

  type NationTreasuryDirection = { #income; #expense };
  type NationTreasuryTransaction = {
    id : Nat;
    nation : Nat;
    direction : NationTreasuryDirection;
    category : Text;
    amount : Nat;
    description : Text;
    timestamp : Int;
  };

  type GovernanceModelOption = {
    modelKey : Text;
    labelText : Text;
    description : Text;
  };

  type RolePermissionEntry = {
    roleLabel : Text;
    capability : Text;
    allowed : Bool;
  };

  type PrivacySettings = {
    nation : Nat;
    proposalsVisible : Bool;
    discussionsVisible : Bool;
    documentsVisible : Bool;
    calendarVisible : Bool;
    treasuryVisible : Bool;
    timestamp : Int;
  };

  type NetworkNationProfile = {
    nation : Nat;
    name : Text;
    shortDescription : Text;
    region : Text;
    collaborationInterests : [Text];
    networkOptIn : Bool;
    timestamp : Int;
  };

  type NationTheme = {
    themeKey : Text;
    wallpaperKey : Text;
    blurEnabled : Bool;
  };

  type MembershipVotingConfig = {
    membershipModel : Text;
    votingModel : Text;
    quorumPercent : Nat;
    approvalThresholdPercent : Nat;
  };

  type NationOwnership = {
    nation : Nat;
    creator : Principal;
    timestamp : Int;
  };

  type NationFolder = {
    id : Nat;
    nation : Nat;
    parent : ?Nat;
    name : Text;
    createdBy : Principal;
    timestamp : Int;
  };

  type NationFile = {
    id : Nat;
    nation : Nat;
    folder : ?Nat;
    name : Text;
    size : Nat;
    contentType : Text;
    uploadedBy : Principal;
    content : Blob;
    timestamp : Int;
  };

  type FileAttachmentTarget = {
    #proposal : Nat;
    #discussionPost : Nat;
    #project : Nat;
    #calendarEvent : Nat;
    #document : Nat;
  };

  type FileAttachment = {
    id : Nat;
    nation : Nat;
    file : Nat;
    target : FileAttachmentTarget;
    attachedBy : Principal;
    timestamp : Int;
  };

  type FoundingSetupStatus = {
    #foundingSetup;
    #activated;
    #expired;
    #cancelled;
  };

  type FoundingAppointmentStatus = {
    #pending;
    #accepted;
    #declined;
    #expired;
    #replaced;
  };

  type FoundingAppointment = {
    id : Nat;
    nation : Nat;
    authority : Principal;
    appointmentLabel : Text;
    status : FoundingAppointmentStatus;
    expiresAt : Int;
    invitationToken : Text;
    invitedEmail : ?Text;
    acceptedAt : ?Int;
    timestamp : Int;
  };

  type FoundingSetup = {
    nation : Nat;
    status : FoundingSetupStatus;
    foundingAuthority : Principal;
    setupExpiresAt : Int;
    activatedConstitutionVersion : ?Nat;
    timestamp : Int;
  };

  type GovernanceRuleSet = {
    foundingAuthorityProcedure : Text;
    membershipEligibility : Text;
    identityVerification : Text;
    membershipApprovalThresholdPercent : Nat;
    loginRequirement : Text;
    participationRequirement : Text;
    votingEligibility : Text;
    newMemberWaitingPeriodDays : Nat;
    votingMethod : Text;
    delegationAllowed : Bool;
    votingWeight : Text;
    proposalSubmissionPeriodDays : Nat;
    proposalReviewPeriodDays : Nat;
    proposalDiscussionPeriodDays : Nat;
    quorumPercent : Nat;
    approvalThresholdPercent : Nat;
    abstentionsCount : Bool;
    tieBreakRule : Text;
    proposalClassifications : [Text];
    approvalOutcomes : [Text];
    treasurySpendLimit : Nat;
    treasuryAuthorization : Text;
    leadershipElectionProcedure : Text;
    leadershipTermDays : Nat;
    leadershipRemovalProcedure : Text;
    documentAccess : Text;
    confidentialityRule : Text;
    aiPermissions : Text;
    humanOversight : Text;
    appealsProcedure : Text;
    disputeProcedure : Text;
    evidenceReviewProcedure : Text;
    emergencyPauseProcedure : Text;
    governanceRecoveryProcedure : Text;
    amendmentProcedure : Text;
    collaborationDataSharing : Text;
    dissolutionProcedure : Text;
    dataExportProcedure : Text;
  };

  type PlanRatification = {
    authority : Principal;
    ratifiedAt : Int;
  };

  type Constitution = {
    id : Nat;
    nation : Nat;
    version : Nat;
    rules : GovernanceRuleSet;
    templateKey : Text;
    confirmedBy : Principal;
    active : Bool;
    ratifications : ?[PlanRatification];
    timestamp : Int;
  };

  type Amendment = {
    id : Nat;
    nation : Nat;
    resultingVersion : Nat;
    previousVersion : Nat;
    summary : Text;
    previousRules : GovernanceRuleSet;
    newRules : GovernanceRuleSet;
    authorizedBy : Principal;
    timestamp : Int;
  };

  type GovernanceRoleKind = {
    #foundingAuthority;
    #membershipAuthority;
    #member;
    #governanceDelegate;
    #proposalSteward;
    #executionAuthority;
    #treasurySteward;
    #documentSteward;
    #auditor;
    #observer;
    #custom : Nat;
  };

  type GovernanceCapability = {
    #view;
    #propose;
    #approve;
    #vote;
    #modify;
    #execute;
  };

  type GovernanceRole = {
    id : Nat;
    nation : Nat;
    kind : GovernanceRoleKind;
    roleName : Text;
    description : Text;
    capabilities : [GovernanceCapability];
    isCustom : Bool;
    timestamp : Int;
  };

  type RoleAssignment = {
    id : Nat;
    nation : Nat;
    member : Principal;
    role : Nat;
    grantedBy : Principal;
    timestamp : Int;
  };

  type RoleDelegation = {
    id : Nat;
    nation : Nat;
    delegator : Principal;
    delegate : Principal;
    role : Nat;
    capabilities : [GovernanceCapability];
    expiresAt : Int;
    active : Bool;
    timestamp : Int;
  };

  type GovernanceProposalStatus = {
    #draft;
    #review;
    #discussion;
    #voting;
    #passed;
    #rejected;
    #withdrawn;
  };

  type ProposalOutcome = {
    #approved;
    #rejected;
    #noQuorum;
    #tied;
  };

  type GovernanceProposal = {
    id : Nat;
    nation : Nat;
    title : Text;
    summary : Text;
    classification : Text;
    status : GovernanceProposalStatus;
    proposer : Principal;
    constitutionVersion : Nat;
    reviewPeriodDays : Nat;
    discussionPeriodDays : Nat;
    quorumPercent : Nat;
    approvalThresholdPercent : Nat;
    abstentionsCount : Bool;
    tieBreakRule : Text;
    votesInFavor : Nat;
    votesAgainst : Nat;
    votesAbstain : Nat;
    outcome : ?ProposalOutcome;
    timestamp : Int;
  };

  type GovernanceVote = {
    proposal : Nat;
    nation : Nat;
    voter : Principal;
    choice : VoteChoice;
    confidential : Bool;
    timestamp : Int;
  };

  type ExecutionStatus = {
    #pendingAuthorization;
    #timelocked;
    #executed;
    #cancelled;
    #paused;
    #rejected;
  };

  type ExecutionRequest = {
    id : Nat;
    nation : Nat;
    proposal : Nat;
    status : ExecutionStatus;
    requestedBy : Principal;
    authorizedBy : ?Principal;
    highRisk : Bool;
    timelockUntil : ?Int;
    cancelledBy : ?Principal;
    constitutionVersion : Nat;
    timestamp : Int;
  };

  type ExecutionAuditEntry = {
    id : Nat;
    nation : Nat;
    request : Nat;
    action : Text;
    actorPrincipal : Principal;
    note : Text;
    timestamp : Int;
  };

  type AppealKind = {
    #membershipRejection;
    #inactivity;
    #governanceDecision;
  };

  type AppealStatus = {
    #submitted;
    #underReview;
    #upheld;
    #denied;
    #withdrawn;
  };

  type AppealEvidence = {
    evidenceLabel : Text;
    detail : Text;
    submittedBy : Principal;
    timestamp : Int;
  };

  type AppealRecusal = {
    reviewer : Principal;
    reason : Text;
    timestamp : Int;
  };

  type Appeal = {
    id : Nat;
    nation : Nat;
    kind : AppealKind;
    status : AppealStatus;
    appellant : Principal;
    subjectId : Nat;
    summary : Text;
    evidence : [AppealEvidence];
    recusals : [AppealRecusal];
    decidedBy : ?Principal;
    decisionNote : ?Text;
    timestamp : Int;
  };

  type CensusEventKind = {
    #membershipApproval;
    #activity;
    #proposal;
    #vote;
    #delegation;
    #permissionChange;
    #dispute;
    #executionOutcome;
  };

  type CensusEntry = {
    id : Nat;
    nation : Nat;
    kind : CensusEventKind;
    subject : Principal;
    referenceId : Nat;
    summary : Text;
    confidential : Bool;
    constitutionVersion : Nat;
    timestamp : Int;
  };

  type JoinRequestStatus = {
    #pendingReview;
    #underReview;
    #approved;
    #active;
    #rejected;
    #withdrawn;
    #expired;
  };

  type JoinRequest = {
    id : Nat;
    nation : Nat;
    applicant : Principal;
    displayName : Text;
    message : Text;
    status : JoinRequestStatus;
    approvers : [Principal];
    requiredApprovals : Nat;
    constitutionVersion : Nat;
    expiresAt : Int;
    timestamp : Int;
  };

  type MembershipInvitation = {
    id : Nat;
    nation : Nat;
    token : Text;
    invitedEmail : ?Text;
    acceptedBy : ?Principal;
    issuedBy : Principal;
    expiresAt : Int;
    active : Bool;
    timestamp : Int;
  };

  type MemberAdmission = {
    id : Nat;
    nation : Nat;
    member : Principal;
    admittedAt : Int;
    constitutionVersion : Nat;
    timestamp : Int;
  };

  type DecisionKind = {
    #governanceProposal : Nat;
    #nationProposal : Nat;
  };

  type RecordedVote = {
    id : Nat;
    nation : Nat;
    decision : DecisionKind;
    voter : Principal;
    choice : VoteChoice;
    confidential : Bool;
    timestamp : Int;
  };

  type GovernanceHistoryKind = {
    #appointment;
    #acceptance;
    #approval;
    #rejection;
    #vote;
    #amendment;
  };

  type GovernanceHistoryEntry = {
    id : Nat;
    nation : Nat;
    kind : GovernanceHistoryKind;
    actorPrincipal : Principal;
    referenceId : Nat;
    summary : Text;
    constitutionVersion : Nat;
    timestamp : Int;
  };

  type NationLifecycleState = {
    #draft;
    #pendingActivation;
    #active;
    #restrictedGovernance;
    #temporarilySuspended;
    #pendingDissolution;
    #archived;
  };

  type NationLifecycle = {
    nation : Nat;
    state : NationLifecycleState;
    enteredAt : Int;
    reason : Text;
    causedBy : Principal;
    constitutionVersion : Nat;
    timestamp : Int;
  };

  type AuthorityPositionStatus = {
    #vacant;
    #filled;
    #suspended;
    #retired;
  };

  type AuthorityPosition = {
    id : Nat;
    nation : Nat;
    seatLabel : Text;
    termStart : Int;
    termEnd : Int;
    holder : ?Principal;
    holderDisplayLabel : Text;
    status : AuthorityPositionStatus;
    timestamp : Int;
  };

  type AuthorityTermEventKind = {
    #appointment;
    #acceptance;
    #resignation;
    #retirement;
    #replacement;
    #removal;
  };

  type AuthorityTermEvent = {
    id : Nat;
    nation : Nat;
    position : Nat;
    kind : AuthorityTermEventKind;
    subject : Principal;
    actingPrincipal : Principal;
    reason : Text;
    approvals : [Principal];
    constitutionVersion : Nat;
    timestamp : Int;
  };

  type DesignatedSuccessor = {
    position : Nat;
    successor : Principal;
    successorDisplayLabel : Text;
  };

  type AlternateAuthority = {
    alternate : Principal;
    alternateDisplayLabel : Text;
    coversPosition : Nat;
  };

  type CouncilMember = {
    councilMember : Principal;
    councilMemberDisplayLabel : Text;
  };

  type RecoveryTrustee = {
    trustee : Principal;
    trusteeDisplayLabel : Text;
  };

  type SuccessionRecoveryPlan = {
    nation : Nat;
    designatedSuccessors : [DesignatedSuccessor];
    alternateAuthorities : [AlternateAuthority];
    membershipCouncil : [CouncilMember];
    recoveryTrustees : [RecoveryTrustee];
    recoveryApprovalThreshold : Nat;
    identityRecoveryProcedure : Text;
    ratifications : [PlanRatification];
    ratified : Bool;
    timestamp : Int;
  };

  type ConstitutionVersion = {
    id : Nat;
    nation : Nat;
    version : Nat;
    rules : GovernanceRuleSet;
    producedByAmendment : ?Nat;
    authorizingAuthority : Principal;
    effectiveDate : Int;
    ratifications : [PlanRatification];
    timestamp : Int;
  };

  type RuleChange = {
    fieldName : Text;
    beforeValue : Text;
    afterValue : Text;
  };

  type AmendmentProposalStatus = {
    #discussion;
    #voting;
    #ratified;
    #rejected;
    #withdrawn;
  };

  type AbstentionHandling = {
    #countTowardQuorum;
    #excludedFromDenominator;
  };

  type AmendmentProposal = {
    id : Nat;
    nation : Nat;
    title : Text;
    summary : Text;
    baseConstitutionVersion : Nat;
    changes : [RuleChange];
    discussionThread : ?Nat;
    votingEligibility : Text;
    quorumPercent : Nat;
    approvalThresholdPercent : Nat;
    votingDeadline : Int;
    abstentionHandling : AbstentionHandling;
    status : AmendmentProposalStatus;
    ratifications : [PlanRatification];
    effectiveDate : ?Int;
    proposer : Principal;
    timestamp : Int;
  };

  type DepartureKind = {
    #voluntaryDeparture;
    #retirement;
    #suspension;
    #constitutionalRemoval;
  };

  type DepartureStatus = {
    #notice;
    #underReview;
    #effective;
    #appealed;
    #withdrawn;
  };

  type MemberDeparture = {
    id : Nat;
    nation : Nat;
    member : Principal;
    kind : DepartureKind;
    status : DepartureStatus;
    notice : Text;
    reviewNote : Text;
    appealReference : ?Nat;
    effectiveAt : Int;
    permissionRevokedAt : ?Int;
    recordedBy : Principal;
    timestamp : Int;
  };

  type EmergencySuspensionStatus = {
    #active;
    #restored;
    #expired;
  };

  type EmergencyAuditEntry = {
    action : Text;
    actorPrincipal : Principal;
    note : Text;
    timestamp : Int;
  };

  type EmergencyRestoration = {
    restoredBy : Principal;
    note : Text;
    restoredAt : Int;
  };

  type EmergencySuspension = {
    id : Nat;
    nation : Nat;
    reason : Text;
    affectedAccounts : [Principal];
    affectedFunctions : [Text];
    approvingAuthorities : [Principal];
    status : EmergencySuspensionStatus;
    expiresAt : Int;
    auditTrail : [EmergencyAuditEntry];
    restoration : ?EmergencyRestoration;
    requestedBy : Principal;
    timestamp : Int;
  };

  type DissolutionStatus = {
    #proposed;
    #coolingOff;
    #voting;
    #approved;
    #archived;
    #rejected;
    #withdrawn;
  };

  type DissolutionTally = {
    votesInFavor : Nat;
    votesAgainst : Nat;
    votesAbstain : Nat;
    quorumPercent : Nat;
    approvalThresholdPercent : Nat;
  };

  type ObligationsReview = {
    reviewedBy : Principal;
    note : Text;
    outstandingObligations : [Text];
    reviewedAt : Int;
  };

  type Dissolution = {
    id : Nat;
    nation : Nat;
    proposal : Text;
    explanation : Text;
    memberNotifiedAt : ?Int;
    status : DissolutionStatus;
    tally : DissolutionTally;
    coolingOffEnd : Int;
    obligationsReview : ?ObligationsReview;
    dataExportReference : ?Text;
    finalConfirmation : ?PlanRatification;
    archivedAt : ?Int;
    proposer : Principal;
    timestamp : Int;
  };

  // ---------------------------------------------------------------------
  // Collective intelligence state. Additive.
  // ---------------------------------------------------------------------

  type ExpertiseProvenance = {
    #verified;
    #selfReported;
    #aiSuggested;
  };

  type ExpertiseEntry = {
    id : Nat;
    nation : Nat;
    member : Principal;
    labelText : Text;
    provenance : ExpertiseProvenance;
    credentialReference : ?Text;
    timestamp : Int;
  };

  type ExpertiseCorrectionKind = { #corrected; #removed };

  type ExpertiseCorrection = {
    id : Nat;
    nation : Nat;
    member : Principal;
    labelText : Text;
    kind : ExpertiseCorrectionKind;
    note : ?Text;
    correctedBy : Principal;
    timestamp : Int;
  };

  type MemberAvailability = {
    id : Nat;
    nation : Nat;
    member : Principal;
    availabilityLabel : Text;
    hoursPerWeek : ?Nat;
    timestamp : Int;
  };

  type MemberAffiliation = {
    id : Nat;
    nation : Nat;
    member : Principal;
    organizationName : Text;
    roleLabel : Text;
    timestamp : Int;
  };

  type RelationshipKind = { #colleague; #mentor; #collaborator };

  type Relationship = {
    id : Nat;
    nation : Nat;
    memberA : Principal;
    memberB : Principal;
    kind : RelationshipKind;
    confirmedByA : Bool;
    confirmedByB : Bool;
    contextNote : Text;
    timestamp : Int;
  };

  type TaskStatus = { #open; #inProgress; #done };

  type Project = {
    id : Nat;
    nation : Nat;
    title : Text;
    description : Text;
    owner : Principal;
    members : [Principal];
    contextNote : Text;
    timestamp : Int;
  };

  type Task = {
    id : Nat;
    nation : Nat;
    project : Nat;
    title : Text;
    assignee : Principal;
    dueDate : Int;
    status : TaskStatus;
    timestamp : Int;
  };

  type ProjectHistory = {
    id : Nat;
    nation : Nat;
    project : Nat;
    title : Text;
    participants : [Principal];
    summary : Text;
    completedAt : Int;
    timestamp : Int;
  };

  type ConversationKind = { #direct; #group };

  type ReadMarker = {
    participant : Principal;
    lastReadMessageId : Nat;
    timestamp : Int;
  };

  type Conversation = {
    id : Nat;
    nation : Nat;
    kind : ConversationKind;
    title : Text;
    participants : [Principal];
    project : ?Nat;
    readMarkers : [ReadMarker];
    timestamp : Int;
  };

  type Message = {
    id : Nat;
    nation : Nat;
    conversation : Nat;
    sender : Principal;
    body : Text;
    timestamp : Int;
  };

  type ShareResourceKind = {
    #document;
    #file;
    #project;
    #task;
    #conversation;
  };

  type ShareRecipientKind = {
    #member : Principal;
    #team : Nat;
    #nation : Nat;
  };

  type PermissionCheckOutcome = { #allowed; #denied };

  type ShareRecord = {
    id : Nat;
    nation : Nat;
    resourceKind : ShareResourceKind;
    resourceId : Nat;
    recipient : ShareRecipientKind;
    grantedBy : Principal;
    outcome : PermissionCheckOutcome;
    reason : Text;
    revoked : Bool;
    timestamp : Int;
  };

  type PublishedExpertise = {
    id : Nat;
    nation : Nat;
    labelText : Text;
    description : Text;
    member : ?Principal;
    published : Bool;
    timestamp : Int;
  };

  type CollaborationRequestStatus = { #pending; #approved; #declined };

  type CollaborationRequest = {
    id : Nat;
    requestingNation : Nat;
    targetNation : Nat;
    requestingPrincipal : Principal;
    requestingApprover : ?Principal;
    targetApprover : ?Principal;
    status : CollaborationRequestStatus;
    sharedScope : Text;
    timestamp : Int;
  };

  type ActionKind = {
    #share;
    #permissionCheck;
    #crossNationApproval;
    #roleChange;
    #aiSuggestedAction;
  };

  type ActionLogEntry = {
    id : Nat;
    actorPrincipal : Principal;
    nation : Nat;
    kind : ActionKind;
    targetDescription : Text;
    outcome : Text;
    timestamp : Int;
  };

  type CapabilityAvailability = {
    #available;
    #preview;
    #unavailable;
  };

  type CapabilityRegistryEntry = {
    id : Nat;
    capabilityKey : Text;
    displayName : Text;
    description : Text;
    requiredPermission : Text;
    availability : CapabilityAvailability;
    route : Text;
    timestamp : Int;
  };

  // ---------------------------------------------------------------------
  // Phase 2 capability engine, onboarding, persistent memory, external
  // connections and Sidekick conversation. These mirror — but do not import
  // from — types/engine.mo. Every record is additive; no existing record is
  // changed.
  // ---------------------------------------------------------------------

  type CapabilityInput = {
    inputKey : Text;
    inputType : Text;
    description : Text;
    required : Bool;
  };
  type CapabilityOutput = {
    outputKey : Text;
    outputType : Text;
    description : Text;
  };
  type CapabilityDescriptor = {
    capabilityKey : Text;
    displayName : Text;
    description : Text;
    category : Text;
    requiredPermission : Text;
    requiresConfirmation : Bool;
    inputs : [CapabilityInput];
    outputs : [CapabilityOutput];
    dependencies : [Text];
    renderableComponents : [Text];
    availability : CapabilityAvailability;
  };
  type CapabilityOutcome = {
    #succeeded;
    #permissionDenied;
    #needsConfirmation;
    #needsClarification;
    #duplicateSuppressed;
    #failed;
  };
  type CapabilityInvocation = {
    id : Nat;
    caller : Principal;
    capabilityKey : Text;
    arguments : [(Text, Text)];
    outcome : CapabilityOutcome;
    explanation : Text;
    timestamp : Int;
    deduplicationKey : Text;
  };
  type WorkflowStepStatus = {
    #pending;
    #running;
    #completed;
    #failed;
    #skipped;
  };
  type WorkflowStep = {
    stepIndex : Nat;
    capabilityKey : Text;
    arguments : [(Text, Text)];
    status : WorkflowStepStatus;
  };
  type WorkflowPlan = {
    id : Nat;
    caller : Principal;
    title : Text;
    steps : [WorkflowStep];
    requiresConfirmation : Bool;
    timestamp : Int;
  };
  type OnboardingKind = {
    #individual;
    #nation;
    #business;
    #nonprofit;
    #cooperative;
    #team;
    #community;
  };
  type OnboardingPath = {
    #personalWorkspace;
    #joinOrganization;
    #establishOwn;
  };
  type OnboardingStepStatus = {
    #pending;
    #completed;
    #skipped;
    #deferred;
  };
  type OnboardingStep = {
    stepKey : Text;
    title : Text;
    status : OnboardingStepStatus;
  };
  type OnboardingSession = {
    id : Nat;
    owner : Principal;
    kind : OnboardingKind;
    path : OnboardingPath;
    steps : [OnboardingStep];
    currentStep : Nat;
    resumeToken : Text;
    timestamp : Int;
  };
  type OnboardingAnswer = {
    id : Nat;
    session : Nat;
    stepKey : Text;
    answerValue : Text;
    timestamp : Int;
  };
  type MemoryScope = {
    #personal;
    #organization;
    #nation;
  };
  type MemoryKind = {
    #preference;
    #relationship;
    #expertise;
    #project;
    #workflow;
    #correction;
    #unfinishedWork;
  };
  type MemorySource = {
    #verified;
    #userProvided;
    #suggested;
  };
  type MemoryEntry = {
    id : Nat;
    owner : Principal;
    scope : MemoryScope;
    scopeId : Nat;
    kind : MemoryKind;
    source : MemorySource;
    content : Text;
    active : Bool;
    createdAt : Int;
    updatedAt : Int;
  };
  type ConnectionStatus = {
    #connected;
    #revoked;
    #pending;
  };
  type ExternalConnection = {
    id : Nat;
    owner : Principal;
    providerKey : Text;
    displayName : Text;
    grantedScopes : [Text];
    status : ConnectionStatus;
    connectedAt : Int;
    updatedAt : Int;
  };
  type SidekickSpeaker = {
    #user;
    #sidekick;
  };
  type ComponentDescriptor = {
    componentKind : Text;
    dataPayload : [(Text, Text)];
    exploration : ?[(Text, Text)];
    direction : ?[(Text, Text)];
    confirmation : ?[(Text, Text)];
  };
  type ProposedAction = {
    capabilityKey : Text;
    arguments : [(Text, Text)];
    description : Text;
    readOnly : Bool;
  };
  type ConversationTurn = {
    id : Nat;
    owner : Principal;
    speaker : SidekickSpeaker;
    text : Text;
    components : [ComponentDescriptor];
    proposedActions : [ProposedAction];
    timestamp : Int;
  };

  // The previous (pre-Phase-3) Sidekick turn shapes. The component descriptor
  // and proposed action gained optional exploration/direction/confirmation
  // and a required readOnly field, so the old turns must be converted rather
  // than copied unchanged.
  type OldComponentDescriptor = {
    componentKind : Text;
    dataPayload : [(Text, Text)];
  };
  type OldProposedAction = {
    capabilityKey : Text;
    arguments : [(Text, Text)];
    description : Text;
  };
  type OldConversationTurn = {
    id : Nat;
    owner : Principal;
    speaker : SidekickSpeaker;
    text : Text;
    components : [OldComponentDescriptor];
    proposedActions : [OldProposedAction];
    timestamp : Int;
  };

  // ---------------------------------------------------------------------
  // Phase 3 Living Sidekick contracts. These mirror — but do not import
  // from — types/living.mo. Every record is additive; no existing record is
  // changed.
  // ---------------------------------------------------------------------

  type CompanionState = {
    #idle;
    #listening;
    #thinking;
    #speaking;
    #resting;
    #exploring;
    #reacting;
  };
  type CompanionExpression = {
    state : CompanionState;
    caption : ?Text;
    reducedMotion : Bool;
    silent : Bool;
  };

  type CaptureKind = {
    #photo;
    #document;
    #fieldObservation;
  };
  type CaptureLocation = {
    latitude : Text;
    longitude : Text;
    labelText : ?Text;
  };
  type Capture = {
    id : Nat;
    owner : Principal;
    kind : CaptureKind;
    fileHash : Text;
    metadata : [(Text, Text)];
    location : ?CaptureLocation;
    consent : Bool;
    timestamp : Int;
  };

  type SuggestionStatus = {
    #suggested;
    #accepted;
    #corrected;
    #rejected;
  };
  type LabelSuggestion = {
    suggestedLabel : Text;
    status : SuggestionStatus;
    correctedLabel : ?Text;
  };
  type Finding = {
    id : Nat;
    owner : Principal;
    capture : Nat;
    title : Text;
    verifiedLabels : [Text];
    suggestions : [LabelSuggestion];
    timestamp : Int;
  };

  type WorkflowKind = {
    #onboarding;
    #proposal;
    #vote;
    #message;
    #share;
    #capture;
    #custom;
  };
  type WorkflowStatus = {
    #active;
    #paused;
    #saved;
    #completed;
    #dismissed;
  };
  type WorkflowState = {
    id : Nat;
    owner : Principal;
    workflowKey : Text;
    kind : WorkflowKind;
    currentStep : Nat;
    fields : [(Text, Text)];
    status : WorkflowStatus;
    capabilityKey : Text;
    updatedAt : Int;
  };

  type NextAction = {
    labelText : Text;
    capabilityKey : Text;
    readOnly : Bool;
    reason : Text;
  };

  type CapabilityContract = {
    capabilityKey : Text;
    inputs : [CapabilityInput];
    outputs : [CapabilityOutput];
    requiredPermission : Text;
    renderableComponents : [Text];
  };
  type PermissionContract = {
    permissionKey : Text;
    scope : Text;
    requiresConfirmation : Bool;
  };
  type ComponentAction = {
    #expand;
    #minimize;
    #dismiss;
    #save;
    #resume;
  };
  type VisualComponentContract = {
    componentKind : Text;
    payloadFields : [Text];
    allowedActions : [ComponentAction];
  };


  public type OldActor = {
    accessControlState : AccessControl.AccessControlState;
    reviewers : Set.Set<Principal>;
    srcBalances : Map.Map<Principal, Nat>;
    srcTransactions : Map.Map<Nat, SrcTransaction>;
    contributions : Map.Map<Nat, Contribution>;
    assignments : Map.Map<Nat, Assignment>;
    treasuryTransactions : Map.Map<Nat, TreasuryTransaction>;
    tokenomicsConfigState : { var config : TokenomicsConfig };
    emissionScheduleState : { var config : EmissionScheduleConfig };
    proposals : Map.Map<Nat, Proposal>;
    votes : Map.Map<Nat, Map.Map<Principal, Vote>>;
    delegations : Map.Map<Principal, VoteDelegation>;
    stakingRecords : Map.Map<Nat, StakingRecord>;
    waitlistEntries : Map.Map<Nat, WaitlistEntry>;
    challengeImpressions : Map.Map<Nat, ChallengeImpression>;
    challengeStarts : Map.Map<Nat, ChallengeStart>;
    challengeResponses : Map.Map<Nat, ChallengeResponse>;
    publicComments : Map.Map<Nat, PublicComment>;
    commentReports : Map.Map<Nat, CommentReport>;
    weeklyChallengeState : { var challenge : ?WeeklyChallenge };
    leads : Map.Map<Nat, Lead>;
    communityProfiles : Map.Map<Nat, CommunityProfile>;
    discoverySubmissions : Map.Map<Nat, DiscoverySubmission>;
    pipelineItems : Map.Map<Nat, PipelineItem>;
    pipelineInteractions : Map.Map<Nat, [PipelineInteraction]>;
    collaborationProfiles : Map.Map<Nat, CollaborationProfile>;
    introductionRequests : Map.Map<Nat, IntroductionRequest>;
    networkActivity : Map.Map<Nat, NetworkActivityEntry>;
    nations : Map.Map<Nat, Nation>;
    workspaces : Map.Map<Nat, Workspace>;
    workspaceApps : Map.Map<Nat, WorkspaceApp>;
    nationProposals : Map.Map<Nat, NationProposal>;
    discussionThreads : Map.Map<Nat, DiscussionThread>;
    discussionPosts : Map.Map<Nat, DiscussionPost>;
    nationMembers : Map.Map<Nat, NationMember>;
    nationDocuments : Map.Map<Nat, NationDocument>;
    calendarEvents : Map.Map<Nat, CalendarEvent>;
    nationTreasuryTransactions : Map.Map<Nat, NationTreasuryTransaction>;
    privacySettings : Map.Map<Nat, PrivacySettings>;
    networkNationProfiles : Map.Map<Nat, NetworkNationProfile>;
    nationOwners : Map.Map<Nat, NationOwnership>;
    nationThemes : Map.Map<Nat, NationTheme>;
    nationMembershipVoting : Map.Map<Nat, MembershipVotingConfig>;
    nationFolders : Map.Map<Nat, NationFolder>;
    nationFiles : Map.Map<Nat, NationFile>;
    fileAttachments : Map.Map<Nat, FileAttachment>;
    foundingSetups : Map.Map<Nat, FoundingSetup>;
    foundingAppointments : Map.Map<Nat, FoundingAppointment>;
    constitutions : Map.Map<Nat, Constitution>;
    amendments : Map.Map<Nat, Amendment>;
    governanceRoles : Map.Map<Nat, GovernanceRole>;
    roleAssignments : Map.Map<Nat, RoleAssignment>;
    roleDelegations : Map.Map<Nat, RoleDelegation>;
    governanceProposals : Map.Map<Nat, GovernanceProposal>;
    governanceVotes : Map.Map<Nat, GovernanceVote>;
    executionRequests : Map.Map<Nat, ExecutionRequest>;
    executionAudit : Map.Map<Nat, ExecutionAuditEntry>;
    appeals : Map.Map<Nat, Appeal>;
    censusEntries : Map.Map<Nat, CensusEntry>;
    joinRequests : Map.Map<Nat, JoinRequest>;
    membershipInvitations : Map.Map<Nat, MembershipInvitation>;
    memberAdmissions : Map.Map<Nat, MemberAdmission>;
    recordedVotes : Map.Map<Nat, RecordedVote>;
    governanceHistory : Map.Map<Nat, GovernanceHistoryEntry>;
    nationLifecycles : Map.Map<Nat, NationLifecycle>;
    authorityPositions : Map.Map<Nat, AuthorityPosition>;
    authorityTermEvents : Map.Map<Nat, AuthorityTermEvent>;
    successionPlans : Map.Map<Nat, SuccessionRecoveryPlan>;
    constitutionVersions : Map.Map<Nat, ConstitutionVersion>;
    amendmentProposals : Map.Map<Nat, AmendmentProposal>;
    memberDepartures : Map.Map<Nat, MemberDeparture>;
    emergencySuspensions : Map.Map<Nat, EmergencySuspension>;
    dissolutions : Map.Map<Nat, Dissolution>;
    expertiseEntries : Map.Map<Nat, ExpertiseEntry>;
    expertiseCorrections : Map.Map<Nat, ExpertiseCorrection>;
    memberAvailabilities : Map.Map<Nat, MemberAvailability>;
    memberAffiliations : Map.Map<Nat, MemberAffiliation>;
    relationships : Map.Map<Nat, Relationship>;
    projects : Map.Map<Nat, Project>;
    tasks : Map.Map<Nat, Task>;
    projectHistory : Map.Map<Nat, ProjectHistory>;
    conversations : Map.Map<Nat, Conversation>;
    messages : Map.Map<Nat, Message>;
    shareRecords : Map.Map<Nat, ShareRecord>;
    publishedExpertise : Map.Map<Nat, PublishedExpertise>;
    collaborationRequests : Map.Map<Nat, CollaborationRequest>;
    actionLog : Map.Map<Nat, ActionLogEntry>;
    capabilityRegistry : Map.Map<Nat, CapabilityRegistryEntry>;
    // Phase 2 capability engine state. Additive.
    capabilityDescriptors : Map.Map<Text, CapabilityDescriptor>;
    capabilityInvocations : Map.Map<Nat, CapabilityInvocation>;
    workflowPlans : Map.Map<Nat, WorkflowPlan>;
    onboardingSessions : Map.Map<Nat, OnboardingSession>;
    onboardingAnswers : Map.Map<Nat, OnboardingAnswer>;
    memoryEntries : Map.Map<Nat, MemoryEntry>;
    externalConnections : Map.Map<Nat, ExternalConnection>;
    sidekickTurns : Map.Map<Nat, ConversationTurn>;
    // Phase 3 Living Sidekick state. Additive.
    captures : Map.Map<Nat, Capture>;
    findings : Map.Map<Nat, Finding>;
    workflowStates : Map.Map<Nat, WorkflowState>;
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
    };
  };

  // Convert one pre-Phase-3 turn to the widened turn shape: old component
  // descriptors gain null exploration/direction/confirmation, and old proposed
  // actions gain readOnly = false (every recorded action was consequential).
  func convertTurn(t : OldConversationTurn) : ConversationTurn {
    {
      id = t.id;
      owner = t.owner;
      speaker = t.speaker;
      text = t.text;
      components = t.components.map(func(c) : ComponentDescriptor = {
        componentKind = c.componentKind;
        dataPayload = c.dataPayload;
        exploration = null;
        direction = null;
        confirmation = null;
      });
      proposedActions = t.proposedActions.map(func(a) : ProposedAction = {
        capabilityKey = a.capabilityKey;
        arguments = a.arguments;
        description = a.description;
        readOnly = false;
      });
      timestamp = t.timestamp;
    };
  };

  // The new stable signature: the previous signature plus the launch
  // registration map. Every existing field carries over unchanged.
  public type NewActor = {
    accessControlState : AccessControl.AccessControlState;
    reviewers : Set.Set<Principal>;
    srcBalances : Map.Map<Principal, Nat>;
    srcTransactions : Map.Map<Nat, SrcTransaction>;
    contributions : Map.Map<Nat, Contribution>;
    assignments : Map.Map<Nat, Assignment>;
    treasuryTransactions : Map.Map<Nat, TreasuryTransaction>;
    tokenomicsConfigState : { var config : TokenomicsConfig };
    emissionScheduleState : { var config : EmissionScheduleConfig };
    proposals : Map.Map<Nat, Proposal>;
    votes : Map.Map<Nat, Map.Map<Principal, Vote>>;
    delegations : Map.Map<Principal, VoteDelegation>;
    stakingRecords : Map.Map<Nat, StakingRecord>;
    waitlistEntries : Map.Map<Nat, WaitlistEntry>;
    challengeImpressions : Map.Map<Nat, ChallengeImpression>;
    challengeStarts : Map.Map<Nat, ChallengeStart>;
    challengeResponses : Map.Map<Nat, ChallengeResponse>;
    publicComments : Map.Map<Nat, PublicComment>;
    commentReports : Map.Map<Nat, CommentReport>;
    weeklyChallengeState : { var challenge : ?WeeklyChallenge };
    leads : Map.Map<Nat, Lead>;
    communityProfiles : Map.Map<Nat, CommunityProfile>;
    discoverySubmissions : Map.Map<Nat, DiscoverySubmission>;
    pipelineItems : Map.Map<Nat, PipelineItem>;
    pipelineInteractions : Map.Map<Nat, [PipelineInteraction]>;
    collaborationProfiles : Map.Map<Nat, CollaborationProfile>;
    introductionRequests : Map.Map<Nat, IntroductionRequest>;
    networkActivity : Map.Map<Nat, NetworkActivityEntry>;
    nations : Map.Map<Nat, Nation>;
    workspaces : Map.Map<Nat, Workspace>;
    workspaceApps : Map.Map<Nat, WorkspaceApp>;
    nationProposals : Map.Map<Nat, NationProposal>;
    discussionThreads : Map.Map<Nat, DiscussionThread>;
    discussionPosts : Map.Map<Nat, DiscussionPost>;
    nationMembers : Map.Map<Nat, NationMember>;
    nationDocuments : Map.Map<Nat, NationDocument>;
    calendarEvents : Map.Map<Nat, CalendarEvent>;
    nationTreasuryTransactions : Map.Map<Nat, NationTreasuryTransaction>;
    privacySettings : Map.Map<Nat, PrivacySettings>;
    networkNationProfiles : Map.Map<Nat, NetworkNationProfile>;
    nationOwners : Map.Map<Nat, NationOwnership>;
    nationThemes : Map.Map<Nat, NationTheme>;
    nationMembershipVoting : Map.Map<Nat, MembershipVotingConfig>;
    nationFolders : Map.Map<Nat, NationFolder>;
    nationFiles : Map.Map<Nat, NationFile>;
    fileAttachments : Map.Map<Nat, FileAttachment>;
    foundingSetups : Map.Map<Nat, FoundingSetup>;
    foundingAppointments : Map.Map<Nat, FoundingAppointment>;
    constitutions : Map.Map<Nat, Constitution>;
    amendments : Map.Map<Nat, Amendment>;
    governanceRoles : Map.Map<Nat, GovernanceRole>;
    roleAssignments : Map.Map<Nat, RoleAssignment>;
    roleDelegations : Map.Map<Nat, RoleDelegation>;
    governanceProposals : Map.Map<Nat, GovernanceProposal>;
    governanceVotes : Map.Map<Nat, GovernanceVote>;
    executionRequests : Map.Map<Nat, ExecutionRequest>;
    executionAudit : Map.Map<Nat, ExecutionAuditEntry>;
    appeals : Map.Map<Nat, Appeal>;
    censusEntries : Map.Map<Nat, CensusEntry>;
    joinRequests : Map.Map<Nat, JoinRequest>;
    membershipInvitations : Map.Map<Nat, MembershipInvitation>;
    memberAdmissions : Map.Map<Nat, MemberAdmission>;
    recordedVotes : Map.Map<Nat, RecordedVote>;
    governanceHistory : Map.Map<Nat, GovernanceHistoryEntry>;
    nationLifecycles : Map.Map<Nat, NationLifecycle>;
    authorityPositions : Map.Map<Nat, AuthorityPosition>;
    authorityTermEvents : Map.Map<Nat, AuthorityTermEvent>;
    successionPlans : Map.Map<Nat, SuccessionRecoveryPlan>;
    constitutionVersions : Map.Map<Nat, ConstitutionVersion>;
    amendmentProposals : Map.Map<Nat, AmendmentProposal>;
    memberDepartures : Map.Map<Nat, MemberDeparture>;
    emergencySuspensions : Map.Map<Nat, EmergencySuspension>;
    dissolutions : Map.Map<Nat, Dissolution>;
    expertiseEntries : Map.Map<Nat, ExpertiseEntry>;
    expertiseCorrections : Map.Map<Nat, ExpertiseCorrection>;
    memberAvailabilities : Map.Map<Nat, MemberAvailability>;
    memberAffiliations : Map.Map<Nat, MemberAffiliation>;
    relationships : Map.Map<Nat, Relationship>;
    projects : Map.Map<Nat, Project>;
    tasks : Map.Map<Nat, Task>;
    projectHistory : Map.Map<Nat, ProjectHistory>;
    conversations : Map.Map<Nat, Conversation>;
    messages : Map.Map<Nat, Message>;
    shareRecords : Map.Map<Nat, ShareRecord>;
    publishedExpertise : Map.Map<Nat, PublishedExpertise>;
    collaborationRequests : Map.Map<Nat, CollaborationRequest>;
    actionLog : Map.Map<Nat, ActionLogEntry>;
    capabilityRegistry : Map.Map<Nat, CapabilityRegistryEntry>;
    capabilityDescriptors : Map.Map<Text, CapabilityDescriptor>;
    capabilityInvocations : Map.Map<Nat, CapabilityInvocation>;
    workflowPlans : Map.Map<Nat, WorkflowPlan>;
    onboardingSessions : Map.Map<Nat, OnboardingSession>;
    onboardingAnswers : Map.Map<Nat, OnboardingAnswer>;
    memoryEntries : Map.Map<Nat, MemoryEntry>;
    externalConnections : Map.Map<Nat, ExternalConnection>;
    sidekickTurns : Map.Map<Nat, ConversationTurn>;
    captures : Map.Map<Nat, Capture>;
    findings : Map.Map<Nat, Finding>;
    workflowStates : Map.Map<Nat, WorkflowState>;
    // Launch flow repair. Additive: which principals have registered so the
    // launcher accepts them. Keyed by principal.
    launchRegistrations : Map.Map<Principal, LaunchRegistration>;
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
    };
  };

  // A launch registration: the principal that registered so the launcher
  // accepts them, and when.
  type LaunchRegistration = {
    principal : Principal;
    registeredAt : Int;
  };

  public func migration(old : OldActor) : NewActor {
    {
      accessControlState = old.accessControlState;
      reviewers = old.reviewers;
      srcBalances = old.srcBalances;
      srcTransactions = old.srcTransactions;
      contributions = old.contributions;
      assignments = old.assignments;
      treasuryTransactions = old.treasuryTransactions;
      tokenomicsConfigState = old.tokenomicsConfigState;
      emissionScheduleState = old.emissionScheduleState;
      proposals = old.proposals;
      votes = old.votes;
      delegations = old.delegations;
      stakingRecords = old.stakingRecords;
      waitlistEntries = old.waitlistEntries;
      challengeImpressions = old.challengeImpressions;
      challengeStarts = old.challengeStarts;
      challengeResponses = old.challengeResponses;
      publicComments = old.publicComments;
      commentReports = old.commentReports;
      weeklyChallengeState = old.weeklyChallengeState;
      leads = old.leads;
      communityProfiles = old.communityProfiles;
      discoverySubmissions = old.discoverySubmissions;
      pipelineItems = old.pipelineItems;
      pipelineInteractions = old.pipelineInteractions;
      collaborationProfiles = old.collaborationProfiles;
      introductionRequests = old.introductionRequests;
      networkActivity = old.networkActivity;
      nations = old.nations;
      workspaces = old.workspaces;
      workspaceApps = old.workspaceApps;
      nationProposals = old.nationProposals;
      discussionThreads = old.discussionThreads;
      discussionPosts = old.discussionPosts;
      nationMembers = old.nationMembers;
      nationDocuments = old.nationDocuments;
      calendarEvents = old.calendarEvents;
      nationTreasuryTransactions = old.nationTreasuryTransactions;
      privacySettings = old.privacySettings;
      networkNationProfiles = old.networkNationProfiles;
      nationOwners = old.nationOwners;
      nationThemes = old.nationThemes;
      nationMembershipVoting = old.nationMembershipVoting;
      nationFolders = old.nationFolders;
      nationFiles = old.nationFiles;
      fileAttachments = old.fileAttachments;
      foundingSetups = old.foundingSetups;
      foundingAppointments = old.foundingAppointments;
      constitutions = old.constitutions;
      amendments = old.amendments;
      governanceRoles = old.governanceRoles;
      roleAssignments = old.roleAssignments;
      roleDelegations = old.roleDelegations;
      governanceProposals = old.governanceProposals;
      governanceVotes = old.governanceVotes;
      executionRequests = old.executionRequests;
      executionAudit = old.executionAudit;
      appeals = old.appeals;
      censusEntries = old.censusEntries;
      joinRequests = old.joinRequests;
      membershipInvitations = old.membershipInvitations;
      memberAdmissions = old.memberAdmissions;
      recordedVotes = old.recordedVotes;
      governanceHistory = old.governanceHistory;
      nationLifecycles = old.nationLifecycles;
      authorityPositions = old.authorityPositions;
      authorityTermEvents = old.authorityTermEvents;
      successionPlans = old.successionPlans;
      constitutionVersions = old.constitutionVersions;
      amendmentProposals = old.amendmentProposals;
      memberDepartures = old.memberDepartures;
      emergencySuspensions = old.emergencySuspensions;
      dissolutions = old.dissolutions;
      expertiseEntries = old.expertiseEntries;
      expertiseCorrections = old.expertiseCorrections;
      memberAvailabilities = old.memberAvailabilities;
      memberAffiliations = old.memberAffiliations;
      relationships = old.relationships;
      projects = old.projects;
      tasks = old.tasks;
      projectHistory = old.projectHistory;
      conversations = old.conversations;
      messages = old.messages;
      shareRecords = old.shareRecords;
      publishedExpertise = old.publishedExpertise;
      collaborationRequests = old.collaborationRequests;
      actionLog = old.actionLog;
      capabilityRegistry = old.capabilityRegistry;
      capabilityDescriptors = old.capabilityDescriptors;
      capabilityInvocations = old.capabilityInvocations;
      workflowPlans = old.workflowPlans;
      onboardingSessions = old.onboardingSessions;
      onboardingAnswers = old.onboardingAnswers;
      memoryEntries = old.memoryEntries;
      externalConnections = old.externalConnections;
      sidekickTurns = old.sidekickTurns.map(func(_k, t) = convertTurn(t));
      captures = Map.empty();
      findings = Map.empty();
      workflowStates = Map.empty();
      launchRegistrations = Map.empty();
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
        var nextCaptureId = 0;
        var nextFindingId = 0;
        var nextWorkflowStateId = 0;
      };
    };
  };
};
