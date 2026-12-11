import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
import type { ExternalBlob } from "@caffeineai/object-storage";
export type { ExternalBlob } from "@caffeineai/object-storage";
export type AcceptFoundingLinkResult = {
    __kind__: "ok";
    ok: InvitationLinkOutcome;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type AcceptGeneralLinkResult = {
    __kind__: "ok";
    ok: InvitationLinkOutcome;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type AcceptInvitationResult = {
    __kind__: "ok";
    ok: MemberAdmissionId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type AcceptInvitationResult__1 = {
    __kind__: "ok";
    ok: {
        appliedShareIds: Array<ShareRecordId>;
        invitationId: InvitationId;
        workspace?: NationId;
        purpose: InvitationPurpose;
    };
} | {
    __kind__: "err";
    err: InvitationError;
};
export type AcceptReferralResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: InvitationError;
};
export type ActionExecutionResult = {
    __kind__: "notRun";
    notRun: null;
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "failed";
    failed: {
        message: string;
    };
} | {
    __kind__: "succeeded";
    succeeded: {
        message: string;
    };
};
export interface ActionLogEntry {
    id: ActionLogId;
    targetDescription: string;
    nation: NationId;
    kind: ActionKind;
    timestamp: Timestamp;
    actorPrincipal: Principal;
    outcome: string;
}
export type ActionLogId = bigint;
export type ActionOutcome = {
    __kind__: "denied";
    denied: {
        reason: string;
    };
} | {
    __kind__: "empty";
    empty: {
        message: string;
    };
} | {
    __kind__: "saved";
    saved: {
        recordKind: string;
        message: string;
        recordId: bigint;
    };
} | {
    __kind__: "failed";
    failed: {
        reason: string;
    };
};
export type ActivateFoundingResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export interface ActiveWord {
    status: string;
    meaning?: string;
    entryId?: bigint;
    language?: string;
    phrase: string;
}
export interface ActivityEntry {
    at: Timestamp;
    id: ActivityId;
    action: ActivityAction;
    subject: ActivitySubject;
    owner: Principal;
    detail: string;
}
export type ActivityEntryId = bigint;
export type ActivityId = bigint;
export type ActivitySubject = {
    __kind__: "scheduledItem";
    scheduledItem: ScheduledItemId;
} | {
    __kind__: "objective";
    objective: ObjectiveId;
} | {
    __kind__: "quietHours";
    quietHours: null;
} | {
    __kind__: "note";
    note: NoteId;
} | {
    __kind__: "task";
    task: PersonalTaskId;
};
export type AddInteractionResult = {
    __kind__: "ok";
    ok: bigint;
} | {
    __kind__: "err";
    err: DiscoveryError;
};
export type AdvancePipelineResult = {
    __kind__: "ok";
    ok: PipelineStage;
} | {
    __kind__: "err";
    err: DiscoveryError;
};
export interface AlternateAuthority {
    alternate: Principal;
    coversPosition: AuthorityPositionId;
    alternateDisplayLabel: string;
}
export interface Ambience {
    mood?: TypographyMood;
    scene?: AmbienceScene;
    phrases: Array<CinematicPhrase>;
}
export interface Amendment {
    id: AmendmentId;
    newRules: GovernanceRuleSet;
    previousRules: GovernanceRuleSet;
    nation: NationId;
    previousVersion: bigint;
    authorizedBy: Principal;
    summary: string;
    timestamp: Timestamp;
    resultingVersion: bigint;
}
export type AmendmentId = bigint;
export interface AmendmentProposal {
    id: AmendmentProposalId;
    status: AmendmentProposalStatus;
    title: string;
    nation: NationId;
    abstentionHandling: AbstentionHandling;
    approvalThresholdPercent: bigint;
    baseConstitutionVersion: bigint;
    votingDeadline: Timestamp;
    quorumPercent: bigint;
    summary: string;
    discussionThread?: DiscussionThreadId;
    timestamp: Timestamp;
    ratifications: Array<PlanRatification>;
    proposer: Principal;
    changes: Array<RuleChange>;
    votingEligibility: string;
    effectiveDate?: Timestamp;
}
export type AmendmentProposalId = bigint;
export interface AnswerDistribution {
    weekKey: string;
    entries: Array<AnswerDistributionEntry>;
    totalResponses: bigint;
}
export interface AnswerDistributionEntry {
    optionId: bigint;
    count: bigint;
    labelText: string;
}
export interface AppOpenDirective {
    app: AppTarget;
    nation?: bigint;
    prefill?: OrganizationPrefill;
    mode: AppOpenMode;
    recordId?: bigint;
    route: string;
}
export interface Appeal {
    id: AppealId;
    status: AppealStatus;
    decisionNote?: string;
    recusals: Array<AppealRecusal>;
    nation: NationId;
    kind: AppealKind;
    summary: string;
    evidence: Array<AppealEvidence>;
    subjectId: bigint;
    timestamp: Timestamp;
    decidedBy?: Principal;
    appellant: Principal;
}
export interface AppealEvidence {
    evidenceLabel: string;
    submittedBy: Principal;
    detail: string;
    timestamp: Timestamp;
}
export type AppealId = bigint;
export interface AppealRecusal {
    timestamp: Timestamp;
    reviewer: Principal;
    reason: string;
}
export type ArchiveDissolutionResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export type AskCopilotResult = {
    __kind__: "ok";
    ok: CopilotAnswer;
} | {
    __kind__: "err";
    err: SovereignError;
};
export interface Assignment {
    id: AssignmentId;
    status: AssignmentStatus;
    title: string;
    description: string;
    timestamp: Timestamp;
    priority: AssignmentPriority;
    srcSpent: bigint;
    requestedBy: Principal;
}
export type AssignmentId = bigint;
export type AttachImageAnalysisResult = {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        turn?: ConversationTurn;
        message: string;
    };
};
export interface AuthorityPosition {
    id: AuthorityPositionId;
    status: AuthorityPositionStatus;
    nation: NationId;
    termEnd: Timestamp;
    termStart: Timestamp;
    seatLabel: string;
    holderDisplayLabel: string;
    timestamp: Timestamp;
    holder?: Principal;
}
export type AuthorityPositionId = bigint;
export interface AuthorityTermEvent {
    id: AuthorityTermEventId;
    nation: NationId;
    subject: Principal;
    kind: AuthorityTermEventKind;
    constitutionVersion: bigint;
    timestamp: Timestamp;
    actingPrincipal: Principal;
    position: AuthorityPositionId;
    approvals: Array<Principal>;
    reason: string;
}
export type AuthorityTermEventId = bigint;
export interface AwareCapability {
    requiredPermission: string;
    displayName: string;
    requiresConfirmation: boolean;
    description: string;
    available: boolean;
    category: string;
    route: string;
    capabilityKey: string;
}
export interface AwarenessToolResult {
    name: string;
    resultText: string;
    outcome: RecordQueryOutcome;
    refusal?: RealtimeToolRefusal;
}
export interface BackendBuildIdentity {
    buildTimestamp: Timestamp;
    buildId: string;
    deployedVersion: string;
}
export interface CalendarEvent {
    id: CalendarEventId;
    startTime: Timestamp;
    title: string;
    nation: NationId;
    endTime: Timestamp;
    description: string;
    timestamp: Timestamp;
    location: string;
}
export type CalendarEventId = bigint;
export interface CanvasContext {
    visualKind?: string;
    visualId?: string;
    title?: string;
    snapshot?: string;
    edited: boolean;
    mode?: string;
    page?: string;
    openWindows?: Array<string>;
    appKey?: string;
    focusedApp?: string;
    activeWord?: ActiveWord;
}
export interface CapabilityContract {
    requiredPermission: string;
    inputs: Array<CapabilityInput>;
    outputs: Array<CapabilityOutput>;
    renderableComponents: Array<string>;
    capabilityKey: string;
}
export interface CapabilityDescriptor {
    requiredPermission: string;
    displayName: string;
    requiresConfirmation: boolean;
    description: string;
    availability: CapabilityAvailability;
    inputs: Array<CapabilityInput>;
    dependencies: Array<string>;
    category: string;
    outputs: Array<CapabilityOutput>;
    renderableComponents: Array<string>;
    capabilityKey: string;
}
export interface CapabilityInput {
    inputType: string;
    description: string;
    required: boolean;
    inputKey: string;
}
export interface CapabilityInvocation {
    id: CapabilityInvocationId;
    explanation: string;
    timestamp: Timestamp;
    caller: Principal;
    deduplicationKey: string;
    outcome: CapabilityOutcome;
    arguments: Array<[string, string]>;
    capabilityKey: string;
}
export type CapabilityInvocationId = bigint;
export interface CapabilityOutput {
    description: string;
    outputType: string;
    outputKey: string;
}
export interface CapabilityRegistryEntry {
    id: CapabilityRegistryId;
    requiredPermission: string;
    displayName: string;
    description: string;
    availability: CapabilityAvailability;
    timestamp: Timestamp;
    route: string;
    capabilityKey: string;
}
export type CapabilityRegistryId = bigint;
export interface CapabilityReport {
    limitations: string;
    estimatedCostMicros: bigint;
    generatedAt: Timestamp;
    inferenceSource: AnswerSource;
    quota: InferenceQuotaStatus;
    inferenceModel: string;
    entries: Array<CapabilityReportEntry>;
    latencyMs: bigint;
    completionTokens: bigint;
    promptTokens: bigint;
}
export interface CapabilityReportEntry {
    status: CapabilityStatus;
    displayName: string;
    limitations: string;
    toolExecutionDescription: string;
    costDescription: string;
    memoryDescription: string;
    modelName: string;
    backendIntegrationDescription: string;
    capabilityKey: string;
}
export type CapabilityResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "duplicateSuppressed";
    duplicateSuppressed: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "needsConfirmation";
    needsConfirmation: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface CapabilityStatusItem {
    displayName: string;
    description: string;
    state: CapabilityState;
    capabilityKey: string;
}
export interface CapabilityStatusReport {
    pending: Array<CapabilityStatusItem>;
    generatedAt: Timestamp;
    working: Array<CapabilityStatusItem>;
}
export interface CapabilityToolResult {
    openApp?: AppOpenDirective;
    ambience?: Ambience;
    name: string;
    proposedAction?: ProposedAction;
    resultText: string;
    executed: boolean;
    outcome?: ActionOutcome;
    refusal?: RealtimeToolRefusal;
    visual?: StructuredVisual;
}
export interface CapabilityToolSpec {
    parametersJson: string;
    requiresConfirmation: boolean;
    kind: CapabilityToolKind;
    name: string;
    description: string;
}
export interface Capture {
    id: CaptureId;
    consent: boolean;
    owner: Principal;
    metadata: Array<[string, string]>;
    kind: CaptureKind;
    fileHash: string;
    timestamp: Timestamp;
    location?: CaptureLocation;
}
export type CaptureId = bigint;
export interface CaptureLocation {
    latitude: string;
    labelText?: string;
    longitude: string;
}
export type CapturedImage = {
    __kind__: "dataUrl";
    dataUrl: string;
} | {
    __kind__: "bytes";
    bytes: {
        data: Uint8Array;
        mimeType: string;
    };
};
export interface CapturedImageMetadata {
    height?: bigint;
    byteSize?: bigint;
    mimeType: string;
    width?: bigint;
    capturedAt?: Timestamp;
}
export interface Cell {
    value: Value;
    name: string;
}
export interface CensusEntry {
    id: CensusEntryId;
    nation: NationId;
    subject: Principal;
    kind: CensusEventKind;
    constitutionVersion: bigint;
    referenceId: bigint;
    summary: string;
    timestamp: Timestamp;
    confidential: boolean;
}
export type CensusEntryId = bigint;
export interface CensusSummary {
    nation: NationId;
    disputes: bigint;
    votes: bigint;
    executions: bigint;
    delegations: bigint;
    proposals: bigint;
    activeMembers: bigint;
    eligibleMembers: bigint;
}
export type ChallengeImpressionId = bigint;
export interface ChallengeOption {
    optionId: bigint;
    labelText: string;
}
export type ChallengeResponseId = bigint;
export type ChallengeStartId = bigint;
export interface ChartPoint {
    x: string;
    y: number;
}
export interface ChartSeries {
    seriesLabel: string;
    points: Array<ChartPoint>;
}
export interface ChartVisual {
    title: string;
    chartType: ChartType;
    yAxisLabel?: string;
    series: Array<ChartSeries>;
    xAxisLabel?: string;
}
export type ChatAnswerResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        model: string;
        recordQuery: RecordQueryOutcome;
        provider: ProviderId;
        text: string;
        visuals: Array<VisualDescriptor>;
    };
};
export type CheckInId = bigint;
export interface CheckInInput {
    note: string;
    progress?: bigint;
}
export interface CinematicPhrase {
    text: string;
    uncertain: boolean;
    language?: string;
    translation?: string;
}
export type ClearMemoryResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        retention: RetentionConsent;
        message: string;
        removed: bigint;
    };
};
export type CollaborationParty = {
    __kind__: "member";
    member: Principal;
} | {
    __kind__: "community";
    community: CommunityId;
};
export interface CollaborationProfile {
    id: CollaborationProfileId;
    displayName: string;
    interests: Array<string>;
    needs: Array<string>;
    timestamp: Timestamp;
    partnershipOpportunities: Array<string>;
    party: CollaborationParty;
    skills: Array<string>;
    discoveryOptIn: boolean;
}
export type CollaborationProfileId = bigint;
export interface CollaborationRequest {
    id: CollaborationRequestId;
    status: CollaborationRequestStatus;
    requestingNation: NationId;
    requestingApprover?: Principal;
    requestingPrincipal: Principal;
    targetApprover?: Principal;
    timestamp: Timestamp;
    sharedScope: string;
    targetNation: NationId;
}
export type CollaborationRequestId = bigint;
export interface CollaborationState {
    nation: NationId;
    isSample: boolean;
    displayLabel: string;
    optedIn: boolean;
}
export interface CollaboratorMatch {
    id: CollaborationProfileId;
    discoverableFact?: string;
    displayName: string;
    interests: Array<string>;
    matchReason?: string;
    needs: Array<string>;
    timestamp: Timestamp;
    partnershipOpportunities: Array<string>;
    matchSource?: CollaboratorMatchSource;
    party: CollaborationParty;
    skills: Array<string>;
    discoveryOptIn: boolean;
}
export type CollectiveError = {
    __kind__: "noteTooLong";
    noteTooLong: bigint;
} | {
    __kind__: "invalidStatus";
    invalidStatus: null;
} | {
    __kind__: "notParticipant";
    notParticipant: null;
} | {
    __kind__: "alreadyConfirmed";
    alreadyConfirmed: null;
} | {
    __kind__: "unknownCollaborationRequest";
    unknownCollaborationRequest: null;
} | {
    __kind__: "missingTitle";
    missingTitle: null;
} | {
    __kind__: "notAuthorized";
    notAuthorized: null;
} | {
    __kind__: "unknownMessage";
    unknownMessage: null;
} | {
    __kind__: "bodyTooLong";
    bodyTooLong: bigint;
} | {
    __kind__: "permissionDenied";
    permissionDenied: null;
} | {
    __kind__: "notProjectMember";
    notProjectMember: null;
} | {
    __kind__: "duplicateEntry";
    duplicateEntry: null;
} | {
    __kind__: "unknownTask";
    unknownTask: null;
} | {
    __kind__: "notNationMember";
    notNationMember: null;
} | {
    __kind__: "descriptionTooLong";
    descriptionTooLong: bigint;
} | {
    __kind__: "titleTooLong";
    titleTooLong: bigint;
} | {
    __kind__: "unknownCapability";
    unknownCapability: null;
} | {
    __kind__: "missingLabel";
    missingLabel: null;
} | {
    __kind__: "unknownRelationship";
    unknownRelationship: null;
} | {
    __kind__: "alreadyRevoked";
    alreadyRevoked: null;
} | {
    __kind__: "invalidRecipient";
    invalidRecipient: null;
} | {
    __kind__: "unknownProject";
    unknownProject: null;
} | {
    __kind__: "unknownShare";
    unknownShare: null;
} | {
    __kind__: "labelTooLong";
    labelTooLong: bigint;
} | {
    __kind__: "missingBody";
    missingBody: null;
} | {
    __kind__: "unknownConversation";
    unknownConversation: null;
} | {
    __kind__: "notConfirmedByBoth";
    notConfirmedByBoth: null;
} | {
    __kind__: "unknownNation";
    unknownNation: null;
};
export interface CollectiveIntelligenceMetrics {
    ideasSubmitted: bigint;
    activeCommunities: bigint;
    collaborationOpportunities: bigint;
    completedInitiatives: bigint;
    successfulPartnerships: bigint;
    activeProposals: bigint;
}
export type CommentId = bigint;
export type CommentReportId = bigint;
export type CommunityId = bigint;
export interface CommunityProfile {
    id: CommunityId;
    region: string;
    projectNeeds: Array<string>;
    owner: Principal;
    interests: Array<string>;
    name: string;
    description: string;
    timestamp: Timestamp;
    partnershipOpportunities: Array<string>;
    visibility: CommunityVisibility;
    skills: Array<string>;
    objectives: Array<string>;
    discoveryOptIn: boolean;
}
export interface CompanionExpression {
    state: CompanionState;
    reducedMotion: boolean;
    caption?: string;
    silent: boolean;
}
export interface ComponentDescriptor {
    direction?: Array<[string, string]>;
    exploration?: Array<[string, string]>;
    dataPayload: Array<[string, string]>;
    confirmation?: Array<[string, string]>;
    componentKind: string;
}
export type ConfigureWeeklyChallengeResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: VisitorError;
};
export type ConfirmFoundingSeatResult = {
    __kind__: "ok";
    ok: bigint;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type ConnectionOpResult = {
    __kind__: "ok";
    ok: ExternalConnectionId;
} | {
    __kind__: "err";
    err: ConnectionResult;
};
export type ConnectionResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface ConnectionTestOutcome {
    status: bigint;
    code: string;
    summary: string;
    message: string;
    succeeded: boolean;
}
export type ConnectionTestResult = {
    __kind__: "failed";
    failed: {
        message: string;
    };
} | {
    __kind__: "succeeded";
    succeeded: {
        message: string;
    };
};
export interface ConsentRecord {
    aiUseAllowed: boolean;
    recordedAt: Timestamp;
    recordedBy: Principal;
    scope: string;
    speakerName?: string;
    consentGiven: boolean;
}
export interface Constitution {
    id: ConstitutionId;
    active: boolean;
    nation: NationId;
    confirmedBy: Principal;
    templateKey: string;
    version: bigint;
    timestamp: Timestamp;
    ratifications?: Array<ConstitutionRatification>;
    rules: GovernanceRuleSet;
}
export type ConstitutionId = bigint;
export interface ConstitutionRatification {
    ratifiedAt: Timestamp;
    constitutionVersion: bigint;
    authority: Principal;
}
export interface ConstitutionVersion {
    id: ConstitutionVersionId;
    nation: NationId;
    authorizingAuthority: Principal;
    version: bigint;
    timestamp: Timestamp;
    ratifications: Array<PlanRatification>;
    producedByAmendment?: AmendmentProposalId;
    rules: GovernanceRuleSet;
    effectiveDate: Timestamp;
}
export type ConstitutionVersionId = bigint;
export interface Contribution {
    id: ContributionId;
    status: ContributionStatus;
    links: Array<string>;
    notes: string;
    rationale?: string;
    timestamp: Timestamp;
    srcAwarded?: bigint;
    reviewer?: Principal;
    contributionType: ContributionType;
    contributor: Principal;
}
export type ContributionId = bigint;
export interface Conversation {
    id: ConversationId;
    title: string;
    participants: Array<Principal>;
    nation: NationId;
    kind: ConversationKind;
    timestamp: Timestamp;
    readMarkers: Array<ReadMarker>;
    project?: ProjectId;
}
export interface ConversationGrounding {
    contextSummary: string;
    recentTurns: Array<GroundingTurn>;
    relevantMemory: Array<MemoryEntry>;
}
export type ConversationId = bigint;
export type ConversationListResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: Array<SidekickConversation>;
};
export type ConversationResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: SidekickConversation;
};
export interface ConversationResume {
    interruptedWorkflowPrompt?: string;
    hasResume: boolean;
    recentTurns: Array<ConversationTurn>;
    summaries: Array<string>;
    interruptedWorkflowCapability?: string;
}
export interface ConversationSummary {
    turnCount: bigint;
    owner: Principal;
    summary: string;
    updatedAt: Timestamp;
    conversationId: SidekickConversationId;
    lastTurnId?: SidekickTurnId;
}
export type ConversationSummaryResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: ConversationSummary | null;
};
export interface ConversationSummary__1 {
    lastMessageId?: MessageId;
    conversation: Conversation;
    unreadCount: bigint;
}
export interface ConversationSummary__2 {
    id: MemoryEntryId;
    createdAt: Timestamp;
    summary: string;
    updatedAt: Timestamp;
}
export interface ConversationTurn {
    id: SidekickTurnId;
    answerSource: AnswerSource;
    owner: Principal;
    text: string;
    fallbackReason: FallbackReason;
    components: Array<ComponentDescriptor>;
    conversationId: bigint;
    intent: string;
    timestamp: Timestamp;
    speaker: SidekickSpeaker;
    proposedActions: Array<ProposedAction>;
}
export type ConversationTurnsResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: Array<ConversationTurn>;
};
export interface ConversationalDocumentInput {
    title: string;
    content: ExternalBlob;
    nation?: bigint;
    contentType: string;
    body: string;
    rows?: Array<Array<string>>;
}
export interface ConversationalOnboardingPlan {
    kind: OnboardingKind;
    path: OnboardingPath;
    steps: Array<OnboardingStepRequirement>;
    prompt: string;
}
export interface CopilotAnswer {
    nation: NationId;
    question: string;
    answer: string;
    advisoryOnly: boolean;
    timestamp: Timestamp;
    sources: Array<CopilotSource>;
}
export interface CopilotSource {
    title: string;
    referenceId: bigint;
    sourceKind: string;
}
export interface CorrectionEvent {
    at: Timestamp;
    by: Principal;
    previousMeaning: string;
    previousTranslation: string;
    note: string;
    previousClassification: LanguageClassification;
    previousTerm: string;
    previousStatus: LanguageEntryStatus;
}
export interface CouncilMember {
    councilMemberDisplayLabel: string;
    councilMember: Principal;
}
export type CreateNationResult = {
    __kind__: "ok";
    ok: NationId;
} | {
    __kind__: "err";
    err: SovereignError;
};
export type CreatePipelineItemResult = {
    __kind__: "ok";
    ok: PipelineItemId;
} | {
    __kind__: "err";
    err: DiscoveryError;
};
export type CreateProposalFromItemResult = {
    __kind__: "ok";
    ok: ProposalId;
} | {
    __kind__: "err";
    err: DiscoveryError;
};
export interface CredentialView {
    maskedHint: string;
    stored: boolean;
    rotatedAt?: Timestamp;
    setAt?: Timestamp;
}
export type DecisionKind = {
    __kind__: "nationProposal";
    nationProposal: NationProposalId;
} | {
    __kind__: "governanceProposal";
    governanceProposal: GovernanceProposalId;
};
export type DeleteFileResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: FileError;
};
export type DeleteFolderResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: FileError;
};
export interface DeliveryOutcome {
    shareToken: string;
    emailError?: string;
    emailSent: boolean;
    channel: DeliveryChannel;
}
export type DeliveryStatus = {
    __kind__: "scheduled";
    scheduled: null;
} | {
    __kind__: "emailed";
    emailed: null;
} | {
    __kind__: "cancelled";
    cancelled: null;
} | {
    __kind__: "deliveredInApp";
    deliveredInApp: null;
} | {
    __kind__: "snoozed";
    snoozed: null;
} | {
    __kind__: "dismissed";
    dismissed: null;
} | {
    __kind__: "heldForQuietHours";
    heldForQuietHours: null;
} | {
    __kind__: "failed";
    failed: string;
};
export interface DesignatedSuccessor {
    successor: Principal;
    position: AuthorityPositionId;
    successorDisplayLabel: string;
}
export interface DiagramEdge {
    toNode: string;
    fromNode: string;
    edgeLabel?: string;
}
export interface DiagramNode {
    nodeLabel: string;
    nodeId: string;
}
export interface DiagramVisual {
    title: string;
    edges: Array<DiagramEdge>;
    nodes: Array<DiagramNode>;
}
export interface DirectoryEntry {
    title: string;
    kind: DirectoryEntryKind;
    tags: Array<string>;
    referenceId: bigint;
    description: string;
}
export type DisclosureResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface DiscoveryObservation {
    id: DiscoveryObservationId;
    subject: Principal;
    createdAt: Timestamp;
    recordedBy: Principal;
    observation: string;
    sessionId?: ExhibitionSessionId;
    confidence: bigint;
}
export type DiscoveryObservationId = bigint;
export interface DiscoverySubmission {
    id: SubmissionId;
    body: string;
    community: CommunityId;
    author: Principal;
    interestTags: Array<string>;
    timestamp: Timestamp;
    category: string;
    visibility: SubmissionVisibility;
    classification: SubmissionClassification;
}
export interface DiscoveryView {
    expertise: Array<PublishedExpertise>;
    profile: NetworkNationProfile;
}
export interface DiscussionPost {
    id: DiscussionPostId;
    body: string;
    author: Principal;
    thread: DiscussionThreadId;
    timestamp: Timestamp;
}
export type DiscussionPostId = bigint;
export interface DiscussionThread {
    id: DiscussionThreadId;
    title: string;
    nation: NationId;
    author: Principal;
    timestamp: Timestamp;
}
export type DiscussionThreadId = bigint;
export interface Dissolution {
    id: DissolutionId;
    status: DissolutionStatus;
    memberNotifiedAt?: Timestamp;
    tally: DissolutionTally;
    nation: NationId;
    explanation: string;
    finalConfirmation?: PlanRatification;
    timestamp: Timestamp;
    dataExportReference?: string;
    proposal: string;
    proposer: Principal;
    coolingOffEnd: Timestamp;
    obligationsReview?: ObligationsReview;
    archivedAt?: Timestamp;
}
export type DissolutionId = bigint;
export interface DissolutionTally {
    votesAgainst: bigint;
    approvalThresholdPercent: bigint;
    quorumPercent: bigint;
    votesAbstain: bigint;
    votesInFavor: bigint;
}
export interface DocumentVisual {
    title: string;
    body: string;
}
export interface Draft {
    id: DraftId;
    nation: bigint;
    owner: Principal;
    fields: Array<[string, string]>;
    updatedAt: Timestamp;
    lifecycle: DraftLifecycle;
    revision: bigint;
    capabilityKey: string;
}
export type DraftId = bigint;
export type DraftResult = {
    __kind__: "invalid";
    invalid: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
        draft: Draft;
    };
};
export type DueNotice = {
    __kind__: "scheduledItem";
    scheduledItem: ScheduledItem;
} | {
    __kind__: "objectiveCheckIn";
    objectiveCheckIn: RecurringObjective;
};
export type DueNoticeRef = {
    __kind__: "scheduledItem";
    scheduledItem: ScheduledItemId;
} | {
    __kind__: "objectiveCheckIn";
    objectiveCheckIn: ObjectiveId;
};
export interface EmergencyAuditEntry {
    action: string;
    note: string;
    timestamp: Timestamp;
    actorPrincipal: Principal;
}
export interface EmergencyRestoration {
    note: string;
    restoredAt: Timestamp;
    restoredBy: Principal;
}
export interface EmergencySuspension {
    id: EmergencySuspensionId;
    status: EmergencySuspensionStatus;
    expiresAt: Timestamp;
    nation: NationId;
    affectedFunctions: Array<string>;
    affectedAccounts: Array<Principal>;
    approvingAuthorities: Array<Principal>;
    timestamp: Timestamp;
    restoration?: EmergencyRestoration;
    auditTrail: Array<EmergencyAuditEntry>;
    requestedBy: Principal;
    reason: string;
}
export type EmergencySuspensionId = bigint;
export interface EmissionScheduleConfig {
    halvingIntervalMonths: bigint;
    initialEmission: bigint;
    schedule: Array<EmissionScheduleEntry>;
    maxSupply: bigint;
}
export interface EmissionScheduleEntry {
    cumulativeReleased: bigint;
    emission: bigint;
    remainingSupply: bigint;
    periodIndex: bigint;
    startDate: Timestamp;
}
export interface EngagementTotals {
    challengeCompletions: bigint;
    impressions: bigint;
    challengeStarts: bigint;
    reports: bigint;
    comments: bigint;
}
export type Error_ = {
    __kind__: "FrontendOriginsNotConfigured";
    FrontendOriginsNotConfigured: null;
} | {
    __kind__: "MixedSsoSources";
    MixedSsoSources: {
        otherKeys: Array<string>;
        ssoKeys: Array<string>;
    };
} | {
    __kind__: "Stale";
    Stale: {
        ageNs: bigint;
    };
} | {
    __kind__: "MalformedCandid";
    MalformedCandid: null;
} | {
    __kind__: "AmbiguousAttribute";
    AmbiguousAttribute: {
        field: string;
        sources: Array<string>;
    };
} | {
    __kind__: "NoAttributes";
    NoAttributes: null;
} | {
    __kind__: "UnknownNonce";
    UnknownNonce: null;
} | {
    __kind__: "UntrustedSsoSource";
    UntrustedSsoSource: {
        domain: string;
    };
} | {
    __kind__: "MissingField";
    MissingField: string;
} | {
    __kind__: "FrontendOriginMismatch";
    FrontendOriginMismatch: {
        got: string;
        expected: Array<string>;
    };
};
export interface ExecutionAuditEntry {
    id: bigint;
    action: string;
    nation: NationId;
    request: ExecutionRequestId;
    note: string;
    timestamp: Timestamp;
    actorPrincipal: Principal;
}
export interface ExecutionRequest {
    id: ExecutionRequestId;
    status: ExecutionStatus;
    nation: NationId;
    timelockUntil?: Timestamp;
    constitutionVersion: bigint;
    authorizedBy?: Principal;
    cancelledBy?: Principal;
    highRisk: boolean;
    timestamp: Timestamp;
    proposal: GovernanceProposalId;
    requestedBy: Principal;
}
export type ExecutionRequestId = bigint;
export type ExhibitionModeAction = {
    __kind__: "resume";
    resume: null;
} | {
    __kind__: "stop";
    stop: null;
} | {
    __kind__: "start";
    start: string;
} | {
    __kind__: "pause";
    pause: null;
};
export type ExhibitionResult = {
    __kind__: "invalid";
    invalid: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface ExhibitionSession {
    id: ExhibitionSessionId;
    startedAt: Timestamp;
    context: string;
    owner: Principal;
    endedAt?: Timestamp;
    activeVisitor?: VisitorTransitionId;
    state: ExhibitionSessionState;
}
export type ExhibitionSessionId = bigint;
export interface ExhibitionTurnContext {
    recentExchanges: string;
}
export interface ExpertiseCorrection {
    id: ExpertiseCorrectionId;
    member: Principal;
    nation: NationId;
    kind: ExpertiseCorrectionKind;
    note?: string;
    labelText: string;
    timestamp: Timestamp;
    correctedBy: Principal;
}
export type ExpertiseCorrectionId = bigint;
export interface ExpertiseEntry {
    id: ExpertiseEntryId;
    provenance: ExpertiseProvenance;
    member: Principal;
    nation: NationId;
    labelText: string;
    credentialReference?: string;
    timestamp: Timestamp;
}
export type ExpertiseEntryId = bigint;
export interface Explanation {
    title: string;
    body: string;
    topicKey: string;
}
export interface ExternalAiDisclosure {
    acknowledgedAt?: Timestamp;
    disclosureText: string;
    acknowledged: boolean;
}
export interface ExternalConnection {
    id: ExternalConnectionId;
    status: ConnectionStatus;
    displayName: string;
    owner: Principal;
    providerKey: string;
    connectedAt: Timestamp;
    updatedAt: Timestamp;
    grantedScopes: Array<string>;
}
export type ExternalConnectionId = bigint;
export interface ExternalData {
    content: string;
    providerKey: string;
    dataOnly: boolean;
}
export interface FileAttachment {
    id: FileAttachmentId;
    nation: NationId;
    file: NationFileId;
    target: FileAttachmentTarget;
    timestamp: Timestamp;
    attachedBy: Principal;
}
export type FileAttachmentId = bigint;
export type FileAttachmentTarget = {
    __kind__: "discussionPost";
    discussionPost: DiscussionPostId;
} | {
    __kind__: "calendarEvent";
    calendarEvent: CalendarEventId;
} | {
    __kind__: "document";
    document: NationDocumentId;
} | {
    __kind__: "proposal";
    proposal: NationProposalId;
} | {
    __kind__: "project";
    project: bigint;
};
export interface Finding {
    id: FindingId;
    title: string;
    suggestions: Array<LabelSuggestion>;
    owner: Principal;
    timestamp: Timestamp;
    capture: CaptureId;
    verifiedLabels: Array<string>;
}
export type FindingId = bigint;
export interface FormField {
    value: string;
    fieldLabel: string;
    name: string;
    required: boolean;
    fieldType: FormFieldType;
}
export type FormFieldType = {
    __kind__: "date";
    date: null;
} | {
    __kind__: "text";
    text: null;
} | {
    __kind__: "select";
    select: Array<string>;
} | {
    __kind__: "email";
    email: null;
} | {
    __kind__: "number";
    number: null;
} | {
    __kind__: "longText";
    longText: null;
} | {
    __kind__: "checkbox";
    checkbox: null;
} | {
    __kind__: "dateTime";
    dateTime: null;
};
export interface FormVisual {
    title: string;
    recordKind: string;
    fields: Array<FormField>;
    recordId?: bigint;
}
export interface FoundingAppointment {
    id: bigint;
    status: FoundingAppointmentStatus;
    expiresAt: Timestamp;
    nation: NationId;
    appointmentLabel: string;
    timestamp: Timestamp;
    authority: Principal;
    acceptedAt?: Timestamp;
    invitedEmail?: string;
    invitationToken: string;
}
export interface FoundingInvitationLink {
    id: bigint;
    status: InvitationLinkStatus;
    token: string;
    expiresAt: Timestamp;
    nation: NationId;
    appointmentLabel: string;
    createdBy: Principal;
    timestamp: Timestamp;
    acceptedBy?: Principal;
    appointmentId: bigint;
}
export interface FoundingInvitationSummary {
    nation: NationId;
    acceptedLinks: bigint;
    revokedLinks: bigint;
    acceptedAppointments: bigint;
    pendingAppointments: bigint;
    totalAppointments: bigint;
    activeLinks: bigint;
    expiredLinks: bigint;
}
export type FoundingInvitationSummaryResult = {
    __kind__: "ok";
    ok: FoundingInvitationSummary;
} | {
    __kind__: "err";
    err: InvitationError;
};
export interface FoundingSeatSummary {
    status: FoundingAppointmentStatus;
    appointmentLabel: string;
    heldByCaller: boolean;
    awaitingOther: boolean;
    authority: Principal;
    appointmentId: bigint;
}
export interface FoundingSetup {
    status: FoundingSetupStatus;
    nation: NationId;
    setupExpiresAt: Timestamp;
    foundingAuthority: Principal;
    timestamp: Timestamp;
    activatedConstitutionVersion?: bigint;
}
export interface FutureConcept {
    id: string;
    height?: bigint;
    model?: string;
    title: string;
    contentType?: string;
    themeKey: string;
    quality: ImageQuality;
    currentFunctionality: string;
    generatedAt?: Timestamp;
    generatedBy?: Principal;
    size: string;
    byteSize?: bigint;
    description: string;
    futureConcept: boolean;
    imageSource?: FutureConceptImageSource;
    image?: ExternalBlob;
    width?: bigint;
}
export type FutureConceptResult = {
    __kind__: "ok";
    ok: FutureConcept;
} | {
    __kind__: "err";
    err: ImageGenerationError;
};
export interface FutureConceptUpload {
    height: bigint;
    contentType: string;
    byteSize: bigint;
    image: ExternalBlob;
    width: bigint;
}
export interface GatewayResponse {
    model: string;
    provider: ProviderId;
    answerSource: AnswerSource__1;
    text: string;
    fallbackReason: FallbackReason;
    quota: InferenceQuotaStatus;
    metering: InferenceMetering;
}
export interface GeneralInvitationLink {
    status: InvitationLinkStatus;
    token: string;
    nation: NationId;
    createdBy: Principal;
    timestamp: Timestamp;
}
export interface GeneratedImage {
    model: string;
    contentType: string;
    quality: ImageQuality;
    generatedAt: Timestamp;
    size: string;
    image?: ExternalBlob;
    bytes: Uint8Array;
    imageId: string;
}
export type GovernanceError = {
    __kind__: "setupCancelledRecoverable";
    setupCancelledRecoverable: null;
} | {
    __kind__: "unknownConstitution";
    unknownConstitution: null;
} | {
    __kind__: "notInFoundingSetup";
    notInFoundingSetup: null;
} | {
    __kind__: "missingTitle";
    missingTitle: null;
} | {
    __kind__: "textTooLong";
    textTooLong: bigint;
} | {
    __kind__: "notAuthorized";
    notAuthorized: null;
} | {
    __kind__: "alreadyVoted";
    alreadyVoted: null;
} | {
    __kind__: "invalidTimelock";
    invalidTimelock: null;
} | {
    __kind__: "unknownAppeal";
    unknownAppeal: null;
} | {
    __kind__: "executionPaused";
    executionPaused: null;
} | {
    __kind__: "duplicateExecution";
    duplicateExecution: null;
} | {
    __kind__: "alreadyActivated";
    alreadyActivated: null;
} | {
    __kind__: "invalidThreshold";
    invalidThreshold: null;
} | {
    __kind__: "unknownRole";
    unknownRole: null;
} | {
    __kind__: "unknownExecutionRequest";
    unknownExecutionRequest: null;
} | {
    __kind__: "notNationMember";
    notNationMember: null;
} | {
    __kind__: "titleTooLong";
    titleTooLong: bigint;
} | {
    __kind__: "invalidRuleSet";
    invalidRuleSet: null;
} | {
    __kind__: "setupExpiredRecoverable";
    setupExpiredRecoverable: null;
} | {
    __kind__: "proposalNotPassed";
    proposalNotPassed: null;
} | {
    __kind__: "unknownProposal";
    unknownProposal: null;
} | {
    __kind__: "delegationExpired";
    delegationExpired: null;
} | {
    __kind__: "notFoundingAuthority";
    notFoundingAuthority: null;
} | {
    __kind__: "missingName";
    missingName: null;
} | {
    __kind__: "nameTooLong";
    nameTooLong: bigint;
} | {
    __kind__: "missingSummary";
    missingSummary: null;
} | {
    __kind__: "conflictOfInterest";
    conflictOfInterest: null;
} | {
    __kind__: "unknownNation";
    unknownNation: null;
} | {
    __kind__: "setupExpired";
    setupExpired: null;
};
export interface GovernanceHistoryEntry {
    id: GovernanceHistoryId;
    nation: NationId;
    kind: GovernanceHistoryKind;
    constitutionVersion: bigint;
    referenceId: bigint;
    summary: string;
    timestamp: Timestamp;
    actorPrincipal: Principal;
}
export type GovernanceHistoryId = bigint;
export interface GovernanceModelOption {
    labelText: string;
    description: string;
    modelKey: string;
}
export interface GovernanceProposal {
    id: GovernanceProposalId;
    status: GovernanceProposalStatus;
    abstentionsCount: boolean;
    title: string;
    votesAgainst: bigint;
    nation: NationId;
    approvalThresholdPercent: bigint;
    constitutionVersion: bigint;
    quorumPercent: bigint;
    tieBreakRule: string;
    votesAbstain: bigint;
    summary: string;
    votesInFavor: bigint;
    reviewPeriodDays: bigint;
    timestamp: Timestamp;
    proposer: Principal;
    discussionPeriodDays: bigint;
    outcome?: ProposalOutcome;
    classification: string;
}
export type GovernanceProposalId = bigint;
export interface GovernanceRole {
    id: GovernanceRoleId;
    roleName: string;
    nation: NationId;
    capabilities: Array<GovernanceCapability>;
    kind: GovernanceRoleKind;
    description: string;
    isCustom: boolean;
    timestamp: Timestamp;
}
export type GovernanceRoleId = bigint;
export type GovernanceRoleKind = {
    __kind__: "member";
    member: null;
} | {
    __kind__: "observer";
    observer: null;
} | {
    __kind__: "executionAuthority";
    executionAuthority: null;
} | {
    __kind__: "membershipAuthority";
    membershipAuthority: null;
} | {
    __kind__: "documentSteward";
    documentSteward: null;
} | {
    __kind__: "custom";
    custom: GovernanceRoleId;
} | {
    __kind__: "auditor";
    auditor: null;
} | {
    __kind__: "governanceDelegate";
    governanceDelegate: null;
} | {
    __kind__: "proposalSteward";
    proposalSteward: null;
} | {
    __kind__: "foundingAuthority";
    foundingAuthority: null;
} | {
    __kind__: "treasurySteward";
    treasurySteward: null;
};
export interface GovernanceRuleSet {
    abstentionsCount: boolean;
    confidentialityRule: string;
    dataExportProcedure: string;
    proposalClassifications: Array<string>;
    approvalThresholdPercent: bigint;
    leadershipElectionProcedure: string;
    proposalSubmissionPeriodDays: bigint;
    treasurySpendLimit: bigint;
    loginRequirement: string;
    aiPermissions: string;
    emergencyPauseProcedure: string;
    humanOversight: string;
    votingWeight: string;
    governanceRecoveryProcedure: string;
    documentAccess: string;
    quorumPercent: bigint;
    tieBreakRule: string;
    votingMethod: string;
    foundingAuthorityProcedure: string;
    proposalReviewPeriodDays: bigint;
    appealsProcedure: string;
    participationRequirement: string;
    treasuryAuthorization: string;
    proposalDiscussionPeriodDays: bigint;
    membershipApprovalThresholdPercent: bigint;
    leadershipRemovalProcedure: string;
    disputeProcedure: string;
    leadershipTermDays: bigint;
    identityVerification: string;
    newMemberWaitingPeriodDays: bigint;
    dissolutionProcedure: string;
    evidenceReviewProcedure: string;
    membershipEligibility: string;
    collaborationDataSharing: string;
    votingEligibility: string;
    delegationAllowed: boolean;
    amendmentProcedure: string;
    approvalOutcomes: Array<string>;
}
export interface GroundingTurn {
    text: string;
    intent: string;
    speaker: SidekickSpeaker;
}
export interface HttpHeader {
    value: string;
    name: string;
}
export interface HttpRequestResult {
    status: bigint;
    body: Uint8Array;
    headers: Array<HttpHeader>;
}
export interface IdentityPrinciples {
    owner: Principal;
    updatedAt: Timestamp;
    additional: Array<string>;
    foundational: Array<FoundationalPrinciple>;
}
export interface ImageGenerationError {
    httpStatus?: bigint;
    kind: ImageGenerationErrorKind;
    message: string;
}
export type ImageGenerationResult = {
    __kind__: "ok";
    ok: GeneratedImage;
} | {
    __kind__: "err";
    err: ImageGenerationError;
};
export interface ImageGenerationSettings {
    model: string;
    visitorImagesEnabled: boolean;
    checkedModel?: string;
    lastFailureReason?: string;
    enabled: boolean;
    updatedAt?: Timestamp;
    lastCheck?: ConnectionTestResult;
    dailyCap: bigint;
    lastCheckAt?: Timestamp;
    perSessionCap: bigint;
}
export interface ImageGenerationSettingsInput {
    model: string;
    visitorImagesEnabled: boolean;
    enabled: boolean;
    dailyCap: bigint;
    perSessionCap: bigint;
}
export type ImageSettingsResult = {
    __kind__: "ok";
    ok: ImageGenerationSettings;
} | {
    __kind__: "err";
    err: ImageGenerationError;
};
export interface ImageUnderstandingAvailability {
    model?: string;
    provider?: ProviderId;
    available: boolean;
    reason?: string;
}
export interface ImageUnderstandingRequest {
    prompt: string;
    image: CapturedImage;
}
export type ImageUnderstandingResult = {
    __kind__: "described";
    described: {
        model: string;
        provider: ProviderId;
        text: string;
    };
} | {
    __kind__: "denied";
    denied: {
        reason: string;
    };
} | {
    __kind__: "failed";
    failed: {
        reason: string;
    };
} | {
    __kind__: "unavailable";
    unavailable: {
        reason: string;
    };
};
export interface ImageUsageStatus {
    dailyRemaining: bigint;
    visitorImagesEnabled: boolean;
    sessionCap: bigint;
    dailyUsed: bigint;
    sessionUsed: bigint;
    enabled: boolean;
    dailyCap: bigint;
    sessionRemaining: bigint;
}
export interface ImageVisual {
    model?: string;
    title: string;
    contentType?: string;
    conceptId?: string;
    futureConcept: boolean;
    caption: string;
    image?: ExternalBlob;
    attribution: string;
    altText: string;
}
export interface InferenceMetering {
    model: string;
    source: AnswerSource;
    estimatedCostMicros: bigint;
    latencyMs: bigint;
    completionTokens: bigint;
    promptTokens: bigint;
}
export interface InferenceQuotaSettings {
    perPersonTokenBudget: bigint;
    perNationRequestLimit: bigint;
    globalSpendingCapMicros: bigint;
    perNationTokenBudget: bigint;
    perPersonRequestLimit: bigint;
    estimatedCostPerThousandTokensMicros: bigint;
}
export interface InferenceQuotaStatus {
    globalCapMicros: bigint;
    nationTokensUsed: bigint;
    globalSpentMicros: bigint;
    personTokensUsed: bigint;
    globalCapReached: boolean;
    personTokensRemaining: bigint;
    nationRequestsUsed: bigint;
    settings: InferenceQuotaSettings;
    personRequestsRemaining: bigint;
    personRequestsUsed: bigint;
}
export type InferenceUsageId = bigint;
export interface InferenceUsageRecord {
    id: InferenceUsageId;
    nation: bigint;
    owner: Principal;
    metering: InferenceMetering;
    timestamp: Timestamp;
    capabilityKey: string;
}
export type IntelligenceConfigResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "invalid";
    invalid: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface IntelligenceConfigView {
    assignments: Array<SurfaceAssignment>;
    updatedAt: Timestamp;
    emergencyShutdown: boolean;
    providers: Array<ProviderConfigView>;
}
export interface IntelligenceConnectionStatus {
    model: string;
    provider: ProviderId;
    providerLabel: string;
    message: string;
    connected: boolean;
    checkedAt: Timestamp;
    activation: ProviderActivationState;
    reason?: string;
}
export interface IntelligenceConnectionTests {
    realtime: ConnectionTestOutcome;
    text: ConnectionTestOutcome;
}
export interface IntelligenceDiagnostics {
    globalCapMicros: bigint;
    textConnectivity: ProviderActivationState;
    model: string;
    realtimeCredentialStored: boolean;
    perPersonTokenBudget: bigint;
    globalSpentMicros: bigint;
    voiceMinutesRemaining: bigint;
    buildTimestamp: Timestamp;
    provider: ProviderId;
    providerLabel: string;
    generatedAt: Timestamp;
    lastFailureReason?: string;
    lastSessionState?: VoiceSessionState;
    realtimeProvider: ProviderId;
    globalCapReached: boolean;
    realtimeActivated: boolean;
    lastVoiceError?: string;
    lastTestAt?: Timestamp;
    perPersonRequestLimit: bigint;
    emergencyShutdown: boolean;
    realtimeModel: string;
    lastSessionId?: string;
    activation: ProviderActivationState;
    voiceConnectivity: ProviderActivationState;
    lastTest?: ConnectionTestResult;
    deployedVersion: string;
    voiceSessionsRemaining: bigint;
    realtimeProviderLabel: string;
}
export type IntelligenceFrameworkResult = {
    __kind__: "invalid";
    invalid: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface IntroductionRequest {
    id: IntroductionRequestId;
    status: IntroductionStatus;
    requester: CollaborationParty;
    requesterApproved: boolean;
    target: CollaborationParty;
    message: string;
    targetApproved: boolean;
    timestamp: Timestamp;
}
export type IntroductionRequestId = bigint;
export interface Invitation {
    id: InvitationId;
    status: InvitationStatus;
    sendCount: bigint;
    lastDelivery?: DeliveryChannel;
    token: string;
    expiresAt: Timestamp;
    appliedShareIds: Array<ShareRecordId>;
    lastSentAt?: Timestamp;
    inviter: Principal;
    createdAt: Timestamp;
    requestedPermissions: Array<WorkspacePermission>;
    message?: string;
    workspace?: NationId;
    exhibitionAccess: boolean;
    acceptedAt?: Timestamp;
    acceptedBy?: Principal;
    purpose: InvitationPurpose;
    revokedAt?: Timestamp;
    recipientLabel: string;
    recipientEmail?: string;
}
export interface InvitationDraft {
    permissions: Array<WorkspacePermission>;
    expiresInDays?: bigint;
    deliverByEmail: boolean;
    message?: string;
    workspace?: NationId;
    exhibitionAccess?: boolean;
    purpose: InvitationPurpose;
    recipientLabel: string;
    recipientEmail?: string;
}
export interface InvitationError {
    kind: InvitationErrorKind;
    message: string;
}
export type InvitationId = bigint;
export interface InvitationLinkOutcome {
    status: InvitationLinkStatus;
    nation: NationId;
    kind: Variant_founding_general;
    canAccept: boolean;
    nationName: string;
    message: string;
}
export type InvitationLinkResult = {
    __kind__: "ok";
    ok: InvitationLinkOutcome;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export interface InvitationMatch {
    detectedAt: Timestamp;
    personName: string;
    invitation: InvitationRef;
    personId: PersonId;
    acceptedBy?: Principal;
    matchKind: InvitationMatchKind;
}
export type InvitationMatchListResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: Array<InvitationMatch>;
};
export interface InvitationPreview {
    permissions: Array<WorkspacePermission>;
    expiresAt: Timestamp;
    workspaceName?: string;
    sharesPrivateData: boolean;
    deliveryChannel: DeliveryChannel;
    emailSubject: string;
    grantsAuthority: boolean;
    emailAvailable: boolean;
    summary: string;
    workspace?: NationId;
    emailBody: string;
    exhibitionAccess: boolean;
    purpose: InvitationPurpose;
    recipientLabel: string;
    recipientEmail?: string;
}
export type InvitationPreviewResult = {
    __kind__: "ok";
    ok: InvitationPreview;
} | {
    __kind__: "err";
    err: InvitationError;
};
export interface InvitationPublicView {
    status: InvitationStatus;
    permissions: Array<WorkspacePermission>;
    expiresAt: Timestamp;
    workspaceName?: string;
    message?: string;
    exhibitionAccess: boolean;
    purpose: InvitationPurpose;
    recipientLabel: string;
}
export interface InvitationRef {
    id: bigint;
    kind: InvitationKind;
}
export type InvitationResult = {
    __kind__: "ok";
    ok: Invitation;
} | {
    __kind__: "err";
    err: InvitationError;
};
export type IssueInvitationResult = {
    __kind__: "ok";
    ok: MembershipInvitationId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export interface JoinRequest {
    id: JoinRequestId;
    status: JoinRequestStatus;
    applicant: Principal;
    requiredApprovals: bigint;
    expiresAt: Timestamp;
    nation: NationId;
    displayName: string;
    constitutionVersion: bigint;
    message: string;
    timestamp: Timestamp;
    approvers: Array<Principal>;
}
export type JoinRequestId = bigint;
export type KinChatResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        model: string;
        recordQuery: RecordQueryOutcome;
        provider: ProviderId;
        openApp?: AppOpenDirective;
        ambience?: Ambience;
        text: string;
        toolResults: Array<CapabilityToolResult>;
        visuals: Array<VisualDescriptor>;
        visual?: StructuredVisual;
    };
};
export type KinError = {
    __kind__: "anonymous";
    anonymous: null;
} | {
    __kind__: "invalidName";
    invalidName: string;
} | {
    __kind__: "invalidRelationshipContext";
    invalidRelationshipContext: string;
};
export interface KinLanguageMatch {
    meaning: string;
    term: string;
    dialect: string;
    nationId: LanguageNationId;
    entryId: LanguageEntryId;
    language: string;
    pronunciation?: string;
    translation: string;
    durationSeconds: bigint;
    recording?: ExternalBlob;
    classification: LanguageClassification;
}
export interface KinPendingAction {
    id: KinPendingActionId;
    expiresAt: Timestamp;
    createdAt: Timestamp;
    summary: string;
    toolName: string;
}
export type KinPendingActionId = bigint;
export type KinPendingDecision = {
    __kind__: "expired";
    expired: null;
} | {
    __kind__: "approved";
    approved: {
        message: string;
        recordId?: bigint;
    };
} | {
    __kind__: "notFound";
    notFound: null;
} | {
    __kind__: "declined";
    declined: null;
} | {
    __kind__: "failed";
    failed: string;
};
export interface KinRelevance {
    nextSteps: Array<string>;
    whyItMatters: string;
}
export type KinResult = {
    __kind__: "ok";
    ok: KinSettings;
} | {
    __kind__: "err";
    err: KinError;
};
export interface KinSettings {
    personality: KinPersonality;
    conversationalStyle: KinConversationalStyle;
    micSensitivity: KinMicSensitivity;
    firstPerson: boolean;
    voice: KinVoice;
    name: string;
    updatedAt?: Timestamp;
    relationshipContext: string;
    onboarding: KinOnboardingStatus;
    environment: KinEnvironment;
    pushToTalk: boolean;
    avatar: KinAvatarStyle;
}
export interface KinSettingsUpdate {
    personality?: KinPersonality;
    conversationalStyle?: KinConversationalStyle;
    micSensitivity?: KinMicSensitivity;
    firstPerson?: boolean;
    voice?: KinVoice;
    name?: string;
    relationshipContext?: string;
    environment?: KinEnvironment;
    pushToTalk?: boolean;
    avatar?: KinAvatarStyle;
}
export interface KinVoiceOption {
    id: string;
    displayName: string;
    voice: KinVoice;
    description: string;
}
export interface KnowledgeConsent {
    transcriptRetention: boolean;
    updatedAt: Timestamp;
    knowledgeExtraction: boolean;
}
export type KnowledgeConsentResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: KnowledgeConsent;
};
export interface KnowledgeExport {
    owner: Principal;
    packets: Array<KnowledgePacket>;
    exportedAt: Timestamp;
    transcripts: Array<Transcript>;
}
export interface KnowledgeExportDocument {
    body: string;
    renderedAt: Timestamp;
    format: KnowledgeExportFormat;
}
export type KnowledgeExportResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: KnowledgeExportDocument;
};
export type KnowledgeExtractResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        packetId: KnowledgePacketId;
    };
};
export interface KnowledgePacket {
    id: KnowledgePacketId;
    topic: string;
    active: boolean;
    content: string;
    source: KnowledgeSource;
    owner: Principal;
    createdAt: Timestamp;
    labelText: KnowledgeLabel;
    updatedAt: Timestamp;
    privacy: KnowledgePrivacy;
    visibility: KnowledgeVisibility;
}
export type KnowledgePacketId = bigint;
export type KnowledgeResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface KnowledgeSource {
    messageId?: TranscriptMessageId;
    extractedAt: Timestamp;
    sessionId: string;
    transcriptId?: TranscriptId;
}
export type KnowledgeVisibility = {
    __kind__: "nation";
    nation: bigint;
} | {
    __kind__: "personal";
    personal: null;
};
export interface LabelSuggestion {
    status: SuggestionStatus;
    suggestedLabel: string;
    correctedLabel?: string;
}
export type LanguageAccessLevel = {
    __kind__: "public";
    public: null;
} | {
    __kind__: "communityOnly";
    communityOnly: null;
} | {
    __kind__: "private";
    private: null;
} | {
    __kind__: "restricted";
    restricted: Array<Principal>;
};
export interface LanguageConsentInput {
    aiUseAllowed: boolean;
    scope: string;
    speakerName?: string;
    consentGiven: boolean;
}
export interface LanguageCorrectionInput {
    meaning: string;
    note: string;
    term: string;
    translation: string;
}
export interface LanguageEntry {
    id: LanguageEntryId;
    accessLevel: LanguageAccessLevel;
    status: LanguageEntryStatus;
    consent: ConsentRecord;
    meaning: string;
    createdAt: Timestamp;
    term: string;
    dialect: string;
    nationId: LanguageNationId;
    language: string;
    correctionHistory: Array<CorrectionEvent>;
    pronunciation?: string;
    updatedAt: Timestamp;
    translation: string;
    durationSeconds: bigint;
    notes: string;
    sizeBytes: bigint;
    recording?: ExternalBlob;
    classification: LanguageClassification;
    contributor: Principal;
}
export interface LanguageEntryFilter {
    dialect?: string;
    language?: string;
    classification?: LanguageClassification;
}
export type LanguageEntryId = bigint;
export interface LanguageEntryInput {
    accessLevel: LanguageAccessLevel;
    consent: LanguageConsentInput;
    meaning: string;
    term: string;
    dialect: string;
    nationId: LanguageNationId;
    language: string;
    pronunciation?: string;
    translation: string;
    durationSeconds: bigint;
    notes: string;
    sizeBytes: bigint;
    recording?: ExternalBlob;
    classification: LanguageClassification;
}
export interface LanguageEntryUpdate {
    accessLevel: LanguageAccessLevel;
    consent: LanguageConsentInput;
    meaning: string;
    term: string;
    dialect: string;
    language: string;
    pronunciation?: string;
    translation: string;
    durationSeconds: bigint;
    notes: string;
    sizeBytes: bigint;
    recording?: ExternalBlob;
}
export type LanguageError = {
    __kind__: "consentRequired";
    consentRequired: null;
} | {
    __kind__: "invalidState";
    invalidState: string;
} | {
    __kind__: "notAuthorized";
    notAuthorized: string;
} | {
    __kind__: "invalidInput";
    invalidInput: string;
} | {
    __kind__: "notMember";
    notMember: null;
} | {
    __kind__: "notFound";
    notFound: null;
} | {
    __kind__: "limitExceeded";
    limitExceeded: string;
} | {
    __kind__: "notSignedIn";
    notSignedIn: null;
};
export interface LanguageLimits {
    maxStorageBytes: bigint;
    maxRecordingBytes: bigint;
    maxRecordingSeconds: bigint;
}
export type LanguageNationId = bigint;
export type LanguageResult = {
    __kind__: "ok";
    ok: LanguageEntry;
} | {
    __kind__: "err";
    err: LanguageError;
};
export type LanguageResult_1 = {
    __kind__: "ok";
    ok: LanguageLimits;
} | {
    __kind__: "err";
    err: LanguageError;
};
export type LanguageResult_2 = {
    __kind__: "ok";
    ok: Array<LanguageEntry>;
} | {
    __kind__: "err";
    err: LanguageError;
};
export type LanguageResult_3 = {
    __kind__: "ok";
    ok: SavedVocabularyItem;
} | {
    __kind__: "err";
    err: LanguageError;
};
export type LanguageResult_4 = {
    __kind__: "ok";
    ok: boolean;
} | {
    __kind__: "err";
    err: LanguageError;
};
export type LanguageResult_5 = {
    __kind__: "ok";
    ok: Array<KinLanguageMatch>;
} | {
    __kind__: "err";
    err: LanguageError;
};
export type LanguageResult_6 = {
    __kind__: "ok";
    ok: Array<SavedVocabularyItem>;
} | {
    __kind__: "err";
    err: LanguageError;
};
export type LanguageResult_7 = {
    __kind__: "ok";
    ok: Array<NationLanguageSummary>;
} | {
    __kind__: "err";
    err: LanguageError;
};
export type LanguageResult_8 = {
    __kind__: "ok";
    ok: Array<CorrectionEvent>;
} | {
    __kind__: "err";
    err: LanguageError;
};
export interface LaunchProgress {
    nation: NationId;
    requiredAuthorities: bigint;
    callerSeat?: FoundingSeatSummary;
    pendingActivation: boolean;
    canResume: boolean;
    currentStep: LaunchStep;
    acceptedAuthorities: bigint;
    blockedReason: string;
    nextStep?: LaunchStep;
    lifecycleState: NationLifecycleState;
}
export type LaunchProgressResult = {
    __kind__: "ok";
    ok: LaunchProgress;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export interface LaunchStatus {
    nation: NationId;
    requiredAuthorities: bigint;
    canResume: boolean;
    constitutionSaved: boolean;
    awaitingOtherSeats: Array<FoundingSeatSummary>;
    acceptedAuthorities: bigint;
    blockedReason: string;
    callerSeats: Array<FoundingSeatSummary>;
    setupStatus: FoundingSetupStatus;
    lifecycleState: NationLifecycleState;
}
export interface Lead {
    id: LeadId;
    status: LeadStatus;
    pathway: LeadPathway;
    organizationType?: OrganizationType;
    intendedDeployment?: string;
    prepaidInterest?: boolean;
    name: string;
    intendedSupport?: FundingSupportType;
    email: string;
    adminNote?: string;
    timestamp: Timestamp;
    organization?: string;
    budgetRange?: string;
    intendedDaoUseCase?: string;
    consentToContact: boolean;
}
export interface LeadAnalytics {
    prepaidInterestCount: bigint;
    freeEarlyAccessCount: bigint;
    consentingLeads: bigint;
    foundingOrganizationCount: bigint;
    statusCounts: Array<[LeadStatus, bigint]>;
    totalLeads: bigint;
    organizationTypeCounts: Array<[OrganizationType, bigint]>;
    strategicFundingPartnerCount: bigint;
}
export type LeadError = {
    __kind__: "invalidEmail";
    invalidEmail: null;
} | {
    __kind__: "notAuthorized";
    notAuthorized: null;
} | {
    __kind__: "missingConsent";
    missingConsent: null;
} | {
    __kind__: "missingOrganization";
    missingOrganization: null;
} | {
    __kind__: "unknownLead";
    unknownLead: null;
} | {
    __kind__: "missingEmail";
    missingEmail: null;
} | {
    __kind__: "missingName";
    missingName: null;
} | {
    __kind__: "rateLimited";
    rateLimited: RateLimitRefusal;
};
export type LeadId = bigint;
export interface LeadList {
    pathway: LeadPathway;
    total: bigint;
    leads: Array<Lead>;
}
export interface LivingProfileCorrection {
    id: MemoryEntryId;
    newValue: string;
    previousValue: string;
    timestamp: Timestamp;
}
export interface LivingProfileFactView {
    id: bigint;
    status: ProfileFactStatus;
    active: boolean;
    consent: boolean;
    value: string;
    source: MemorySource;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    privacy: KnowledgePrivacy;
    corrections: Array<LivingProfileCorrection>;
    category: LivingProfileCategory;
}
export interface LivingProfileSnapshot {
    memoryEntries: Array<MemoryEntry>;
    owner: Principal;
    generatedAt: Timestamp;
    principles: IdentityPrinciples;
}
export interface LivingWindow {
    nation: bigint;
    displayName: string;
    hasUnsavedChanges: boolean;
    fields: Array<WindowField>;
    updatedAt: Timestamp;
    route: string;
    capabilityKey: string;
}
export type MapFocus = {
    __kind__: "region";
    region: string;
} | {
    __kind__: "center";
    center: {
        lat: number;
        lng: number;
        zoom: bigint;
    };
} | {
    __kind__: "fitPoints";
    fitPoints: null;
};
export interface MapPoint {
    lat: number;
    lng: number;
    pointLabel: string;
    detail?: string;
}
export interface MapRegion {
    emphasis: RegionEmphasis;
    code?: string;
    name: string;
    parent?: string;
}
export interface MapVisual {
    focus: MapFocus;
    title: string;
    regions: Array<MapRegion>;
    points: Array<MapPoint>;
}
export interface MatchCriteria {
    region?: string;
    interest?: string;
    role?: string;
    term?: string;
    skill?: string;
    availability?: string;
}
export interface MatchResult {
    member?: Principal;
    title: string;
    kind: MatchKind;
    explanation: string;
    referenceId: bigint;
    sharedTags: Array<string>;
    score: bigint;
    aiSuggested: boolean;
}
export interface MemberAdmission {
    id: MemberAdmissionId;
    member: Principal;
    admittedAt: Timestamp;
    nation: NationId;
    constitutionVersion: bigint;
    timestamp: Timestamp;
}
export type MemberAdmissionId = bigint;
export interface MemberAffiliation {
    id: MemberAffiliationId;
    member: Principal;
    organizationName: string;
    nation: NationId;
    timestamp: Timestamp;
    roleLabel: string;
}
export type MemberAffiliationId = bigint;
export interface MemberAvailability {
    id: MemberAvailabilityId;
    member: Principal;
    nation: NationId;
    hoursPerWeek?: bigint;
    timestamp: Timestamp;
    availabilityLabel: string;
}
export type MemberAvailabilityId = bigint;
export interface MemberDeparture {
    id: MemberDepartureId;
    appealReference?: AppealId;
    member: Principal;
    status: DepartureStatus;
    nation: NationId;
    notice: string;
    kind: DepartureKind;
    effectiveAt: Timestamp;
    reviewNote: string;
    recordedBy: Principal;
    permissionRevokedAt?: Timestamp;
    timestamp: Timestamp;
}
export type MemberDepartureId = bigint;
export type MembershipApprovalResult = {
    __kind__: "ok";
    ok: {
        admitted: boolean;
        approvalId: bigint;
    };
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type MembershipInvitationId = bigint;
export interface MembershipVotingConfig {
    membershipModel: string;
    approvalThresholdPercent: bigint;
    quorumPercent: bigint;
    votingModel: string;
}
export interface MemoryEntry {
    id: MemoryEntryId;
    active: boolean;
    content: string;
    source: MemorySource;
    owner: Principal;
    kind: MemoryKind;
    createdAt: Timestamp;
    scopeId: bigint;
    scope: MemoryScope;
    updatedAt: Timestamp;
}
export type MemoryEntryId = bigint;
export interface MemoryExport {
    owner: Principal;
    exportedAt: Timestamp;
    entries: Array<MemoryEntry>;
}
export type MemoryResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface Message {
    id: MessageId;
    nation: NationId;
    body: string;
    conversation: ConversationId;
    sender: Principal;
    timestamp: Timestamp;
}
export type MessageId = bigint;
export interface MeteringSummary {
    globalCapMicros: bigint;
    globalSpentMicros: bigint;
    organizationEstimatedCostMicros: bigint;
    voice: VoiceMetering;
    organizationTokensRemaining: bigint;
    organizationTokens: bigint;
    personRequests: bigint;
    personTokens: bigint;
    globalCapReached: boolean;
    personTokensRemaining: bigint;
    emergencyShutdown: boolean;
    personRequestsRemaining: bigint;
    organizationRequestsRemaining: bigint;
    organizationRequests: bigint;
    personEstimatedCostMicros: bigint;
}
export type ModerateCommentResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: VisitorError;
};
export type MoveFileResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: FileError;
};
export interface Nation {
    id: NationId;
    region: string;
    governanceModel: string;
    name: string;
    privacyLevel: PrivacyLevel;
    isSample: boolean;
    shortDescription: string;
    openToCollaboration: boolean;
    timestamp: Timestamp;
}
export interface NationDocument {
    id: NationDocumentId;
    title: string;
    nation: NationId;
    body: string;
    author: Principal;
    timestamp: Timestamp;
}
export type NationDocumentId = bigint;
export interface NationFile {
    id: NationFileId;
    content: ExternalBlob;
    nation: NationId;
    contentType: string;
    name: string;
    size: bigint;
    timestamp: Timestamp;
    uploadedBy: Principal;
    folder?: NationFolderId;
}
export type NationFileId = bigint;
export interface NationFileSummary {
    nation: NationId;
    fileCount: bigint;
    totalBytes: bigint;
    folderCount: bigint;
}
export interface NationFolder {
    id: NationFolderId;
    nation: NationId;
    name: string;
    createdBy: Principal;
    timestamp: Timestamp;
    parent?: NationFolderId;
}
export type NationFolderId = bigint;
export type NationId = bigint;
export interface NationLanguageSummary {
    entryCount: bigint;
    languages: Array<string>;
    canReview: boolean;
    nationName: string;
    nationId: LanguageNationId;
}
export interface NationLauncherConfig {
    region: string;
    theme: NationTheme;
    name: string;
    shortDescription: string;
    selectedApps: Array<SelectedApp>;
    membershipVoting: MembershipVotingConfig;
    governanceModelKey: string;
}
export interface NationMember {
    id: NationMemberId;
    member: Principal;
    nation: NationId;
    displayName: string;
    permissionLabels: Array<string>;
    timestamp: Timestamp;
    roleLabel: string;
}
export type NationMemberId = bigint;
export interface NationProposal {
    id: NationProposalId;
    status: NationProposalStatus;
    title: string;
    votesAgainst: bigint;
    nation: NationId;
    votesAbstain: bigint;
    summary: string;
    votesInFavor: bigint;
    timestamp: Timestamp;
}
export type NationProposalId = bigint;
export type NationSwitchResult = {
    __kind__: "success";
    success: {
        nation: Nation;
        message: string;
    };
} | {
    __kind__: "refused";
    refused: {
        message: string;
        reason: NationSwitchRefusal;
    };
};
export interface NationTheme {
    themeKey: string;
    wallpaperKey: string;
    blurEnabled: boolean;
}
export interface NationTreasurySummary {
    nation: NationId;
    balance: bigint;
    totalIncome: bigint;
    totalExpense: bigint;
    transactionCount: bigint;
}
export interface NationTreasuryTransaction {
    id: NationTreasuryTransactionId;
    direction: NationTreasuryDirection;
    nation: NationId;
    description: string;
    timestamp: Timestamp;
    category: string;
    amount: bigint;
}
export type NationTreasuryTransactionId = bigint;
export interface NationWorkspaceView {
    theme: NationTheme;
    privacySettings: PrivacySettings;
    nation: Nation;
    networkOptIn: boolean;
    apps: Array<WorkspaceApp>;
    workspace?: Workspace;
    membershipVoting: MembershipVotingConfig;
}
export type NeedTarget = {
    __kind__: "research";
    research: string;
} | {
    __kind__: "task";
    task: TaskId;
} | {
    __kind__: "project";
    project: ProjectId;
};
export interface NetworkActivityEntry {
    id: ActivityEntryId;
    kind: ActivityKind;
    community: CommunityId;
    summary: string;
    timestamp: Timestamp;
}
export interface NetworkNationProfile {
    region: string;
    nation: NationId;
    networkOptIn: boolean;
    name: string;
    shortDescription: string;
    timestamp: Timestamp;
    collaborationInterests: Array<string>;
}
export interface NextAction {
    labelText: string;
    readOnly: boolean;
    capabilityKey: string;
    reason: string;
}
export interface Note {
    id: NoteId;
    title: string;
    owner: Principal;
    body: string;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    clientRequestId: string;
}
export type NoteId = bigint;
export interface NoteInput {
    title: string;
    body: string;
}
export interface NoteUpdate {
    title?: string;
    body?: string;
}
export interface ObjectiveCheckIn {
    at: Timestamp;
    id: CheckInId;
    owner: Principal;
    note: string;
    clientRequestId: string;
    progress?: bigint;
    objectiveId: ObjectiveId;
}
export type ObjectiveId = bigint;
export interface ObligationsReview {
    note: string;
    outstandingObligations: Array<string>;
    reviewedAt: Timestamp;
    reviewedBy: Principal;
}
export interface OnboardingAnswer {
    id: OnboardingAnswerId;
    stepKey: string;
    answerValue: string;
    session: OnboardingSessionId;
    timestamp: Timestamp;
}
export type OnboardingAnswerId = bigint;
export type OnboardingResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface OnboardingSession {
    id: OnboardingSessionId;
    owner: Principal;
    kind: OnboardingKind;
    path: OnboardingPath;
    steps: Array<OnboardingStep>;
    currentStep: bigint;
    timestamp: Timestamp;
    resumeToken: string;
}
export type OnboardingSessionId = bigint;
export interface OnboardingStep {
    status: OnboardingStepStatus;
    title: string;
    stepKey: string;
}
export interface OnboardingStepRequirement {
    title: string;
    optional: boolean;
    mandatory: boolean;
    stepKey: string;
}
export type OpenLivingWindowResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: LivingWindow;
};
export interface OrgFieldDefinition {
    key: OrgFieldKey;
    requiredForLaunch: boolean;
    title: string;
    description: string;
    argName: string;
}
export type OrgType = {
    __kind__: "nonprofit";
    nonprofit: null;
} | {
    __kind__: "nation";
    nation: null;
} | {
    __kind__: "custom";
    custom: string;
} | {
    __kind__: "team";
    team: null;
} | {
    __kind__: "community";
    community: null;
} | {
    __kind__: "business";
    business: null;
} | {
    __kind__: "cooperative";
    cooperative: null;
};
export interface OrganizationFramework {
    id: OrganizationFrameworkId;
    owner: Principal;
    name: string;
    createdAt: Timestamp;
    scopeId: bigint;
    updatedAt: Timestamp;
    knowledgeTopics: Array<string>;
    principles: Array<string>;
}
export type OrganizationFrameworkId = bigint;
export interface OrganizationPrefill {
    orgType: OrgType;
    mission?: string;
    name?: string;
    voting?: string;
    membership?: string;
    governance?: string;
}
export interface ParticipationConversion {
    starts: bigint;
    completions: bigint;
    completionRatePercent: number;
    startRatePercent: number;
    impressions: bigint;
}
export interface ParticipationTrendPoint {
    day: string;
    starts: bigint;
    completions: bigint;
    impressions: bigint;
    comments: bigint;
}
export type PeopleActionResult = {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export type PeopleListResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: Array<PersonRecord>;
};
export interface PeopleSuggestion {
    id: PeopleSuggestionId;
    context: string;
    existingPersonId?: PersonId;
    name: string;
    createdAt: Timestamp;
    surface: SuggestionSurface;
    conversationId?: bigint;
    reason: string;
}
export type PeopleSuggestionId = bigint;
export type PeopleSuggestionListResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: Array<PeopleSuggestion>;
};
export interface PermissionContract {
    requiresConfirmation: boolean;
    scope: string;
    permissionKey: string;
}
export type PersonId = bigint;
export interface PersonInput {
    status?: PersonStatus;
    linkedObjectives: Array<string>;
    context: string;
    name: string;
    notes: string;
}
export interface PersonRecord {
    id: PersonId;
    status: PersonStatus;
    linkedObjectives: Array<string>;
    context: string;
    name: string;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    notes: string;
    linkedInvitation?: InvitationRef;
    linkedPrincipal?: Principal;
}
export type PersonResult = {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: PersonRecord;
};
export interface PersonUsageSummary {
    requestLimit: bigint;
    person: Principal;
    tokenBudget: bigint;
    tokens: bigint;
    requests: bigint;
    estimatedSpendMicros: bigint;
}
export interface PersonalContext {
    principal: Principal;
    activeNation?: NationId;
    profile: PersonalProfile;
}
export type PersonalContextResult = {
    __kind__: "registrationRequired";
    registrationRequired: {
        reason: string;
    };
} | {
    __kind__: "anonymous";
    anonymous: null;
} | {
    __kind__: "ready";
    ready: PersonalContext;
};
export interface PersonalProfile {
    principal: Principal;
    createdAt: Timestamp;
}
export interface PersonalRecordExport {
    member: Principal;
    censusEntries: Array<CensusEntry>;
    nation: NationId;
    exportedAt: Timestamp;
    admission?: MemberAdmission;
    recordedVotes: Array<RecordedVote>;
    departures: Array<MemberDeparture>;
}
export interface PersonalTask {
    id: PersonalTaskId;
    completedAt?: Timestamp;
    title: string;
    owner: Principal;
    done: boolean;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    clientRequestId: string;
    notes: string;
    dueAt?: Timestamp;
}
export type PersonalTaskId = bigint;
export interface PersonalTaskInput {
    title: string;
    notes: string;
    dueAt?: Timestamp;
}
export interface PersonalTaskUpdate {
    title?: string;
    notes?: string;
    clearDueAt: boolean;
    dueAt?: Timestamp;
}
export interface PipelineInteraction {
    id: bigint;
    pipelineItemId: PipelineItemId;
    body: string;
    kind: PipelineInteractionKind;
    author: Principal;
    timestamp: Timestamp;
}
export interface PipelineItem {
    id: PipelineItemId;
    title: string;
    community: CommunityId;
    stage: PipelineStage;
    timestamp: Timestamp;
    submissionId: SubmissionId;
    proposalId?: ProposalId;
}
export type PipelineItemId = bigint;
export interface PlanRatification {
    ratifiedAt: Timestamp;
    authority: Principal;
}
export interface PrivacySettings {
    calendarVisible: boolean;
    nation: NationId;
    timestamp: Timestamp;
    documentsVisible: boolean;
    proposalsVisible: boolean;
    treasuryVisible: boolean;
    discussionsVisible: boolean;
}
export type PrivacyUpdateResult = {
    __kind__: "ok";
    ok: KnowledgePrivacy;
} | {
    __kind__: "err";
    err: PrivacyUpdateError;
};
export type ProductivityError = {
    __kind__: "notAllowed";
    notAllowed: string;
} | {
    __kind__: "invalidInput";
    invalidInput: string;
} | {
    __kind__: "anonymous";
    anonymous: null;
} | {
    __kind__: "notFound";
    notFound: null;
};
export interface ProfileFact {
    id: ProfileFactId;
    status: ProfileFactStatus;
    consent: boolean;
    value: string;
    source: ProfileFactSource;
    owner: Principal;
    kind: ProfileFactKind;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
export type ProfileFactId = bigint;
export type ProfileFactStatus = {
    __kind__: "active";
    active: null;
} | {
    __kind__: "replaced";
    replaced: {
        replacedAt: Timestamp;
        replacedBy?: bigint;
    };
};
export interface Project {
    id: ProjectId;
    title: string;
    members: Array<Principal>;
    nation: NationId;
    contextNote: string;
    owner: Principal;
    description: string;
    timestamp: Timestamp;
}
export interface ProjectHistory {
    id: ProjectHistoryId;
    completedAt: Timestamp;
    title: string;
    participants: Array<Principal>;
    nation: NationId;
    summary: string;
    timestamp: Timestamp;
    project: ProjectId;
}
export type ProjectHistoryId = bigint;
export type ProjectId = bigint;
export interface ProjectView {
    tasks: Array<Task>;
    project: Project;
}
export type ProposalId = bigint;
export interface ProposalTally {
    against: bigint;
    abstain: bigint;
    inFavor: bigint;
}
export interface ProposalView {
    id: ProposalId;
    status: ProposalStatus;
    tally: ProposalTally;
    title: string;
    closeTimestamp?: Timestamp;
    description: string;
    category: ProposalCategory;
    proposer: Principal;
    openTimestamp: Timestamp;
}
export interface ProposedAction {
    result: ActionExecutionResult;
    confirmationState: ActionConfirmationState;
    description: string;
    readOnly: boolean;
    arguments: Array<[string, string]>;
    capabilityKey: string;
}
export interface ProviderConfigView {
    model: string;
    credential: CredentialView;
    provider: ProviderId;
    activation: ProviderActivationState;
    statusLabel: string;
    lastTest?: ConnectionTestResult;
}
export interface PublicComment {
    id: CommentId;
    displayName?: string;
    body: string;
    participant?: Principal;
    moderationStatus: CommentModerationStatus;
    timestamp: Timestamp;
    sessionId: VisitorSessionId;
    reported: boolean;
}
export interface PublicFormLimitSettings {
    overallLimit: bigint;
    windowNanos: bigint;
    perSenderLimit: bigint;
}
export interface PublishedExpertise {
    id: PublishedExpertiseId;
    member?: Principal;
    nation: NationId;
    published: boolean;
    labelText: string;
    description: string;
    timestamp: Timestamp;
}
export type PublishedExpertiseId = bigint;
export interface QuietHours {
    timezoneOffsetMinutes: bigint;
    enabled: boolean;
    updatedAt?: Timestamp;
    endMinute: bigint;
    startMinute: bigint;
}
export interface QuietHoursInput {
    timezoneOffsetMinutes: bigint;
    enabled: boolean;
    endMinute: bigint;
    startMinute: bigint;
}
export interface RateLimitRefusal {
    scope: RateLimitScope;
    message: string;
    retryAfterNanos: bigint;
}
export type RatifyAmendmentResult = {
    __kind__: "ok";
    ok: ConstitutionVersionId;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export type RatifySuccessionPlanResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export interface ReadMarker {
    participant: Principal;
    timestamp: Timestamp;
    lastReadMessageId: MessageId;
}
export interface RealtimeContinuity {
    memoryEntries: Array<MemoryEntry>;
    recentTurns: Array<ConversationTurn>;
    summaries: Array<string>;
    conversationId?: bigint;
    memoryFacts: Array<ProfileFact>;
    rollingSummary?: string;
    visitContext?: VisitContext;
    historyAvailable: boolean;
}
export type RealtimeErrorClearResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface RealtimeExchange {
    model: string;
    userText: string;
    assistantText: string;
}
export type RealtimeExchangeResult = {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface RealtimeFailure {
    httpStatus: bigint;
    providerErrorCode: string;
    providerErrorMessage: string;
    summary: string;
}
export interface RealtimeImageSupport {
    model: string;
    imageInput: boolean;
}
export type RealtimeProviderAssignmentResult = {
    __kind__: "invalid";
    invalid: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        assignment: SurfaceAssignment;
        message: string;
    };
};
export interface RealtimeProviderResolution {
    activated: boolean;
    usable: boolean;
    assignedProvider: ProviderId;
    resolvedProvider: ProviderId;
    credentialStored: boolean;
    reason?: string;
}
export type RealtimeSessionConsentResult = {
    __kind__: "granted";
    granted: RealtimeSessionGrant;
} | {
    __kind__: "failed";
    failed: RealtimeFailure;
} | {
    __kind__: "refused";
    refused: {
        message: string;
        reason: RealtimeSessionRefusal;
    };
};
export interface RealtimeSessionGrant {
    model: string;
    expiresAt: Timestamp;
    provider: ProviderId;
    voice: string;
    pushToTalkTuning: RealtimeVoiceTuning;
    remainingSpendMicros: bigint;
    callsUrl: string;
    handsFreeTuning: RealtimeVoiceTuning;
    remainingSessions: bigint;
    sessionId: string;
    remainingMinutes: bigint;
    startsInPushToTalk: boolean;
    clientSecret: string;
}
export type RealtimeSessionResult = {
    __kind__: "granted";
    granted: RealtimeSessionGrant;
} | {
    __kind__: "failed";
    failed: RealtimeFailure;
} | {
    __kind__: "refused";
    refused: {
        message: string;
        reason: RealtimeVoiceRefusal;
    };
};
export interface RealtimeToolResult {
    openApp?: AppOpenDirective;
    ambience?: Ambience;
    name: string;
    proposedAction?: ProposedAction;
    resultText: string;
    executed: boolean;
    outcome?: ActionOutcome;
    refusal?: RealtimeToolRefusal;
    visual?: StructuredVisual;
}
export type RealtimeTurnDetection = {
    __kind__: "semanticVad";
    semanticVad: {
        eagerness: SemanticVadEagerness;
    };
} | {
    __kind__: "serverVad";
    serverVad: {
        prefixPaddingMs: bigint;
        threshold: number;
        silenceDurationMs: bigint;
    };
} | {
    __kind__: "disabled";
    disabled: null;
};
export interface RealtimeVoiceModelOption {
    model: string;
    labelText: string;
}
export type RealtimeVoiceResult = {
    __kind__: "granted";
    granted: RealtimeVoiceSession;
} | {
    __kind__: "refused";
    refused: {
        message: string;
        reason: RealtimeVoiceRefusal;
    };
};
export interface RealtimeVoiceSelection {
    model: string;
    voice: string;
}
export interface RealtimeVoiceSession {
    ephemeralToken: string;
    model: string;
    expiresAt: Timestamp;
    provider: ProviderId;
    voice: string;
    remainingSpendMicros: bigint;
    remainingSessions: bigint;
    sessionId: string;
    remainingMinutes: bigint;
}
export interface RealtimeVoiceStatus {
    sessionsRemaining: bigint;
    model: string;
    provider: ProviderId;
    providerLabel: string;
    voice: string;
    lastSessionState?: VoiceSessionState;
    spendRemainingMicros: bigint;
    state: RealtimeVoiceConnectionState;
    checkedAt: Timestamp;
    lastSessionId?: string;
    lastError?: string;
    minutesRemaining: bigint;
    statusLabel: string;
}
export interface RealtimeVoiceTuning {
    interruptResponse: boolean;
    noiseReduction?: RealtimeNoiseReduction;
    audioRoute: AudioRoute;
    turnDetection: RealtimeTurnDetection;
    pushToTalk: boolean;
    createResponse: boolean;
}
export interface Recommendation {
    title: string;
    kind: RecommendationKind;
    explanation: string;
    referenceId: bigint;
}
export interface Recommendation__1 {
    title: string;
    capabilityKey: string;
    reason: string;
}
export type RecordAuthorityTermEventResult = {
    __kind__: "ok";
    ok: AuthorityTermEventId;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export type RecordCensusResult = {
    __kind__: "ok";
    ok: CensusEntryId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type RecordImpressionResult = {
    __kind__: "ok";
    ok: ChallengeImpressionId;
} | {
    __kind__: "err";
    err: VisitorError;
};
export interface RecordedVote {
    id: RecordedVoteId;
    decision: DecisionKind;
    nation: NationId;
    voter: Principal;
    timestamp: Timestamp;
    confidential: boolean;
    choice: VoteChoice;
}
export type RecordedVoteId = bigint;
export interface RecoveryTrustee {
    trustee: Principal;
    trusteeDisplayLabel: string;
}
export interface RecurringObjective {
    id: ObjectiveId;
    status: DeliveryStatus;
    title: string;
    deliveredAt?: Timestamp;
    lastFiredAt?: Timestamp;
    owner: Principal;
    createdAt: Timestamp;
    emailOptIn: boolean;
    checkInPending: boolean;
    updatedAt: Timestamp;
    state: ObjectiveState;
    clientRequestId: string;
    details: string;
    nextCheckInAt: Timestamp;
    cadence: Cadence;
}
export interface RecurringObjectiveInput {
    title: string;
    emailOptIn: boolean;
    details: string;
    cadence: Cadence;
    firstCheckInAt: Timestamp;
}
export interface RecurringObjectiveUpdate {
    title?: string;
    emailOptIn?: boolean;
    details?: string;
    nextCheckInAt?: Timestamp;
    cadence?: Cadence;
}
export type ReferralCodeResult = {
    __kind__: "ok";
    ok: {
        code: string;
    };
} | {
    __kind__: "err";
    err: InvitationError;
};
export interface ReferralConversion {
    invitationId?: InvitationId;
    recipient: Principal;
    acceptedAt: Timestamp;
}
export interface ReferralConversions {
    count: bigint;
    acceptedRecipients: Array<ReferralConversion>;
}
export interface Reflection {
    id: ReflectionId;
    resolved: boolean;
    subject: Principal;
    kind: ReflectionKind;
    createdAt: Timestamp;
    text: string;
    resolvedAt?: Timestamp;
}
export type ReflectionId = bigint;
export type RegisterCallerResult = {
    __kind__: "ok";
    ok: {
        alreadyRegistered: boolean;
    };
} | {
    __kind__: "err";
    err: GovernanceError;
};
export interface Relationship {
    id: RelationshipId;
    memberA: Principal;
    memberB: Principal;
    nation: NationId;
    contextNote: string;
    kind: RelationshipKind;
    timestamp: Timestamp;
    confirmedByA: boolean;
    confirmedByB: boolean;
}
export type RelationshipId = bigint;
export type RelativeTimeResolution = {
    __kind__: "resolved";
    resolved: ResolvedTime;
} | {
    __kind__: "unrecognized";
    unrecognized: {
        expression: string;
        message: string;
    };
} | {
    __kind__: "ambiguous";
    ambiguous: {
        expression: string;
        prompt: string;
        candidates: Array<ResolvedTime>;
    };
};
export type RenameFolderResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: FileError;
};
export type ReportCommentResult = {
    __kind__: "ok";
    ok: CommentReportId;
} | {
    __kind__: "err";
    err: VisitorError;
};
export type RequestIntroductionResult = {
    __kind__: "ok";
    ok: IntroductionRequestId;
} | {
    __kind__: "err";
    err: DiscoveryError;
};
export interface ResearchCard {
    title: string;
    kind: ResearchCardKind;
    links: Array<ResearchCardLink>;
    summary: string;
    relevance?: KinRelevance;
    details: Array<ResearchCardDetail>;
    citations: Array<ResearchCitation>;
    cardId: string;
    image?: ResearchCardImage;
}
export interface ResearchCardDetail {
    value: string;
    detailLabel: string;
}
export interface ResearchCardImage {
    url: string;
    sourceUrl: string;
    attribution: string;
}
export interface ResearchCardLink {
    url: string;
    linkLabel: string;
}
export interface ResearchCardsVisual {
    title: string;
    topic: string;
    cards: Array<ResearchCard>;
}
export interface ResearchCitation {
    url: string;
    title: string;
    index: bigint;
}
export interface ResolvedTime {
    localDisplay: string;
    utcNanos: Timestamp;
    interpretation: string;
    timeZone: string;
}
export type RespondIntroductionResult = {
    __kind__: "ok";
    ok: IntroductionStatus;
} | {
    __kind__: "err";
    err: DiscoveryError;
};
export type RestoreEmergencySuspensionResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export type Result = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: string;
};
export type Result_1 = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: Error_;
};
export type Result__1 = {
    __kind__: "ok";
    ok: ScheduledItem;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_1 = {
    __kind__: "ok";
    ok: RecurringObjective;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_10 = {
    __kind__: "ok";
    ok: Array<PersonalTask>;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_11 = {
    __kind__: "ok";
    ok: Array<ObjectiveCheckIn>;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_12 = {
    __kind__: "ok";
    ok: Array<Note>;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_13 = {
    __kind__: "ok";
    ok: Array<DueNotice>;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_14 = {
    __kind__: "ok";
    ok: Array<ActivityEntry>;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_15 = {
    __kind__: "ok";
    ok: TimeZoneSetting | null;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_16 = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_17 = {
    __kind__: "ok";
    ok: ObjectiveCheckIn;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_18 = {
    __kind__: "ok";
    ok: DueNotice;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_2 = {
    __kind__: "ok";
    ok: PersonalTask;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_3 = {
    __kind__: "ok";
    ok: Note;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_4 = {
    __kind__: "ok";
    ok: TimeZoneUpdate;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_5 = {
    __kind__: "ok";
    ok: TimeZoneSetting;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_6 = {
    __kind__: "ok";
    ok: QuietHours;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_7 = {
    __kind__: "ok";
    ok: RelativeTimeResolution;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_8 = {
    __kind__: "ok";
    ok: Array<ScheduledItem>;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export type Result__1_9 = {
    __kind__: "ok";
    ok: Array<RecurringObjective>;
} | {
    __kind__: "err";
    err: ProductivityError;
};
export interface Result__2 {
    hasMore: boolean;
    rows: Array<Array<Cell>>;
}
export type ResumeConversationResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        recentTurns: Array<ConversationTurn>;
        conversation: SidekickConversation;
        summary?: ConversationSummary;
    };
};
export type ResumeLaunchResult = {
    __kind__: "ok";
    ok: LaunchStatus;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export interface RetentionConsent {
    transcriptRetention: boolean;
    updatedAt: Timestamp;
    memoryRetention: boolean;
    knowledgeExtraction: boolean;
    relationshipMemory: boolean;
}
export type RetentionConsentResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: RetentionConsent;
};
export interface RetentionDecision {
    extractKnowledge: boolean;
    transcriptRetention: boolean;
    buildSummary: boolean;
    saveTurns: boolean;
    learnProfile: boolean;
    memoryRetention: boolean;
    knowledgeExtraction: boolean;
    learnPeople: boolean;
    relationshipMemory: boolean;
}
export type RetentionDecisionResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: RetentionDecision;
};
export type ReturnConversationResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: null;
} | {
    __kind__: "recorded";
    recorded: bigint | null;
} | {
    __kind__: "notOwned";
    notOwned: null;
};
export interface ReturningVisitorActivity {
    returningSessions: bigint;
    distinctSessions: bigint;
    newSessions: bigint;
}
export type ReviewJoinRequestResult = {
    __kind__: "ok";
    ok: JoinRequestStatus;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export interface RoleAssignment {
    id: RoleAssignmentId;
    member: Principal;
    grantedBy: Principal;
    nation: NationId;
    role: GovernanceRoleId;
    timestamp: Timestamp;
}
export type RoleAssignmentId = bigint;
export interface RoleDelegation {
    id: RoleDelegationId;
    active: boolean;
    expiresAt: Timestamp;
    nation: NationId;
    capabilities: Array<GovernanceCapability>;
    role: GovernanceRoleId;
    delegate: Principal;
    delegator: Principal;
    timestamp: Timestamp;
}
export type RoleDelegationId = bigint;
export interface RolePermissionEntry {
    allowed: boolean;
    roleLabel: string;
    capability: string;
}
export type RollingSummaryResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        saved: boolean;
        summary?: ConversationSummary;
    };
};
export interface RuleChange {
    afterValue: string;
    beforeValue: string;
    fieldName: string;
}
export type SaveAffiliationResult = {
    __kind__: "ok";
    ok: MemberAffiliationId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveAmendmentProposalResult = {
    __kind__: "ok";
    ok: AmendmentProposalId;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export type SaveAmendmentResult = {
    __kind__: "ok";
    ok: AmendmentId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type SaveAppealResult = {
    __kind__: "ok";
    ok: AppealId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type SaveAttachmentResult = {
    __kind__: "ok";
    ok: FileAttachmentId;
} | {
    __kind__: "err";
    err: FileError;
};
export type SaveAuthorityPositionResult = {
    __kind__: "ok";
    ok: AuthorityPositionId;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export type SaveAvailabilityResult = {
    __kind__: "ok";
    ok: MemberAvailabilityId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveCollaborationProfileResult = {
    __kind__: "ok";
    ok: CollaborationProfileId;
} | {
    __kind__: "err";
    err: DiscoveryError;
};
export type SaveCollaborationRequestResult = {
    __kind__: "ok";
    ok: CollaborationRequestId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveCommunityProfileResult = {
    __kind__: "ok";
    ok: CommunityId;
} | {
    __kind__: "err";
    err: DiscoveryError;
};
export type SaveConstitutionResult = {
    __kind__: "ok";
    ok: ConstitutionId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type SaveConversationResult = {
    __kind__: "ok";
    ok: ConversationId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveCorrectionResult = {
    __kind__: "ok";
    ok: ExpertiseCorrectionId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveDiscussionPostResult = {
    __kind__: "ok";
    ok: DiscussionPostId;
} | {
    __kind__: "err";
    err: SovereignError;
};
export type SaveDissolutionResult = {
    __kind__: "ok";
    ok: DissolutionId;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export type SaveEmergencySuspensionResult = {
    __kind__: "ok";
    ok: EmergencySuspensionId;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export type SaveExecutionRequestResult = {
    __kind__: "ok";
    ok: ExecutionRequestId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type SaveExpertiseResult = {
    __kind__: "ok";
    ok: ExpertiseEntryId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveFileResult = {
    __kind__: "ok";
    ok: NationFileId;
} | {
    __kind__: "err";
    err: FileError;
};
export type SaveFolderResult = {
    __kind__: "ok";
    ok: NationFolderId;
} | {
    __kind__: "err";
    err: FileError;
};
export type SaveGovernanceProposalResult = {
    __kind__: "ok";
    ok: GovernanceProposalId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type SaveMemberDepartureResult = {
    __kind__: "ok";
    ok: MemberDepartureId;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export type SaveMembershipVotingResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: SovereignError;
};
export type SaveNationProposalResult = {
    __kind__: "ok";
    ok: NationProposalId;
} | {
    __kind__: "err";
    err: SovereignError;
};
export type SaveNationThemeResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: SovereignError;
};
export type SavePrivacySettingsResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: SovereignError;
};
export type SaveProjectHistoryResult = {
    __kind__: "ok";
    ok: ProjectHistoryId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveProjectResult = {
    __kind__: "ok";
    ok: ProjectId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SavePublishedExpertiseResult = {
    __kind__: "ok";
    ok: PublishedExpertiseId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveRelationshipResult = {
    __kind__: "ok";
    ok: RelationshipId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveRoleAssignmentResult = {
    __kind__: "ok";
    ok: RoleAssignmentId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type SaveRoleDelegationResult = {
    __kind__: "ok";
    ok: RoleDelegationId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type SaveRoleResult = {
    __kind__: "ok";
    ok: GovernanceRoleId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type SaveShareResult = {
    __kind__: "ok";
    ok: ShareRecordId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveSuccessionPlanResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: LifecycleError;
};
export type SaveTaskResult = {
    __kind__: "ok";
    ok: TaskId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SaveVisualFileResult = {
    __kind__: "ok";
    ok: NationFileId;
} | {
    __kind__: "err";
    err: FileError;
};
export type SaveVisualResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        fileId: bigint;
        message: string;
        folderId?: bigint;
    };
};
export type SavedVocabularyId = bigint;
export interface SavedVocabularyInput {
    term: string;
    entryId?: LanguageEntryId;
    language: string;
    translation: string;
}
export interface SavedVocabularyItem {
    id: SavedVocabularyId;
    term: string;
    entryId?: LanguageEntryId;
    language: string;
    translation: string;
    savedAt: Timestamp;
}
export interface ScheduledItem {
    id: ScheduledItemId;
    status: DeliveryStatus;
    title: string;
    deliveredAt?: Timestamp;
    owner: Principal;
    kind: ScheduledKind;
    createdAt: Timestamp;
    emailOptIn: boolean;
    endAt?: Timestamp;
    firedAt?: Timestamp;
    updatedAt: Timestamp;
    clientRequestId: string;
    fireAt: Timestamp;
    details: string;
    snoozeCount: bigint;
    timeZone: string;
}
export type ScheduledItemId = bigint;
export interface ScheduledItemInput {
    title: string;
    kind: ScheduledKind;
    emailOptIn: boolean;
    endAt?: Timestamp;
    fireAt: Timestamp;
    details: string;
    timeZone?: string;
}
export interface ScheduledItemUpdate {
    title?: string;
    emailOptIn?: boolean;
    endAt?: Timestamp;
    details?: string;
}
export interface SelectedApp {
    status: WorkspaceAppStatus;
    oneLineDescription: string;
    displayName: string;
    appKey: string;
    iconKey: string;
}
export type SendInvitationResult = {
    __kind__: "ok";
    ok: {
        invitation: Invitation;
        delivery: DeliveryOutcome;
    };
} | {
    __kind__: "err";
    err: InvitationError;
};
export type SendMessageResult = {
    __kind__: "ok";
    ok: MessageId;
} | {
    __kind__: "err";
    err: CollectiveError;
};
export type SetNetworkOptInResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: SovereignError;
};
export type ShareRecipientKind = {
    __kind__: "member";
    member: Principal;
} | {
    __kind__: "nation";
    nation: NationId;
} | {
    __kind__: "team";
    team: ProjectId;
};
export interface ShareRecord {
    id: ShareRecordId;
    revoked: boolean;
    grantedBy: Principal;
    nation: NationId;
    resourceId: bigint;
    recipient: ShareRecipientKind;
    resourceKind: ShareResourceKind;
    timestamp: Timestamp;
    outcome: PermissionCheckOutcome;
    reason: string;
}
export type ShareRecordId = bigint;
export interface SharedWithMeItem {
    grantedBy: Principal;
    nation: NationId;
    resourceId: bigint;
    shareId: ShareRecordId;
    resourceKind: ShareResourceKind;
    timestamp: Timestamp;
    reason: string;
}
export interface SidekickConnectionStatus {
    model: string;
    tokensRemaining: bigint;
    provider: string;
    generatedAt: Timestamp;
    tokensUsed: bigint;
    lastFallbackReason: FallbackReason;
    requestsUsed: bigint;
    state: SidekickConnectionState;
    lastAnswerSource: AnswerSource;
    sessionId: string;
    lastError: string;
    requestsRemaining: bigint;
    statusLabel: string;
}
export interface SidekickConversation {
    id: SidekickConversationId;
    title: string;
    owner: Principal;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}
export type SidekickConversationId = bigint;
export type SidekickResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "needsConfirmation";
    needsConfirmation: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export type SidekickTurnId = bigint;
export interface SovKnowledgeSection {
    title: string;
    body: string;
    sectionId: string;
}
export type SrcBalance = bigint;
export type SrcReference = {
    __kind__: "assignment";
    assignment: AssignmentId;
} | {
    __kind__: "none";
    none: null;
} | {
    __kind__: "contribution";
    contribution: ContributionId;
};
export interface SrcTransaction {
    id: SrcTransactionId;
    member: Principal;
    reference: SrcReference;
    timestamp: Timestamp;
    txType: SrcTransactionType;
    amount: bigint;
}
export type SrcTransactionId = bigint;
export interface StakePreset {
    termLabel: string;
    termSeconds: bigint;
    maturityRateBps: bigint;
}
export type StakingId = bigint;
export interface StakingRecord {
    id: StakingId;
    member: Principal;
    status: StakingStatus;
    unlockTime: Timestamp;
    lockTermSeconds: bigint;
    lockStart: Timestamp;
    maturityRateBps: bigint;
    lockedAmount: bigint;
}
export interface StakingView {
    id: StakingId;
    member: Principal;
    status: StakingStatus;
    unlockTime: Timestamp;
    accruedMaturity: bigint;
    votingPower: bigint;
    lockTermSeconds: bigint;
    effectiveStatus: StakingStatus;
    lockStart: Timestamp;
    maturityRateBps: bigint;
    lockedAmount: bigint;
}
export type StartChallengeResult = {
    __kind__: "ok";
    ok: ChallengeStartId;
} | {
    __kind__: "err";
    err: VisitorError;
};
export interface StructuredVisual {
    provenance?: VisualProvenance;
    visualId: string;
    content: VisualContent;
    updatedAt: Timestamp;
    revision: bigint;
}
export type SubmissionId = bigint;
export type SubmitChallengeResponseResult = {
    __kind__: "ok";
    ok: ChallengeResponseId;
} | {
    __kind__: "err";
    err: VisitorError;
};
export type SubmitCommentResult = {
    __kind__: "ok";
    ok: CommentId;
} | {
    __kind__: "err";
    err: VisitorError;
};
export type SubmitDiscoveryResult = {
    __kind__: "ok";
    ok: {
        id: SubmissionId;
        classification: SubmissionClassification;
    };
} | {
    __kind__: "err";
    err: DiscoveryError;
};
export type SubmitJoinRequestResult = {
    __kind__: "ok";
    ok: JoinRequestId;
} | {
    __kind__: "err";
    err: GovernanceError;
};
export type SubmitLeadResult = {
    __kind__: "ok";
    ok: LeadId;
} | {
    __kind__: "err";
    err: LeadError;
};
export interface SuccessionRecoveryPlan {
    recoveryApprovalThreshold: bigint;
    recoveryTrustees: Array<RecoveryTrustee>;
    nation: NationId;
    ratified: boolean;
    membershipCouncil: Array<CouncilMember>;
    designatedSuccessors: Array<DesignatedSuccessor>;
    timestamp: Timestamp;
    ratifications: Array<PlanRatification>;
    identityRecoveryProcedure: string;
    alternateAuthorities: Array<AlternateAuthority>;
}
export interface SuggestedDefaults {
    theme: NationTheme;
    templateKey: string;
    selectedApps: Array<SelectedApp>;
    membershipVoting: MembershipVotingConfig;
    rules: GovernanceRuleSet;
    governanceModelKey: string;
}
export interface SurfaceAssignment {
    model: string;
    provider: ProviderId;
    surface: IntelligenceSurface;
}
export interface SystemAwarenessReport {
    capabilities: Array<AwareCapability>;
    generatedAt: Timestamp;
}
export interface TableVisual {
    title: string;
    rows: Array<Array<string>>;
    headers: Array<string>;
}
export interface Task {
    id: TaskId;
    status: TaskStatus;
    assignee: Principal;
    title: string;
    nation: NationId;
    dueDate: Timestamp;
    timestamp: Timestamp;
    project: ProjectId;
}
export type TaskId = bigint;
export interface TimeZoneSetting {
    ianaName: string;
    manualOverride: boolean;
    updatedAt: Timestamp;
}
export interface TimeZoneUpdate {
    setting: TimeZoneSetting;
    applied: boolean;
}
export type Timestamp = bigint;
export interface TokenAllocation {
    releaseConditions: string;
    treasuryOversight: string;
    tokenAmount: bigint;
    vestingSchedule: string;
    category: AllocationCategory;
    lockupPeriod: string;
    percentage: number;
}
export interface TokenomicsConfig {
    allocations: Array<TokenAllocation>;
    maxSupply: bigint;
}
export interface Transcript {
    id: TranscriptId;
    nation: bigint;
    messages: Array<TranscriptMessage>;
    owner: Principal;
    createdAt: Timestamp;
    surface: TranscriptSurface;
    updatedAt: Timestamp;
    sessionId: string;
}
export type TranscriptAppendResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        messageId: TranscriptMessageId;
        transcriptId: TranscriptId;
    };
};
export type TranscriptId = bigint;
export interface TranscriptMessage {
    id: TranscriptMessageId;
    text: string;
    timestamp: Timestamp;
    speaker: SidekickSpeaker;
}
export type TranscriptMessageId = bigint;
export interface TranscriptSearchHit {
    matches: Array<TranscriptMessage>;
    transcript: TranscriptSummary;
}
export type TranscriptSearchResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        hits: Array<TranscriptSearchHit>;
    };
};
export interface TranscriptSummary {
    id: TranscriptId;
    nation: bigint;
    createdAt: Timestamp;
    surface: TranscriptSurface;
    updatedAt: Timestamp;
    messageCount: bigint;
    sessionId: string;
}
export interface TransformationInput {
    context: Uint8Array;
    response: HttpRequestResult;
}
export interface TransformationOutput {
    status: bigint;
    body: Uint8Array;
    headers: Array<HttpHeader>;
}
export interface TreasurySummary {
    fundingReceived: bigint;
    aiApiSpend: bigint;
    runwayMonths?: bigint;
    currentBalance: bigint;
    totalIncome: bigint;
    institutionalResearchContracts: bigint;
    infrastructureAndStorageCost: bigint;
    grantsAndDonations: bigint;
    serviceRevenue: bigint;
    approvedResearchBounties: bigint;
    totalExpense: bigint;
    otherOperatingCost: bigint;
    monthlyOperatingCost: bigint;
}
export interface TreasuryTransaction {
    id: TreasuryTransactionId;
    direction: TreasuryDirection;
    description: string;
    recordedBy: Principal;
    timestamp: Timestamp;
    category: TreasuryCategory;
    amount: bigint;
}
export type TreasuryTransactionId = bigint;
export interface UndripArticle {
    title: string;
    fullText: string;
    themes: Array<UndripTheme>;
    articleNumber: UndripArticleNumber;
}
export type UndripArticleNumber = bigint;
export interface UndripAuthorizationRecord {
    id: UndripAuthorizationStageId;
    stages: Array<UndripAuthorizationStageRecord>;
    initiativeTitle: string;
    owner: Principal;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    activation: LegislativeInitiativeActivation;
}
export type UndripAuthorizationStageId = bigint;
export interface UndripAuthorizationStageRecord {
    note?: string;
    recordedAt?: Timestamp;
    recordedBy?: Principal;
    stage: UndripAuthorizationStage;
    state: UndripAuthorizationStageState;
}
export interface UndripConversationalContext {
    active: boolean;
    articles: Array<UndripArticle>;
}
export interface UndripFramework {
    status: UndripFrameworkStatus;
    owner: Principal;
    authorizations: Array<UndripAuthorizationRecord>;
    articles: Array<UndripArticle>;
    updatedAt: Timestamp;
    loadedAt?: Timestamp;
}
export type UndripFrameworkResult = {
    __kind__: "invalid";
    invalid: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export type UpdateLeadResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: LeadError;
};
export interface UsageAllowance {
    requestLimit: bigint;
    tokensRemaining: bigint;
    resetsAt: Timestamp;
    window: UsageWindowKind;
    tokensUsed: bigint;
    tokenBudget: bigint;
    windowStart: Timestamp;
    requestsUsed: bigint;
    globalCapReached: boolean;
    requestsRemaining: bigint;
    estimatedSpendMicros: bigint;
}
export type UsageLimitsResult = {
    __kind__: "ok";
    ok: UsageOverview;
} | {
    __kind__: "err";
    err: {
        __kind__: "notAuthorized";
        notAuthorized: null;
    } | {
        __kind__: "invalidWindow";
        invalidWindow: string;
    };
};
export interface UsageLimitsUpdate {
    window: UsageWindowKind;
    settings: InferenceQuotaSettings;
}
export interface UsageOverview {
    globalCapMicros: bigint;
    globalSpentMicros: bigint;
    people: Array<PersonUsageSummary>;
    window: UsageWindowKind;
    windowStart: Timestamp;
    globalCapReached: boolean;
    settings: InferenceQuotaSettings;
    windowEnd: Timestamp;
    globalTokens: bigint;
    globalRequests: bigint;
}
export type UsageWindowKind = {
    __kind__: "hours";
    hours: bigint;
} | {
    __kind__: "monthly";
    monthly: null;
} | {
    __kind__: "daily";
    daily: null;
};
export type Value = {
    __kind__: "int";
    int: bigint;
} | {
    __kind__: "nat";
    nat: bigint;
} | {
    __kind__: "float";
    float: number;
} | {
    __kind__: "bool";
    bool: boolean;
} | {
    __kind__: "null";
    null: null;
} | {
    __kind__: "text";
    text: string;
};
export interface VisitContext {
    recentExchanges: string;
    visitSummary: string;
}
export interface VisitorAnalytics {
    completionRatePercent: number;
    returningVisitors: ReturningVisitorActivity;
    recentComments: Array<PublicComment>;
    weeklyTrend: Array<ParticipationTrendPoint>;
    answerDistribution: AnswerDistribution;
    totals: EngagementTotals;
    conversion: ParticipationConversion;
}
export interface VisitorCapabilityBoundary {
    owner: Principal;
    allowedKeys: Array<string>;
    enforced: boolean;
    updatedAt: Timestamp;
}
export interface VisitorCapabilityDecision {
    allowed: boolean;
    reason: string;
}
export interface VisitorConversationGrant {
    expiresAt: bigint;
    session: RealtimeSessionGrant;
    visitorSessionId: string;
}
export type VisitorConversationResult = {
    __kind__: "granted";
    granted: VisitorConversationGrant;
} | {
    __kind__: "unavailable";
    unavailable: {
        message: string;
        reason: VisitorUnavailableReason;
    };
};
export interface VisitorConversationSettings {
    sessionLifetimeSeconds: bigint;
    maxSessionsPerDay: bigint;
    enabled: boolean;
    maxConcurrentSessions: bigint;
}
export interface VisitorConversationStatus {
    sessionsToday: bigint;
    available: boolean;
    settings: VisitorConversationSettings;
    activeSessions: bigint;
    reason?: VisitorUnavailableReason;
}
export interface VisitorProfile {
    id: VisitorProfileId;
    consent: VisitorConsentState;
    suggestedFacts: Array<[string, string]>;
    displayName?: string;
    owner: Principal;
    confirmedFacts: Array<[string, string]>;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    transitionId: VisitorTransitionId;
    sessionId: ExhibitionSessionId;
}
export type VisitorProfileId = bigint;
export type VisitorSessionId = string;
export interface VisitorTransition {
    id: VisitorTransitionId;
    startedAt: Timestamp;
    endedAt?: Timestamp;
    sessionId: ExhibitionSessionId;
    sequence: bigint;
}
export type VisitorTransitionId = bigint;
export interface VisualComponentContract {
    payloadFields: Array<string>;
    componentKind: string;
    allowedActions: Array<ComponentAction>;
}
export type VisualContent = {
    __kind__: "map";
    map: MapVisual;
} | {
    __kind__: "table";
    table: TableVisual;
} | {
    __kind__: "form";
    form: FormVisual;
} | {
    __kind__: "chart";
    chart: ChartVisual;
} | {
    __kind__: "diagram";
    diagram: DiagramVisual;
} | {
    __kind__: "document";
    document: DocumentVisual;
} | {
    __kind__: "researchCards";
    researchCards: ResearchCardsVisual;
} | {
    __kind__: "image";
    image: ImageVisual;
};
export interface VisualDescriptor {
    title: string;
    kind: VisualKind;
    dataJson: string;
}
export interface VoiceMetering {
    voiceMinutes: bigint;
    voiceSessions: bigint;
}
export type VoiceSessionReportResult = {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "notFound";
    notFound: {
        message: string;
    };
} | {
    __kind__: "success";
    success: {
        message: string;
    };
};
export interface VoiceSessionStatus {
    terminationReason?: VoiceTerminationReason;
    mustTerminate: boolean;
    state: VoiceSessionState;
    sessionId: string;
}
export type VoiceTurnPersistResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "persisted";
    persisted: {
        messageId: TranscriptMessageId;
        transcriptId: TranscriptId;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "duplicate";
    duplicate: {
        messageId: TranscriptMessageId;
        transcriptId: TranscriptId;
    };
};
export interface VoteDelegation {
    active: boolean;
    delegate: Principal;
    delegator: Principal;
    timestamp: Timestamp;
}
export interface VotingEligibility {
    eligible: boolean;
    restriction?: EligibilityRestriction;
    eligibleFrom?: Timestamp;
}
export interface WaitlistEntry {
    id: WaitlistEntryId;
    name: string;
    email: string;
    interestArea?: WaitlistInterestArea;
    timestamp: Timestamp;
    organization?: string;
}
export type WaitlistEntryId = bigint;
export type WaitlistError = {
    __kind__: "invalidEmail";
    invalidEmail: null;
} | {
    __kind__: "missingEmail";
    missingEmail: null;
} | {
    __kind__: "missingName";
    missingName: null;
} | {
    __kind__: "rateLimited";
    rateLimited: RateLimitRefusal;
};
export type WaitlistSubmitResult = {
    __kind__: "ok";
    ok: WaitlistEntryId;
} | {
    __kind__: "err";
    err: WaitlistError;
};
export interface WeeklyChallenge {
    weekKey: string;
    question: string;
    updatedAt: Timestamp;
    options: Array<ChallengeOption>;
}
export interface WindowEdit {
    value: string;
    fieldKey: string;
}
export interface WindowField {
    value: string;
    labelText: string;
    fieldKey: string;
    dirty: boolean;
}
export type WindowSyncResult = {
    __kind__: "failure";
    failure: {
        message: string;
    };
} | {
    __kind__: "needsClarification";
    needsClarification: {
        message: string;
    };
} | {
    __kind__: "permissionDenied";
    permissionDenied: {
        message: string;
    };
} | {
    __kind__: "success";
    success: LivingWindow;
};
export interface WorkflowPlan {
    id: WorkflowPlanId;
    title: string;
    requiresConfirmation: boolean;
    steps: Array<WorkflowStep>;
    timestamp: Timestamp;
    caller: Principal;
}
export type WorkflowPlanId = bigint;
export interface WorkflowState {
    id: WorkflowStateId;
    status: WorkflowStatus;
    workflowKey: string;
    owner: Principal;
    kind: WorkflowKind;
    fields: Array<[string, string]>;
    updatedAt: Timestamp;
    currentStep: bigint;
    currentStepKey: string;
    lifecycle: WorkflowLifecycle;
    stepCount: bigint;
    capabilityKey: string;
}
export type WorkflowStateId = bigint;
export interface WorkflowStep {
    status: WorkflowStepStatus;
    stepIndex: bigint;
    arguments: Array<[string, string]>;
    capabilityKey: string;
}
export interface Workspace {
    id: WorkspaceId;
    nation: NationId;
    name: string;
    description: string;
    timestamp: Timestamp;
}
export interface WorkspaceApp {
    id: WorkspaceAppId;
    status: WorkspaceAppStatus;
    oneLineDescription: string;
    displayName: string;
    order: bigint;
    appKey: string;
    workspace: WorkspaceId;
    iconKey: string;
}
export type WorkspaceAppId = bigint;
export interface WorkspaceCollaborator {
    grants: Array<WorkspacePermission>;
    collaborator: Principal;
    invitationId: InvitationId;
    activeShareIds: Array<ShareRecordId>;
    workspace: NationId;
    acceptedAt: Timestamp;
}
export type WorkspaceId = bigint;
export interface WorkspacePermission {
    resourceId: bigint;
    resourceKind: ShareResourceKind;
}
export enum AbstentionHandling {
    excludedFromDenominator = "excludedFromDenominator",
    countTowardQuorum = "countTowardQuorum"
}
export enum ActionConfirmationState {
    awaitingConfirmation = "awaitingConfirmation",
    confirmed = "confirmed",
    declined = "declined",
    notRequired = "notRequired"
}
export enum ActionKind {
    aiSuggestedAction = "aiSuggestedAction",
    crossNationApproval = "crossNationApproval",
    permissionCheck = "permissionCheck",
    share = "share",
    roleChange = "roleChange"
}
export enum ActivityAction {
    fired = "fired",
    created = "created",
    deleted = "deleted",
    emailed = "emailed",
    cancelled = "cancelled",
    edited = "edited",
    rescheduled = "rescheduled",
    completed = "completed",
    checkedIn = "checkedIn",
    delivered = "delivered",
    snoozed = "snoozed",
    dismissed = "dismissed"
}
export enum ActivityKind {
    publicIdea = "publicIdea",
    partnership = "partnership",
    communityMilestone = "communityMilestone",
    proposal = "proposal"
}
export enum AllocationCategory {
    adminDeveloperAllocation = "adminDeveloperAllocation",
    researchParticipationRewards = "researchParticipationRewards",
    stakingNeuronParticipation = "stakingNeuronParticipation",
    communityAirdrop = "communityAirdrop",
    daoTreasuryEcosystemReserve = "daoTreasuryEcosystemReserve",
    governanceParticipationRewards = "governanceParticipationRewards"
}
export enum AmbienceScene {
    shoreline = "shoreline",
    cedar = "cedar",
    aurora = "aurora",
    riverbank = "riverbank",
    meadow = "meadow"
}
export enum AmendmentProposalStatus {
    ratified = "ratified",
    voting = "voting",
    rejected = "rejected",
    discussion = "discussion",
    withdrawn = "withdrawn"
}
export enum AnswerSource {
    deterministicFallback = "deterministicFallback",
    inference = "inference"
}
export enum AnswerSource__1 {
    blockedByShutdown = "blockedByShutdown",
    deterministicFallback = "deterministicFallback",
    blockedByQuota = "blockedByQuota",
    activeModel = "activeModel"
}
export enum AppOpenMode {
    edit = "edit",
    view = "view"
}
export enum AppTarget {
    files = "files",
    census = "census",
    members = "members",
    projects = "projects",
    launcher = "launcher",
    undrip = "undrip",
    calendar = "calendar",
    foundingCouncil = "foundingCouncil",
    constitution = "constitution",
    camera = "camera",
    governance = "governance",
    treasury = "treasury"
}
export enum AppealKind {
    governanceDecision = "governanceDecision",
    inactivity = "inactivity",
    membershipRejection = "membershipRejection"
}
export enum AppealStatus {
    submitted = "submitted",
    underReview = "underReview",
    denied = "denied",
    upheld = "upheld",
    withdrawn = "withdrawn"
}
export enum AssignmentPriority {
    low = "low",
    high = "high",
    urgent = "urgent",
    medium = "medium"
}
export enum AssignmentStatus {
    completed = "completed",
    queued = "queued",
    inProgress = "inProgress",
    queuedAwaitingFunding = "queuedAwaitingFunding"
}
export enum AudioRoute {
    bluetooth = "bluetooth",
    builtIn = "builtIn",
    wired = "wired",
    unknown = "unknown"
}
export enum AuthorityPositionStatus {
    vacant = "vacant",
    filled = "filled",
    suspended = "suspended",
    retired = "retired"
}
export enum AuthorityTermEventKind {
    appointment = "appointment",
    resignation = "resignation",
    replacement = "replacement",
    acceptance = "acceptance",
    retirement = "retirement",
    removal = "removal"
}
export enum Cadence {
    monthly = "monthly",
    daily = "daily",
    weekly = "weekly"
}
export enum CapabilityAvailability {
    preview = "preview",
    available = "available",
    unavailable = "unavailable"
}
export enum CapabilityOutcome {
    duplicateSuppressed = "duplicateSuppressed",
    needsClarification = "needsClarification",
    permissionDenied = "permissionDenied",
    needsConfirmation = "needsConfirmation",
    failed = "failed",
    succeeded = "succeeded"
}
export enum CapabilityState {
    pending = "pending",
    working = "working"
}
export enum CapabilityStatus {
    simulated = "simulated",
    deterministicFallback = "deterministicFallback",
    real = "real",
    modelAssisted = "modelAssisted"
}
export enum CapabilityToolKind {
    openApp = "openApp",
    readOnly = "readOnly",
    consequential = "consequential",
    draft = "draft",
    visual = "visual"
}
export enum CaptureKind {
    document = "document",
    photo = "photo",
    fieldObservation = "fieldObservation"
}
export enum CensusEventKind {
    delegation = "delegation",
    executionOutcome = "executionOutcome",
    vote = "vote",
    permissionChange = "permissionChange",
    membershipApproval = "membershipApproval",
    proposal = "proposal",
    dispute = "dispute",
    activity = "activity"
}
export enum ChartType {
    bar = "bar",
    pie = "pie",
    area = "area",
    line = "line",
    scatter = "scatter"
}
export enum CollaborationRequestStatus {
    pending = "pending",
    approved = "approved",
    declined = "declined"
}
export enum CollaboratorMatchSource {
    livingProfileFact = "livingProfileFact",
    collaborationProfile = "collaborationProfile"
}
export enum CommentModerationStatus {
    hidden = "hidden",
    visible = "visible",
    removed = "removed"
}
export enum CommunityVisibility {
    privateVisible = "privateVisible",
    publicVisible = "publicVisible"
}
export enum CompanionState {
    idle = "idle",
    speaking = "speaking",
    thinking = "thinking",
    resting = "resting",
    exploring = "exploring",
    listening = "listening",
    reacting = "reacting"
}
export enum ComponentAction {
    resume = "resume",
    minimize = "minimize",
    save = "save",
    dismiss = "dismiss",
    expand = "expand"
}
export enum ConnectionStatus {
    revoked = "revoked",
    pending = "pending",
    connected = "connected"
}
export enum ContributionStatus {
    pending = "pending",
    approved = "approved",
    rejected = "rejected"
}
export enum ContributionType {
    acceptedChallengeOrCorrection = "acceptedChallengeOrCorrection",
    expertPeerReview = "expertPeerReview",
    courtTreatyResearch = "courtTreatyResearch",
    sourceVerificationCitationCorrection = "sourceVerificationCitationCorrection",
    undripAnalysis = "undripAnalysis",
    legalLegislativeResearch = "legalLegislativeResearch"
}
export enum ControlWord {
    notNow = "notNow",
    goBack = "goBack",
    next = "next",
    skip = "skip",
    stop = "stop",
    whereWereWe = "whereWereWe",
    letsDoSomethingElse = "letsDoSomethingElse",
    saveForLater = "saveForLater",
    decideLater = "decideLater"
}
export enum ConversationContext {
    personal = "personal",
    visitor = "visitor",
    projection = "projection",
    exhibition = "exhibition"
}
export enum ConversationKind {
    group = "group",
    direct = "direct"
}
export enum ConversationOwnership {
    owned = "owned",
    notFound = "notFound",
    notOwned = "notOwned"
}
export enum DeliveryChannel {
    link = "link",
    email = "email"
}
export enum DepartureKind {
    voluntaryDeparture = "voluntaryDeparture",
    constitutionalRemoval = "constitutionalRemoval",
    suspension = "suspension",
    retirement = "retirement"
}
export enum DepartureStatus {
    appealed = "appealed",
    notice = "notice",
    underReview = "underReview",
    effective = "effective",
    withdrawn = "withdrawn"
}
export enum DirectoryEntryKind {
    community = "community",
    opportunity = "opportunity"
}
export enum DiscoveryError {
    missingTitle = "missingTitle",
    notAuthorized = "notAuthorized",
    bodyTooLong = "bodyTooLong",
    invalidStageTransition = "invalidStageTransition",
    unknownCommunity = "unknownCommunity",
    unknownSubmission = "unknownSubmission",
    unknownProfile = "unknownProfile",
    alreadyApproved = "alreadyApproved",
    missingBody = "missingBody",
    unknownPipelineItem = "unknownPipelineItem",
    notCommunityMember = "notCommunityMember",
    unknownIntroduction = "unknownIntroduction",
    invalidIntroductionState = "invalidIntroductionState"
}
export enum DissolutionStatus {
    voting = "voting",
    approved = "approved",
    rejected = "rejected",
    proposed = "proposed",
    coolingOff = "coolingOff",
    withdrawn = "withdrawn",
    archived = "archived"
}
export enum DraftLifecycle {
    executed = "executed",
    confirmed = "confirmed",
    draft = "draft"
}
export enum EligibilityRestriction {
    inactivity = "inactivity",
    notAdmitted = "notAdmitted",
    waitingPeriod = "waitingPeriod"
}
export enum EmergencySuspensionStatus {
    active = "active",
    expired = "expired",
    restored = "restored"
}
export enum ExecutionStatus {
    pendingAuthorization = "pendingAuthorization",
    cancelled = "cancelled",
    rejected = "rejected",
    executed = "executed",
    timelocked = "timelocked",
    paused = "paused"
}
export enum ExhibitionSessionState {
    closed = "closed",
    open = "open",
    paused = "paused"
}
export enum ExpertiseCorrectionKind {
    corrected = "corrected",
    removed = "removed"
}
export enum ExpertiseProvenance {
    verified = "verified",
    selfReported = "selfReported",
    aiSuggested = "aiSuggested"
}
export enum FallbackReason {
    providerError = "providerError",
    noCredential = "noCredential",
    none = "none",
    quotaReached = "quotaReached",
    emergencyShutdown = "emergencyShutdown"
}
export enum FileError {
    crossNationAccess = "crossNationAccess",
    notAuthorized = "notAuthorized",
    unknownTarget = "unknownTarget",
    unknownAttachment = "unknownAttachment",
    unknownFile = "unknownFile",
    notNationMember = "notNationMember",
    folderNotEmpty = "folderNotEmpty",
    invalidMove = "invalidMove",
    unknownFolder = "unknownFolder",
    missingName = "missingName",
    nameTooLong = "nameTooLong",
    unknownNation = "unknownNation",
    sampleReadOnly = "sampleReadOnly",
    duplicateName = "duplicateName"
}
export enum FoundationalPrinciple {
    connect = "connect",
    serve = "serve",
    evolve = "evolve",
    discover = "discover",
    empower = "empower",
    protect = "protect"
}
export enum FoundingAppointmentStatus {
    replaced = "replaced",
    expired = "expired",
    pending = "pending",
    accepted = "accepted",
    declined = "declined"
}
export enum FoundingSetupStatus {
    activated = "activated",
    cancelled = "cancelled",
    expired = "expired",
    foundingSetup = "foundingSetup"
}
export enum FundingSupportType {
    sponsorship = "sponsorship",
    other = "other",
    investmentInterest = "investmentInterest",
    strategicPartnership = "strategicPartnership",
    grantOrPhilanthropy = "grantOrPhilanthropy"
}
export enum FutureConceptImageSource {
    generated = "generated",
    uploaded = "uploaded"
}
export enum GovernanceCapability {
    view = "view",
    vote = "vote",
    approve = "approve",
    modify = "modify",
    execute = "execute",
    propose = "propose"
}
export enum GovernanceHistoryKind {
    appointment = "appointment",
    vote = "vote",
    rejection = "rejection",
    amendment = "amendment",
    approval = "approval",
    acceptance = "acceptance"
}
export enum GovernanceProposalStatus {
    review = "review",
    voting = "voting",
    rejected = "rejected",
    discussion = "discussion",
    withdrawn = "withdrawn",
    draft = "draft",
    passed = "passed"
}
export enum ImageGenerationErrorKind {
    notAuthorized = "notAuthorized",
    other = "other",
    contentRefused = "contentRefused",
    disabled = "disabled",
    invalidKey = "invalidKey",
    modelUnavailable = "modelUnavailable",
    quotaExceeded = "quotaExceeded",
    limitReached = "limitReached",
    regionRestricted = "regionRestricted"
}
export enum ImageQuality {
    low = "low",
    high = "high",
    medium = "medium"
}
export enum IntelligenceSurface {
    sidekick = "sidekick",
    discovery = "discovery"
}
export enum IntroductionStatus {
    pending = "pending",
    approved = "approved",
    declined = "declined"
}
export enum InvitationErrorKind {
    invalidEmail = "invalidEmail",
    revoked = "revoked",
    expired = "expired",
    notAuthorized = "notAuthorized",
    selfInvitation = "selfInvitation",
    invalidRecipient = "invalidRecipient",
    notFound = "notFound",
    invalidCode = "invalidCode",
    notSignedIn = "notSignedIn",
    alreadyAccepted = "alreadyAccepted",
    workspaceNotFound = "workspaceNotFound",
    exhibitionAccessNotAllowed = "exhibitionAccessNotAllowed",
    resourceNotAvailable = "resourceNotAvailable"
}
export enum InvitationKind {
    founding = "founding",
    membership = "membership",
    general = "general"
}
export enum InvitationLinkStatus {
    active = "active",
    revoked = "revoked",
    expired = "expired",
    accepted = "accepted"
}
export enum InvitationMatchKind {
    possibleNameMatch = "possibleNameMatch",
    acceptedInvitation = "acceptedInvitation"
}
export enum InvitationPurpose {
    introduction = "introduction",
    workspaceCollaborator = "workspaceCollaborator"
}
export enum InvitationStatus {
    revoked = "revoked",
    expired = "expired",
    pending = "pending",
    accepted = "accepted"
}
export enum JoinRequestStatus {
    pendingReview = "pendingReview",
    active = "active",
    expired = "expired",
    underReview = "underReview",
    approved = "approved",
    rejected = "rejected",
    withdrawn = "withdrawn"
}
export enum KinAvatarStyle {
    air = "air",
    fire = "fire",
    earth = "earth",
    water = "water"
}
export enum KinConversationalStyle {
    concise = "concise",
    detailed = "detailed",
    conversational = "conversational",
    reflective = "reflective",
    balanced = "balanced"
}
export enum KinEnvironment {
    ocean = "ocean",
    desert = "desert",
    night = "night",
    mountain = "mountain",
    riverbank = "riverbank",
    meadow = "meadow",
    forest = "forest"
}
export enum KinMicSensitivity {
    reducedSensitivity = "reducedSensitivity",
    natural = "natural",
    exhibition = "exhibition"
}
export enum KinOnboardingStatus {
    notStarted = "notStarted",
    skipped = "skipped",
    completed = "completed"
}
export enum KinPersonality {
    calm = "calm",
    warm = "warm",
    playful = "playful",
    direct = "direct",
    curious = "curious"
}
export enum KinVoice {
    ash = "ash",
    shimmer = "shimmer",
    marin = "marin",
    alloy = "alloy",
    verse = "verse",
    echo = "echo",
    cedar = "cedar",
    coral = "coral",
    sage = "sage",
    ballad = "ballad"
}
export enum KnowledgeExportFormat {
    humanReadable = "humanReadable",
    structured = "structured"
}
export enum KnowledgeLabel {
    verified = "verified",
    userConfirmed = "userConfirmed",
    aiInferred = "aiInferred"
}
export enum KnowledgePrivacy {
    private = "private",
    restricted = "restricted",
    discoverable = "discoverable"
}
export enum LanguageClassification {
    verified = "verified",
    corrected = "corrected",
    aiGenerated = "aiGenerated",
    contributed = "contributed"
}
export enum LanguageEntryStatus {
    pendingReview = "pendingReview",
    approved = "approved",
    restricted = "restricted",
    withdrawn = "withdrawn"
}
export enum LaunchStep {
    nationCreated = "nationCreated",
    active = "active",
    pendingActivation = "pendingActivation",
    foundingSeatRecorded = "foundingSeatRecorded",
    constitutionSaved = "constitutionSaved",
    seatConfirmed = "seatConfirmed",
    registered = "registered"
}
export enum LeadPathway {
    freeEarlyAccess = "freeEarlyAccess",
    foundingOrganization = "foundingOrganization",
    strategicFundingPartner = "strategicFundingPartner"
}
export enum LeadStatus {
    new = "new",
    foundingOrganizationProspect = "foundingOrganizationProspect",
    strategicPartner = "strategicPartner",
    notProceeding = "notProceeding",
    contacted = "contacted",
    interested = "interested",
    converted = "converted"
}
export enum LegislativeInitiativeActivation {
    activated = "activated",
    notActivated = "notActivated"
}
export enum LifecycleError {
    alreadyArchived = "alreadyArchived",
    obligationsNotReviewed = "obligationsNotReviewed",
    invalidLifecycleTransition = "invalidLifecycleTransition",
    missingTitle = "missingTitle",
    duplicateApproval = "duplicateApproval",
    quorumNotReached = "quorumNotReached",
    unknownSuspension = "unknownSuspension",
    emergencyScopeExceeded = "emergencyScopeExceeded",
    notAuthorized = "notAuthorized",
    duplicateIdentity = "duplicateIdentity",
    approvalThresholdNotMet = "approvalThresholdNotMet",
    planNotRatified = "planNotRatified",
    successorNotAccepted = "successorNotAccepted",
    invalidThreshold = "invalidThreshold",
    notNationMember = "notNationMember",
    unknownDissolution = "unknownDissolution",
    notActivatedDraft = "notActivatedDraft",
    unknownAmendment = "unknownAmendment",
    coolingOffNotElapsed = "coolingOffNotElapsed",
    unknownPosition = "unknownPosition",
    notFoundingAuthority = "notFoundingAuthority",
    missingSummary = "missingSummary",
    unknownNation = "unknownNation",
    unknownDeparture = "unknownDeparture",
    missingReason = "missingReason",
    selfApproval = "selfApproval"
}
export enum LivingProfileCategory {
    decision = "decision",
    interest = "interest",
    relationship = "relationship",
    challenge = "challenge",
    mission = "mission",
    objective = "objective",
    values = "values",
    ambition = "ambition",
    profession = "profession",
    preference = "preference",
    expertise = "expertise",
    identity = "identity",
    organization = "organization",
    project = "project"
}
export enum MatchKind {
    member = "member",
    team = "team",
    organization = "organization"
}
export enum MemoryKind {
    workflow = "workflow",
    relationship = "relationship",
    preference = "preference",
    correction = "correction",
    expertise = "expertise",
    unfinishedWork = "unfinishedWork",
    project = "project"
}
export enum MemoryScope {
    nation = "nation",
    personal = "personal",
    organization = "organization"
}
export enum MemorySource {
    verified = "verified",
    suggested = "suggested",
    userProvided = "userProvided"
}
export enum NationLifecycleState {
    active = "active",
    pendingDissolution = "pendingDissolution",
    pendingActivation = "pendingActivation",
    temporarilySuspended = "temporarilySuspended",
    draft = "draft",
    restrictedGovernance = "restrictedGovernance",
    archived = "archived"
}
export enum NationProposalStatus {
    open = "open",
    rejected = "rejected",
    withdrawn = "withdrawn",
    draft = "draft",
    passed = "passed"
}
export enum NationSwitchRefusal {
    notAuthorized = "notAuthorized",
    notSignedIn = "notSignedIn",
    unknownNation = "unknownNation"
}
export enum NationTreasuryDirection {
    expense = "expense",
    income = "income"
}
export enum ObjectiveState {
    active = "active",
    cancelled = "cancelled"
}
export enum OnboardingKind {
    nonprofit = "nonprofit",
    nation = "nation",
    team = "team",
    community = "community",
    business = "business",
    individual = "individual",
    cooperative = "cooperative"
}
export enum OnboardingPath {
    personalWorkspace = "personalWorkspace",
    joinOrganization = "joinOrganization",
    establishOwn = "establishOwn"
}
export enum OnboardingStepStatus {
    pending = "pending",
    skipped = "skipped",
    completed = "completed",
    deferred = "deferred"
}
export enum OrgFieldKey {
    region = "region",
    theme = "theme",
    orgType = "orgType",
    mission = "mission",
    name = "name",
    voting = "voting",
    membership = "membership",
    applications = "applications",
    governanceModelKey = "governanceModelKey"
}
export enum OrganizationType {
    nonProfitOrCharity = "nonProfitOrCharity",
    enterprise = "enterprise",
    other = "other",
    governmentOrPublicSector = "governmentOrPublicSector",
    educationalInstitution = "educationalInstitution",
    indigenousNationOrCommunity = "indigenousNationOrCommunity",
    smallBusiness = "smallBusiness",
    cooperative = "cooperative"
}
export enum PermissionCheckOutcome {
    allowed = "allowed",
    denied = "denied"
}
export enum PersonStatus {
    selfIdentifiedUser = "selfIdentifiedUser",
    invited = "invited",
    confirmedConnection = "confirmedConnection",
    mentioned = "mentioned",
    organizationMember = "organizationMember"
}
export enum PipelineInteractionKind {
    improvement = "improvement",
    support = "support",
    comment = "comment"
}
export enum PipelineStage {
    draftProposal = "draftProposal",
    approvedAction = "approvedAction",
    idea = "idea",
    communityFeedback = "communityFeedback",
    results = "results",
    governanceVote = "governanceVote",
    collaboration = "collaboration"
}
export enum PrivacyLevel {
    publiclyVisible = "publiclyVisible",
    privateToMembers = "privateToMembers",
    openToCollaboration = "openToCollaboration"
}
export enum PrivacyUpdateError {
    notFound = "notFound",
    notOwner = "notOwner"
}
export enum ProfileFactKind {
    decision = "decision",
    interest = "interest",
    challenge = "challenge",
    mission = "mission",
    objective = "objective",
    goal = "goal",
    values = "values",
    profession = "profession",
    preference = "preference",
    expertise = "expertise",
    identity = "identity",
    organization = "organization"
}
export enum ProfileFactSource {
    suggested = "suggested",
    userProvided = "userProvided",
    confirmed = "confirmed"
}
export enum ProposalCategory {
    grantsAndRewards = "grantsAndRewards",
    platformDevelopment = "platformDevelopment",
    technicalUpgrade = "technicalUpgrade",
    researchPriority = "researchPriority",
    governanceParameters = "governanceParameters",
    treasuryExpenditure = "treasuryExpenditure"
}
export enum ProposalOutcome {
    tied = "tied",
    approved = "approved",
    noQuorum = "noQuorum",
    rejected = "rejected"
}
export enum ProposalStatus {
    closed = "closed",
    open = "open",
    rejected = "rejected",
    passed = "passed"
}
export enum ProviderActivationState {
    active = "active",
    inactive = "inactive",
    unconfigured = "unconfigured"
}
export enum ProviderId {
    openAI = "openAI",
    caffeineInference = "caffeineInference",
    anthropic = "anthropic"
}
export enum RateLimitScope {
    sender = "sender",
    overall = "overall"
}
export enum RealtimeFailureKind {
    credentialRejected = "credentialRejected",
    providerError = "providerError",
    unreachable = "unreachable",
    missingClientSecret = "missingClientSecret",
    notFound = "notFound",
    billingExhausted = "billingExhausted",
    rejected = "rejected",
    geographicRestriction = "geographicRestriction",
    authenticationFailed = "authenticationFailed",
    rateLimited = "rateLimited",
    networkFailure = "networkFailure",
    applicationError = "applicationError"
}
export enum RealtimeNoiseReduction {
    nearField = "nearField",
    farField = "farField"
}
export enum RealtimeSessionRefusal {
    externalAiConsentRequired = "externalAiConsentRequired",
    emergencyShutdown = "emergencyShutdown",
    providerNotConfigured = "providerNotConfigured",
    allowanceExhausted = "allowanceExhausted"
}
export enum RealtimeToolRefusal {
    permissionDenied = "permissionDenied",
    unknownCapability = "unknownCapability",
    notSignedIn = "notSignedIn"
}
export enum RealtimeVoiceConnectionState {
    notConfigured = "notConfigured",
    shutdown = "shutdown",
    error = "error",
    connected = "connected",
    allowanceExhausted = "allowanceExhausted"
}
export enum RealtimeVoiceRefusal {
    externalAiConsentRequired = "externalAiConsentRequired",
    emergencyShutdown = "emergencyShutdown",
    providerNotConfigured = "providerNotConfigured",
    allowanceExhausted = "allowanceExhausted"
}
export enum RecommendationKind {
    relevantProposal = "relevantProposal",
    matchingMember = "matchingMember",
    similarIdea = "similarIdea",
    sharedObjective = "sharedObjective",
    suggestedNextStep = "suggestedNextStep",
    collaborationPartner = "collaborationPartner"
}
export enum RecordQueryOutcome {
    notQueried = "notQueried",
    denied = "denied",
    empty = "empty",
    returned = "returned"
}
export enum ReflectionKind {
    clarification = "clarification",
    correction = "correction",
    confirmation = "confirmation"
}
export enum RegionEmphasis {
    secondary = "secondary",
    primary = "primary"
}
export enum RelationshipKind {
    mentor = "mentor",
    collaborator = "collaborator",
    colleague = "colleague"
}
export enum ResearchCardKind {
    map = "map",
    person = "person",
    chart = "chart",
    news = "news",
    website = "website",
    event = "event",
    statistic = "statistic",
    opportunity = "opportunity",
    organization = "organization",
    location = "location",
    product = "product"
}
export enum RetentionSwitch {
    personalMemory = "personalMemory",
    transcripts = "transcripts",
    knowledgeExtraction = "knowledgeExtraction",
    relationshipMemory = "relationshipMemory"
}
export enum ScheduledKind {
    alarm = "alarm",
    appointment = "appointment",
    reminder = "reminder"
}
export enum SemanticVadEagerness {
    low = "low",
    auto = "auto",
    high = "high",
    medium = "medium"
}
export enum ShareResourceKind {
    file = "file",
    task = "task",
    conversation = "conversation",
    document = "document",
    project = "project"
}
export enum SidekickConnectionState {
    quotaReached = "quotaReached",
    notConfigured = "notConfigured",
    shutdown = "shutdown",
    error = "error",
    connected = "connected"
}
export enum SidekickSpeaker {
    sidekick = "sidekick",
    user = "user"
}
export enum SovereignError {
    missingGovernanceModel = "missingGovernanceModel",
    missingTitle = "missingTitle",
    notAuthorized = "notAuthorized",
    bodyTooLong = "bodyTooLong",
    unknownThread = "unknownThread",
    notNationMember = "notNationMember",
    titleTooLong = "titleTooLong",
    unknownDocument = "unknownDocument",
    unknownEvent = "unknownEvent",
    unknownProposal = "unknownProposal",
    notNationOwner = "notNationOwner",
    missingApps = "missingApps",
    invalidTheme = "invalidTheme",
    missingBody = "missingBody",
    unknownWorkspace = "unknownWorkspace",
    missingName = "missingName",
    nameTooLong = "nameTooLong",
    unknownMember = "unknownMember",
    invalidTimeRange = "invalidTimeRange",
    unknownNation = "unknownNation",
    invalidPrivacyLevel = "invalidPrivacyLevel"
}
export enum SrcTransactionType {
    earn = "earn",
    spend = "spend"
}
export enum StakingStatus {
    active = "active",
    unlocked = "unlocked",
    matured = "matured"
}
export enum SubmissionClassification {
    idea = "idea",
    need = "need",
    feedback = "feedback",
    opportunity = "opportunity",
    potentialProposal = "potentialProposal"
}
export enum SubmissionVisibility {
    publicVisible = "publicVisible",
    communityOnly = "communityOnly"
}
export enum SuggestionStatus {
    suggested = "suggested",
    rejected = "rejected",
    accepted = "accepted",
    corrected = "corrected"
}
export enum SuggestionSurface {
    typed = "typed",
    voice = "voice"
}
export enum TaskStatus {
    done = "done",
    open = "open",
    inProgress = "inProgress"
}
export enum TimeZoneSource {
    deviceDetected = "deviceDetected",
    manual = "manual"
}
export enum TranscriptSurface {
    realtime = "realtime",
    sidekick = "sidekick"
}
export enum TreasuryCategory {
    fundingReceived = "fundingReceived",
    institutionalResearchContract = "institutionalResearchContract",
    aiApiSpend = "aiApiSpend",
    grantOrDonation = "grantOrDonation",
    approvedResearchBounty = "approvedResearchBounty",
    serviceRevenue = "serviceRevenue",
    infrastructureOrStorageCost = "infrastructureOrStorageCost",
    otherOperatingCost = "otherOperatingCost"
}
export enum TreasuryDirection {
    expense = "expense",
    income = "income"
}
export enum TypographyMood {
    ceremonial = "ceremonial",
    calm = "calm",
    warm = "warm",
    energetic = "energetic",
    reflective = "reflective"
}
export enum UndripAuthorizationStage {
    collectiveGovernanceAuthorization = "collectiveGovernanceAuthorization",
    formalCollectiveConsent = "formalCollectiveConsent",
    communityAuthorization = "communityAuthorization"
}
export enum UndripAuthorizationStageState {
    pending = "pending",
    complete = "complete",
    inProgress = "inProgress"
}
export enum UndripFrameworkStatus {
    active = "active",
    loaded = "loaded",
    notLoaded = "notLoaded"
}
export enum UndripTheme {
    selfDetermination = "selfDetermination",
    other = "other",
    sevenGenerationStewardship = "sevenGenerationStewardship",
    economicSovereignty = "economicSovereignty",
    traditionalGovernance = "traditionalGovernance"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export enum Variant_founding_general {
    founding = "founding",
    general = "general"
}
export enum VisitorConsentState {
    granted = "granted",
    notAsked = "notAsked",
    declined = "declined"
}
export enum VisitorError {
    unknownComment = "unknownComment",
    notAuthorized = "notAuthorized",
    unknownChallenge = "unknownChallenge",
    bodyTooLong = "bodyTooLong",
    invalidChallenge = "invalidChallenge",
    missingBody = "missingBody",
    missingSessionId = "missingSessionId",
    unknownOption = "unknownOption",
    alreadyReported = "alreadyReported"
}
export enum VisitorUnavailableReason {
    capReached = "capReached",
    consentRequired = "consentRequired",
    disabled = "disabled",
    providerUnavailable = "providerUnavailable",
    regionRestricted = "regionRestricted"
}
export enum VisualKind {
    map = "map",
    table = "table",
    chart = "chart",
    diagram = "diagram",
    image = "image"
}
export enum VisualProvenance {
    illustration = "illustration",
    futureConcept = "futureConcept",
    sourced = "sourced",
    draft = "draft",
    aiGenerated = "aiGenerated",
    record = "record"
}
export enum VoiceSessionState {
    active = "active",
    terminated = "terminated",
    ended = "ended"
}
export enum VoiceTerminationReason {
    providerRevoked = "providerRevoked",
    emergencyShutdown = "emergencyShutdown",
    allowanceExhausted = "allowanceExhausted"
}
export enum VoteChoice {
    against = "against",
    abstain = "abstain",
    inFavor = "inFavor"
}
export enum WaitlistInterestArea {
    digitalSovereigntyAndDataGovernance = "digitalSovereigntyAndDataGovernance",
    aiAndTechnology = "aiAndTechnology",
    fundingAndStrategicPartnerships = "fundingAndStrategicPartnerships",
    daoAndEcosystemDevelopment = "daoAndEcosystemDevelopment",
    legalResearchAndPolicy = "legalResearchAndPolicy",
    indigenousLeadershipAndGovernance = "indigenousLeadershipAndGovernance",
    researchParticipation = "researchParticipation"
}
export enum WorkflowKind {
    custom = "custom",
    vote = "vote",
    share = "share",
    message = "message",
    onboarding = "onboarding",
    capture = "capture",
    proposal = "proposal"
}
export enum WorkflowLifecycle {
    active = "active",
    saved = "saved",
    complete = "complete",
    deferred = "deferred"
}
export enum WorkflowStatus {
    active = "active",
    completed = "completed",
    saved = "saved",
    dismissed = "dismissed",
    paused = "paused"
}
export enum WorkflowStepStatus {
    pending = "pending",
    skipped = "skipped",
    completed = "completed",
    failed = "failed",
    running = "running"
}
export enum WorkspaceAppStatus {
    preview = "preview",
    working = "working"
}
export interface backendInterface {
    acceptAuthorityAppointment(nation: NationId, position: AuthorityPositionId): Promise<RecordAuthorityTermEventResult>;
    acceptFindingSuggestion(findingId: FindingId, index: bigint): Promise<Finding | null>;
    acceptFoundingAppointment(nation: NationId, appointment: bigint): Promise<ActivateFoundingResult>;
    acceptFoundingInvitation(nation: NationId, token: string): Promise<ActivateFoundingResult>;
    acceptFoundingInvitationLink(nation: NationId, token: string): Promise<AcceptFoundingLinkResult>;
    acceptGeneralInvitationLink(nation: NationId, token: string): Promise<AcceptGeneralLinkResult>;
    acceptInvitation(token: string): Promise<AcceptInvitationResult__1>;
    acceptMembershipInvitation(nation: NationId, token: string): Promise<AcceptInvitationResult>;
    acceptReferral(code: string): Promise<AcceptReferralResult>;
    acknowledgeExternalAiProcessing(): Promise<DisclosureResult>;
    acknowledgeInAppDelivery(notice: DueNoticeRef): Promise<Result__1_18>;
    activateFounding(nation: NationId): Promise<ActivateFoundingResult>;
    activateUndripFramework(): Promise<UndripFrameworkResult>;
    addAppealEvidence(appeal: AppealId, evidenceLabel: string, detail: string): Promise<SaveAppealResult>;
    addLanguageEntry(input: LanguageEntryInput): Promise<LanguageResult>;
    addMyPerson(input: PersonInput): Promise<PersonResult>;
    addMyPrinciple(principle: string): Promise<IntelligenceFrameworkResult>;
    addPipelineInteraction(itemId: PipelineItemId, kind: PipelineInteractionKind, body: string): Promise<AddInteractionResult>;
    addProfileFact(category: LivingProfileCategory, value: string, source: MemorySource): Promise<MemoryResult>;
    addTask(project: ProjectId, title: string, assignee: Principal, dueDate: Timestamp, status: TaskStatus): Promise<SaveTaskResult>;
    advanceAssignmentStatus(assignmentId: AssignmentId, newStatus: AssignmentStatus): Promise<void>;
    advancePipelineItem(itemId: PipelineItemId, to: PipelineStage): Promise<AdvancePipelineResult>;
    amendConstitution(nation: NationId, summary: string, newRules: GovernanceRuleSet): Promise<SaveAmendmentResult>;
    answerOnboardingStep(sessionId: OnboardingSessionId, stepKey: string, answerValue: string): Promise<OnboardingResult>;
    appealMemberDeparture(nation: NationId, departure: MemberDepartureId, summary: string): Promise<SaveMemberDepartureResult>;
    appendRealtimeExchange(exchange: RealtimeExchange, turnId: string | null, context: ConversationContext | null, conversationId: SidekickConversationId | null): Promise<RealtimeExchangeResult>;
    appendTranscriptMessage(sessionId: string, surface: TranscriptSurface, nation: bigint, speaker: SidekickSpeaker, text: string): Promise<TranscriptAppendResult>;
    applyOnboardingControl(sessionId: OnboardingSessionId, control: ControlWord): Promise<OnboardingResult>;
    appointAuthoritySuccessor(nation: NationId, position: AuthorityPositionId, successor: Principal, successorDisplayLabel: string, reason: string): Promise<RecordAuthorityTermEventResult>;
    appointFoundingAuthority(nation: NationId, authority: Principal, appointmentLabel: string): Promise<SaveConstitutionResult>;
    approveCollaborationRequest(request: CollaborationRequestId, nation: NationId): Promise<SaveCollaborationRequestResult>;
    approveEmergencySuspension(nation: NationId, suspension: EmergencySuspensionId): Promise<SaveEmergencySuspensionResult>;
    approveKinAction(id: KinPendingActionId): Promise<KinPendingDecision>;
    approveMembership(nation: NationId, member: Principal): Promise<MembershipApprovalResult>;
    archiveDissolution(nation: NationId, dissolution: DissolutionId): Promise<ArchiveDissolutionResult>;
    askCopilot(nation: NationId, question: string): Promise<AskCopilotResult>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    assignOpenAiRealtimeProvider(): Promise<RealtimeProviderAssignmentResult>;
    assignRole(nation: NationId, member: Principal, role: GovernanceRoleId): Promise<SaveRoleAssignmentResult>;
    attachCapturedImageAnalysis(conversationId: SidekickConversationId | null, analysis: string, metadata: CapturedImageMetadata): Promise<AttachImageAnalysisResult>;
    attachFileToTarget(nation: NationId, file: NationFileId, target: FileAttachmentTarget): Promise<SaveAttachmentResult>;
    authorizeExecution(request: ExecutionRequestId): Promise<SaveExecutionRequestResult>;
    beginConnection(providerKey: string, displayName: string): Promise<ConnectionOpResult>;
    beginFoundingSetup(nation: NationId): Promise<ActivateFoundingResult>;
    beginWorkflow(workflowKey: string, kind: WorkflowKind, capabilityKey: string): Promise<WorkflowState | null>;
    callerHasCapability(nation: NationId, capability: GovernanceCapability): Promise<boolean>;
    cancelDraftNation(nation: NationId): Promise<ArchiveDissolutionResult>;
    cancelExecution(request: ExecutionRequestId): Promise<SaveExecutionRequestResult>;
    cancelFoundingSetup(nation: NationId): Promise<ActivateFoundingResult>;
    cancelRecurringObjective(id: ObjectiveId): Promise<Result__1_1>;
    cancelScheduledItem(id: ScheduledItemId): Promise<Result__1>;
    castDissolutionVote(nation: NationId, dissolution: DissolutionId, choice: VoteChoice): Promise<SaveDissolutionResult>;
    castGovernanceVote(proposal: GovernanceProposalId, choice: VoteChoice, confidential: boolean): Promise<SaveGovernanceProposalResult>;
    castNationVote(proposal: NationProposalId, choice: VoteChoice): Promise<SaveNationProposalResult>;
    castVote(proposalId: ProposalId, choice: VoteChoice): Promise<void>;
    chatGeneral(message: string, nation: NationId | null): Promise<ChatAnswerResult>;
    chatWithCanvas(message: string, nation: NationId | null, canvas: CanvasContext | null, conversationId: SidekickConversationId | null): Promise<KinChatResult>;
    chatWithCanvasExhibition(message: string, canvas: CanvasContext | null, context: ExhibitionTurnContext | null): Promise<KinChatResult>;
    chatWithVisuals(message: string, nation: NationId | null, conversationId: SidekickConversationId | null): Promise<KinChatResult>;
    checkConnectionScope(connection: ExternalConnectionId, requiredScopes: Array<string>): Promise<ConnectionResult>;
    checkConversationOwnership(conversationId: SidekickConversationId): Promise<ConversationOwnership>;
    checkImageModelAvailability(): Promise<ImageSettingsResult>;
    checkInRecurringObjective(id: ObjectiveId, clientRequestId: string, input: CheckInInput): Promise<Result__1_17>;
    checkSharePermission(nation: NationId, resourceKind: ShareResourceKind, resourceId: bigint, recipient: ShareRecipientKind): Promise<PermissionCheckOutcome>;
    checkVisitorCapability(capabilityKey: string): Promise<VisitorCapabilityDecision>;
    classifyRealtimeFailure(failure: RealtimeFailure): Promise<RealtimeFailureKind>;
    clearMyConversationSummaries(): Promise<MemoryResult>;
    clearMyLivingProfile(): Promise<MemoryResult>;
    clearMyMemory(): Promise<MemoryResult>;
    clearMyMemoryWithRetention(): Promise<ClearMemoryResult>;
    clearMyProfileFacts(): Promise<SidekickResult>;
    clearMySidekickTurns(): Promise<SidekickResult>;
    clearRealtimeVoiceError(): Promise<RealtimeErrorClearResult>;
    clearSharedProviderError(): Promise<RealtimeErrorClearResult>;
    closeAllMyExhibitionSessions(): Promise<bigint>;
    closeDissolutionVoting(nation: NationId, dissolution: DissolutionId): Promise<SaveDissolutionResult>;
    closeExhibitionSession(sessionId: ExhibitionSessionId): Promise<ExhibitionResult>;
    closeGovernanceProposal(proposal: GovernanceProposalId): Promise<SaveGovernanceProposalResult>;
    closeProposal(proposalId: ProposalId): Promise<ProposalStatus>;
    completePersonalTask(id: PersonalTaskId): Promise<Result__1_2>;
    configureWeeklyChallenge(weekKey: string, question: string, options: Array<ChallengeOption>): Promise<ConfigureWeeklyChallengeResult>;
    confirmAiSuggestion(entryId: ExpertiseEntryId): Promise<CollectiveError | null>;
    confirmDraft(draftId: DraftId): Promise<DraftResult>;
    confirmFoundingSeat(nation: NationId, appointment: bigint): Promise<ConfirmFoundingSeatResult>;
    confirmInvitationPrincipalLink(personId: PersonId, invitation: InvitationRef): Promise<PersonResult>;
    confirmPeopleSuggestion(suggestionId: PeopleSuggestionId, edits: PersonInput | null): Promise<PersonResult>;
    confirmRelationship(relationshipId: RelationshipId): Promise<CollectiveError | null>;
    confirmSidekickAction(capabilityKey: string, arguments_: Array<[string, string]>): Promise<SidekickResult>;
    confirmSuggestedMemory(entryId: MemoryEntryId): Promise<MemoryResult>;
    confirmSuggestedProfileFact(factId: MemoryEntryId): Promise<MemoryResult>;
    confirmVisitorFacts(sessionId: ExhibitionSessionId, transitionId: VisitorTransitionId, facts: Array<[string, string]>): Promise<ExhibitionResult>;
    correctAiSuggestedMatch(labelText: string, kind: ExpertiseCorrectionKind, note: string | null): Promise<SaveCorrectionResult>;
    correctAiSuggestion(entryId: ExpertiseEntryId, kind: ExpertiseCorrectionKind, note: string | null): Promise<SaveCorrectionResult>;
    correctFindingSuggestion(findingId: FindingId, index: bigint, correctedLabel: string): Promise<Finding | null>;
    correctKnowledgePacket(id: KnowledgePacketId, topic: string, content: string, labelText: KnowledgeLabel): Promise<KnowledgeResult>;
    correctLivingProfileFact(factId: MemoryEntryId, value: string): Promise<MemoryResult>;
    correctMemory(entryId: MemoryEntryId, content: string): Promise<MemoryResult>;
    correctProfileFact(factId: ProfileFactId, value: string): Promise<SidekickResult>;
    createAuthorityPosition(nation: NationId, seatLabel: string, termStart: Timestamp, termEnd: Timestamp): Promise<SaveAuthorityPositionResult>;
    createCollaborationRequest(requestingNation: NationId, targetNation: NationId, sharedScope: string): Promise<SaveCollaborationRequestResult>;
    createCustomRole(nation: NationId, roleName: string, description: string, capabilities: Array<GovernanceCapability>): Promise<SaveRoleResult>;
    createDraft(nation: bigint, capabilityKey: string, fields: Array<[string, string]>): Promise<DraftResult>;
    createExhibitionRealtimeSession(audioRoute: AudioRoute | null, context: ExhibitionTurnContext | null): Promise<RealtimeSessionConsentResult>;
    createFoundingInvitationLink(nation: NationId, appointmentLabel: string): Promise<InvitationLinkResult>;
    createGeneralInvitationLink(nation: NationId): Promise<InvitationLinkResult>;
    createGovernanceProposal(nation: NationId, title: string, summary: string, classification: string, reviewPeriodDays: bigint, discussionPeriodDays: bigint, quorumPercent: bigint, approvalThresholdPercent: bigint, abstentionsCount: boolean, tieBreakRule: string): Promise<SaveGovernanceProposalResult>;
    createGroupConversation(nation: NationId, title: string, participants: Array<Principal>, project: ProjectId | null): Promise<SaveConversationResult>;
    createNationFile(nation: NationId, folder: NationFolderId | null, name: string, size: bigint, contentType: string, content: ExternalBlob): Promise<SaveFileResult>;
    createNationFolder(nation: NationId, parent: NationFolderId | null, name: string): Promise<SaveFolderResult>;
    createNationFromLauncher(config: NationLauncherConfig): Promise<CreateNationResult>;
    createNote(clientRequestId: string, input: NoteInput): Promise<Result__1_3>;
    createOrganizationFramework(scopeId: bigint, name: string, principles: Array<string>, knowledgeTopics: Array<string>): Promise<IntelligenceFrameworkResult>;
    createPersonalTask(clientRequestId: string, input: PersonalTaskInput): Promise<Result__1_2>;
    createPipelineItem(submissionId: SubmissionId, title: string): Promise<CreatePipelineItemResult>;
    createProject(nation: NationId, title: string, description: string, owner: Principal | null, members: Array<Principal>): Promise<SaveProjectResult>;
    createProposal(title: string, description: string, category: ProposalCategory): Promise<ProposalId>;
    createProposalFromPipelineItem(itemId: PipelineItemId): Promise<CreateProposalFromItemResult>;
    createRealtimeSession(conversationId: SidekickConversationId | null, visit: VisitContext | null, audioRoute: AudioRoute | null): Promise<RealtimeSessionResult>;
    createRealtimeSessionWithConsent(conversationId: SidekickConversationId | null, visit: VisitContext | null, audioRoute: AudioRoute | null): Promise<RealtimeSessionConsentResult>;
    createRealtimeVoiceSession(): Promise<RealtimeVoiceResult>;
    createRecurringObjective(clientRequestId: string, input: RecurringObjectiveInput): Promise<Result__1_1>;
    createRoleDelegation(nation: NationId, delegate: Principal, role: GovernanceRoleId, capabilities: Array<GovernanceCapability>, expiresAt: Timestamp): Promise<SaveRoleDelegationResult>;
    createScheduledItem(clientRequestId: string, input: ScheduledItemInput): Promise<Result__1>;
    custodianApproveEntry(id: LanguageEntryId, note: string): Promise<LanguageResult>;
    custodianCorrectEntry(id: LanguageEntryId, correction: LanguageCorrectionInput): Promise<LanguageResult>;
    custodianRestrictEntry(id: LanguageEntryId, allowed: Array<Principal>, note: string): Promise<LanguageResult>;
    custodianWithdrawEntry(id: LanguageEntryId, note: string): Promise<LanguageResult>;
    deactivateUndripFramework(): Promise<UndripFrameworkResult>;
    decideAppeal(appeal: AppealId, uphold: boolean, decisionNote: string): Promise<SaveAppealResult>;
    declineCollaborationRequest(request: CollaborationRequestId, nation: NationId): Promise<SaveCollaborationRequestResult>;
    declineFoundingAppointment(nation: NationId, appointment: bigint): Promise<ActivateFoundingResult>;
    declineKinAction(id: KinPendingActionId): Promise<KinPendingDecision>;
    declineSidekickAction(capabilityKey: string, arguments_: Array<[string, string]>): Promise<SidekickResult>;
    delegateVote(delegate: Principal): Promise<void>;
    deleteKnowledgePacket(id: KnowledgePacketId): Promise<KnowledgeResult>;
    deleteMyPerson(personId: PersonId): Promise<PeopleActionResult>;
    deleteMyTranscript(id: TranscriptId): Promise<KnowledgeResult>;
    deleteNationFile(nation: NationId, file: NationFileId): Promise<DeleteFileResult>;
    deleteNationFolder(nation: NationId, folder: NationFolderId): Promise<DeleteFolderResult>;
    deleteNote(id: NoteId): Promise<Result__1_16>;
    deletePersonalTask(id: PersonalTaskId): Promise<Result__1_16>;
    deleteProfileFact(factId: MemoryEntryId): Promise<MemoryResult>;
    describeImage(request: ImageUnderstandingRequest): Promise<ImageUnderstandingResult>;
    detachFile(nation: NationId, attachment: FileAttachmentId): Promise<DeleteFileResult>;
    disableMemoryRetention(): Promise<MemoryResult>;
    dismissPeopleSuggestion(suggestionId: PeopleSuggestionId): Promise<PeopleActionResult>;
    dismissScheduledItem(id: ScheduledItemId): Promise<Result__1>;
    editRelationship(relationshipId: RelationshipId, kind: RelationshipKind, contextNote: string): Promise<CollectiveError | null>;
    enableMemoryRetention(): Promise<MemoryResult>;
    ensureConversationalFilesFolder(nation: NationId): Promise<SaveFolderResult>;
    ensureNationRoles(nation: NationId): Promise<Array<GovernanceRole>>;
    ensurePersonalContext(): Promise<PersonalContextResult>;
    ensureSampleWorkspace(): Promise<NationId>;
    execute(qJson: string): Promise<Result__2>;
    executeAwarenessTool(name: string, argumentsJson: string): Promise<AwarenessToolResult>;
    executeRealtimeTool(name: string, argumentsJson: string): Promise<RealtimeToolResult>;
    executeRequest(request: ExecutionRequestId): Promise<SaveExecutionRequestResult>;
    executeWorkflowPlan(plan: WorkflowPlanId, confirmed: boolean): Promise<CapabilityResult>;
    exportMyKnowledge(format: KnowledgeExportFormat): Promise<KnowledgeExportResult>;
    exportMyLivingProfile(): Promise<{
        owner: Principal;
        summaries: Array<ConversationSummary__2>;
        exportedAt: Timestamp;
        facts: Array<LivingProfileFactView>;
    }>;
    exportMyMemory(): Promise<MemoryExport>;
    exportMyRecords(nation: NationId): Promise<PersonalRecordExport>;
    exportMyTranscripts(): Promise<KnowledgeExport>;
    extractKnowledgePacket(transcriptId: TranscriptId, messageId: TranscriptMessageId | null, topic: string, content: string, labelText: KnowledgeLabel, visibility: KnowledgeVisibility): Promise<KnowledgeExtractResult>;
    fileAppeal(nation: NationId, kind: AppealKind, subjectId: bigint, summary: string): Promise<SaveAppealResult>;
    finalizeMemberDeparture(nation: NationId, departure: MemberDepartureId): Promise<SaveMemberDepartureResult>;
    gatewayComplete(surface: IntelligenceSurface, message: string, grounding: ConversationGrounding): Promise<GatewayResponse>;
    generateFutureConcept(id: string): Promise<ImageGenerationResult>;
    generateImage(prompt: string, sessionKey: string): Promise<ImageGenerationResult>;
    getActivationRequirements(nation: NationId): Promise<{
        constitutionRatifiedByAll: boolean;
        outstanding: Array<string>;
        hasConfirmedConstitution: boolean;
        required: bigint;
        accepted: bigint;
        planRatified: boolean;
    }>;
    getActiveConstitution(nation: NationId): Promise<Constitution | null>;
    getActiveNation(): Promise<Nation | null>;
    getActiveRuleSet(nation: NationId): Promise<GovernanceRuleSet | null>;
    getApiDoc(): Promise<string>;
    getAppeal(appeal: AppealId): Promise<Appeal | null>;
    getBackendBuildIdentity(): Promise<BackendBuildIdentity>;
    getCallerCapabilities(nation: NationId): Promise<Array<GovernanceCapability>>;
    getCallerContributions(): Promise<Array<Contribution>>;
    getCallerSrcBalance(): Promise<SrcBalance>;
    getCallerSrcTransactions(): Promise<Array<SrcTransaction>>;
    getCallerUserRole(): Promise<UserRole>;
    getCapability(capabilityKey: string): Promise<CapabilityRegistryEntry | null>;
    getCapabilityRegistry(): Promise<Array<CapabilityToolSpec>>;
    getCapabilityReport(): Promise<CapabilityReport>;
    getCapabilityStatus(): Promise<CapabilityStatusReport>;
    getCapture(captureId: CaptureId): Promise<Capture | null>;
    getCensusSummary(nation: NationId): Promise<CensusSummary>;
    getCollaboratingNation(nation: NationId): Promise<DiscoveryView | null>;
    getCollaborationRequest(request: CollaborationRequestId): Promise<CollaborationRequest | null>;
    getCollaborationState(nation: NationId): Promise<CollaborationState | null>;
    getCollectiveIntelligenceMetrics(): Promise<CollectiveIntelligenceMetrics>;
    getCommunityProfile(community: CommunityId): Promise<CommunityProfile | null>;
    getCompanionExpression(state: CompanionState, caption: string | null, reducedMotion: boolean, silent: boolean): Promise<CompanionExpression>;
    getConnection(connection: ExternalConnectionId): Promise<ExternalConnection | null>;
    getConversation(conversation: ConversationId): Promise<Conversation | null>;
    getConversationSummary(conversationId: SidekickConversationId): Promise<ConversationSummaryResult>;
    getConversationTurns(conversationId: SidekickConversationId): Promise<ConversationTurnsResult>;
    getConversationalOnboardingPlan(kind: OnboardingKind, path: OnboardingPath): Promise<ConversationalOnboardingPlan>;
    getConversationalRecommendations(): Promise<Array<Recommendation__1>>;
    getDefaultRuleSet(templateKey: string): Promise<GovernanceRuleSet>;
    getDissolution(nation: NationId): Promise<Dissolution | null>;
    getDraft(draftId: DraftId): Promise<DraftResult>;
    getEmergencySuspension(suspension: EmergencySuspensionId): Promise<EmergencySuspension | null>;
    getEmissionScheduleConfig(): Promise<EmissionScheduleConfig>;
    getExecutionRequest(request: ExecutionRequestId): Promise<ExecutionRequest | null>;
    getExhibitionReturnConversation(): Promise<SidekickConversationId | null>;
    getExhibitionSession(sessionId: ExhibitionSessionId): Promise<ExhibitionResult>;
    getExternalAiDisclosure(): Promise<ExternalAiDisclosure>;
    getFinding(findingId: FindingId): Promise<Finding | null>;
    getFoundingInvitationOutcome(nation: NationId, token: string): Promise<InvitationLinkOutcome>;
    getFoundingInvitationSummary(nation: NationId): Promise<FoundingInvitationSummaryResult>;
    getFoundingSetup(nation: NationId): Promise<FoundingSetup | null>;
    getFoundingStatus(nation: NationId): Promise<{
        activated: boolean;
        required: bigint;
        accepted: bigint;
    }>;
    getFutureConcept(id: string): Promise<FutureConcept | null>;
    getGeneralInvitationLink(nation: NationId): Promise<GeneralInvitationLink | null>;
    getGeneralInvitationOutcome(nation: NationId, token: string): Promise<InvitationLinkOutcome>;
    getGovernanceProposal(proposal: GovernanceProposalId): Promise<GovernanceProposal | null>;
    getImageGenerationSettings(): Promise<ImageSettingsResult>;
    getImageUnderstandingAvailability(): Promise<ImageUnderstandingAvailability>;
    getImageUsageStatus(sessionKey: string): Promise<ImageUsageStatus>;
    getInferenceQuotaSettings(): Promise<InferenceQuotaSettings>;
    getIntelligenceConfig(): Promise<IntelligenceConfigView>;
    getIntelligenceConnectionStatus(): Promise<IntelligenceConnectionStatus>;
    getIntelligenceDiagnostics(): Promise<IntelligenceDiagnostics>;
    getKnowledgeConsent(): Promise<KnowledgeConsentResult>;
    getLanguageEntry(id: LanguageEntryId): Promise<LanguageResult>;
    getLanguageEntryHistory(id: LanguageEntryId): Promise<LanguageResult_8>;
    getLanguageLimits(nationId: LanguageNationId): Promise<LanguageResult_1>;
    getLaunchProgress(nation: NationId): Promise<LaunchProgressResult>;
    getLaunchStatus(nation: NationId): Promise<LaunchStatus | null>;
    getLeadAnalytics(): Promise<LeadAnalytics>;
    getMemberDeparture(departure: MemberDepartureId): Promise<MemberDeparture | null>;
    getMembershipApprovalStatus(nation: NationId, member: Principal): Promise<{
        required: bigint;
        approvals: bigint;
    }>;
    getMembershipVotingConfig(nation: NationId): Promise<MembershipVotingConfig>;
    getMemoryEntry(entryId: MemoryEntryId): Promise<MemoryResult>;
    getMeteringSummaryFor(person: Principal, nation: bigint): Promise<MeteringSummary>;
    getMyConversationResume(): Promise<ConversationResume>;
    getMyDelegation(): Promise<VoteDelegation | null>;
    getMyEmailDeliveryAvailability(): Promise<boolean>;
    getMyInferenceQuota(): Promise<InferenceQuotaStatus>;
    getMyKinSettings(): Promise<KinSettings>;
    getMyLivingProfile(): Promise<Array<LivingProfileFactView>>;
    getMyLivingProfileSnapshot(): Promise<LivingProfileSnapshot>;
    getMyMeteringSummary(): Promise<MeteringSummary>;
    getMyPerson(personId: PersonId): Promise<PersonResult>;
    getMyPrinciples(): Promise<IdentityPrinciples>;
    getMyQuietHours(): Promise<Result__1_6>;
    getMyReferralCode(): Promise<ReferralCodeResult>;
    getMyReferralConversions(): Promise<ReferralConversions>;
    getMyTimeZone(): Promise<Result__1_15>;
    getMyTranscript(id: TranscriptId): Promise<Transcript | null>;
    getMyUndripFramework(): Promise<UndripFramework | null>;
    getMyUndripFrameworkStatus(): Promise<UndripFrameworkStatus>;
    getMyUsageAllowance(): Promise<UsageAllowance>;
    getNation(nation: NationId): Promise<Nation | null>;
    getNationDocument(document_: NationDocumentId): Promise<NationDocument | null>;
    getNationFileSummary(nation: NationId): Promise<NationFileSummary>;
    getNationLifecycle(nation: NationId): Promise<{
        explanation: string;
        stateKey: string;
        state: NationLifecycleState;
        enteredAt: Timestamp;
        reason: string;
    } | null>;
    getNationProposal(proposal: NationProposalId): Promise<NationProposal | null>;
    getNationRole(nation: NationId, role: GovernanceRoleId): Promise<GovernanceRole | null>;
    getNationTheme(nation: NationId): Promise<NationTheme>;
    getNationTreasurySummary(nation: NationId): Promise<NationTreasurySummary>;
    getNationWorkspaceView(nation: NationId): Promise<NationWorkspaceView | null>;
    getNetworkActivityFeed(): Promise<Array<NetworkActivityEntry>>;
    getOnboardingExplanations(): Promise<Array<Explanation>>;
    getOnboardingProgress(): Promise<{
        outstanding: Array<string>;
        outstandingMandatory: Array<string>;
        complete: boolean;
        currentStepKey: string;
        session: OnboardingSession;
        currentQuestion: string;
    } | null>;
    getOnboardingSession(): Promise<OnboardingSession | null>;
    getOnboardingSessionById(sessionId: OnboardingSessionId): Promise<OnboardingSession | null>;
    getOnboardingSuggestions(kind: OnboardingKind): Promise<SuggestedDefaults>;
    getOrganizationFieldSchema(): Promise<Array<OrgFieldDefinition>>;
    getPendingFutureConceptImage(id: string): Promise<GeneratedImage | null>;
    getPrivacySettings(nation: NationId): Promise<PrivacySettings>;
    getProject(project: ProjectId): Promise<ProjectView | null>;
    getProposal(id: ProposalId): Promise<ProposalView | null>;
    getPublicFormLimitSettings(): Promise<PublicFormLimitSettings>;
    getRealtimeContinuity(conversationId: SidekickConversationId | null, visit: VisitContext | null): Promise<RealtimeContinuity>;
    getRealtimeImageSupport(): Promise<RealtimeImageSupport>;
    getRealtimeProviderResolution(): Promise<RealtimeProviderResolution>;
    getRealtimeVoiceModels(): Promise<Array<RealtimeVoiceModelOption>>;
    getRealtimeVoiceSelection(): Promise<RealtimeVoiceSelection>;
    getRealtimeVoiceStatus(): Promise<RealtimeVoiceStatus>;
    getRetentionConsent(): Promise<RetentionConsentResult>;
    getRetentionDecision(): Promise<RetentionDecisionResult>;
    getReturningGreeting(): Promise<string | null>;
    getRolePermissions(nation: NationId): Promise<Array<RolePermissionEntry>>;
    getSidekickConnectionStatus(): Promise<SidekickConnectionStatus>;
    getSovFoundationalKnowledge(): Promise<Array<SovKnowledgeSection>>;
    getSuccessionPlan(nation: NationId): Promise<SuccessionRecoveryPlan | null>;
    getSystemAwareness(): Promise<SystemAwarenessReport>;
    getTokenomicsConfig(): Promise<TokenomicsConfig>;
    getTreasurySummary(): Promise<TreasurySummary>;
    getUndripArticle(articleNumber: bigint): Promise<UndripArticle | null>;
    getUndripArticlesForQuestion(question: string, limit: bigint): Promise<Array<UndripArticle>>;
    getUndripConversationalContext(question: string, limit: bigint): Promise<UndripConversationalContext>;
    getUsageOverview(): Promise<UsageOverview>;
    getVisitorAnalytics(): Promise<VisitorAnalytics>;
    getVisitorCapabilityBoundary(): Promise<VisitorCapabilityBoundary | null>;
    getVisitorConversationStatus(): Promise<VisitorConversationStatus>;
    getVisitorProfile(sessionId: ExhibitionSessionId, transitionId: VisitorTransitionId): Promise<VisitorProfile | null>;
    getVoiceSessionStatus(sessionId: string): Promise<VoiceSessionStatus | null>;
    getVotingEligibility(nation: NationId): Promise<VotingEligibility>;
    getWaitlistCount(): Promise<bigint>;
    getWeeklyChallenge(): Promise<WeeklyChallenge | null>;
    getWorkflowPlan(plan: WorkflowPlanId): Promise<WorkflowPlan | null>;
    getWorkflowState(workflowKey: string): Promise<WorkflowState | null>;
    getWorkspace(nation: NationId): Promise<Workspace | null>;
    hasExhibitionAccess(): Promise<boolean>;
    inviteFoundingAuthority(nation: NationId, invitedEmail: string, appointmentLabel: string): Promise<SaveConstitutionResult>;
    isCallerAdmin(): Promise<boolean>;
    isCallerReviewer(): Promise<boolean>;
    isHighRiskClassification(classification: string): Promise<boolean>;
    isMemberDeparted(nation: NationId, member: Principal): Promise<boolean>;
    isMemoryRetentionEnabled(): Promise<boolean>;
    issueMembershipInvitation(nation: NationId, invitedEmail: string): Promise<IssueInvitationResult>;
    linkInvitationToPerson(personId: PersonId, invitation: InvitationRef): Promise<PersonResult>;
    listActionKinds(): Promise<Array<ActionKind>>;
    listActionLog(nation: NationId): Promise<Array<ActionLogEntry>>;
    listActionLogByKind(nation: NationId, kind: ActionKind): Promise<Array<ActionLogEntry>>;
    listAiSuggestedMatches(): Promise<Array<MatchResult>>;
    listAllowedVisitorCapabilities(): Promise<Array<string>>;
    listAmendmentProposals(nation: NationId): Promise<Array<AmendmentProposal>>;
    listAmendments(nation: NationId): Promise<Array<Amendment>>;
    listAppeals(nation: NationId): Promise<Array<Appeal>>;
    listAssignments(): Promise<Array<Assignment>>;
    listAuthorityPositions(nation: NationId): Promise<Array<AuthorityPosition>>;
    listAuthorityTermEvents(nation: NationId): Promise<Array<AuthorityTermEvent>>;
    listCalendarEvents(nation: NationId): Promise<Array<CalendarEvent>>;
    listCapabilities(): Promise<Array<CapabilityRegistryEntry>>;
    listCapabilityCatalogue(): Promise<Array<CapabilityDescriptor>>;
    listCapabilityContracts(): Promise<Array<CapabilityContract>>;
    listCensusEntries(nation: NationId): Promise<Array<CensusEntry>>;
    listCollaboratingNations(): Promise<Array<DiscoveryView>>;
    listCollaborationRequests(nation: NationId): Promise<Array<CollaborationRequest>>;
    listCommunitySubmissions(community: CommunityId): Promise<Array<DiscoverySubmission>>;
    listConnections(): Promise<Array<ExternalConnection>>;
    listConstitutionTemplates(): Promise<Array<GovernanceModelOption>>;
    listConstitutionVersions(nation: NationId): Promise<Array<ConstitutionVersion>>;
    listConversations(): Promise<ConversationListResult>;
    listDiscussionPosts(thread: DiscussionThreadId): Promise<Array<DiscussionPost>>;
    listDiscussionThreads(nation: NationId): Promise<Array<DiscussionThread>>;
    listDissolutions(nation: NationId): Promise<Array<Dissolution>>;
    listEmergencySuspensions(nation: NationId): Promise<Array<EmergencySuspension>>;
    listExecutionAudit(request: ExecutionRequestId): Promise<Array<ExecutionAuditEntry>>;
    listExecutionRequests(nation: NationId): Promise<Array<ExecutionRequest>>;
    listFileAttachments(nation: NationId, target: FileAttachmentTarget): Promise<Array<FileAttachment>>;
    listFindingsForCapture(captureId: CaptureId): Promise<Array<Finding>>;
    listFoundingAppointments(nation: NationId): Promise<Array<FoundingAppointment>>;
    listFoundingInvitationLinks(nation: NationId): Promise<Array<FoundingInvitationLink>>;
    listFutureConcepts(): Promise<Array<FutureConcept>>;
    listGovernanceHistory(nation: NationId): Promise<Array<GovernanceHistoryEntry>>;
    listGovernanceModelOptions(): Promise<Array<GovernanceModelOption>>;
    listGovernanceProposals(nation: NationId): Promise<Array<GovernanceProposal>>;
    listJoinRequests(nation: NationId): Promise<Array<JoinRequest>>;
    listKinVoiceOptions(): Promise<Array<KinVoiceOption>>;
    listLanguageEntries(nationId: LanguageNationId, filter: LanguageEntryFilter): Promise<LanguageResult_2>;
    listLanguageReviewQueue(nationId: LanguageNationId): Promise<LanguageResult_2>;
    listLeads(pathway: LeadPathway): Promise<LeadList>;
    listMatchingCollaborators(community: CommunityId): Promise<Array<CollaboratorMatch>>;
    listMemberAffiliations(nation: NationId, member: Principal): Promise<Array<MemberAffiliation>>;
    listMemberAvailability(nation: NationId, member: Principal): Promise<Array<MemberAvailability>>;
    listMemberDepartures(nation: NationId): Promise<Array<MemberDeparture>>;
    listMemberExpertise(nation: NationId, member: Principal): Promise<Array<ExpertiseEntry>>;
    listMemberRelationships(nation: NationId, member: Principal): Promise<Array<Relationship>>;
    listMessages(conversation: ConversationId): Promise<Array<Message>>;
    listMyActivity(limit: bigint): Promise<Result__1_14>;
    listMyCapabilityInvocations(): Promise<Array<CapabilityInvocation>>;
    listMyCaptures(): Promise<Array<Capture>>;
    listMyConversationSummaries(): Promise<Array<ConversationSummary__2>>;
    listMyConversations(nation: NationId): Promise<Array<ConversationSummary__1>>;
    listMyCorrections(nation: NationId): Promise<Array<ExpertiseCorrection>>;
    listMyDiscoveryObservations(): Promise<Array<DiscoveryObservation>>;
    listMyDrafts(): Promise<Array<Draft>>;
    listMyDraftsInNation(nation: bigint): Promise<Array<Draft>>;
    listMyDueNotices(): Promise<Result__1_13>;
    listMyExhibitionSessions(): Promise<Array<ExhibitionSession>>;
    listMyFindings(): Promise<Array<Finding>>;
    listMyInferenceUsage(): Promise<Array<InferenceUsageRecord>>;
    listMyIntroductions(): Promise<Array<IntroductionRequest>>;
    listMyInvitations(): Promise<Array<Invitation>>;
    listMyJoinRequests(): Promise<Array<JoinRequest>>;
    listMyKnowledgePackets(): Promise<Array<KnowledgePacket>>;
    listMyMemory(): Promise<Array<MemoryEntry>>;
    listMyMemoryByKind(kind: MemoryKind): Promise<Array<MemoryEntry>>;
    listMyNations(): Promise<Array<Nation>>;
    listMyNationsLanguages(): Promise<LanguageResult_7>;
    listMyNotes(): Promise<Result__1_12>;
    listMyObjectiveCheckIns(id: ObjectiveId): Promise<Result__1_11>;
    listMyOnboardingNations(): Promise<Array<Nation>>;
    listMyOrganizationFrameworks(): Promise<Array<OrganizationFramework>>;
    listMyPendingInvitationMatches(): Promise<InvitationMatchListResult>;
    listMyPendingKinActions(): Promise<Array<KinPendingAction>>;
    listMyPeople(): Promise<PeopleListResult>;
    listMyPeopleSuggestions(): Promise<PeopleSuggestionListResult>;
    listMyPersonalTasks(): Promise<Result__1_10>;
    listMyProfileFactHistory(): Promise<Array<LivingProfileFactView>>;
    listMyProfileFacts(): Promise<Array<ProfileFact>>;
    listMyProfileFactsByCategory(category: LivingProfileCategory): Promise<Array<LivingProfileFactView>>;
    listMyProjects(): Promise<Array<ProjectView>>;
    listMyRecurringObjectives(): Promise<Result__1_9>;
    listMyReflections(): Promise<Array<Reflection>>;
    listMyRelationships(nation: NationId): Promise<Array<Relationship>>;
    listMyScheduledItems(): Promise<Result__1_8>;
    listMySidekickTurns(): Promise<Array<ConversationTurn>>;
    listMyStakes(): Promise<Array<StakingView>>;
    listMyTasks(): Promise<Array<Task>>;
    listMyTranscripts(): Promise<Array<TranscriptSummary>>;
    listMyUnfinishedWork(): Promise<Array<MemoryEntry>>;
    listMyVocabulary(): Promise<LanguageResult_6>;
    listMyWorkflowMemory(workflowId: bigint): Promise<Array<MemoryEntry>>;
    listMyWorkflows(): Promise<Array<WorkflowState>>;
    listMyWorkspaceCollaborators(): Promise<Array<WorkspaceCollaborator>>;
    listNationDocuments(nation: NationId): Promise<Array<NationDocument>>;
    listNationExpertise(nation: NationId): Promise<Array<ExpertiseEntry>>;
    listNationFiles(nation: NationId, folder: NationFolderId | null): Promise<Array<NationFile>>;
    listNationFolders(nation: NationId): Promise<Array<NationFolder>>;
    listNationMembers(nation: NationId): Promise<Array<NationMember>>;
    listNationProjects(nation: NationId): Promise<Array<ProjectView>>;
    listNationProposals(nation: NationId): Promise<Array<NationProposal>>;
    listNationRoles(nation: NationId): Promise<Array<GovernanceRole>>;
    listNationShares(nation: NationId): Promise<Array<ShareRecord>>;
    listNationTreasuryTransactions(nation: NationId): Promise<Array<NationTreasuryTransaction>>;
    listNations(): Promise<Array<Nation>>;
    listNetworkNations(): Promise<Array<NetworkNationProfile>>;
    listNextActions(): Promise<Array<NextAction>>;
    listOnboardingAnswers(sessionId: OnboardingSessionId): Promise<Array<OnboardingAnswer>>;
    listOnboardingKinds(): Promise<Array<{
        labelText: string;
        templateKey: string;
        kindKey: string;
    }>>;
    listOnboardingPaths(): Promise<Array<{
        pathKey: string;
        labelText: string;
    }>>;
    listPendingContributions(): Promise<Array<Contribution>>;
    listPermissionContracts(): Promise<Array<PermissionContract>>;
    listPipelineInteractions(itemId: PipelineItemId): Promise<Array<PipelineInteraction>>;
    listPipelineItems(community: CommunityId): Promise<Array<PipelineItem>>;
    listProjectHistory(nation: NationId): Promise<Array<ProjectHistory>>;
    listProjectTasks(project: ProjectId): Promise<Array<Task>>;
    listProposals(): Promise<Array<ProposalView>>;
    listPublicComments(): Promise<Array<PublicComment>>;
    listPublicSubmissions(): Promise<Array<DiscoverySubmission>>;
    listPublishedExpertise(nation: NationId): Promise<Array<PublishedExpertise>>;
    listRecommendations(community: CommunityId): Promise<Array<Recommendation>>;
    listRecordedVotes(nation: NationId, decision: DecisionKind): Promise<Array<RecordedVote>>;
    listRoleAssignments(nation: NationId): Promise<Array<RoleAssignment>>;
    listRoleDelegations(nation: NationId): Promise<Array<RoleDelegation>>;
    listSessionTransitions(sessionId: ExhibitionSessionId): Promise<Array<VisitorTransition>>;
    listSessionVisitorProfiles(sessionId: ExhibitionSessionId): Promise<Array<VisitorProfile>>;
    listSharedWithMe(): Promise<Array<SharedWithMeItem>>;
    listStakePresets(): Promise<Array<StakePreset>>;
    listSupportedTimeZones(): Promise<Array<string>>;
    listTreasuryTransactions(): Promise<Array<TreasuryTransaction>>;
    listUndripArticles(): Promise<Array<UndripArticle>>;
    listUndripInitiatives(): Promise<Array<UndripAuthorizationRecord>>;
    listVisualComponentContracts(): Promise<Array<VisualComponentContract>>;
    listWaitlistEntries(): Promise<Array<WaitlistEntry>>;
    listWorkspaceApps(workspace: WorkspaceId): Promise<Array<WorkspaceApp>>;
    loadUndripFramework(): Promise<UndripFrameworkResult>;
    lockStake(amount: bigint, termSeconds: bigint): Promise<StakingRecord>;
    lookupInvitationByToken(token: string): Promise<InvitationPublicView | null>;
    lookupLanguageForKin(nationId: LanguageNationId | null, searchText: string): Promise<LanguageResult_5>;
    lookupReferralCode(code: string): Promise<boolean>;
    markConversationRead(conversation: ConversationId, lastReadMessageId: MessageId): Promise<SaveConversationResult>;
    markExternalData(providerKey: string, content: string): Promise<ExternalData>;
    markProfileFactReplaced(factId: MemoryEntryId, replacedBy: MemoryEntryId | null): Promise<MemoryResult>;
    matchPeopleToNeed(target: NeedTarget): Promise<Array<MatchResult>>;
    moderateComment(commentId: CommentId, status: CommentModerationStatus): Promise<ModerateCommentResult>;
    moveNationFile(nation: NationId, file: NationFileId, folder: NationFolderId | null): Promise<MoveFileResult>;
    moveNationFolder(nation: NationId, folder: NationFolderId, newParent: NationFolderId | null): Promise<RenameFolderResult>;
    openDissolutionVoting(nation: NationId, dissolution: DissolutionId): Promise<SaveDissolutionResult>;
    openExhibitionSession(context: string): Promise<ExhibitionResult>;
    openLivingWindow(capabilityKey: string, nation: NationId | null): Promise<OpenLivingWindowResult>;
    pauseExhibitionSession(sessionId: ExhibitionSessionId): Promise<ExhibitionResult>;
    persistVoiceTurn(turnKey: string, sessionId: string, nation: bigint, speaker: SidekickSpeaker, text: string): Promise<VoiceTurnPersistResult>;
    postDiscussionReply(thread: DiscussionThreadId, body: string): Promise<SaveDiscussionPostResult>;
    previewInvitation(draft: InvitationDraft): Promise<InvitationPreviewResult>;
    proposeAmendment(nation: NationId, title: string, summary: string, changes: Array<RuleChange>, votingDeadline: Timestamp): Promise<SaveAmendmentProposalResult>;
    proposeDissolution(nation: NationId, proposal: string, explanation: string): Promise<SaveDissolutionResult>;
    proposeRelationship(nation: NationId, otherMember: Principal, kind: RelationshipKind, contextNote: string): Promise<SaveRelationshipResult>;
    publishExpertise(nation: NationId, labelText: string, description: string, member: Principal | null): Promise<SavePublishedExpertiseResult>;
    raiseAssignmentPriority(assignmentId: AssignmentId, additionalSrc: bigint, newPriority: AssignmentPriority): Promise<void>;
    ratifyAmendment(nation: NationId, proposal: AmendmentProposalId): Promise<RatifyAmendmentResult>;
    ratifyConstitution(nation: NationId): Promise<ActivateFoundingResult>;
    ratifySuccessionPlan(nation: NationId): Promise<RatifySuccessionPlanResult>;
    recordAction(nation: NationId, kind: ActionKind, targetDescription: string, outcome: string): Promise<{
        __kind__: "ok";
        ok: ActionLogId;
    } | {
        __kind__: "err";
        err: CollectiveError;
    }>;
    recordAuthorityDeparture(nation: NationId, position: AuthorityPositionId, kind: AuthorityTermEventKind, reason: string): Promise<RecordAuthorityTermEventResult>;
    recordCapture(kind: CaptureKind, fileHash: string, metadata: Array<[string, string]>, location: CaptureLocation | null, consent: boolean): Promise<Capture | null>;
    recordCensusEntry(nation: NationId, kind: CensusEventKind, subject: Principal, referenceId: bigint, summary: string, confidential: boolean, constitutionVersion: bigint): Promise<RecordCensusResult>;
    recordChallengeImpression(sessionId: VisitorSessionId): Promise<RecordImpressionResult>;
    recordConnectionScopes(connection: ExternalConnectionId, grantedScopes: Array<string>): Promise<ConnectionOpResult>;
    recordConversationSummary(summary: string): Promise<MemoryResult>;
    recordDataExport(nation: NationId, dissolution: DissolutionId, exportReference: string): Promise<SaveDissolutionResult>;
    recordDiscoveryObservation(observation: string, confidence: bigint): Promise<IntelligenceFrameworkResult>;
    recordExhibitionReturnConversation(conversationId: SidekickConversationId | null): Promise<ReturnConversationResult>;
    recordFinding(captureId: CaptureId, title: string, suggestions: Array<LabelSuggestion>): Promise<Finding | null>;
    recordManualDraftEdit(draftId: DraftId, fields: Array<[string, string]>): Promise<DraftResult>;
    recordMemberDeparture(nation: NationId, member: Principal, kind: DepartureKind, notice: string): Promise<SaveMemberDepartureResult>;
    recordObligationsReview(nation: NationId, dissolution: DissolutionId, note: string, outstandingObligations: Array<string>): Promise<SaveDissolutionResult>;
    recordProjectCompletion(project: ProjectId, summary: string): Promise<SaveProjectHistoryResult>;
    recordReflection(kind: ReflectionKind, text: string): Promise<IntelligenceFrameworkResult>;
    recordTreasuryTransaction(category: TreasuryCategory, direction: TreasuryDirection, amount: bigint, description: string): Promise<TreasuryTransaction>;
    recordUndripAuthorizationStage(initiativeId: UndripAuthorizationStageId, stage: UndripAuthorizationStage, note: string | null): Promise<UndripFrameworkResult>;
    recordUndripInitiative(initiativeTitle: string): Promise<UndripFrameworkResult>;
    recordVoiceSession(minutes: bigint): Promise<VoiceMetering>;
    recuseFromAppeal(appeal: AppealId, reason: string): Promise<SaveAppealResult>;
    refreshRollingSummary(conversationId: SidekickConversationId, visit: VisitContext | null): Promise<RollingSummaryResult>;
    regenerateFutureConcept(id: string): Promise<ImageGenerationResult>;
    registerCaller(): Promise<RegisterCallerResult>;
    rejectFindingSuggestion(findingId: FindingId, index: bigint): Promise<Finding | null>;
    rejectInvitationMatch(personId: PersonId, invitation: InvitationRef): Promise<PeopleActionResult>;
    removeAffiliation(id: MemberAffiliationId): Promise<CollectiveError | null>;
    removeAvailability(id: MemberAvailabilityId): Promise<CollectiveError | null>;
    removeExpertise(entryId: ExpertiseEntryId): Promise<CollectiveError | null>;
    removeFutureConceptImage(id: string): Promise<FutureConceptResult>;
    removeRelationship(relationshipId: RelationshipId): Promise<CollectiveError | null>;
    removeVocabularyItem(id: SavedVocabularyId): Promise<LanguageResult_4>;
    renameNationFile(nation: NationId, file: NationFileId, name: string): Promise<SaveFileResult>;
    renameNationFolder(nation: NationId, folder: NationFolderId, name: string): Promise<RenameFolderResult>;
    replaceFoundingAppointment(nation: NationId, appointment: bigint, newAuthority: Principal, appointmentLabel: string): Promise<SaveConstitutionResult>;
    replaceFutureConceptImage(id: string, upload: FutureConceptUpload): Promise<FutureConceptResult>;
    reportComment(sessionId: VisitorSessionId, commentId: CommentId, reason: string | null): Promise<ReportCommentResult>;
    reportVoiceSessionEnded(sessionId: string): Promise<VoiceSessionReportResult>;
    requestAssignment(title: string, description: string, srcToSpend: bigint, priority: AssignmentPriority): Promise<AssignmentId>;
    requestEmergencySuspension(nation: NationId, reason: string, affectedAccounts: Array<Principal>, affectedFunctions: Array<string>): Promise<SaveEmergencySuspensionResult>;
    requestExecution(proposal: GovernanceProposalId): Promise<SaveExecutionRequestResult>;
    requestIntroduction(target: CollaborationParty, message: string): Promise<RequestIntroductionResult>;
    requestVisitorConversation(visitorConsent: boolean): Promise<VisitorConversationResult>;
    rescheduleScheduledItem(id: ScheduledItemId, fireAt: Timestamp): Promise<Result__1>;
    resendInvitation(id: InvitationId): Promise<SendInvitationResult>;
    resolveMyRelativeTime(expression: string): Promise<Result__1_7>;
    resolveReflection(reflectionId: ReflectionId, kind: ReflectionKind): Promise<IntelligenceFrameworkResult>;
    resolveWorkflowPlan(nation: NationId, request: string): Promise<CapabilityResult>;
    respondToIntroduction(requestId: IntroductionRequestId, approve: boolean): Promise<RespondIntroductionResult>;
    restoreEmergencySuspension(nation: NationId, suspension: EmergencySuspensionId, note: string): Promise<RestoreEmergencySuspensionResult>;
    resumeConversation(conversationId: SidekickConversationId): Promise<ResumeConversationResult>;
    resumeExhibitionSession(sessionId: ExhibitionSessionId): Promise<ExhibitionResult>;
    resumeLaunch(nation: NationId): Promise<ResumeLaunchResult>;
    retainConversationKnowledge(sessionId: string, topic: string, content: string, labelText: KnowledgeLabel): Promise<KnowledgeExtractResult>;
    retainMemory(scope: MemoryScope, scopeId: bigint, kind: MemoryKind, source: MemorySource, content: string): Promise<MemoryResult>;
    retrySidekickMessage(nation: NationId | null): Promise<SidekickResult>;
    reviewContribution(contributionId: ContributionId, decision: {
        __kind__: "reject";
        reject: null;
    } | {
        __kind__: "approve";
        approve: bigint;
    }, rationale: string): Promise<void>;
    reviewJoinRequest(nation: NationId, request: JoinRequestId, approve: boolean): Promise<ReviewJoinRequestResult>;
    reviewMemberDeparture(nation: NationId, departure: MemberDepartureId, reviewNote: string): Promise<SaveMemberDepartureResult>;
    revokeConnection(connection: ExternalConnectionId): Promise<ConnectionOpResult>;
    revokeDelegation(): Promise<void>;
    revokeFoundingInvitationLink(nation: NationId, linkId: bigint): Promise<InvitationLinkResult>;
    revokeGeneralInvitationLink(nation: NationId): Promise<InvitationLinkResult>;
    revokeInvitation(id: InvitationId): Promise<InvitationResult>;
    revokeProviderCredential(provider: ProviderId): Promise<IntelligenceConfigResult>;
    revokeRole(nation: NationId, assignment: RoleAssignmentId): Promise<SaveRoleAssignmentResult>;
    revokeRoleDelegation(nation: NationId, delegation: RoleDelegationId): Promise<SaveRoleDelegationResult>;
    revokeShare(shareId: ShareRecordId): Promise<SaveShareResult>;
    saveAffiliation(nation: NationId, organizationName: string, roleLabel: string): Promise<SaveAffiliationResult>;
    saveAvailability(nation: NationId, availabilityLabel: string, hoursPerWeek: bigint | null): Promise<SaveAvailabilityResult>;
    saveCollaborationProfile(profile: CollaborationProfile): Promise<SaveCollaborationProfileResult>;
    saveCommunityProfile(profile: CommunityProfile): Promise<SaveCommunityProfileResult>;
    saveConstitution(nation: NationId, templateKey: string, rules: GovernanceRuleSet): Promise<SaveConstitutionResult>;
    saveConversationalDocument(input: ConversationalDocumentInput): Promise<ActionOutcome>;
    saveExpertise(nation: NationId, labelText: string, provenance: ExpertiseProvenance, credentialReference: string | null): Promise<SaveExpertiseResult>;
    saveLeadNote(leadId: LeadId, note: string | null): Promise<UpdateLeadResult>;
    saveMembershipVotingConfig(nation: NationId, config: MembershipVotingConfig): Promise<SaveMembershipVotingResult>;
    saveNationTheme(nation: NationId, theme: NationTheme): Promise<SaveNationThemeResult>;
    saveOnboardingAnswer(sessionId: OnboardingSessionId, stepKey: string, answerValue: string): Promise<OnboardingResult>;
    savePrivacySettings(settings: PrivacySettings): Promise<SavePrivacySettingsResult>;
    saveRolePermissions(nation: NationId, entries: Array<RolePermissionEntry>): Promise<SavePrivacySettingsResult>;
    saveSuccessionPlan(nation: NationId, plan: SuccessionRecoveryPlan): Promise<SaveSuccessionPlanResult>;
    saveVisualToFiles(nation: NationId, folder: NationFolderId | null, title: string, contentType: string, content: ExternalBlob): Promise<SaveVisualResult>;
    saveVisualToFilesWithCounter(nation: NationId, folder: NationFolderId | null, title: string, contentType: string, content: ExternalBlob): Promise<SaveVisualFileResult>;
    saveVocabularyItem(input: SavedVocabularyInput): Promise<LanguageResult_3>;
    schema(): Promise<string>;
    searchCapabilities(request: string): Promise<Array<CapabilityDescriptor>>;
    searchDirectory(term: string, kind: DirectoryEntryKind | null): Promise<Array<DirectoryEntry>>;
    searchLanguageEntries(nationId: LanguageNationId, searchText: string): Promise<LanguageResult_2>;
    searchMatches(criteria: MatchCriteria): Promise<Array<MatchResult>>;
    searchMyTranscripts(term: string): Promise<TranscriptSearchResult>;
    searchUndripArticles(queryText: string): Promise<Array<UndripArticle>>;
    seedCapabilityRegistry(): Promise<bigint>;
    sendInvitation(draft: InvitationDraft): Promise<SendInvitationResult>;
    sendMessage(conversation: ConversationId, body: string): Promise<SendMessageResult>;
    sendSidekickMessage(message: string, nation: NationId | null): Promise<SidekickResult>;
    setEmergencyShutdown(enabled: boolean): Promise<IntelligenceConfigResult>;
    setExecutionPaused(nation: NationId, paused: boolean): Promise<SaveExecutionRequestResult>;
    setExhibitionMode(action: ExhibitionModeAction): Promise<ExhibitionResult>;
    setImageGenerationSettings(input: ImageGenerationSettingsInput): Promise<ImageSettingsResult>;
    setKinOnboardingStatus(status: KinOnboardingStatus): Promise<KinResult>;
    setKnowledgeConsent(transcriptRetention: boolean, knowledgeExtraction: boolean): Promise<KnowledgeConsentResult>;
    setKnowledgePacketActive(id: KnowledgePacketId, active: boolean): Promise<KnowledgeResult>;
    setKnowledgePacketVisibility(packetId: KnowledgePacketId, visibility: KnowledgePrivacy): Promise<PrivacyUpdateResult>;
    setLanguageLimits(nationId: LanguageNationId, limits: LanguageLimits): Promise<LanguageResult_1>;
    setMyQuietHours(input: QuietHoursInput): Promise<Result__1_6>;
    setMyTimeZone(ianaName: string): Promise<Result__1_5>;
    setMyTimeZoneFromSource(ianaName: string, source: TimeZoneSource): Promise<Result__1_4>;
    setNetworkOptIn(nation: NationId, optIn: boolean): Promise<SetNetworkOptInResult>;
    setProfileFactVisibility(factId: MemoryEntryId, visibility: KnowledgePrivacy): Promise<PrivacyUpdateResult>;
    setProviderCredential(provider: ProviderId, secret: string): Promise<IntelligenceConfigResult>;
    setRealtimeVoiceSelection(model: string, voice: string): Promise<IntelligenceConfigResult>;
    setRetentionConsent(memoryRetention: boolean, transcriptRetention: boolean, knowledgeExtraction: boolean): Promise<RetentionConsentResult>;
    setRetentionSwitch(kind: RetentionSwitch, enabled: boolean): Promise<RetentionConsentResult>;
    setReviewerRole(user: Principal, isReviewer: boolean): Promise<void>;
    setSurfaceAssignment(surface: IntelligenceSurface, provider: ProviderId, model: string): Promise<IntelligenceConfigResult>;
    setVisitorCapabilityBoundary(allowedKeys: Array<string>, enforced: boolean): Promise<ExhibitionResult>;
    setVisitorConsent(sessionId: ExhibitionSessionId, transitionId: VisitorTransitionId, consent: VisitorConsentState): Promise<ExhibitionResult>;
    setWorkflowStatus(workflowKey: string, status: WorkflowStatus): Promise<WorkflowState | null>;
    shareResource(nation: NationId, resourceKind: ShareResourceKind, resourceId: bigint, recipient: ShareRecipientKind): Promise<SaveShareResult>;
    snoozeScheduledItem(id: ScheduledItemId, minutes: bigint): Promise<Result__1>;
    startChallenge(sessionId: VisitorSessionId): Promise<StartChallengeResult>;
    startConversation(title: string | null): Promise<ConversationResult>;
    startDirectConversation(nation: NationId, other: Principal): Promise<SaveConversationResult>;
    startOnboarding(kind: OnboardingKind, path: OnboardingPath): Promise<OnboardingResult>;
    startVisitorTransition(sessionId: ExhibitionSessionId): Promise<ExhibitionResult>;
    storeFutureConceptImage(id: string, image: ExternalBlob): Promise<FutureConceptResult>;
    submitChallengeResponse(sessionId: VisitorSessionId, optionId: bigint, reasoning: string | null): Promise<SubmitChallengeResponseResult>;
    submitContribution(contributionType: ContributionType, notes: string, links: Array<string>): Promise<ContributionId>;
    submitDiscoverySubmission(community: CommunityId, body: string, category: string, visibility: SubmissionVisibility): Promise<SubmitDiscoveryResult>;
    submitEarlyAccessLead(name: string, email: string, organization: string | null, organizationType: OrganizationType | null, intendedDaoUseCase: string | null, consentToContact: boolean): Promise<SubmitLeadResult>;
    submitFoundingOrganizationLead(organization: string, contactName: string, email: string, intendedDeployment: string | null, prepaidInterest: boolean | null, budgetRange: string | null, consentToContact: boolean): Promise<SubmitLeadResult>;
    submitJoinRequest(nation: NationId, displayName: string, message: string): Promise<SubmitJoinRequestResult>;
    submitPublicComment(sessionId: VisitorSessionId, displayName: string | null, body: string): Promise<SubmitCommentResult>;
    submitStrategicFundingLead(contactName: string, organization: string | null, email: string, intendedSupport: FundingSupportType | null, budgetRange: string | null, consentToContact: boolean): Promise<SubmitLeadResult>;
    submitWaitlistEntry(name: string, email: string, organization: string | null, interestArea: WaitlistInterestArea | null): Promise<WaitlistSubmitResult>;
    suggestVisitorFacts(sessionId: ExhibitionSessionId, transitionId: VisitorTransitionId, facts: Array<[string, string]>): Promise<ExhibitionResult>;
    switchActiveNation(nation: NationId): Promise<NationSwitchResult>;
    syncLivingWindow(capabilityKey: string, edits: Array<WindowEdit>): Promise<WindowSyncResult>;
    testIntelligenceConnections(): Promise<IntelligenceConnectionTests>;
    testProviderConnection(provider: ProviderId): Promise<ConnectionTestResult>;
    testRealtimeVoiceConnection(): Promise<ConnectionTestOutcome>;
    testTextConnection(): Promise<ConnectionTestOutcome>;
    transform(input: TransformationInput): Promise<TransformationOutput>;
    unlockStake(id: StakingId): Promise<StakingRecord>;
    unpublishExpertise(nation: NationId, entry: PublishedExpertiseId): Promise<SavePublishedExpertiseResult>;
    updateConnectionScopes(connection: ExternalConnectionId, grantedScopes: Array<string>): Promise<ConnectionOpResult>;
    updateDraft(draftId: DraftId, fields: Array<[string, string]>): Promise<DraftResult>;
    updateEmissionSchedule(initialEmission: bigint, halvingIntervalMonths: bigint): Promise<Result>;
    updateInferenceQuotaSettings(settings: InferenceQuotaSettings): Promise<InferenceQuotaSettings>;
    updateLanguageEntry(id: LanguageEntryId, update: LanguageEntryUpdate): Promise<LanguageResult>;
    updateLeadStatus(leadId: LeadId, status: LeadStatus): Promise<UpdateLeadResult>;
    updateMyKinSettings(update: KinSettingsUpdate): Promise<KinResult>;
    updateMyPerson(personId: PersonId, input: PersonInput): Promise<PersonResult>;
    updateNote(id: NoteId, update: NoteUpdate): Promise<Result__1_3>;
    updatePersonalTask(id: PersonalTaskId, update: PersonalTaskUpdate): Promise<Result__1_2>;
    updateProject(project: ProjectId, title: string, description: string, owner: Principal | null, members: Array<Principal>): Promise<SaveProjectResult>;
    updateProjectContextNote(project: ProjectId, contextNote: string): Promise<SaveProjectResult>;
    updatePublicFormLimitSettings(settings: PublicFormLimitSettings): Promise<void>;
    updateRecurringObjective(id: ObjectiveId, update: RecurringObjectiveUpdate): Promise<Result__1_1>;
    updateRoleCapabilities(nation: NationId, role: GovernanceRoleId, capabilities: Array<GovernanceCapability>): Promise<SaveRoleResult>;
    updateScheduledItem(id: ScheduledItemId, update: ScheduledItemUpdate): Promise<Result__1>;
    updateTask(task: TaskId, title: string, assignee: Principal, dueDate: Timestamp, status: TaskStatus): Promise<SaveTaskResult>;
    updateTokenomicsConfig(allocations: Array<TokenAllocation>): Promise<Result>;
    updateUsageLimits(update: UsageLimitsUpdate): Promise<UsageLimitsResult>;
    updateVisitorConversationSettings(settings: VisitorConversationSettings): Promise<VisitorConversationStatus>;
    updateWorkflowState(workflowKey: string, currentStep: bigint, fieldKey: string, fieldValue: string): Promise<WorkflowState | null>;
    uploadFutureConceptImage(id: string, upload: FutureConceptUpload): Promise<FutureConceptResult>;
    validateGovernanceRuleSet(rules: GovernanceRuleSet): Promise<GovernanceError | null>;
    withdrawDissolution(nation: NationId, dissolution: DissolutionId): Promise<SaveDissolutionResult>;
    withdrawJoinRequest(nation: NationId, request: JoinRequestId): Promise<ReviewJoinRequestResult>;
    withdrawMemberDeparture(nation: NationId, departure: MemberDepartureId): Promise<SaveMemberDepartureResult>;
}
