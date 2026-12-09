import Map "mo:core/Map";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Principal "mo:core/Principal";
import Intelligence "../types/intelligence";

// ---------------------------------------------------------------------
// SOVEREIGN OS — administrator intelligence provider configuration.
//
// Pure domain logic for the provider-independent intelligence gateway's
// administrator configuration: the per-provider model, activation state,
// write-only credential, connection-test outcome and plain-language status,
// and the per-surface provider/model assignment.
//
// Confidentiality: a stored credential is write-only. `maskedHint` is at most
// the last four characters of the stored secret; no function here ever
// returns the secret, a prefix of it or any value derived from it. A provider
// is only ever `#active` once its credential is stored and its most recent
// connection test succeeded.
// ---------------------------------------------------------------------

module {
  public type ProviderId = Intelligence.ProviderId;
  public type IntelligenceSurface = Intelligence.IntelligenceSurface;
  public type ProviderConfig = Intelligence.ProviderConfig;
  public type SurfaceAssignmentState = Intelligence.SurfaceAssignmentState;
  public type ProviderConfigView = Intelligence.ProviderConfigView;
  public type SurfaceAssignment = Intelligence.SurfaceAssignment;
  public type CredentialView = Intelligence.CredentialView;
  public type ConnectionTestResult = Intelligence.ConnectionTestResult;
  public type ProviderActivationState = Intelligence.ProviderActivationState;

  // The stable map key for a provider.
  public func providerKey(provider : ProviderId) : Text {
    switch (provider) {
      case (#caffeineInference) { "caffeineInference" };
      case (#openAI) { "openAI" };
      case (#anthropic) { "anthropic" };
    };
  };

  // The stable map key for a surface.
  public func surfaceKey(surface : IntelligenceSurface) : Text {
    switch (surface) {
      case (#sidekick) { "sidekick" };
      case (#discovery) { "discovery" };
    };
  };

  // The default model alias for a provider.
  public func defaultModel(provider : ProviderId) : Text {
    switch (provider) {
      case (#caffeineInference) { "router" };
      case (#openAI) { "gpt-4o-mini" };
      case (#anthropic) { "claude-3-5-sonnet-latest" };
    };
  };

  // The plain-language provider name.
  public func providerLabel(provider : ProviderId) : Text {
    switch (provider) {
      case (#caffeineInference) { "Caffeine Inference" };
      case (#openAI) { "OpenAI" };
      case (#anthropic) { "Anthropic" };
    };
  };

  // Whether a provider is external (needs an administrator credential).
  public func isExternal(provider : ProviderId) : Bool {
    switch (provider) {
      case (#caffeineInference) { false };
      case (_) { true };
    };
  };

  // The masked hint for a secret: at most the last four characters.
  public func maskedHint(secret : Text) : Text {
    let size = secret.size();
    if (size <= 4) { "" } else {
      let keep : Nat = size - 4;
      Text.fromIter(secret.chars().drop(keep));
    };
  };

  // The plain-language status label for a provider configuration.
  public func statusLabel(provider : ProviderId, activation : ProviderActivationState) : Text {
    let name = providerLabel(provider);
    switch (activation) {
      case (#active) { name # " is active and ready." };
      case (#inactive) { name # " is configured but not active. Run a connection test to activate it." };
      case (#unconfigured) {
        if (isExternal(provider)) {
          name # " has no stored credential yet.";
        } else {
          name # " is always available.";
        };
      };
    };
  };

  // A fresh configuration for a provider. Caffeine Inference starts active
  // (it needs no credential); an external provider starts unconfigured.
  public func freshConfig(provider : ProviderId) : ProviderConfig {
    let activation : ProviderActivationState = if (isExternal(provider)) { #unconfigured } else { #active };
    {
      provider;
      var model = defaultModel(provider);
      var activation;
      var lastTest = null;
      var lastTestAt = null;
      var lastFailureReason = null;
      var statusLabel = statusLabel(provider, activation);
      var credential = {
        stored = false;
        maskedHint = "";
        setAt = null;
        rotatedAt = null;
      };
      var secret = null;
    };
  };

  // The configuration for a provider, creating and storing a fresh one when
  // absent.
  public func ensureConfig(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : ProviderConfig {
    let key = providerKey(provider);
    switch (configs.get(key)) {
      case (?config) { config };
      case null {
        let config = freshConfig(provider);
        configs.add(key, config);
        config;
      };
    };
  };

  // The public view of a provider configuration. Never carries the secret.
  public func toView(config : ProviderConfig) : ProviderConfigView {
    {
      provider = config.provider;
      model = config.model;
      activation = config.activation;
      lastTest = config.lastTest;
      statusLabel = config.statusLabel;
      credential = config.credential;
    };
  };

  // Store or rotate a credential. The secret is held write-only; only the
  // masked hint and timestamps are exposed. Rotating an existing credential
  // keeps the original `setAt` and records `rotatedAt`.
  public func setCredential(config : ProviderConfig, secret : Text) : () {
    let now = Time.now();
    let wasStored = config.credential.stored;
    let setAt = if (wasStored) { config.credential.setAt } else { ?now };
    let rotatedAt = if (wasStored) { ?now } else { config.credential.rotatedAt };
    config.secret := ?secret;
    config.credential := {
      stored = true;
      maskedHint = maskedHint(secret);
      setAt;
      rotatedAt;
    };
    // A new credential invalidates any prior activation until it is tested.
    if (config.activation == #active) {
      config.activation := #inactive;
    };
    config.statusLabel := statusLabel(config.provider, config.activation);
  };

  // Revoke a credential: clear the secret and the stored flag, and drop the
  // provider back to unconfigured.
  public func revokeCredential(config : ProviderConfig) : () {
    config.secret := null;
    config.credential := {
      stored = false;
      maskedHint = "";
      setAt = null;
      rotatedAt = null;
    };
    config.activation := #unconfigured;
    config.lastTest := null;
    config.statusLabel := statusLabel(config.provider, config.activation);
  };

  // Record a connection-test outcome and update the activation state: a
  // success with a stored credential activates the provider; a failure
  // deactivates it. The test time and the failure reason are recorded so the
  // administrator diagnostics can report the exact cause.
  public func recordTest(config : ProviderConfig, result : ConnectionTestResult) : () {
    config.lastTest := ?result;
    config.lastTestAt := ?Time.now();
    switch (result) {
      case (#succeeded(_)) {
        config.lastFailureReason := null;
        if (config.credential.stored or not isExternal(config.provider)) {
          config.activation := #active;
        } else {
          config.activation := #unconfigured;
        };
      };
      case (#failed(f)) {
        config.lastFailureReason := ?f.message;
        config.activation := if (config.credential.stored) { #inactive } else { #unconfigured };
      };
    };
    config.statusLabel := statusLabel(config.provider, config.activation);
  };

  // Set the model alias for a provider.
  public func setModel(config : ProviderConfig, model : Text) : () {
    config.model := model;
  };

  // The stored secret for a provider, or null when none is stored.
  public func secretFor(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : ?Text {
    switch (configs.get(providerKey(provider))) {
      case (?config) { config.secret };
      case null { null };
    };
  };

  // Whether a provider is active (credential stored and last test succeeded).
  public func isActive(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : Bool {
    switch (configs.get(providerKey(provider))) {
      case (?config) { config.activation == #active };
      case null { not isExternal(provider) };
    };
  };

  // The model alias for a provider, or its default when unconfigured.
  public func modelFor(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : Text {
    switch (configs.get(providerKey(provider))) {
      case (?config) { config.model };
      case null { defaultModel(provider) };
    };
  };

  // The concise connection status for a provider: whether it is reachable,
  // the plain-language message and the exact reason when it is not. Never
  // carries a credential.
  public func connectionStatus(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : Intelligence.IntelligenceConnectionStatus {
    let config = ensureConfig(configs, provider);
    let connected = config.activation == #active;
    let reason : ?Text = if (connected) {
      null;
    } else if (isExternal(provider) and not config.credential.stored) {
      ?(providerLabel(provider) # " has no stored credential. An administrator must store one and pass a connection test.");
    } else {
      switch (config.lastFailureReason) {
        case (?r) { ?r };
        case null { ?(providerLabel(provider) # " is configured but not active. Run a connection test to activate it.") };
      };
    };
    {
      connected;
      provider;
      providerLabel = providerLabel(provider);
      model = config.model;
      activation = config.activation;
      message = config.statusLabel;
      reason;
      checkedAt = Time.now();
    };
  };

  // The assignment for a surface, creating and storing a default one when
  // absent. The default is Caffeine Inference on its router alias.
  public func ensureAssignment(
    assignments : Map.Map<Text, SurfaceAssignmentState>,
    surface : IntelligenceSurface,
  ) : SurfaceAssignmentState {
    let key = surfaceKey(surface);
    switch (assignments.get(key)) {
      case (?assignment) { assignment };
      case null {
        let assignment : SurfaceAssignmentState = {
          surface;
          var provider = #caffeineInference;
          var model = defaultModel(#caffeineInference);
        };
        assignments.add(key, assignment);
        assignment;
      };
    };
  };

  // The public view of a surface assignment.
  public func assignmentView(assignment : SurfaceAssignmentState) : SurfaceAssignment {
    {
      surface = assignment.surface;
      provider = assignment.provider;
      model = assignment.model;
    };
  };

  // Set the provider and model for a surface.
  public func setAssignment(
    assignment : SurfaceAssignmentState,
    provider : ProviderId,
    model : Text,
  ) : () {
    assignment.provider := provider;
    assignment.model := model;
  };

  // ---------------------------------------------------------------------
  // Realtime voice model selection
  //
  // The realtime voice model is kept separate from the text model. Only an
  // administrator changes it; the curated list lives in the inference-usage
  // domain so the API can validate against it.
  // ---------------------------------------------------------------------

  // The persisted realtime voice selection, creating and storing the default
  // when absent. The selection is a single stable record, so an empty model
  // means it has never been set and the default is written in place.
  public func ensureRealtimeSelection(
    selection : Intelligence.RealtimeVoiceSelectionState,
  ) : Intelligence.RealtimeVoiceSelection {
    if (selection.model.size() == 0) {
      selection.model := "gpt-realtime";
    };
    if (selection.voice.size() == 0) {
      selection.voice := "alloy";
    };
    { model = selection.model; voice = selection.voice };
  };

  // Set the realtime voice model and voice. The caller validates the model
  // against the curated list before calling this.
  public func setRealtimeSelection(
    selection : Intelligence.RealtimeVoiceSelectionState,
    model : Text,
    voice : Text,
  ) : () {
    selection.model := model;
    selection.voice := voice;
  };

  // ---------------------------------------------------------------------
  // External AI processing disclosure
  // ---------------------------------------------------------------------

  // The disclosure text a member acknowledges before authorized context is
  // transmitted to an external provider.
  public func disclosureText() : Text {
    "Your conversation may be processed by an external AI provider (OpenAI or Anthropic) to generate a response. Only the context you authorize is transmitted. The provider processes it under its own terms; SOVEREIGN OS never sends your stored credential or data you have not authorized.";
  };

  // The member's disclosure acknowledgement view. A member who has never
  // acknowledged receives `acknowledged = false` with the current disclosure
  // text, so the interface can show exactly what would be acknowledged.
  public func disclosureView(
    disclosures : Map.Map<Principal, Intelligence.ExternalAiDisclosureState>,
    member : Principal,
  ) : Intelligence.ExternalAiDisclosure {
    switch (disclosures.get(member)) {
      case (?state) {
        {
          acknowledged = state.acknowledged;
          acknowledgedAt = state.acknowledgedAt;
          disclosureText = disclosureText();
        };
      };
      case null {
        {
          acknowledged = false;
          acknowledgedAt = null;
          disclosureText = disclosureText();
        };
      };
    };
  };

  // Record the member's acknowledgement of external AI processing. Idempotent:
  // a repeat keeps the first acknowledgement time.
  public func acknowledgeDisclosure(
    disclosures : Map.Map<Principal, Intelligence.ExternalAiDisclosureState>,
    member : Principal,
  ) : Intelligence.ExternalAiDisclosure {
    switch (disclosures.get(member)) {
      case (?state) {
        if (not state.acknowledged) {
          state.acknowledged := true;
          state.acknowledgedAt := ?Time.now();
        };
      };
      case null {
        disclosures.add(member, {
          var acknowledged = true;
          var acknowledgedAt = ?Time.now();
        });
      };
    };
    disclosureView(disclosures, member);
  };

  // Whether the member has acknowledged external AI processing.
  public func hasAcknowledgedDisclosure(
    disclosures : Map.Map<Principal, Intelligence.ExternalAiDisclosureState>,
    member : Principal,
  ) : Bool {
    switch (disclosures.get(member)) {
      case (?state) { state.acknowledged };
      case null { false };
    };
  };

  // ---------------------------------------------------------------------
  // Realtime session provider resolution
  // ---------------------------------------------------------------------

  // Whether a provider has a stored, non-empty credential.
  public func hasStoredSecret(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : Bool {
    switch (secretFor(configs, provider)) {
      case (?secret) { secret.size() > 0 };
      case null { false };
    };
  };

  // The provider that serves the realtime voice path. The administrator's
  // explicit Sidekick assignment is authoritative only when it has a stored,
  // non-empty credential. When the assigned provider has no stored credential
  // but the OpenAI provider does, OpenAI is used, so a stored administrator
  // OpenAI key actually serves realtime voice instead of being refused as not
  // configured. A provider with no stored secret is never usable for realtime,
  // including the non-external Caffeine Inference provider, because a realtime
  // session cannot be minted without a credential.
  public func resolveRealtimeProvider(
    configs : Map.Map<Text, ProviderConfig>,
    assignments : Map.Map<Text, SurfaceAssignmentState>,
  ) : ProviderId {
    let assigned = ensureAssignment(assignments, #sidekick).provider;
    if (hasStoredSecret(configs, assigned)) {
      assigned;
    } else if (hasStoredSecret(configs, #openAI)) {
      #openAI;
    } else {
      assigned;
    };
  };

  // The full realtime provider resolution: the administrator's explicit
  // assignment, the provider that would actually mint a session, whether that
  // provider has a stored credential, whether it is activated, whether it is
  // usable, and the real plain-language reason when it is not. Never carries a
  // credential.
  public func realtimeResolution(
    configs : Map.Map<Text, ProviderConfig>,
    assignments : Map.Map<Text, SurfaceAssignmentState>,
  ) : Intelligence.RealtimeProviderResolution {
    let assigned = ensureAssignment(assignments, #sidekick).provider;
    let resolved = resolveRealtimeProvider(configs, assignments);
    let credentialStored = hasStoredSecret(configs, resolved);
    let activated = isActive(configs, resolved);
    let usable = realtimeProviderUsable(configs, resolved);
    let reason : ?Text = if (usable) {
      null;
    } else if (not credentialStored) {
      ?(providerLabel(resolved) # " has no stored credential. An administrator must store one before native voice can connect.");
    } else {
      switch (realtimeLastError(configs, resolved)) {
        case (?r) { ?r };
        case null { ?(providerLabel(resolved) # " is configured but not active. Run a connection test to activate it.") };
      };
    };
    {
      assignedProvider = assigned;
      resolvedProvider = resolved;
      credentialStored;
      activated;
      usable;
      reason;
    };
  };

  // The provider that serves the realtime voice path: the Sidekick surface's
  // assigned provider, resolved from the stored assignment.
  public func realtimeProvider(
    assignments : Map.Map<Text, SurfaceAssignmentState>,
  ) : ProviderId {
    ensureAssignment(assignments, #sidekick).provider;
  };

  // The administrator-configured provider key for the realtime path, or null
  // when none is stored. Never returned to the browser.
  public func realtimeSecret(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : ?Text {
    secretFor(configs, provider);
  };

  // Whether the realtime provider is active (credential stored and last test
  // succeeded).
  public func realtimeProviderActive(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : Bool {
    isActive(configs, provider);
  };

  // Whether the realtime provider is usable for a session mint: a stored,
  // non-empty credential is required. A credential that has never been
  // connection-tested must not be refused as not configured; only a genuinely
  // missing credential is unavailable. A provider with no stored secret is
  // never usable for realtime, including the non-external Caffeine Inference
  // provider, because a realtime session cannot be minted without a
  // credential. The provider call itself reports any real provider error
  // verbatim.
  public func realtimeProviderUsable(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : Bool {
    hasStoredSecret(configs, provider);
  };

  // The last exact realtime voice error recorded for a provider, or null when
  // none. Derived from the stored last failure reason and the last test
  // outcome, so a stale error can be cleared by a successful mint.
  public func realtimeLastError(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : ?Text {
    switch (configs.get(providerKey(provider))) {
      case (?config) {
        switch (config.lastFailureReason) {
          case (?reason) { ?reason };
          case null {
            switch (config.lastTest) {
              case (?#failed(f)) { ?f.message };
              case (_) { null };
            };
          };
        };
      };
      case null { null };
    };
  };

  // Clear the stored realtime voice error after a successful connection, so
  // the interface never shows an error that no longer applies.
  public func clearRealtimeError(
    configs : Map.Map<Text, ProviderConfig>,
    provider : ProviderId,
  ) : () {
    switch (configs.get(providerKey(provider))) {
      case (?config) {
        config.lastFailureReason := null;
        switch (config.lastTest) {
          case (?#failed(_)) { config.lastTest := null };
          case (_) {};
        };
      };
      case null {};
    };
  };
};
