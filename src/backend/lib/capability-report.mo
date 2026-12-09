import Time "mo:core/Time";
import Engine "../types/engine";
import EngineLib "../domains/capability-engine";

// ---------------------------------------------------------------------
// SOVEREIGN OS — the capability report.
//
// A plain-language report of how each capability actually works, so the app
// never presents simulated functionality as real. Every entry names its real
// status (real, model-assisted, deterministic fallback or simulated), the
// model it uses, how memory and tool execution work, how it integrates with
// the backend, what it costs and its known limitations.
// ---------------------------------------------------------------------

module {
  // The model name the platform inference tier reports back.
  let modelName : Text = "router";

  // The report entry for one capability descriptor.
  func entryFor(d : Engine.CapabilityDescriptor) : Engine.CapabilityReportEntry {
    let isSidekick = d.capabilityKey == "sidekick";
    let isCopilot = d.capabilityKey == "copilot";
    let isPreview = d.availability == #preview;
    let status : Engine.CapabilityStatus = if (isSidekick) {
      #modelAssisted;
    } else if (isCopilot) {
      #deterministicFallback;
    } else if (isPreview) {
      #simulated;
    } else {
      #real;
    };
    let model = if (isSidekick) { modelName } else { "" };
    let memory = if (isSidekick) {
      "Conversation turns are stored per caller so the conversation can be resumed; memory is inspectable, correctable, exportable and clearable.";
    } else {
      "No conversational memory is used by this capability.";
    };
    let toolExecution = if (isSidekick) {
      "Reads run through the existing permission-checked backend functions; a consequential action is only proposed and runs through its real backend function after the person confirms it.";
    } else {
      "Runs directly through its own permission-checked backend functions.";
    };
    let backendIntegration = if (isPreview) {
      "Labelled Preview: the interface is present but the operational backend is not yet complete.";
    } else {
      "Integrated with the real backend data and functions for this Nation.";
    };
    let cost = if (isSidekick) {
      "Model-assisted turns use the platform inference tier; deterministic fallback turns cost nothing.";
    } else {
      "No paid external service.";
    };
    let limitations = if (isSidekick) {
      "The model only chooses intent and wording; it never grants permissions, infers authority, casts votes or writes governance state. When the model is unavailable the deterministic fallback answers and the turn is marked as a fallback.";
    } else if (isPreview) {
      "Preview only; not yet operational.";
    } else {
      "None beyond the Nation's own permissions.";
    };
    {
      capabilityKey = d.capabilityKey;
      displayName = d.displayName;
      status;
      modelName = model;
      memoryDescription = memory;
      toolExecutionDescription = toolExecution;
      backendIntegrationDescription = backendIntegration;
      costDescription = cost;
      limitations;
    };
  };

  // Build the full capability report: one entry per capability, plus the
  // actual inference source in use, the model where available, token
  // consumption, latency, estimated cost, current quota and remaining budget,
  // global cap status, and the plain-language limitations.
  public func build(
    inferenceSource : Engine.AnswerSource,
    inferenceModel : Text,
    promptTokens : Nat,
    completionTokens : Nat,
    latencyMs : Nat,
    estimatedCostMicros : Nat,
    quota : Engine.InferenceQuotaStatus,
    limitations : Text,
  ) : Engine.CapabilityReport {
    let entries = EngineLib.catalogue().map(entryFor);
    // The plain-language limitations always state the actual inference source
    // in use, so a fallback answer is never presented as a model answer.
    let sourceNote = switch (inferenceSource) {
      case (#inference) {
        "The platform inference model answered the most recent request.";
      };
      case (#deterministicFallback) {
        "The deterministic fallback answered the most recent request: inference was unavailable, over quota or over the spending cap.";
      };
    };
    let quotaNote = if (quota.globalCapReached) {
      " The global spending cap has been reached, so further requests fall back to the deterministic engine."
    } else {
      ""
    };
    let combined = if (limitations.size() == 0) {
      sourceNote # quotaNote
    } else {
      sourceNote # " " # limitations # quotaNote
    };
    {
      entries;
      generatedAt = Time.now();
      inferenceSource;
      inferenceModel;
      promptTokens;
      completionTokens;
      latencyMs;
      estimatedCostMicros;
      quota;
      limitations = combined;
    };
  };
};
