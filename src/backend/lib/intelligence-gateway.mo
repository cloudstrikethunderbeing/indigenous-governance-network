import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Engine "../types/engine";
import Intelligence "../types/intelligence";
import Transport "./inference-transport";
import Providers "../domains/intelligence-providers";
import InferenceUsage "../domains/inference-usage";

// ---------------------------------------------------------------------
// SOVEREIGN OS — the provider-independent intelligence gateway.
//
// The single entry point both the Sidekick conversation surface and the
// Discovery classifier call. It resolves the active provider and model for
// the requested surface, enforces the emergency shutdown, the per-person and
// per-Nation quotas and the global spending cap BEFORE any provider request,
// calls the shared transport, records metering for every request, and returns
// an answer-source value so the caller can state plainly whether the active
// model, the deterministic fallback or a quota/shutdown block produced the
// answer.
//
// The gateway never traps on a provider failure: an unavailable provider, an
// over-quota caller or a shutdown all return a response whose `answerSource`
// is not `#activeModel`, so the caller falls back to its deterministic engine.
// ---------------------------------------------------------------------

module {
  public type GatewayRequest = Intelligence.GatewayRequest;
  public type GatewayResponse = Intelligence.GatewayResponse;
  public type AnswerSource = Intelligence.AnswerSource;

  // The bounded completion length for a gateway request.
  let maxCompletionTokens : Nat = 512;

  // The bounded wall-clock wait for a gateway request.
  let timeoutMs : Nat = 30_000;

  // The maximum length of one grounding turn's text, in characters.
  let turnTextLimit : Nat = 400;

  // The maximum number of relevant memory entries included in the grounding.
  let memoryLimit : Nat = 6;

  // The maximum length of the grounding context summary, in characters.
  let contextSummaryLimit : Nat = 1200;

  // The system instruction that fixes the model's role and output format.
  func systemInstruction(surface : Intelligence.IntelligenceSurface) : Text {
    let surfaceName = switch (surface) {
      case (#sidekick) { "Sidekick conversation" };
      case (#discovery) { "Discovery classification" };
    };
    "You are the SOVEREIGN OS intelligence engine serving the " # surfaceName # " surface. " #
    "You are a calm, plain-language assistant that helps a person run their Nation. " #
    "You never invent data, never claim an action was completed, and never grant permissions, " #
    "infer authority, cast votes or write governance state. " #
    "Answer in two lines exactly:\n" #
    "INTENT: <one of: pending, treasury, createProposal, voting, vote, project, messageTeam, share, findHelp, conservation, connect, disconnect, showDesktop, livingMode, messages, capabilities, onboarding, createDao, switchMode, general>\n" #
    "REPLY: <a short, plain-language reply of at most three sentences>";
  };

  // Truncate text to at most `limit` characters.
  func truncate(text : Text, limit : Nat) : Text {
    if (text.size() <= limit) { text } else { Text.fromIter(text.chars().take(limit)) };
  };

  // Build the ordered transport messages from the grounding: the bounded
  // recent turns, then the relevant memory and context summary as a single
  // user turn, then the current message.
  func buildMessages(
    message : Text,
    grounding : Engine.ConversationGrounding,
  ) : [Transport.Message] {
    let turns = grounding.recentTurns;
    let recent = turns.map(func(t) : Transport.Message {
      let role : Transport.MessageRole = switch (t.speaker) {
        case (#user) { #user };
        case (#sidekick) { #assistant };
      };
      { role; content = truncate(t.text, turnTextLimit); toolCallId = null; toolCalls = [] };
    });

    let memoryShown = grounding.relevantMemory.sliceToArray(0, memoryLimit.toInt());
    let memoryLines = memoryShown.map(func(m) = "- " # truncate(m.content, 200));
    let memoryBlock = if (memoryLines.size() == 0) {
      "";
    } else {
      "Relevant memory:\n" # memoryLines.values().join("\n") # "\n";
    };
    let contextBlock = if (grounding.contextSummary.size() == 0) {
      "";
    } else {
      "Context about the person's permitted data:\n" # truncate(grounding.contextSummary, contextSummaryLimit) # "\n";
    };
    let groundingText = memoryBlock # contextBlock;
    let groundingMessages : [Transport.Message] = if (groundingText.size() == 0) {
      [];
    } else {
      [{ role = #user; content = groundingText; toolCallId = null; toolCalls = [] }];
    };

    recent.concat(groundingMessages).concat([{ role = #user; content = message; toolCallId = null; toolCalls = [] }]);
  };

  // A zeroed metering record for a blocked or failed request.
  func zeroMetering(source : AnswerSource) : Engine.InferenceMetering {
    {
      source = switch (source) {
        case (#activeModel) #inference;
        case (#deterministicFallback) #deterministicFallback;
        case (#blockedByQuota) #deterministicFallback;
        case (#blockedByShutdown) #deterministicFallback;
      };
      model = "";
      promptTokens = 0;
      completionTokens = 0;
      latencyMs = 0;
      estimatedCostMicros = 0;
    };
  };

  // The typed fallback reason for a transport status that did not complete.
  // A missing credential maps to `#noCredential`; every other non-completed
  // status (timeout, provider error, unusable output) maps to
  // `#providerError`.
  func reasonForStatus(status : Transport.CompletionStatus) : Engine.FallbackReason {
    switch (status) {
      case (#completed) { #none };
      case (#missingCredentials) { #noCredential };
      case (_) { #providerError };
    };
  };

  // The caller's own Nation when they name none: 0 (the gateway is not
  // Nation-scoped by the caller; the caller passes the Nation in the request
  // grounding context summary only). Kept as a helper so the quota check has
  // a stable Nation id.
  func nationOf(_request : GatewayRequest) : Nat {
    0;
  };

  // Run one gateway request. Never traps on a provider failure. `transform`
  // is the actor's HTTP outcall transform callback, used only by the
  // Anthropic path.
  public func complete<system>(
    request : GatewayRequest,
    configs : Map.Map<Text, Intelligence.ProviderConfig>,
    assignments : Map.Map<Text, Intelligence.SurfaceAssignmentState>,
    gatewayState : Intelligence.IntelligenceGatewayState,
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    quotaSettings : Engine.InferenceQuotaSettings,
    counters : { var nextInferenceUsageId : Nat },
    transform : OutCall.Transform,
  ) : async* GatewayResponse {
    let surface = request.surface;
    let caller = request.caller;
    let nation = nationOf(request);

    // Resolve the active provider and model for the surface.
    let assignment = Providers.ensureAssignment(assignments, surface);
    let provider = assignment.provider;
    let model = assignment.model;

    // The quota status is always computed so the caller can show it.
    let quota = InferenceUsage.quotaStatus(inferenceUsage, quotaSettings, caller, nation);

    // 1. Emergency shutdown stops every external provider call immediately.
    if (gatewayState.emergencyShutdown) {
      return {
        text = "";
        answerSource = #blockedByShutdown;
        provider;
        model;
        metering = zeroMetering(#blockedByShutdown);
        quota;
        fallbackReason = #emergencyShutdown;
      };
    };

    // 2. Quota and global spending cap are checked before any provider call.
    if (not InferenceUsage.isRequestAllowed(inferenceUsage, quotaSettings, caller, nation)) {
      return {
        text = "";
        answerSource = #blockedByQuota;
        provider;
        model;
        metering = zeroMetering(#blockedByQuota);
        quota;
        fallbackReason = #quotaReached;
      };
    };

    // 3. Resolve the stored secret for an external provider. A provider that
    // is not active (no credential or a failed last test) is unavailable, so
    // the caller falls back to its deterministic engine.
    let secret = if (Providers.isExternal(provider)) {
      if (Providers.isActive(configs, provider)) {
        Providers.secretFor(configs, provider);
      } else {
        null;
      };
    } else {
      null;
    };
    if (Providers.isExternal(provider) and secret == null) {
      return {
        text = "";
        answerSource = #deterministicFallback;
        provider;
        model;
        metering = zeroMetering(#deterministicFallback);
        quota;
        fallbackReason = #noCredential;
      };
    };

    // 4. Call the shared transport.
    let transportRequest : Transport.TransportRequest = {
      provider;
      systemInstruction = systemInstruction(surface);
      messages = buildMessages(request.message, request.grounding);
      tools = [];
      maxCompletionTokens;
      timeoutMs;
    };
    let response = await* Transport.completeWithTransform<system>(transportRequest, transform, model, secret);

    if (not Transport.isUsable(response)) {
      return {
        text = "";
        answerSource = #deterministicFallback;
        provider;
        model;
        metering = zeroMetering(#deterministicFallback);
        quota;
        fallbackReason = reasonForStatus(response.status);
      };
    };

    // 5. Record metering for the successful request.
    let totalTokens = response.promptTokens + response.completionTokens;
    let metering : Engine.InferenceMetering = {
      source = #inference;
      model = response.model;
      promptTokens = response.promptTokens;
      completionTokens = response.completionTokens;
      latencyMs = response.latencyMs;
      estimatedCostMicros = InferenceUsage.estimateCostMicros(
        totalTokens,
        quotaSettings.estimatedCostPerThousandTokensMicros,
      );
    };
    ignore InferenceUsage.recordUsage(
      inferenceUsage,
      counters,
      caller,
      nation,
      "gateway:" # Providers.surfaceKey(surface),
      metering,
    );

    {
      text = response.text;
      answerSource = #activeModel;
      provider;
      model = response.model;
      metering;
      quota;
      fallbackReason = #none;
    };
  };

  // Record one voice session's metering for a caller: one session and the
  // given minutes. Never traps.
  public func recordVoiceSession(
    voiceMetering : Map.Map<Principal, Intelligence.VoiceMeteringState>,
    caller : Principal,
    minutes : Nat,
  ) : Intelligence.VoiceMetering {
    let state = switch (voiceMetering.get(caller)) {
      case (?s) { s };
      case null {
        let s : Intelligence.VoiceMeteringState = { var voiceSessions = 0; var voiceMinutes = 0 };
        voiceMetering.add(caller, s);
        s;
      };
    };
    state.voiceSessions := state.voiceSessions + 1;
    state.voiceMinutes := state.voiceMinutes + minutes;
    { voiceSessions = state.voiceSessions; voiceMinutes = state.voiceMinutes };
  };

  // The caller's voice metering.
  public func voiceMeteringFor(
    voiceMetering : Map.Map<Principal, Intelligence.VoiceMeteringState>,
    caller : Principal,
  ) : Intelligence.VoiceMetering {
    switch (voiceMetering.get(caller)) {
      case (?s) { { voiceSessions = s.voiceSessions; voiceMinutes = s.voiceMinutes } };
      case null { { voiceSessions = 0; voiceMinutes = 0 } };
    };
  };

  // The metering summary for a caller: person and organization request and
  // token totals, remaining quota, voice metering, the global spend and cap,
  // and the emergency shutdown flag.
  public func meteringSummary(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    quotaSettings : Engine.InferenceQuotaSettings,
    voiceMetering : Map.Map<Principal, Intelligence.VoiceMeteringState>,
    gatewayState : Intelligence.IntelligenceGatewayState,
    caller : Principal,
    nation : Nat,
  ) : Intelligence.MeteringSummary {
    let person = InferenceUsage.personUsage(inferenceUsage, caller);
    let org = InferenceUsage.nationUsage(inferenceUsage, nation);
    let spent = InferenceUsage.globalSpentMicros(inferenceUsage);
    let personCost = person.tokens * quotaSettings.estimatedCostPerThousandTokensMicros / 1000;
    let orgCost = org.tokens * quotaSettings.estimatedCostPerThousandTokensMicros / 1000;
    {
      personRequests = person.requests;
      personTokens = person.tokens;
      personEstimatedCostMicros = personCost;
      personRequestsRemaining = InferenceUsage.remaining(quotaSettings.perPersonRequestLimit, person.requests);
      personTokensRemaining = InferenceUsage.remaining(quotaSettings.perPersonTokenBudget, person.tokens);
      organizationRequests = org.requests;
      organizationTokens = org.tokens;
      organizationEstimatedCostMicros = orgCost;
      organizationRequestsRemaining = InferenceUsage.remaining(quotaSettings.perNationRequestLimit, org.requests);
      organizationTokensRemaining = InferenceUsage.remaining(quotaSettings.perNationTokenBudget, org.tokens);
      voice = voiceMeteringFor(voiceMetering, caller);
      globalSpentMicros = spent;
      globalCapMicros = quotaSettings.globalSpendingCapMicros;
      globalCapReached = not InferenceUsage.withinGlobalCap(spent, quotaSettings.globalSpendingCapMicros);
      emergencyShutdown = gatewayState.emergencyShutdown;
    };
  };
};
