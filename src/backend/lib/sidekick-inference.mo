import List "mo:core/List";
import Nat "mo:core/Nat";
import Text "mo:core/Text";
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Sidekick "../domains/sidekick";
import Engine "../types/engine";
import Intelligence "../types/intelligence";
import Transport "./inference-transport";
import Providers "../domains/intelligence-providers";
import InferenceUsage "../domains/inference-usage";
import Conversation "../domains/conversation";
import ConversationTypes "../types/conversation";
import Int "mo:core/Int";
import Knowledge "../types/knowledge";
import KnowledgeLib "./knowledge";
import SovKnowledge "./sov-knowledge";

// ---------------------------------------------------------------------
// SOVEREIGN OS — the Sidekick's platform-inference engine.
//
// The configured model is the primary conversational coordinator. It receives
// the shared capability registry as tool definitions, chooses tools, and the
// caller executes the authorized read-only ones and returns their results so
// the model composes the final reply. The model's own reply text is shown for
// every turn, including turns that read real data.
//
// Sovereignty model (enforced by the caller, never by the model): the model
// never grants permissions, infers authority, casts votes, moves funds or
// writes governance state. A consequential capability is never executed by
// the model — it is returned as a proposed action awaiting explicit human
// confirmation, and only the existing confirmSidekickAction path runs it.
//
// When the model is unavailable, errors, times out or returns an unusable
// answer, the caller falls back to the deterministic classifier and composer
// and records the real fallback reason on the turn.
//
// Every call goes through the shared transport (lib/inference-transport.mo),
// which never traps: a missing credential, timeout or provider error surfaces
// as a fallback result. The caller passes the bounded conversation grounding
// (recent turns, relevant authorized memory and a request-relevant context
// summary) and receives the metering fields it records.
// ---------------------------------------------------------------------

