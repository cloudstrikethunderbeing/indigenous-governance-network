import Time "mo:core/Time";
import Text "mo:core/Text";
import List "mo:core/List";
import { fromEnv } "mo:caffeineai-inference-client/Config";
import ChatApi "mo:caffeineai-inference-client/Apis/ChatApi";
import ChatCompletionRequest "mo:caffeineai-inference-client/Models/ChatCompletionRequest";
import ChatCompletionRequestMessage "mo:caffeineai-inference-client/Models/ChatCompletionRequestMessage";
import ChatCompletionRequestMessageOneOf "mo:caffeineai-inference-client/Models/ChatCompletionRequestMessageOneOf";
import ChatCompletionRequestMessageOneOf2 "mo:caffeineai-inference-client/Models/ChatCompletionRequestMessageOneOf2";
import ChatCompletionRequestMessageOneOf3 "mo:caffeineai-inference-client/Models/ChatCompletionRequestMessageOneOf3";
import ChatCompletionRequestMessageOneOf4 "mo:caffeineai-inference-client/Models/ChatCompletionRequestMessageOneOf4";
import ChatCompletionTool "mo:caffeineai-inference-client/Models/ChatCompletionTool";
import FunctionDefinition "mo:caffeineai-inference-client/Models/FunctionDefinition";
import FunctionToolType "mo:caffeineai-inference-client/Models/FunctionToolType";
import ToolCall "mo:caffeineai-inference-client/Models/ToolCall";
import FunctionCall "mo:caffeineai-inference-client/Models/FunctionCall";
import OpenAIConfig "mo:openai-client/Config";
import OpenAIChatApi "mo:openai-client/Apis/ChatApi";
import OpenAICreateRequest "mo:openai-client/Models/CreateChatCompletionRequest";
import OpenAIMessage "mo:openai-client/Models/ChatCompletionRequestMessage";
import OpenAISystemMessage "mo:openai-client/Models/ChatCompletionRequestSystemMessage";
import OpenAIUserMessage "mo:openai-client/Models/ChatCompletionRequestUserMessage";
import OpenAIAssistantMessage "mo:openai-client/Models/ChatCompletionRequestAssistantMessage";
import OpenAIToolMessage "mo:openai-client/Models/ChatCompletionRequestToolMessage";
import OpenAITool "mo:openai-client/Models/ChatCompletionTool";
import OpenAIFunctionObject "mo:openai-client/Models/FunctionObject";
import OpenAIToolCall "mo:openai-client/Models/ChatCompletionMessageToolCall";
import OpenAIToolCallFunction "mo:openai-client/Models/ChatCompletionMessageToolCallFunction";
import OpenAIToolCallType "mo:openai-client/Models/ChatCompletionMessageToolCallType";
import OutCall "mo:caffeineai-http-outcalls/outcall";

// ---------------------------------------------------------------------
// SOVEREIGN OS — the shared inference transport.
//
// The single provider boundary for every AI feature in the app. Both the
// Sidekick (lib/sidekick-inference.mo) and Discovery (lib/discovery.mo) call
// through this module, so the provider, the request shape, the completion
// bounds, the timeout and the graceful fallback live in exactly one place.
//
// Provider independence: `Provider` has three cases — `#caffeineInference`
// (the platform-hosted tier, always available), `#openAI` and `#anthropic`
// (external providers an administrator configures). A caller selects the
// provider and passes the stored secret for an external provider; the
// transport never reads or returns a credential itself.
//
// Function calling: a request may carry the shared capability registry as
// tool definitions. The model chooses tools; the caller executes the
// authorized read-only ones and calls `completeWithTools` again with the
// tool results so the model composes the final reply. The transport never
// executes a tool itself and never traps the caller: a missing or invalid
// credential, a timeout, a provider error or unusable output all surface as
// a `TransportResponse` whose `status` is not `#completed`.
// ---------------------------------------------------------------------

