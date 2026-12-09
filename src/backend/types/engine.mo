// SOVEREIGN OS — Phase 2 capability engine, onboarding, persistent memory,
// external connections and the Sidekick conversation layer.
//
// Additive to every existing domain. This module declares the stored and
// shared shapes only; behavior lives in the domain lib/mixin modules.
//
// Sovereignty model: AI facilitates, humans govern. A capability invocation
// never grants a permission, infers authority, casts a vote, moves funds or
// writes governance state. A capability that needs confirmation returns
// #needsConfirmation and performs nothing until the human confirms. A
// duplicate invocation is suppressed by its deduplication key. An external
// connection record never stores a password or a raw provider secret.
import Common "common";

module {
  // Shared types reused from the common module.
  public type Timestamp = Common.Timestamp;

  // ---------------------------------------------------------------------
  // Identifiers
  // ---------------------------------------------------------------------

  public type CapabilityInvocationId = Nat;
  public type WorkflowPlanId = Nat;
  public type OnboardingSessionId = Nat;
  public type OnboardingAnswerId = Nat;
  public type MemoryEntryId = Nat;
  public type ExternalConnectionId = Nat;
  public type SidekickTurnId = Nat;

  // ---------------------------------------------------------------------
  // Capability engine
  //
  // A capability descriptor is the engine's view of one reachable
  // capability. It extends the stored capability registry entry with the
  // metadata the conversational layer needs to plan and explain an
  // invocation: its category, whether it needs confirmation, its declared
  // inputs and outputs, its dependencies, the visual components it can
  // render and its availability.
  // ---------------------------------------------------------------------

  // A declared input a capability accepts. `inputKey` is the stable argument
  // name; `inputType` is a plain-language type label (e.g. "text",
  // "principal", "nationId"); `required` marks whether the caller must
  // supply it.
  public type CapabilityInput = {
    inputKey : Text;
    inputType : Text;
    description : Text;
    required : Bool;
  };

  // A declared output a capability produces. `outputKey` is the stable result
  // name; `outputType` is a plain-language type label.
  public type CapabilityOutput = {
    outputKey : Text;
    outputType : Text;
    description : Text;
  };

  // A capability descriptor. `capabilityKey` matches the capability registry
  // entry's key. `requiresConfirmation` is true when the capability changes
  // state and must be confirmed by a human before it runs. `dependencies`
  // lists the capability keys that must be available first. `renderableComponents`
  // lists the trusted component kinds the capability can render.
  public type CapabilityDescriptor = {
    capabilityKey : Text;
    displayName : Text;
    description : Text;
    // Plain-language category, e.g. "governance", "messaging".
    category : Text;
    // The permission label required to use the capability.
    requiredPermission : Text;
    requiresConfirmation : Bool;
    inputs : [CapabilityInput];
    outputs : [CapabilityOutput];
    dependencies : [Text];
    renderableComponents : [Text];
    availability : Common.CapabilityAvailability;
  };

  // The outcome of a capability invocation.
  public type CapabilityOutcome = {
    // The capability ran and produced a result.
    #succeeded;
    // The capability was refused because the caller lacks the permission.
    #permissionDenied;
    // The capability needs a human confirmation before it runs.
    #needsConfirmation;
    // The capability needs more information before it can run.
    #needsClarification;
    // A duplicate invocation was suppressed by its deduplication key.
    #duplicateSuppressed;
    // The capability failed.
    #failed;
  };

  // A capability invocation record. `caller` is the principal that invoked
  // the capability; `arguments` is the resolved argument list as key/value
  // text pairs; `explanation` is a plain-language description of what
  // happened; `deduplicationKey` is the caller-supplied key that suppresses a
  // repeated invocation.
  public type CapabilityInvocation = {
    id : CapabilityInvocationId;
    caller : Principal;
    capabilityKey : Text;
    arguments : [(Text, Text)];
    outcome : CapabilityOutcome;
    explanation : Text;
    timestamp : Timestamp;
    deduplicationKey : Text;
  };

  // The status of one step in a workflow plan.
  public type WorkflowStepStatus = {
    #pending;
    #running;
    #completed;
    #failed;
    #skipped;
  };

  // One ordered step in a workflow plan. `capabilityKey` names the capability
  // the step runs; `arguments` is the resolved argument list for that step.
  public type WorkflowStep = {
    stepIndex : Nat;
    capabilityKey : Text;
    arguments : [(Text, Text)];
    status : WorkflowStepStatus;
  };

  // A workflow plan made of ordered steps. `requiresConfirmation` is true when
  // any step changes state and the whole plan must be confirmed first.
  public type WorkflowPlan = {
    id : WorkflowPlanId;
    caller : Principal;
    title : Text;
    steps : [WorkflowStep];
    requiresConfirmation : Bool;
    timestamp : Timestamp;
  };

  // The result of a capability engine operation. Each variant carries a
  // plain-language message the Sidekick can show the user.
  public type CapabilityResult = {
    // The operation succeeded; `message` explains what happened.
    #success : { message : Text };
    // The caller lacks the required permission; `message` explains why.
    #permissionDenied : { message : Text };
    // The operation needs a human confirmation; `message` describes what will
    // happen once confirmed.
    #needsConfirmation : { message : Text };
    // The operation needs more information; `message` names what is missing.
    #needsClarification : { message : Text };
    // A duplicate invocation was suppressed; `message` explains the repeat.
    #duplicateSuppressed : { message : Text };
    // The operation failed; `message` explains the failure.
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Onboarding
  //
  // An onboarding session records the kind of organization being onboarded,
  // the path the user chose, the ordered steps and their statuses, the
  // current step and a resume token so progress is never lost.
  // ---------------------------------------------------------------------

  public type OnboardingKind = {
    #individual;
    #nation;
    #business;
    #nonprofit;
    #cooperative;
    #team;
    #community;
  };

  public type OnboardingPath = {
    // Set up a personal workspace.
    #personalWorkspace;
    // Join an existing organization.
    #joinOrganization;
    // Establish their own organization.
    #establishOwn;
  };

  public type OnboardingStepStatus = {
    #pending;
    #completed;
    #skipped;
    #deferred;
  };

  // One ordered onboarding step. `stepKey` is the stable step identifier;
  // `title` is the plain-language step name.
  public type OnboardingStep = {
    stepKey : Text;
    title : Text;
    status : OnboardingStepStatus;
  };

  // An onboarding session. `resumeToken` is an opaque token the client keeps
  // to resume the session; `currentStep` is the index of the active step.
  public type OnboardingSession = {
    id : OnboardingSessionId;
    owner : Principal;
    kind : OnboardingKind;
    path : OnboardingPath;
    steps : [OnboardingStep];
    currentStep : Nat;
    resumeToken : Text;
    timestamp : Timestamp;
  };

  // A recorded answer to one onboarding step. `answerValue` is the answer as
  // text; `stepKey` names the step it answers.
  public type OnboardingAnswer = {
    id : OnboardingAnswerId;
    session : OnboardingSessionId;
    stepKey : Text;
    answerValue : Text;
    timestamp : Timestamp;
  };

  // The result of an onboarding operation.
  public type OnboardingResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Persistent memory
  //
  // A memory entry is scoped to an owner (personal, organization or nation)
  // and carries its provenance so a suggested memory is never presented as a
  // verified fact. AI never writes governance state through memory.
  // ---------------------------------------------------------------------

  public type MemoryScope = {
    #personal;
    #organization;
    #nation;
  };

  public type MemoryKind = {
    #preference;
    #relationship;
    #expertise;
    #project;
    #workflow;
    #correction;
    #unfinishedWork;
  };

  public type MemorySource = {
    // Confirmed by an authorized source.
    #verified;
    // Entered by the user.
    #userProvided;
    // Suggested by AI; advisory only.
    #suggested;
  };

  // A persistent memory entry. `scopeId` identifies the organization or
  // nation the entry belongs to (0 for a personal scope). `active` is false
  // once the entry is retired.
  public type MemoryEntry = {
    id : MemoryEntryId;
    owner : Principal;
    scope : MemoryScope;
    scopeId : Nat;
    kind : MemoryKind;
    source : MemorySource;
    content : Text;
    active : Bool;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  // A memory export payload: every active memory entry for one owner.
  public type MemoryExport = {
    owner : Principal;
    entries : [MemoryEntry];
    exportedAt : Timestamp;
  };

  // The result of a memory operation.
  public type MemoryResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // External connections
  //
  // A connection record names the provider, the granted scopes and its
  // status. It never stores an external password or a raw provider secret:
  // only the provider key, display name, scopes and status are kept.
  // ---------------------------------------------------------------------

  public type ConnectionStatus = {
    #connected;
    #revoked;
    #pending;
  };

  public type ExternalConnection = {
    id : ExternalConnectionId;
    owner : Principal;
    // Stable provider key, e.g. "google-calendar".
    providerKey : Text;
    displayName : Text;
    // The scopes the user granted.
    grantedScopes : [Text];
    status : ConnectionStatus;
    connectedAt : Timestamp;
    updatedAt : Timestamp;
  };

  // The result of a connection operation.
  public type ConnectionResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Sidekick conversation
  //
  // A conversation turn records the speaker, the text, any attached trusted
  // component descriptors, any proposed actions awaiting confirmation and the
  // timestamp. A component descriptor names a trusted component kind and its
  // data payload; the Sidekick never renders an untrusted component.
  // ---------------------------------------------------------------------

  public type SidekickSpeaker = {
    #user;
    #sidekick;
  };

  // A trusted component descriptor. `componentKind` must be one of the
  // trusted kinds the engine declares; `dataPayload` is the component's data
  // as key/value text pairs. `exploration` carries an optional exploration
  // payload (e.g. map layers and boundaries); `direction` carries an optional
  // direction payload (e.g. a route or focus target); `confirmation` carries
  // an optional confirmation payload (e.g. the exact action to confirm).
  public type ComponentDescriptor = {
    componentKind : Text;
    dataPayload : [(Text, Text)];
    exploration : ?[(Text, Text)];
    direction : ?[(Text, Text)];
    confirmation : ?[(Text, Text)];
  };

  // The confirmation state of a proposed action. `#notRequired` is a
  // read-only action that runs immediately; `#awaitingConfirmation` is a
  // consequential action that performs nothing until the human confirms;
  // `#confirmed` is a consequential action the human confirmed;
  // `#declined` is a consequential action the human declined.
  public type ActionConfirmationState = {
    #notRequired;
    #awaitingConfirmation;
    #confirmed;
    #declined;
  };

  // The actual result reported after a proposed action executed. `#notRun`
  // is the state before execution (nothing has happened yet); `#succeeded`
  // and `#failed` carry the plain-language outcome the backend actually
  // reported; `#permissionDenied` is a refusal the backend returned.
  public type ActionExecutionResult = {
    #notRun;
    #succeeded : { message : Text };
    #failed : { message : Text };
    #permissionDenied : { message : Text };
  };

  // A proposed action awaiting human confirmation. `capabilityKey` names the
  // capability the action would run; `arguments` is its resolved argument
  // list; `description` is the plain-language description shown to the user.
  // `readOnly` is true when the action changes nothing; a consequential
  // action (`readOnly = false`) always requires explicit human confirmation.
  // `confirmationState` records where the action is in the confirmation
  // lifecycle; `result` records what the backend actually reported after
  // execution (never a fabricated success).
  public type ProposedAction = {
    capabilityKey : Text;
    arguments : [(Text, Text)];
    description : Text;
    readOnly : Bool;
    confirmationState : ActionConfirmationState;
    result : ActionExecutionResult;
  };

  // The organization actions Kin may propose. Each maps to one existing
  // manual endpoint and runs only through confirmSidekickAction, as the
  // confirming caller, under exactly that endpoint's authorization, founding
  // and constitutional rules. The capabilityKey is the kin_ tool name.
  //   kin_save_constitution          -> saveConstitution
  //   kin_launch_organization        -> createNationFromLauncher
  //   kin_invite_founding_authority  -> inviteFoundingAuthority
  //   kin_accept_founding_invitation -> acceptFoundingInvitation
  //   kin_ratify_constitution        -> ratifyConstitution
  //   kin_propose_amendment          -> proposeAmendment
  //   kin_request_membership         -> submitJoinRequest
  //   kin_review_membership_request  -> reviewJoinRequest
  //   kin_create_proposal            -> createGovernanceProposal
  //   kin_cast_vote                  -> castGovernanceVote (caller's own vote)
  //   kin_record_census_entry        -> recordCensusEntry (subject = caller)
  public type KinOrganizationAction = {
    #saveConstitution;
    #launchOrganization;
    #inviteFoundingAuthority;
    #acceptFoundingInvitation;
    #ratifyConstitution;
    #proposeAmendment;
    #requestMembership;
    #reviewMembershipRequest;
    #createProposal;
    #castVote;
    #recordCensusEntry;
  };

  // Which engine produced a Sidekick answer. `#inference` means the active
  // model produced it; `#deterministicFallback` means the deterministic
  // keyword-and-data engine produced it. The flag is explicit so a fallback
  // answer is never presented as a model answer.
  public type AnswerSource = {
    #inference;
    #deterministicFallback;
  };

  // The typed reason a companion answer did not come from the active model.
  // `#none` means the active model answered; every other case names the real
  // cause so the interface can state it plainly instead of a generic fallback:
  //   * `#noCredential` — the assigned external provider has no stored
  //     credential (or is not active), so no model could be called.
  //   * `#providerError` — the provider was called but errored, timed out or
  //     returned unusable output.
  //   * `#quotaReached` — the per-person, per-Nation or global spending limit
  //     blocked the request before any provider call.
  //   * `#emergencyShutdown` — the administrator emergency shutdown blocked
  //     every provider call.
  public type FallbackReason = {
    #none;
    #noCredential;
    #providerError;
    #quotaReached;
    #emergencyShutdown;
  };

  // One conversation turn. `owner` is the principal whose conversation the
  // turn belongs to, so a caller reads and clears only their own turns.
  // `intent` is the resolved intent label (empty for a user turn);
  // `answerSource` says whether the active model or the deterministic
  // fallback produced the answer; `fallbackReason` names the real cause when
  // the active model did not answer (`#none` when it did).
  public type ConversationTurn = {
    id : SidekickTurnId;
    owner : Principal;
    speaker : SidekickSpeaker;
    text : Text;
    components : [ComponentDescriptor];
    proposedActions : [ProposedAction];
    timestamp : Timestamp;
    intent : Text;
    answerSource : AnswerSource;
    fallbackReason : FallbackReason;
    // The logical conversation this turn belongs to (voice, typed, Quiet
    // Work and reconnects share one id). Turns saved before conversation
    // identity existed belong to the owner's legacy conversation.
    conversationId : Nat;
  };

  // ---------------------------------------------------------------------
  // Capability report
  //
  // A plain-language report of how each capability actually works, so the
  // app never presents simulated functionality as real. `status` is one of
  // real, model-assisted, deterministic fallback or simulated.
  // ---------------------------------------------------------------------

  public type CapabilityStatus = {
    // Fully implemented against real backend data and functions.
    #real;
    // Uses the platform inference model, with a deterministic fallback.
    #modelAssisted;
    // Answered by the deterministic keyword-and-data engine only.
    #deterministicFallback;
    // A clearly labelled demonstration; performs nothing real.
    #simulated;
  };

  // One capability's report entry. Every text field is plain language.
  public type CapabilityReportEntry = {
    capabilityKey : Text;
    displayName : Text;
    status : CapabilityStatus;
    // The model name when the capability uses inference, else empty.
    modelName : Text;
    // How memory is used, in plain language.
    memoryDescription : Text;
    // How tool execution works, in plain language.
    toolExecutionDescription : Text;
    // How the capability integrates with the backend, in plain language.
    backendIntegrationDescription : Text;
    // What the capability costs, in plain language.
    costDescription : Text;
    // The capability's known limitations, in plain language.
    limitations : Text;
  };

  // The full capability report: one entry per capability, plus the actual
  // inference source in use, the model where available, token consumption,
  // latency, estimated cost, current quota and remaining budget, global cap
  // status, and the plain-language limitations (including that a
  // deterministic fallback answered when inference was unavailable, over
  // quota or over the cap).
  public type CapabilityReport = {
    entries : [CapabilityReportEntry];
    generatedAt : Timestamp;
    inferenceSource : AnswerSource;
    inferenceModel : Text;
    promptTokens : Nat;
    completionTokens : Nat;
    latencyMs : Nat;
    estimatedCostMicros : Nat;
    quota : InferenceQuotaStatus;
    limitations : Text;
  };

  // The result of a Sidekick operation.
  public type SidekickResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #needsConfirmation : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Sidekick connection status and conversation resume
  //
  // The honest, Settings-facing view of the Sidekick's real provider
  // connection: which provider and model serve the Sidekick surface, whether
  // it is active, the last real error, the caller's usage and a stable
  // session identifier. Never carries a credential.
  // ---------------------------------------------------------------------

  // The real connection state of the Sidekick's provider.
  public type SidekickConnectionState = {
    // The provider answered the most recent request.
    #connected;
    // The provider is configured but has not been proven active.
    #notConfigured;
    // The provider was called but errored, timed out or returned unusable
    // output.
    #error;
    // The administrator emergency shutdown is active.
    #shutdown;
    // The caller's quota blocked the request.
    #quotaReached;
  };

  // The Settings-facing connection status of the Sidekick. Every field is
  // derived from real state; `lastError` is empty when there is no error.
  public type SidekickConnectionStatus = {
    // The provider serving the Sidekick surface.
    provider : Text;
    // The model alias serving the Sidekick surface.
    model : Text;
    // The real connection state.
    state : SidekickConnectionState;
    // A plain-language status line.
    statusLabel : Text;
    // The last real error, or empty when there is none.
    lastError : Text;
    // The caller's most recent answer source.
    lastAnswerSource : AnswerSource;
    // The caller's most recent fallback reason (`#none` when the model
    // answered).
    lastFallbackReason : FallbackReason;
    // The caller's usage: requests made and tokens consumed.
    requestsUsed : Nat;
    tokensUsed : Nat;
    // The caller's remaining request and token allowance.
    requestsRemaining : Nat;
    tokensRemaining : Nat;
    // A stable identifier for the caller's Sidekick session, so the interface
    // can correlate a session across reloads and devices.
    sessionId : Text;
    // When this status was computed, in nanoseconds since the epoch.
    generatedAt : Timestamp;
  };

  // The resumable state of a caller's conversation, so an unfinished
  // conversation and its work continue across sessions and devices.
  public type ConversationResume = {
    // The caller's most recent turns, oldest first, bounded to the recent
    // window.
    recentTurns : [ConversationTurn];
    // The most recent interrupted workflow's resume prompt, when one exists.
    interruptedWorkflowPrompt : ?Text;
    // The capability key of the interrupted workflow, when one exists.
    interruptedWorkflowCapability : ?Text;
    // The caller's persisted conversation summaries, newest first.
    summaries : [Text];
    // Whether there is anything to resume.
    hasResume : Bool;
  };

  // ---------------------------------------------------------------------
  // Living Intelligence Engine — conversation grounding, metering, usage and
  // quota.
  //
  // The Sidekick and Discovery both call the shared inference transport
  // (lib/inference-transport.mo). A request is grounded in a bounded set of
  // recent conversation turns, the caller's own authorized memory entries
  // relevant to the message, and a summarized context of the caller's real
  // permitted data that reflects what is relevant to the request. Every
  // request is metered into an InferenceUsageRecord attributed to the person
  // and the Nation, and bounded by configurable per-person and per-Nation
  // limits and a global spending cap.
  // ---------------------------------------------------------------------

  public type InferenceUsageId = Nat;

  // The fixed recent-turn limit for conversation grounding. A request never
  // carries more than this many prior turns.
  public type RecentTurnLimit = Nat;

  // One prior conversation turn included in the grounding, reduced to what
  // the model needs: who spoke, what was said and the resolved intent.
  public type GroundingTurn = {
    speaker : SidekickSpeaker;
    text : Text;
    intent : Text;
  };

  // The bounded conversation grounding passed to the transport. `recentTurns`
  // is capped at the fixed recent-turn limit; `relevantMemory` is the
  // caller's own authorized memory entries relevant to the message;
  // `contextSummary` is a request-relevant summary of the caller's real
  // permitted data (never a fixed set of counts).
  public type ConversationGrounding = {
    recentTurns : [GroundingTurn];
    relevantMemory : [MemoryEntry];
    contextSummary : Text;
  };

  // The metering fields recorded for one inference request: the source, the
  // model where available, the token counts, the latency and the estimated
  // cost.
  public type InferenceMetering = {
    source : AnswerSource;
    model : Text;
    promptTokens : Nat;
    completionTokens : Nat;
    latencyMs : Nat;
    estimatedCostMicros : Nat;
  };

  // One persisted usage record, attributed to the person and the Nation.
  // `nation` is 0 when the request was not Nation-scoped.
  public type InferenceUsageRecord = {
    id : InferenceUsageId;
    owner : Principal;
    nation : Nat;
    capabilityKey : Text;
    metering : InferenceMetering;
    timestamp : Timestamp;
  };

  // The administrator-configurable limits and cap. Ordinary members can never
  // change these.
  public type InferenceQuotaSettings = {
    perPersonRequestLimit : Nat;
    perPersonTokenBudget : Nat;
    perNationRequestLimit : Nat;
    perNationTokenBudget : Nat;
    globalSpendingCapMicros : Nat;
    estimatedCostPerThousandTokensMicros : Nat;
  };

  // The caller's current quota and remaining budget, plus the global cap
  // status.
  public type InferenceQuotaStatus = {
    personRequestsUsed : Nat;
    personRequestsRemaining : Nat;
    personTokensUsed : Nat;
    personTokensRemaining : Nat;
    nationRequestsUsed : Nat;
    nationTokensUsed : Nat;
    globalSpentMicros : Nat;
    globalCapMicros : Nat;
    globalCapReached : Bool;
    settings : InferenceQuotaSettings;
  };

  // The recurring window after which each person's allowance resets. The
  // global spending cap never resets with it.
  public type UsageWindowKind = {
    #daily;
    #monthly;
    // A custom window length in hours (at least 1).
    #hours : Nat;
  };

  public type UsageWindowSettings = {
    window : UsageWindowKind;
    updatedAt : ?Timestamp;
  };

  // One person's usage within the current window.
  public type PersonUsageSummary = {
    person : Principal;
    requests : Nat;
    tokens : Nat;
    estimatedSpendMicros : Nat;
    requestLimit : Nat;
    tokenBudget : Nat;
  };

  // The administrator overview of per-person and global usage and limits.
  public type UsageOverview = {
    window : UsageWindowKind;
    windowStart : Timestamp;
    windowEnd : Timestamp;
    people : [PersonUsageSummary];
    globalRequests : Nat;
    globalTokens : Nat;
    globalSpentMicros : Nat;
    globalCapMicros : Nat;
    globalCapReached : Bool;
    settings : InferenceQuotaSettings;
  };

  // The caller's own usage versus allowance in the current window.
  public type UsageAllowance = {
    window : UsageWindowKind;
    windowStart : Timestamp;
    resetsAt : Timestamp;
    requestsUsed : Nat;
    requestsRemaining : Nat;
    tokensUsed : Nat;
    tokensRemaining : Nat;
    estimatedSpendMicros : Nat;
    requestLimit : Nat;
    tokenBudget : Nat;
    globalCapReached : Bool;
  };

  public type UsageLimitsUpdate = {
    settings : InferenceQuotaSettings;
    window : UsageWindowKind;
  };

  public type UsageLimitsResult = {
    #ok : UsageOverview;
    #err : { #notAuthorized; #invalidWindow : Text };
  };
};