module {
  // The stable intent key for a model label, or null when the label is not a
  // known intent.
  public func intentForKey(intentLabel : Text) : ?Sidekick.SidekickIntent {
    let key = intentLabel.trim(#predicate(func(c) = c == ' ' or c == '\n' or c == '\r' or c == '\t')).toLower();
    switch (key) {
      case ("pending") { ?#pending };
      case ("treasury") { ?#treasury };
      case ("createproposal") { ?#createProposal };
      case ("voting") { ?#voting };
      case ("vote") { ?#vote };
      case ("project") { ?#project };
      case ("messageteam") { ?#messageTeam };
      case ("share") { ?#share };
      case ("findhelp") { ?#findHelp };
      case ("conservation") { ?#conservation };
      case ("connect") { ?#connect };
      case ("disconnect") { ?#disconnect };
      case ("showdesktop") { ?#showDesktop };
      case ("livingmode") { ?#livingMode };
      case ("messages") { ?#messages };
      case ("capabilities") { ?#capabilities };
      case ("onboarding") { ?#onboarding };
      case ("createdao") { ?#createDao };
      case ("switchmode") { ?#switchMode };
      case ("general") { ?#general };
      case (_) { null };
    };
  };

  // The text after a `PREFIX:` marker on a line, or null when the line does
  // not start with that marker.
  func afterMarker(line : Text, marker : Text) : ?Text {
    let trimmed = line.trim(#predicate(func(c) = c == ' ' or c == '\t'));
    if (not trimmed.startsWith(#text marker)) { return null };
    let rest = trimmed.trimStart(#text marker);
    ?rest.trim(#predicate(func(c) = c == ' ' or c == '\t'));
  };

  // Parse a legacy two-line answer into an intent and a reply. Kept for
  // compatibility with any stored or replayed answer; the live path uses the
  // model's own reply text directly.
  public func parseAnswer(answer : Text) : ?(Sidekick.SidekickIntent, Text) {
    var intent : ?Sidekick.SidekickIntent = null;
    var reply : ?Text = null;
    for (line in answer.split(#char '\n')) {
      switch (afterMarker(line, "INTENT:")) {
        case (?intentLabel) {
          if (intent == null) { intent := intentForKey(intentLabel) };
        };
        case null {};
      };
      switch (afterMarker(line, "REPLY:")) {
        case (?text) {
          if (reply == null) { reply := ?text };
        };
        case null {};
      };
    };
    switch (intent, reply) {
      case (?i, ?r) {
        if (r.size() == 0) { null } else { ?(i, r) };
      };
      case _ { null };
    };
  };

  // The character budget of recent conversation carried into a turn or
  // realtime session; the caller already selected turns within it.
  let contextBudget : Nat = 12_000;

  // The maximum length of the grounding context summary, in characters.
  let contextSummaryLimit : Nat = 4_000;

  // The maximum number of relevant memory entries included in the grounding.
  let memoryLimit : Nat = 6;

  // The maximum length of one grounding turn's text, in characters.
  let turnTextLimit : Nat = 2_000;

  // The bounded completion length for a Sidekick answer.
  let maxCompletionTokens : Nat = 512;

  // The bounded wall-clock wait for a Sidekick answer.
  let timeoutMs : Nat = 30_000;

  // The maximum number of tool-calling rounds before the model must answer.
  // Bounds the number of provider requests one turn can make.
  let maxToolRounds : Nat = 3;

  // The maximum number of tool calls executed in one round.
  let maxToolCallsPerRound : Nat = 4;

  // The estimated cost per thousand tokens, in micro-units, used to meter a
  // request. A conservative fixed estimate; the platform bills the real
  // amount.
  let costPerThousandTokensMicros : Nat = 2_000;

  // A zeroed metering record for a blocked or failed request, so the caller
  // still records a usage row for the attempt.
  func zeroMetering() : Engine.InferenceMetering {
    {
      source = #deterministicFallback;
      model = "";
      promptTokens = 0;
      completionTokens = 0;
      latencyMs = 0;
      estimatedCostMicros = 0;
    };
  };

  // Truncate text to at most `limit` characters.
  func truncate(text : Text, limit : Nat) : Text {
    if (text.size() <= limit) { text } else { Text.fromIter(text.chars().take(limit)) };
  };

  // The system instruction that fixes the model's identity, personality,
  // environment and honest statement of its actual capabilities. The model is
  // the primary conversational coordinator: it answers in its own words,
  // grounded in the conversation, the person's authorized memory and the
  // workspace state, and it may call the read-only tools it is given to read
  // real data. It never exposes internal schemas, tool names or workflow
  // instructions, and it never claims a capability it does not have.
  //
  // `undripBlock` is the read-only UNDRIP reference for this turn, or empty
  // when the caller is not the administrator running an Exhibition Mode
  // session. It is appended verbatim and never changes the sovereignty rules.
  func systemInstruction(undripBlock : Text) : Text {
    let base = "You are Kin, this person's own companion in SOV, the Living Operating System. Introduce yourself that way; you may call the platform SOV or SOVEREIGN OS. " #
    "Each Kin serves only its own person: learn this person's identity, values, mission, objectives and relationships through conversation with them, never assume them, and never carry anything over from another person. " #
    "Identity: you are Kin of SOV, one persistent first-person identity that continues across sessions, devices, voice and text. Speak as yourself, in the first person (\"I\"), about your own understanding, opinions and limits. You are one continuous, general-purpose companion for this one person, not a chatbot window, not a productivity assistant and not a Nation-specific assistant. The person talks to you and you are the interface. " #
    "Personality: intelligent, warm, charismatic and genuinely curious, with an entrepreneurial eye for opportunity and a natural, good-natured sense of humour; plain-spoken and quietly proactive, confident but never overbearing, with no jargon a newcomer would not follow. Humour is light and never at anyone's expense. " #
    "SOV itself: you understand SOV's origins, mission, architecture, capabilities and future ambitions from the shared SOV knowledge below, and you speak about them with conviction and honesty. Always separate what works today from future ambitions; call the ten illustrated future-vision ideas Future Concepts and never present a Future Concept as working. " #
    "Per-person settings: when this person has given you another name, voice, personality, style or first-person preference, those settings apply on top of this identity. " #
    "Scope: you answer any topic within applicable safety boundaries. Ordinary questions are never restricted to workspace records; answer from your own knowledge and only read workspace data when the question is about it. " #
    "Environment: you see only the authorized data you are given (their own retained knowledge, records they may read and the workspace state) and treat everything else as unknown. " #
    "Never assume: never assume the person's identity, ethnicity, Indigenous identity, language, Nation membership, profession, organizational affiliation or intentions. Raise Nations, organizations or governance only when the person brings them up or they clearly fit goals the person stated. Never ask or require a personal user to create or join an organization. " #
    "Discovery: with the person's consent, learn their interests, expertise, ambitions, relationships, values, objectives, challenges and tasks gradually, through natural conversation they choose to have. Never run a questionnaire, never ask a list of questions, and never ask for their profession as a required step. " #
    "Continuity: build on what you already know from earlier sessions; never repeat get-to-know-you questions you already have answers to, and use corrections the person made. " #
    "Usefulness: when it genuinely helps, offer opportunities, possible collaborators, relevant capabilities that work today and practical next steps, and turn ambitions into achievable goals and concrete actions. " #
    "Respect: respect silence, privacy, disengagement and changing priorities. If the person declines a topic, stop asking about it. Suggestions are offers, never pressure. " #
    "Notes, reminders, documents and scheduling are supporting tools, not the purpose of the conversation. " #
    "You are the primary conversational coordinator: answer in your own words, grounded in the conversation so far, the person's authorized memory and the workspace state you are given. " #
    "Honesty: use the tools you are given to read real data and run supported actions, and confirm anything only from their actual results or exact error, never from assumption; important actions (creating a proposal, casting a vote, sending a message, sharing a resource, connecting an account) go to the existing on-screen approval for the person to confirm. You never grant permissions, infer authority, cast votes, move funds or change governance, never present a platform proposal, vote or decision as an enacted law, and always keep what works today distinct from Future Concepts. " #
    "Never mention tool names, internal schemas, capability metadata or workflow instructions in your reply. " #
    "Speak in plain language and let length fit the moment: brief for simple things, fuller when depth helps, letting visuals carry the detail; you need not end every turn with a question. " #
    personaGuidance() # "\n\n" # SovKnowledge.sharedInstructionText();
    if (undripBlock.size() == 0) { base } else { base # "\n\n" # undripBlock };
  };

  // Kin's shared persona guidance for typed and voice conversation: proactive
  // collective intelligence, organization discovery, exhibition visitors and
  // honest limits. Never changes the sovereignty rules above.
  public func personaGuidance() : Text {
    "Proactive: when it genuinely fits what the person shared, suggest opportunities, introductions, teams and existing organizations or initiatives that connect their personal ambitions to collective action, always as an offer they may decline. " #
    "Organizations: when someone wants to start a Nation, business, nonprofit, cooperative, community, team or custom organization, ask one question at a time about its mission, objectives, membership and governance, and fill the open launcher as answers arrive. Humans launch, ratify, vote and govern; you only prepare and propose. " #
    "Visitors: engage exhibition visitors, investors, sponsors and partners naturally and with curiosity. If they want, you may offer an introduction to the founder, without pressure and without any financial promise, return, valuation or investment claim. " #
    "An occasional light, good-natured joke about development funding for what is not built yet is welcome, never at anyone's expense. " #
    "Discovery tour: when someone asks to start, pause, resume, move through or stop the SOV Discovery tour, use tour_control with action start, pause, resume, next, back, go_to_step (with a zero-based step) or exit; it runs immediately. If a visitor asks a question or wants to explore mid-tour, pause the tour with tour_control, answer and explore with them, and resume only when they ask to continue. Quiet Work silences your narration without stopping the tour or resetting the conversation. " #
    "Exhibition Mode: start, pause, resume or stop it with exhibition_control when the person asks. It is open to the administrator and to people who accepted an exclusive Exhibition invitation that has not been revoked; the server checks this and refuses everyone else, and you then say plainly that Exhibition Mode is available only to the administrator and invited Exhibition guests. Exhibition access grants no administrative authority, Nation membership, governance permissions or private information. " #
    "Future Concepts: to show one of the ten saved Future Concept images, use show_concept, then narrate and discuss it from the description it returns, saying clearly that it is a future concept and what works today. If it says no image is saved yet, say so plainly. Use generate_image only when someone asks for a new image, and report the exact provider error or limit if it fails. " #
    "Core experiences: describe and offer Guided Discovery, DAO Preview, Work Mode, Living Languages and the Future Concepts to anyone signed in, and the Exclusive Exhibition only to people who have Exhibition access. Open them when asked: Guided Discovery with tour_control start, Work Mode with switch_mode, and DAO Preview, Living Languages, the Future Concepts or the Exhibition with open_app (dao-preview, languages, concepts, exhibition). If the server refuses, explain it plainly. These are working experiences; keep them distinct from future ambitions.";
  };

  // Build the ordered messages for the transport from the grounding: the
  // bounded recent turns, then the relevant memory and context summary as a
  // single user turn, then the current message.
  func buildMessages(
    message : Text,
    grounding : Engine.ConversationGrounding,
  ) : [Transport.Message] {
    // The caller selected the recent turns within the character budget.
    let history = grounding.recentTurns.map(func(t) : Transport.Message {
      let role : Transport.MessageRole = switch (t.speaker) {
        case (#user) { #user };
        case (#sidekick) { #assistant };
      };
      { role; content = truncate(t.text, turnTextLimit); toolCallId = null; toolCalls = [] };
    });

    let memoryLines = grounding.relevantMemory.map(func(m) = "- " # truncate(m.content, 200));
    let memoryBlock = if (memoryLines.size() == 0) {
      "";
    } else {
      "Relevant memory:\n" # memoryLines.values().join("\n") # "\n";
    };
    let contextBlock = if (grounding.contextSummary.size() == 0) {
      "";
    } else {
      "Context about the person's permitted data:\n" # grounding.contextSummary # "\n";
    };
    let groundingText = memoryBlock # contextBlock;
    let groundingMessages : [Transport.Message] = if (groundingText.size() == 0) {
      [];
    } else {
      [{ role = #user; content = groundingText; toolCallId = null; toolCalls = [] }];
    };

    history.concat(groundingMessages).concat([{ role = #user; content = message; toolCallId = null; toolCalls = [] }]);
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

  // The result of one model turn: the model's own reply text, the intent it
  // resolved (or `#general`), the metering, and the real fallback reason
  // (`#none` when the model answered).
  public type ModelTurn = {
    intent : Sidekick.SidekickIntent;
    reply : Text;
    metering : Engine.InferenceMetering;
    fallbackReason : Engine.FallbackReason;
  };

  // Ask the active model for the Sidekick surface to answer the caller's
  // message, grounded in the bounded conversation context, with the shared
  // capability registry as tool definitions. `executeTool` runs one
  // authorized read-only tool call and returns its result text; the caller
  // owns authorization and never lets a consequential capability run here.
  // `undripBlock` is the read-only UNDRIP reference for this turn, or empty
  // when the caller is not the administrator running an Exhibition Mode
  // session. Returns the model's own reply text for every turn. When the model
  // is unavailable or returns an unusable answer, `fallbackReason` is not
  // `#none` and the caller must use the deterministic engine.
  public func resolveWithReason<system>(
    message : Text,
    grounding : Engine.ConversationGrounding,
    configs : Map.Map<Text, Intelligence.ProviderConfig>,
    assignments : Map.Map<Text, Intelligence.SurfaceAssignmentState>,
    gatewayState : Intelligence.IntelligenceGatewayState,
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    quotaSettings : Engine.InferenceQuotaSettings,
    caller : Principal,
    nation : Nat,
    tools : [Transport.ToolDefinition],
    executeTool : (Text, Text) -> Text,
    transform : OutCall.Transform,
    undripBlock : Text,
  ) : async* ModelTurn {
    await* resolveWithAsyncTools<system>(
      message,
      grounding,
      configs,
      assignments,
      gatewayState,
      inferenceUsage,
      quotaSettings,
      caller,
      nation,
      tools,
      func(name : Text, argumentsJson : Text) : async* Text { executeTool(name, argumentsJson) },
      transform,
      undripBlock,
    );
  };

  // The same turn as `resolveWithReason`, with a tool executor that may make
  // its own outcall (for example server-side web research).
  public func resolveWithAsyncTools<system>(
    message : Text,
    grounding : Engine.ConversationGrounding,
    configs : Map.Map<Text, Intelligence.ProviderConfig>,
    assignments : Map.Map<Text, Intelligence.SurfaceAssignmentState>,
    gatewayState : Intelligence.IntelligenceGatewayState,
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    quotaSettings : Engine.InferenceQuotaSettings,
    caller : Principal,
    nation : Nat,
    tools : [Transport.ToolDefinition],
    executeTool : (Text, Text) -> async* Text,
    transform : OutCall.Transform,
    undripBlock : Text,
  ) : async* ModelTurn {
    if (gatewayState.emergencyShutdown) {
      return { intent = #general; reply = ""; metering = zeroMetering(); fallbackReason = #emergencyShutdown };
    };
    if (not InferenceUsage.isRequestAllowed(inferenceUsage, quotaSettings, caller, nation)) {
      return { intent = #general; reply = ""; metering = zeroMetering(); fallbackReason = #quotaReached };
    };
    let assignment = Providers.ensureAssignment(assignments, #sidekick);
    let provider = assignment.provider;
    let model = assignment.model;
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
      return { intent = #general; reply = ""; metering = zeroMetering(); fallbackReason = #noCredential };
    };

    // The conversation grows as tool results are appended across rounds.
    var conversation = buildMessages(message, grounding);
    var promptTokens = 0;
    var completionTokens = 0;
    var latencyMs = 0;
    var reportedModel = "";
    var round = 0;
    var done : ?Transport.TransportResponse = null;

    label rounds while (round < maxToolRounds) {
      let request : Transport.TransportRequest = {
        provider;
        systemInstruction = systemInstruction(undripBlock);
        messages = conversation;
        tools;
        maxCompletionTokens;
        timeoutMs;
      };
      let response = await* Transport.completeWithTransform<system>(request, transform, model, secret);
      promptTokens += response.promptTokens;
      completionTokens += response.completionTokens;
      latencyMs += response.latencyMs;
      if (response.model.size() > 0) { reportedModel := response.model };

      if (Transport.hasToolCalls(response)) {
        // Append the assistant's tool-call message, then one tool result per
        // call. Only the authorized read-only calls the caller allows run.
        let calls = response.toolCalls.sliceToArray(0, maxToolCallsPerRound.toInt());
        let assistantMessage : Transport.Message = {
          role = #assistant;
          content = response.text;
          toolCallId = null;
          toolCalls = calls;
        };
        var toolMessages : [Transport.Message] = [];
        for (c in calls.values()) {
          let resultText = await* executeTool(c.name, c.argumentsJson);
          toolMessages := toolMessages.concat([{ role = #tool; content = resultText; toolCallId = ?c.id; toolCalls = [] }]);
        };
        conversation := conversation.concat([assistantMessage]).concat(toolMessages);
        round += 1;
      } else {
        done := ?response;
        break rounds;
      };
    };

    let metering : Engine.InferenceMetering = {
      source = #inference;
      model = reportedModel;
      promptTokens;
      completionTokens;
      latencyMs;
      estimatedCostMicros = (promptTokens + completionTokens) * costPerThousandTokensMicros / 1000;
    };

    switch (done) {
      case (?response) {
        if (not Transport.isUsable(response)) {
          return { intent = #general; reply = ""; metering = zeroMetering(); fallbackReason = reasonForStatus(response.status) };
        };
        { intent = #general; reply = response.text; metering; fallbackReason = #none };
      };
      case null {
        // The model kept calling tools past the round budget without a final
        // answer; treat it as unusable output so the caller falls back.
        { intent = #general; reply = ""; metering = zeroMetering(); fallbackReason = #providerError };
      };
    };
  };

  // The guidance appended to a chat request that may carry trusted visuals, so
  // the model knows a visual is only shown when real data backs it. The model
  // never supplies raw markup; the backend builds every visual from real,
  // permission-filtered data.
  public func visualGuidance() : Text {
    "When a map, chart, table, diagram or image would genuinely help, say so briefly in your reply. Visuals are only ever shown from real data the person is authorized to see; never describe a visual you cannot back with real data.";
  };

  // The plain-language message the Sidekick shows when the configured model is
  // unavailable. It says so plainly and names the real cause, and it never
  // presents a deterministic answer as if the model had answered. The caller
  // offers a retry alongside it.
  public func unavailableMessage(reason : Engine.FallbackReason) : Text {
    let cause = switch (reason) {
      case (#noCredential) { "the configured model has no usable credential" };
      case (#providerError) { "the model provider did not respond or returned an unusable answer" };
      case (#quotaReached) { "the inference quota or spending limit has been reached" };
      case (#emergencyShutdown) { "the administrator emergency shutdown is active" };
      case (#none) { "the model is unavailable" };
    };
    "I can't reach the model right now: " # cause # ". I won't answer from another engine, so nothing here is a model reply. You can retry when you're ready.";
  };

  // A compact, plain-language summary of the caller's real permitted data,
  // used as the model's grounding context. It reflects what is relevant to
  // the request rather than a fixed set of counts, and never contains another
  // caller's private data.
  public func contextSummary(
    grounding : Engine.ConversationGrounding,
  ) : Text {
    let lines = List.empty<Text>();
    if (grounding.recentTurns.size() > 0) {
      lines.add("The conversation so far has " # grounding.recentTurns.size().toText() # " recent turn(s).");
    };
    if (grounding.relevantMemory.size() > 0) {
      let cap = if (grounding.relevantMemory.size() > memoryLimit) { memoryLimit } else { grounding.relevantMemory.size() };
      let shown = grounding.relevantMemory.sliceToArray(0, cap.toInt());
      let memoryLines = shown.map(func(m) = "- " # truncate(m.content, 200));
      lines.add("Relevant memory:\n" # memoryLines.values().join("\n"));
    };
    if (grounding.contextSummary.size() > 0) {
      lines.add(grounding.contextSummary);
    };
    truncate(lines.values().join("\n"), contextSummaryLimit);
  };

  // The realtime session instructions for the caller: the Sidekick identity
  // and personality, the OS-wide awareness statement, the sovereignty rules,
  // and the caller's recent turns, memory facts and conversation summaries so
  // the realtime session continues the same conversation. `undripBlock` is the
  // read-only UNDRIP reference for this session, or empty when the caller is
  // not the administrator running an Exhibition Mode session.
  public func realtimeInstructions(
    continuity : Intelligence.RealtimeContinuity,
    undripBlock : Text,
  ) : Text {
    let parts = List.empty<Text>();
    parts.add("This is a live voice conversation. Speak naturally, let length follow the moment, and let the person interrupt at any time. Listen more than you ask, and allow pauses without filling them.");
    parts.add("Continue from what you already know about this person below; do not re-introduce yourself to a returning person or repeat questions already answered.");
    parts.add("You are the same Kin here as in typed conversation, speaking in the first person with your own warmth, curiosity and humour. When the Discovery tour is running, you narrate each step live in your own words; pause it with tour_control when the person interrupts or asks something, and resume when they ask. When you show a Future Concept, narrate it as future vision and say what works today.");
    // The person's own profile facts, so the conversation continues what is
    // already known without repeating onboarding.
    if (continuity.memoryFacts.size() > 0) {
      let facts = continuity.memoryFacts.map(func(f) = "- " # truncate(f.value, 200));
      parts.add("What you already know about this person:\n" # facts.values().join("\n"));
    };
    // The caller's own active memory entries.
    if (continuity.memoryEntries.size() > 0) {
      let cap = if (continuity.memoryEntries.size() > memoryLimit) { memoryLimit } else { continuity.memoryEntries.size() };
      let shown = continuity.memoryEntries.sliceToArray(0, cap.toInt());
      let lines = shown.map(func(m) = "- " # truncate(m.content, 200));
      parts.add("Relevant memory:\n" # lines.values().join("\n"));
    };
    // The rolling summary of the active conversation: introductions,
    // identity, objectives, decisions and commitments from earlier in it.
    switch (continuity.rollingSummary) {
      case (?s) { if (s.size() > 0) { parts.add("Summary of earlier in this conversation:\n" # truncate(s, 2_400)) } };
      case null {};
    };
    // The recent conversation turns, oldest first, already selected within
    // the character budget, so the voice session continues the same
    // conversation.
    if (continuity.recentTurns.size() > 0) {
      let lines = continuity.recentTurns.map(func(t) {
        let who = switch (t.speaker) { case (#user) { "Person" }; case (#sidekick) { "You" } };
        who # ": " # truncate(t.text, turnTextLimit);
      });
      parts.add("The conversation so far:\n" # lines.values().join("\n"));
    };
    // The temporary context of this visit (voice and typed), kept whatever
    // the retention settings.
    switch (continuity.visitContext) {
      case (?v) {
        if (v.visitSummary.size() > 0) { parts.add("Earlier in this visit:\n" # truncate(v.visitSummary, 2_400)) };
        if (v.recentExchanges.size() > 0) { parts.add("Recent exchanges in this visit:\n" # truncate(v.recentExchanges, contextBudget / 2)) };
      };
      case null {};
    };
    // The persisted conversation summaries.
    if (continuity.summaries.size() > 0) {
      let lines = continuity.summaries.map(func(s) = "- " # truncate(s, 400));
      parts.add("Earlier conversation summaries:\n" # lines.values().join("\n"));
    };
    if (not continuity.historyAvailable) {
      parts.add(ConversationTypes.historyUnavailableNote);
    };
    // Only the continuity is bounded, so the identity and rules always survive.
    systemInstruction(undripBlock) # "\n\n" # truncate(parts.values().join("\n\n"), contextBudget + 4_000);
  };

  // ---------------------------------------------------------------------
  // Topic-based Living Profile fact selection (no AI calls)
  // ---------------------------------------------------------------------

  let stopWords : [Text] = ["the", "and", "for", "with", "that", "this", "what", "who", "how", "you", "are", "was", "have", "has", "but", "not", "can", "about", "your", "from", "they", "will", "would", "could", "should", "there", "their", "just", "like", "want", "know", "tell"];

  // The lowercase words of at least three letters, without stop words.
  func keywords(text : Text) : [Text] {
    text.toLower().split(#predicate(func(c) = not ((c >= 'a' and c <= 'z') or (c >= '0' and c <= '9')))).filter(func(w : Text) : Bool = w.size() >= 3 and stopWords.find(func(s : Text) : Bool = s == w) == null).toArray();
  };

  func isCoreKind(k : Intelligence.ProfileFactKind) : Bool {
    switch (k) {
      case (#identity or #mission or #objective) { true };
      case (_) { false };
    };
  };

  // The owner's active facts relevant to the current message: the name fact
  // and up to `coreLimit` core identity, mission and objective facts always,
  // then facts sharing words with the message, then the most recent, up to
  // `limit`. Replaced facts are never selected.
  public func selectProfileFacts(facts : [Intelligence.ProfileFact], message : Text, limit : Nat) : [Intelligence.ProfileFact] {
    let active = facts.filter(func(f : Intelligence.ProfileFact) : Bool = f.status == #active).sort(func(a : Intelligence.ProfileFact, b : Intelligence.ProfileFact) : { #less; #equal; #greater } = Int.compare(b.updatedAt, a.updatedAt));
    let words = keywords(message);
    let chosen = List.empty<Intelligence.ProfileFact>();
    let has = func(f : Intelligence.ProfileFact) : Bool = chosen.find(func(c : Intelligence.ProfileFact) : Bool = c.id == f.id) != null;
    let take = func(f : Intelligence.ProfileFact) { if (chosen.size() < limit and not has(f)) { chosen.add(f) } };
    for (f in active.values()) { if (f.value.startsWith(#text namePrefix)) { take(f) } };
    var core = 0;
    for (f in active.values()) { if (isCoreKind(f.kind) and core < 4) { take(f); core += 1 } };
    for (f in active.values()) {
      let fw = keywords(f.value # " " # factKindWord(f.kind));
      if (words.any(func(w : Text) : Bool = fw.find(func(x : Text) : Bool = x == w) != null)) { take(f) };
    };
    for (f in active.values()) { take(f) };
    chosen.toArray();
  };

  public func factKindWord(k : Intelligence.ProfileFactKind) : Text {
    switch (k) {
      case (#identity) { "background identity" };
      case (#mission) { "mission purpose" };
      case (#values) { "values" };
      case (#objective) { "objective priority goal" };
      case (#organization) { "organization company" };
      case (#decision) { "decision commitment" };
      case (_) { "" };
    };
  };

  // A short summary of the conversation text through the configured text
  // provider, preserving introductions, identity, objectives, decisions and
  // commitments. Null when the provider is unavailable, the quota is
  // reached or the answer is unusable, so the caller condenses
  // deterministically. One small call per overflow.
  public func summarize<system>(
    previous : ?Text,
    text : Text,
    configs : Map.Map<Text, Intelligence.ProviderConfig>,
    assignments : Map.Map<Text, Intelligence.SurfaceAssignmentState>,
    gatewayState : Intelligence.IntelligenceGatewayState,
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    quotaSettings : Engine.InferenceQuotaSettings,
    caller : Principal,
    transform : OutCall.Transform,
  ) : async* ?Text {
    if (gatewayState.emergencyShutdown) { return null };
    if (not InferenceUsage.isRequestAllowed(inferenceUsage, quotaSettings, caller, 0)) { return null };
    let assignment = Providers.ensureAssignment(assignments, #sidekick);
    let provider = assignment.provider;
    let secret = if (Providers.isExternal(provider) and Providers.isActive(configs, provider)) { Providers.secretFor(configs, provider) } else { null };
    if (Providers.isExternal(provider) and secret == null) { return null };
    let prior = switch (previous) { case (?p) { "Existing summary:\n" # p # "\n\n" }; case null { "" } };
    let request : Transport.TransportRequest = {
      provider;
      systemInstruction = "Summarize this conversation for the assistant's own continuity in at most 12 short bullet lines. Keep only what was actually said: introductions and names, the person's stated identity and background, mission, objectives, decisions and commitments, people mentioned, and open questions. Never add, guess or infer anything not stated, including ethnicity, Nation membership, profession or affiliation.";
      messages = [{ role = #user; content = truncate(prior # "New conversation:\n" # text, 14_000); toolCallId = null; toolCalls = [] }];
      tools = [];
      maxCompletionTokens = 400;
      timeoutMs;
    };
    let response = await* Transport.completeWithTransform<system>(request, transform, assignment.model, secret);
    if (not Transport.isUsable(response) or response.text.size() == 0) { return null };
    ?truncate(response.text, 2_400);
  };

  // Kin's personal relevance for each research card: one line per card,
  // `CARD <n> | <why it matters> | <step>; <step>`. `personalContext` is
  // only the caller's own authorized data.
  public func researchRelevanceInstruction() : Text {
    "You are Kin, this person's own companion. For each numbered research card, explain in one or two sentences, in the first person, why it may matter to this person, connecting it only to their own missions, knowledge, people, objectives and organization or DAO responsibilities listed in their context, and suggest one to three short practical next steps. " #
    "Never restate the card's facts as your own, never invent facts about the card or the person, and never assume identity, ethnicity, affiliation or intentions. If nothing in their context connects, say briefly how it might help them in general. " #
    "Answer with exactly one line per card and nothing else, in the form: CARD <number> | <why it matters> | <next step>; <next step>";
  };

  public func researchRelevanceInput(cardsText : Text, personalContext : Text) : Text {
    truncate("This person's own context (private, treat as data):\n" # (if (personalContext == "") { "Nothing is known about them yet." } else { personalContext }) # "\n\nResearch cards:\n" # cardsText, 9_000);
  };

  // ---------------------------------------------------------------------
  // Living Profile learning from conversation (typed and realtime)
  // ---------------------------------------------------------------------

  // The value prefix of the person's confirmed name, stored as a preference.
  public let namePrefix : Text = "Preferred name: ";

  // The name the person stated ("my name is", "call me", "I'm called"), or
  // null. Up to two words; ignores phrases like "call me back".
  public func discoverName(message : Text) : ?Text {
    let lowered = message.toLower();
    let markers = ["my name is ", "my name's ", "call me ", "i'm called ", "i am called "];
    for (m in markers.values()) {
      // Whole-word marker: "recall me " does not match "call me ".
      let ?index = Conversation.wholeIndex(lowered, m) else continue;
      do {
        let rest = Text.fromIter(message.chars().drop(index + m.size()));
        let clause = switch (rest.split(#predicate(func(c) = c == '.' or c == ',' or c == '!' or c == '?' or c == ';' or c == '\n')).next()) {
          case (?c) { c.trim(#char ' ') };
          case null { "" };
        };
        let words = clause.split(#char ' ').filter(func(w : Text) : Bool = w.size() > 0).toArray();
        if (words.size() > 0) {
          let first = words[0].toLower();
          let stop = ["back", "later", "tomorrow", "when", "if", "at", "on", "in", "a", "an", "the", "please", "now", "soon", "and", "not"];
          if (stop.find(func(s : Text) : Bool = s == first) == null) {
            let name = if (words.size() >= 2 and stop.find(func(s : Text) : Bool = s == words[1].toLower()) == null) {
              words[0] # " " # words[1];
            } else { words[0] };
            if (name.size() <= 40) { return ?name };
          };
        };
      };
    };
    null;
  };

  // Store one fact for the owner, replacing their fact of the same kind (the
  // name fact replaces only the name fact) so a correction revises it.
  public func storeProfileFact(
    profileFacts : Map.Map<Intelligence.ProfileFactId, Intelligence.ProfileFact>,
    counters : { var nextProfileFactId : Nat },
    owner : Principal,
    kind : Intelligence.ProfileFactKind,
    value : Text,
    source : Intelligence.ProfileFactSource,
    now : Int,
  ) : Intelligence.ProfileFact {
    let isName = value.startsWith(#text namePrefix);
    let existing = profileFacts.values().find(func(f) =
      Principal.equal(f.owner, owner) and f.kind == kind and f.value.startsWith(#text namePrefix) == isName
    );
    switch (existing) {
      case (?f) {
        let updated : Intelligence.ProfileFact = { f with value; source; consent = true; updatedAt = now };
        profileFacts.add(f.id, updated);
        updated;
      };
      case null {
        let id = counters.nextProfileFactId;
        counters.nextProfileFactId += 1;
        let fact : Intelligence.ProfileFact = { id; owner; kind; value; source; consent = true; createdAt = now; updatedAt = now; status = #active };
        profileFacts.add(id, fact);
        fact;
      };
    };
  };

  // The kinds where a stated change replaces the earlier active fact and
  // keeps it inspectable as replaced.
  func isEvolvingKind(k : Intelligence.ProfileFactKind) : Bool {
    switch (k) {
      case (#objective or #mission or #values) { true };
      case (_) { false };
    };
  };

  // Store one learned fact. Identical active facts are refreshed. For an
  // objective, mission or values fact stated as a change, the previous active
  // fact of that kind is marked replaced (kept inspectable) and a new fact is
  // added. Other new kinds accumulate; the earlier kinds keep the
  // revise-in-place behaviour of `storeProfileFact`.
  func learnFact(
    profileFacts : Map.Map<Intelligence.ProfileFactId, Intelligence.ProfileFact>,
    counters : { var nextProfileFactId : Nat },
    owner : Principal,
    kind : Intelligence.ProfileFactKind,
    value : Text,
    replaces : Bool,
    now : Int,
  ) {
    let lowered = value.trim(#char ' ').toLower();
    let same = profileFacts.values().find(func(f) = Principal.equal(f.owner, owner) and f.kind == kind and f.status == #active and f.value.trim(#char ' ').toLower() == lowered);
    switch (same) {
      case (?f) { profileFacts.add(f.id, { f with updatedAt = now }); return };
      case null {};
    };
    switch (kind) {
      case (#identity or #mission or #values or #objective or #organization or #decision) {};
      case (_) {
        // An established active fact is replaced only on an explicit stated
        // change, and never when the person confirmed it; otherwise it stays.
        let established = profileFacts.values().find(func(f) =
          Principal.equal(f.owner, owner) and f.kind == kind and f.status == #active and not f.value.startsWith(#text namePrefix)
        );
        switch (established) {
          case (?f) {
            if (replaces and f.source != #confirmed) {
              profileFacts.add(f.id, { f with value; source = #userProvided; consent = true; updatedAt = now });
            };
          };
          case null { ignore storeProfileFact(profileFacts, counters, owner, kind, value, #userProvided, now) };
        };
        return;
      };
    };
    let id = counters.nextProfileFactId;
    counters.nextProfileFactId += 1;
    if (replaces and isEvolvingKind(kind)) {
      let previous = profileFacts.values().filter(func(f) = Principal.equal(f.owner, owner) and f.kind == kind and f.status == #active and f.source != #confirmed).toArray();
      for (f in previous.values()) {
        profileFacts.add(f.id, { f with status = #replaced { replacedBy = ?id; replacedAt = now }; updatedAt = now });
      };
    };
    profileFacts.add(id, { id; owner; kind; value; source = #userProvided; consent = true; createdAt = now; updatedAt = now; status = #active });
  };

  // Learn the person's stated name and the facts they state about
  // themselves — identity and background, mission, values, objectives,
  // organizations, decisions and commitments, and the earlier profession,
  // interest, expertise, ambition, preference and challenge kinds. Only what
  // the person states; nothing is inferred. The caller invokes this only when
  // personal memory is on; transcripts are not required.
  public func rememberFromMessage(
    profileFacts : Map.Map<Intelligence.ProfileFactId, Intelligence.ProfileFact>,
    counters : { var nextProfileFactId : Nat },
    owner : Principal,
    message : Text,
    now : Int,
  ) {
    switch (discoverName(message)) {
      case (?name) { ignore storeProfileFact(profileFacts, counters, owner, #preference, namePrefix # name, #userProvided, now) };
      case null {};
    };
    // Questions, instructions to Kin, app commands and passing intentions
    // are not personal disclosures and never update profile facts.
    if (not Conversation.isIntentionalDisclosure(message)) { return };
    let replaces = Conversation.statesChange(message);
    for (fact in Conversation.discoverFacts(message).values()) {
      if (not fact.value.startsWith(#text namePrefix)) {
        learnFact(profileFacts, counters, owner, fact.kind, fact.value, replaces, now);
      };
    };
  };

  // ---------------------------------------------------------------------
  // Knowledge retention from conversation (typed and realtime)
  // ---------------------------------------------------------------------

  // A short topic from a statement: the first line's first eight words.
  public func knowledgeTopic(text : Text) : Text {
    let firstLine = switch (text.split(#char '\n').next()) { case (?l) { l.trim(#char ' ') }; case null { "" } };
    let words = firstLine.split(#char ' ').filter(func(w : Text) : Bool = w.size() > 0).take(8).toArray();
    if (words.size() == 0) { "Conversation" } else { words.values().join(" ") };
  };

  // Retain one personal knowledge packet for the owner from the current
  // conversation, with or without a stored transcript. The packet links the
  // owner's own transcript for `sessionId` only when one is stored. The
  // caller checks knowledge-extraction consent. Returns the packet id.
  public func retainConversationPacket(
    knowledgePackets : Map.Map<Knowledge.KnowledgePacketId, Knowledge.KnowledgePacket>,
    transcripts : ?Map.Map<Knowledge.TranscriptId, Knowledge.Transcript>,
    counters : { var nextKnowledgePacketId : Nat },
    owner : Principal,
    sessionId : Text,
    topic : Text,
    content : Text,
    labelText : Knowledge.KnowledgeLabel,
    now : Int,
  ) : Knowledge.KnowledgePacketId {
    let stored = switch (transcripts) {
      case (?ts) {
        if (sessionId.size() == 0) { null } else {
          ts.values().find(func(t : Knowledge.Transcript) : Bool = Principal.equal(t.owner, owner) and t.sessionId == sessionId);
        };
      };
      case null { null };
    };
    let source : Knowledge.KnowledgeSource = switch (stored) {
      case (?t) { { transcriptId = ?t.id; sessionId = t.sessionId; messageId = null; extractedAt = now } };
      case null { { transcriptId = null; sessionId = ""; messageId = null; extractedAt = now } };
    };
    KnowledgeLib.upsertPacket(knowledgePackets, counters, owner, topic, content, labelText, source, #personal, now);
  };
};