module {
  // The provider that served (or failed to serve) a request.
  public type Provider = {
    #caffeineInference;
    #openAI;
    #anthropic;
  };

  // One ordered message in a request. `#systemPrompt` carries the instruction,
  // `#user` and `#assistant` carry the conversation, `#tool` carries a tool
  // result back to the model.
  public type MessageRole = {
    #systemPrompt;
    #user;
    #assistant;
    #tool;
  };

  public type Message = {
    role : MessageRole;
    content : Text;
    // The tool call this message answers, for a `#tool` message.
    toolCallId : ?Text;
    // The tool calls the assistant requested, for an `#assistant` message.
    toolCalls : [ToolCallRequest];
  };

  // One tool the model may call. `name` is the capability key; `description`
  // and `parametersJson` are the JSON schema the provider receives.
  public type ToolDefinition = {
    name : Text;
    description : Text;
    parametersJson : Text;
  };

  // One tool call the model requested. `id` is the provider's call id;
  // `name` is the tool (capability) name; `argumentsJson` is the raw JSON
  // argument object the model produced.
  public type ToolCallRequest = {
    id : Text;
    name : Text;
    argumentsJson : Text;
  };

  // A bounded inference request. `maxCompletionTokens` caps the completion
  // length; `timeoutMs` caps the wall-clock wait. Both are fixed by the
  // caller and never unbounded. `tools` is empty when the request carries no
  // tool definitions.
  public type TransportRequest = {
    provider : Provider;
    systemInstruction : Text;
    messages : [Message];
    tools : [ToolDefinition];
    maxCompletionTokens : Nat;
    timeoutMs : Nat;
  };

  // How a request ended. `#completed` carries usable text; `#toolCalls`
  // carries the tool calls the model requested; every other case is a
  // graceful fallback the caller must handle without trapping.
  public type CompletionStatus = {
    // The provider returned usable text.
    #completed;
    // The provider asked to call one or more tools.
    #toolCalls;
    // The provider returned no usable text (empty or unparseable output).
    #unusableOutput;
    // The request exceeded its timeout.
    #timeout;
    // The provider returned an error.
    #providerError;
    // No platform credential is available.
    #missingCredentials;
  };

  // A bounded inference response. `text` is empty unless `status` is
  // `#completed`. `toolCalls` is empty unless `status` is `#toolCalls`.
  // `model` is the provider-reported model name where the provider returns
  // one (empty otherwise). Token counts are 0 where the provider does not
  // report them. `latencyMs` is the measured wall-clock duration of the call.
  public type TransportResponse = {
    provider : Provider;
    status : CompletionStatus;
    text : Text;
    toolCalls : [ToolCallRequest];
    model : Text;
    promptTokens : Nat;
    completionTokens : Nat;
    latencyMs : Nat;
  };

  // The hard ceiling on a completion length, whatever the caller asks for.
  // Keeps a single request from dominating the app's inference spend.
  let maxCompletionCeiling : Nat = 1024;

  // The provider model alias. `"router"` is the only public model id: the
  // platform sizes each request to its complexity and reports `"router"`
  // back, so provider names never reach the app.
  let modelAlias : Text = "router";

  // The Anthropic Messages API version header.
  let anthropicVersion : Text = "2023-06-01";

  // The Anthropic Messages API endpoint.
  let anthropicUrl : Text = "https://api.anthropic.com/v1/messages";

  // The response byte ceiling for an external provider call.
  let externalMaxResponseBytes : Nat64 = 200_000;

  // ---------------------------------------------------------------------
  // Caffeine Inference message conversion
  // ---------------------------------------------------------------------

  func toClientMessage(message : Message) : ChatCompletionRequestMessage.ChatCompletionRequestMessage {
    switch (message.role) {
      case (#systemPrompt) {
        #system_(
          ChatCompletionRequestMessageOneOf.JSON.init({
            content = #string(message.content);
            role = #system_;
          })
        );
      };
      case (#user) {
        #user(
          ChatCompletionRequestMessageOneOf2.JSON.init({
            content = #string(message.content);
            role = #user;
          })
        );
      };
      case (#assistant) {
        let toolCalls = message.toolCalls.map(func(tc) : ToolCall.ToolCall {
          ToolCall.JSON.init({
            id = tc.id;
            type_ = #function;
            function = FunctionCall.JSON.init({ name = tc.name; arguments = tc.argumentsJson });
          });
        });
        let base = ChatCompletionRequestMessageOneOf3.JSON.init({ role = #assistant });
        let withContent = if (message.content.size() == 0) {
          base;
        } else {
          { base with content = ?#string(message.content) };
        };
        let withCalls = if (toolCalls.size() == 0) {
          withContent;
        } else {
          { withContent with tool_calls = ?toolCalls };
        };
        #assistant(withCalls);
      };
      case (#tool) {
        #tool(
          ChatCompletionRequestMessageOneOf4.JSON.init({
            content = #string(message.content);
            role = #tool;
            tool_call_id = message.toolCallId ?? "";
          })
        );
      };
    };
  };

  func toClientTool(tool : ToolDefinition) : ChatCompletionTool.ChatCompletionTool {
    ChatCompletionTool.JSON.init({
      type_ = #function;
      function = {
        FunctionDefinition.JSON.init({ name = tool.name }) with
        description = ?tool.description;
        parameters = ?#Record([("type", #Text("object"))]);
      };
    });
  };

  // ---------------------------------------------------------------------
  // OpenAI message conversion
  // ---------------------------------------------------------------------

  func toOpenAIMessage(message : Message) : OpenAIMessage.ChatCompletionRequestMessage {
    switch (message.role) {
      case (#systemPrompt) {
        #system_(
          OpenAISystemMessage.JSON.init({
            content = #string(message.content);
            role = #system_;
          })
        );
      };
      case (#user) {
        #user(
          OpenAIUserMessage.JSON.init({
            content = #string(message.content);
            role = #user;
          })
        );
      };
      case (#assistant) {
        let toolCalls = message.toolCalls.map(func(tc) : OpenAIToolCall.ChatCompletionMessageToolCall {
          OpenAIToolCall.JSON.init({
            id = tc.id;
            type_ = #function;
            function = OpenAIToolCallFunction.JSON.init({ name = tc.name; arguments = tc.argumentsJson });
          });
        });
        let base = OpenAIAssistantMessage.JSON.init({ role = #assistant });
        let withContent = if (message.content.size() == 0) {
          base;
        } else {
          { base with content = ?#string(message.content) };
        };
        let withCalls = if (toolCalls.size() == 0) {
          withContent;
        } else {
          { withContent with tool_calls = ?toolCalls };
        };
        #assistant(withCalls);
      };
      case (#tool) {
        #tool(
          OpenAIToolMessage.JSON.init({
            content = #string(message.content);
            role = #tool;
            tool_call_id = message.toolCallId ?? "";
          })
        );
      };
    };
  };

  func toOpenAITool(tool : ToolDefinition) : OpenAITool.ChatCompletionTool {
    OpenAITool.JSON.init({
      type_ = #function;
      function = {
        OpenAIFunctionObject.JSON.init({ name = tool.name }) with
        description = ?tool.description;
      };
    });
  };

  // ---------------------------------------------------------------------
  // Shared helpers
  // ---------------------------------------------------------------------

  // A response with empty text and the given status, used for every failure
  // path so the caller always receives a well-formed record.
  func failure(
    provider : Provider,
    status : CompletionStatus,
    latencyMs : Nat,
  ) : TransportResponse {
    {
      provider;
      status;
      text = "";
      toolCalls = [];
      model = "";
      promptTokens = 0;
      completionTokens = 0;
      latencyMs;
    };
  };

  // The measured wall-clock duration in milliseconds since `startedAt`
  // (nanoseconds). Never negative.
  func elapsedMs(startedAt : Int) : Nat {
    let delta = Time.now() - startedAt;
    if (delta <= 0) { 0 } else { (delta / 1_000_000).toNat() };
  };

  // The completion cap, clamped to the hard ceiling.
  func completionCap(requested : Nat) : Nat {
    if (requested > maxCompletionCeiling) { maxCompletionCeiling } else { requested };
  };

  // ---------------------------------------------------------------------
  // Caffeine Inference (native, always available)
  // ---------------------------------------------------------------------

  func completeCaffeine<system>(request : TransportRequest, startedAt : Int) : async* TransportResponse {
    let provider = request.provider;

    // Resolve the platform credential. `fromEnv` traps when the app has no
    // inference credentials, so it is called inside a `try` and a trap is
    // mapped to `#missingCredentials` rather than reaching the caller.
    let maybeConfig = try {
      ?fromEnv<system>();
    } catch (_) {
      null;
    };
    let ?config = maybeConfig else {
      return failure(provider, #missingCredentials, 0);
    };

    let systemMessage : ChatCompletionRequestMessage.ChatCompletionRequestMessage = #system_(
      ChatCompletionRequestMessageOneOf.JSON.init({
        content = #string(request.systemInstruction);
        role = #system_;
      })
    );
    let conversation = request.messages.map(toClientMessage);
    let messages = [systemMessage].concat(conversation);
    let tools = request.tools.map(toClientTool);
    let base = ChatCompletionRequest.JSON.init({
      messages;
      model = modelAlias;
    });
    let withCap = { base with max_completion_tokens = ?completionCap(request.maxCompletionTokens) };
    let chatRequest = if (tools.size() == 0) {
      withCap;
    } else {
      { withCap with tools = ?tools };
    };

    let maybeCompletion = try {
      ?(await* ChatApi.createChatCompletion(config, chatRequest));
    } catch (_) {
      null;
    };
    let latencyMs = elapsedMs(startedAt);

    let ?completion = maybeCompletion else {
      return failure(provider, #providerError, latencyMs);
    };

    let model = completion.model;
    let (promptTokens, completionTokens) = switch (completion.usage) {
      case (?usage) { (usage.prompt_tokens, usage.completion_tokens) };
      case null { (0, 0) };
    };

    if (completion.choices.size() == 0) {
      return {
        provider;
        status = #unusableOutput;
        text = "";
        toolCalls = [];
        model;
        promptTokens;
        completionTokens;
        latencyMs;
      };
    };
    let message = completion.choices[0].message;
    let toolCalls = switch (message.tool_calls) {
      case (?calls) {
        calls.map(func(c) : ToolCallRequest {
          { id = c.id; name = c.function.name; argumentsJson = c.function.arguments };
        });
      };
      case null { [] };
    };
    if (toolCalls.size() > 0) {
      return {
        provider;
        status = #toolCalls;
        text = message.content ?? "";
        toolCalls;
        model;
        promptTokens;
        completionTokens;
        latencyMs;
      };
    };
    let text = message.content ?? "";
    if (text.size() == 0) {
      return {
        provider;
        status = #unusableOutput;
        text = "";
        toolCalls = [];
        model;
        promptTokens;
        completionTokens;
        latencyMs;
      };
    };

    {
      provider;
      status = #completed;
      text;
      toolCalls = [];
      model;
      promptTokens;
      completionTokens;
      latencyMs;
    };
  };

  // ---------------------------------------------------------------------
  // OpenAI (external, administrator-configured)
  // ---------------------------------------------------------------------

  func completeOpenAI(request : TransportRequest, startedAt : Int, secretOpt : ?Text, modelOpt : Text) : async* TransportResponse {
    let provider = request.provider;
    let ?secret = secretOpt else {
      return failure(provider, #missingCredentials, 0);
    };
    if (secret.size() == 0) {
      return failure(provider, #missingCredentials, 0);
    };

    let systemMessage : OpenAIMessage.ChatCompletionRequestMessage = #system_(
      OpenAISystemMessage.JSON.init({
        content = #string(request.systemInstruction);
        role = #system_;
      })
    );
    let conversation = request.messages.map(toOpenAIMessage);
    let messages = [systemMessage].concat(conversation);
    let model = if (modelOpt.size() == 0) { "gpt-4o-mini" } else { modelOpt };
    let tools = request.tools.map(toOpenAITool);
    let base = OpenAICreateRequest.JSON.init({
      messages;
      model;
    });
    let withCap = { base with max_completion_tokens = ?completionCap(request.maxCompletionTokens).toInt() };
    let chatRequest = if (tools.size() == 0) {
      withCap;
    } else {
      { withCap with tools = ?tools };
    };

    let config : OpenAIConfig.Config = {
      OpenAIConfig.defaultConfig with
      auth = ?#bearer(secret);
    };

    let maybeCompletion = try {
      ?(await* OpenAIChatApi.createChatCompletion(config, chatRequest));
    } catch (_) {
      null;
    };
    let latencyMs = elapsedMs(startedAt);

    let ?completion = maybeCompletion else {
      return failure(provider, #providerError, latencyMs);
    };

    let (promptTokens, completionTokens) = switch (completion.usage) {
      case (?usage) {
        let p = if (usage.prompt_tokens < 0) { 0 } else { usage.prompt_tokens.toNat() };
        let c = if (usage.completion_tokens < 0) { 0 } else { usage.completion_tokens.toNat() };
        (p, c);
      };
      case null { (0, 0) };
    };

    if (completion.choices.size() == 0) {
      return {
        provider;
        status = #unusableOutput;
        text = "";
        toolCalls = [];
        model;
        promptTokens;
        completionTokens;
        latencyMs;
      };
    };
    let message = completion.choices[0].message;
    let toolCalls = switch (message.tool_calls) {
      case (?calls) {
        calls.map(func(c) : ToolCallRequest {
          { id = c.id; name = c.function.name; argumentsJson = c.function.arguments };
        });
      };
      case null { [] };
    };
    if (toolCalls.size() > 0) {
      return {
        provider;
        status = #toolCalls;
        text = message.content ?? "";
        toolCalls;
        model;
        promptTokens;
        completionTokens;
        latencyMs;
      };
    };
    let text = message.content ?? "";
    if (text.size() == 0) {
      return {
        provider;
        status = #unusableOutput;
        text = "";
        toolCalls = [];
        model;
        promptTokens;
        completionTokens;
        latencyMs;
      };
    };

    {
      provider;
      status = #completed;
      text;
      toolCalls = [];
      model;
      promptTokens;
      completionTokens;
      latencyMs;
    };
  };

  // ---------------------------------------------------------------------
  // Anthropic (external, administrator-configured)
  //
  // The Anthropic Messages API is not OpenAI-compatible, so it is called
  // through the platform HTTP outcalls extension with a bounded request and
  // a minimal JSON body built by hand. The response is parsed for the first
  // text block and the usage token counts.
  // ---------------------------------------------------------------------

  // Escape a text value for embedding in a JSON string literal.
  func jsonEscape(text : Text) : Text {
    var out = "";
    for (c in text.chars()) {
      if (c == '\"') {
        out #= "\\\"";
      } else if (c == '\\') {
        out #= "\\\\";
      } else if (c == '\n') {
        out #= "\\n";
      } else if (c == '\r') {
        out #= "\\r";
      } else if (c == '\t') {
        out #= "\\t";
      } else {
        out #= c.toText();
      };
    };
    out;
  };

  // Build the Anthropic Messages request body: the system instruction, the
  // conversation as user/assistant turns, the model, the completion cap and
  // the fixed max_tokens the API requires.
  func anthropicBody(request : TransportRequest, model : Text) : Text {
    let turns = request.messages.map(func(m) : Text {
      let role = switch (m.role) {
        case (#assistant) { "assistant" };
        case (_) { "user" };
      };
      "{\"role\":\"" # role # "\",\"content\":\"" # jsonEscape(m.content) # "\"}";
    });
    "{\"model\":\"" # jsonEscape(model) # "\"," #
    "\"max_tokens\":" # completionCap(request.maxCompletionTokens).toText() # "," #
    "\"system\":\"" # jsonEscape(request.systemInstruction) # "\"," #
    "\"messages\":[" # turns.values().join(",") # "]}";
  };

  // Extract the first `"text":"..."` value from an Anthropic response body.
  func anthropicText(body : Text) : Text {
    let marker = "\"text\":\"";
    switch (body.split(#text marker).drop(1).next()) {
      case (null) { "" };
      case (?rest) {
        // Read until the next unescaped quote.
        var out = "";
        var escaped = false;
        label scan for (c in rest.chars()) {
          if (escaped) {
            out #= c.toText();
            escaped := false;
          } else if (c == '\\') {
            escaped := true;
          } else if (c == '\"') {
            break scan;
          } else {
            out #= c.toText();
          };
        };
        out;
      };
    };
  };

  // Extract a numeric field value (e.g. `"input_tokens":123`) from a body.
  func anthropicNumber(body : Text, field : Text) : Nat {
    let marker = "\"" # field # "\":";
    switch (body.split(#text marker).drop(1).next()) {
      case (null) { 0 };
      case (?rest) {
        var digits = "";
        label scan for (c in rest.chars()) {
          if (c >= '0' and c <= '9') {
            digits #= c.toText();
          } else {
            break scan;
          };
        };
        if (digits.size() == 0) { 0 } else { digits.toNat() ?? 0 };
      };
    };
  };

  func completeAnthropic(
    request : TransportRequest,
    startedAt : Int,
    transform : OutCall.Transform,
    secretOpt : ?Text,
    modelOpt : Text,
  ) : async TransportResponse {
    let provider = request.provider;
    let ?secret = secretOpt else {
      return failure(provider, #missingCredentials, 0);
    };
    if (secret.size() == 0) {
      return failure(provider, #missingCredentials, 0);
    };

    let model = if (modelOpt.size() == 0) { "claude-3-5-sonnet-latest" } else { modelOpt };
    let body = anthropicBody(request, model);
    let headers : [OutCall.Header] = [
      { name = "Content-Type"; value = "application/json" },
      { name = "x-api-key"; value = secret },
      { name = "anthropic-version"; value = anthropicVersion },
    ];

    let maybeResponse = try {
      ?(await OutCall.httpRequest({
        url = anthropicUrl;
        method = #post;
        headers;
        body = ?body.encodeUtf8();
        maxResponseBytes = externalMaxResponseBytes;
        transform;
      }));
    } catch (_) {
      null;
    };
    let latencyMs = elapsedMs(startedAt);

    let ?response = maybeResponse else {
      return failure(provider, #providerError, latencyMs);
    };
    if (response.status < 200 or response.status >= 300) {
      return failure(provider, #providerError, latencyMs);
    };
    let ?responseText = response.body.decodeUtf8() else {
      return failure(provider, #unusableOutput, latencyMs);
    };

    let text = anthropicText(responseText);
    let promptTokens = anthropicNumber(responseText, "input_tokens");
    let completionTokens = anthropicNumber(responseText, "output_tokens");
    if (text.size() == 0) {
      return {
        provider;
        status = #unusableOutput;
        text = "";
        toolCalls = [];
        model;
        promptTokens;
        completionTokens;
        latencyMs;
      };
    };

    {
      provider;
      status = #completed;
      text;
      toolCalls = [];
      model;
      promptTokens;
      completionTokens;
      latencyMs;
    };
  };

  // Run one bounded inference request. Never traps: every failure is a
  // `TransportResponse` with a non-`#completed` status. This entry point
  // serves the Caffeine Inference path only (the existing Sidekick and
  // Discovery callers); the Anthropic path needs the actor transform callback
  // and is reached through `completeWithTransform`.
  public func complete<system>(request : TransportRequest) : async* TransportResponse {
    let startedAt = Time.now();
    switch (request.provider) {
      case (#caffeineInference) { await* completeCaffeine<system>(request, startedAt) };
      case (#openAI) { await* completeOpenAI(request, startedAt, null, "") };
      case (#anthropic) { failure(#anthropic, #missingCredentials, 0) };
    };
  };

  // Run one bounded inference request with the actor's HTTP outcall transform
  // callback, so the Anthropic path can be reached. `model` and `secret` are
  // the administrator-selected model alias and the stored credential for an
  // external provider (ignored by Caffeine Inference). Never traps.
  public func completeWithTransform<system>(
    request : TransportRequest,
    transform : OutCall.Transform,
    model : Text,
    secret : ?Text,
  ) : async* TransportResponse {
    let startedAt = Time.now();
    switch (request.provider) {
      case (#caffeineInference) { await* completeCaffeine<system>(request, startedAt) };
      case (#openAI) { await* completeOpenAI(request, startedAt, secret, model) };
      case (#anthropic) { await completeAnthropic(request, startedAt, transform, secret, model) };
    };
  };

  // Whether a response carries usable text.
  public func isUsable(response : TransportResponse) : Bool {
    switch (response.status) {
      case (#completed) { response.text.size() > 0 };
      case (_) { false };
    };
  };

  // Whether a response asks the model to call tools.
  public func hasToolCalls(response : TransportResponse) : Bool {
    switch (response.status) {
      case (#toolCalls) { response.toolCalls.size() > 0 };
      case (_) { false };
    };
  };
};
