import Map "mo:core/Map";

module {
  // Administrator Intelligence Gateway — the provider configuration now records
  // when the last connection test ran (`lastTestAt`) and the last real failure
  // reason (`lastFailureReason`), so Settings can report the actual provider
  // connection status instead of a generic label.
  //
  // Adds both fields to every stored provider configuration. Existing records
  // were written before the fields existed: `lastTestAt` starts as null (no
  // test time was ever recorded), and `lastFailureReason` is derived from the
  // existing `lastTest` outcome — a failed test carries its message forward as
  // the failure reason, a succeeded test (or no test) has none.
  //
  // This migration uses the subset form: it lists only the changed top-level
  // field, so every other stable field carries through unchanged. Migrations
  // must be self-contained (no project imports), so these mirror — but do not
  // import from — the project types.

  type ProviderId = {
    #caffeineInference;
    #openAI;
    #anthropic;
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

  // The old stored provider configuration (no `lastTestAt` / `lastFailureReason`).
  type OldProviderConfig = {
    provider : ProviderId;
    var model : Text;
    var activation : ProviderActivationState;
    var lastTest : ?ConnectionTestResult;
    var statusLabel : Text;
    var credential : CredentialView;
    var secret : ?Text;
  };

  // The new stored provider configuration (with both new fields).
  type NewProviderConfig = {
    provider : ProviderId;
    var model : Text;
    var activation : ProviderActivationState;
    var lastTest : ?ConnectionTestResult;
    var lastTestAt : ?Int;
    var lastFailureReason : ?Text;
    var statusLabel : Text;
    var credential : CredentialView;
    var secret : ?Text;
  };

  public type OldActor = {
    intelligenceProviderConfigs : Map.Map<Text, OldProviderConfig>;
  };

  public type NewActor = {
    intelligenceProviderConfigs : Map.Map<Text, NewProviderConfig>;
  };

  public func migration(old : OldActor) : NewActor {
    let intelligenceProviderConfigs = old.intelligenceProviderConfigs.map<Text, OldProviderConfig, NewProviderConfig>(
      func(_key, config) {
        let lastFailureReason : ?Text = switch (config.lastTest) {
          case (?#failed({ message })) { ?message };
          case (_) { null };
        };
        {
          provider = config.provider;
          var model = config.model;
          var activation = config.activation;
          var lastTest = config.lastTest;
          var lastTestAt = null;
          var lastFailureReason = lastFailureReason;
          var statusLabel = config.statusLabel;
          var credential = config.credential;
          var secret = config.secret;
        };
      },
    );
    { intelligenceProviderConfigs };
  };
};
