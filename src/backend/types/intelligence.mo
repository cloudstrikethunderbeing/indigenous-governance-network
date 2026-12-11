// SOVEREIGN OS — Administrator Intelligence Gateway contracts.
//
// Additive to every existing domain. This module declares the shared shapes
// for the provider-independent intelligence gateway that serves both the
// Sidekick conversation surface and the Discovery classifier, plus the
// administrator-managed provider configuration, write-only credentials,
// connection tests, per-surface assignment, metering and quota, answer
// provenance, synchronized drafts, the conversational profile and the
// conversational onboarding additions.
//
// Sovereignty model: AI facilitates, humans govern. A stored credential is
// write-only — no type here carries the secret, a prefix of it or any value
// derived from it. A provider is never active until its credential is stored
// and its most recent connection test succeeded. Every user-facing answer
// states plainly whether the active model, the deterministic fallback or a
// quota/shutdown block produced it.
import Common "common";
import Engine "engine";
import Sovereign "sovereign";
import Organization "organization";

module {
  // Shared types reused from the common module.
  public type Timestamp = Common.Timestamp;

  // ---------------------------------------------------------------------
  // Identifiers
  // ---------------------------------------------------------------------

  public type DraftId = Nat;
  public type ProfileFactId = Nat;

  // ---------------------------------------------------------------------
  // Provider identity
  //
  // Caffeine Inference is the native, always-available provider. OpenAI and
  // Anthropic are external providers an administrator may configure. The
  // variant is the single provider identity used by the gateway, the
  // configuration records and the per-surface assignment.
  // ---------------------------------------------------------------------

  public type ProviderId = {
    // The native platform inference provider; always available.
    #caffeineInference;
    // An external OpenAI account configured by an administrator.
    #openAI;
    // An external Anthropic account configured by an administrator.
    #anthropic;
  };

  // The two intelligence surfaces the gateway serves. Each surface has its
  // own active provider and model, so the Sidekick conversation and the
  // Discovery classifier can run on different providers.
  public type IntelligenceSurface = {
    // The Sidekick conversation surface.
    #sidekick;
    // The Discovery classification surface.
    #discovery;
  };

  // The activation state of a provider. `#active` is only reachable once the
  // credential is stored and the most recent connection test succeeded;
  // `#inactive` is configured but not active; `#unconfigured` has no stored
  // credential.
  public type ProviderActivationState = {
    #active;
    #inactive;
    #unconfigured;
  };

  // The outcome of a connection test. `#succeeded` carries the plain-language
  // confirmation; `#failed` carries a plain-language failure reason. A test
  // never returns the credential or any value derived from it.
  public type ConnectionTestResult = {
    #succeeded : { message : Text };
    #failed : { message : Text };
  };

  // The write-only credential view. `stored` is true when a credential is
  // held; `maskedHint` is at most the last four characters of the stored
  // secret (empty when nothing is stored); the timestamps record when the
  // credential was set and last rotated. No field ever carries the secret, a
  // prefix of it or any value derived from it.
  public type CredentialView = {
    stored : Bool;
    maskedHint : Text;
    setAt : ?Timestamp;
    rotatedAt : ?Timestamp;
  };

  // The administrator-visible configuration of one provider. `model` is the
  // selected model alias; `activation` is the current activation state;
  // `lastTest` is the most recent connection-test outcome (null when never
  // tested); `statusLabel` is a plain-language status for the administrator.
  public type ProviderConfigView = {
    provider : ProviderId;
    model : Text;
    activation : ProviderActivationState;
    lastTest : ?ConnectionTestResult;
    statusLabel : Text;
    credential : CredentialView;
  };

  // The per-surface assignment: which provider and model serve a surface.
  public type SurfaceAssignment = {
    surface : IntelligenceSurface;
    provider : ProviderId;
    model : Text;
  };

  // Mutable stored form of one provider configuration. The secret is held
  // here write-only and is never returned by any view type.
  public type ProviderConfig = {
    provider : ProviderId;
    var model : Text;
    var activation : ProviderActivationState;
    var lastTest : ?ConnectionTestResult;
    var lastTestAt : ?Timestamp;
    var lastFailureReason : ?Text;
    var statusLabel : Text;
    var credential : CredentialView;
    var secret : ?Text;
  };

  // Mutable stored form of a per-surface assignment.
  public type SurfaceAssignmentState = {
    surface : IntelligenceSurface;
    var provider : ProviderId;
    var model : Text;
  };

  // Mutable gateway state: the emergency shutdown flag and the last update.
  public type IntelligenceGatewayState = {
    var emergencyShutdown : Bool;
    var updatedAt : Timestamp;
  };

  // Mutable per-person voice metering counters.
  public type VoiceMeteringState = {
    var voiceSessions : Nat;
    var voiceMinutes : Nat;
  };

  // ---------------------------------------------------------------------
  // Realtime voice model selection
  //
  // The realtime voice model is selected separately from the text model, so
  // an administrator can run speech-to-speech on a realtime model while the
  // text conversation keeps its own model. Only an administrator can change
  // the selection; every signed-in member can read it.
  // ---------------------------------------------------------------------

  // The curated list of documented OpenAI realtime models an administrator
  // may select for native speech-to-speech conversation. The documented
  // `gpt-realtime` model is the default; no undocumented alias is offered.
  public type RealtimeVoiceModelOption = {
    // The provider model alias, e.g. "gpt-realtime".
    model : Text;
    // A plain-language name for the administrator.
    labelText : Text;
  };

  // The persisted realtime voice selection: the chosen model and the voice.
  public type RealtimeVoiceSelection = {
    model : Text;
    voice : Text;
  };

  // Mutable stored form of the realtime voice selection.
  public type RealtimeVoiceSelectionState = {
    var model : Text;
    var voice : Text;
  };

  // ---------------------------------------------------------------------
  // Voice session lifecycle
  //
  // A granted session is tracked server-side so the backend can enforce the
  // allowance and signal that an active session must be terminated. The
  // browser reports when a session ends; the backend records the outcome.
  // ---------------------------------------------------------------------

  // The lifecycle state of one tracked realtime voice session.
  public type VoiceSessionState = {
    // The session is live and may stream audio.
    #active;
    // The session ended normally and the browser reported it.
    #ended;
    // The backend requires the session to stop; `terminationReason` says why.
    #terminated;
  };

  // Why the backend requires an active session to terminate.
  public type VoiceTerminationReason = {
    // The administrator emergency shutdown is active.
    #emergencyShutdown;
    // The caller's session, minute or spending allowance is exhausted.
    #allowanceExhausted;
    // The administrator revoked the provider credential.
    #providerRevoked;
  };

  // One tracked realtime voice session. `sessionId` is the provider session
  // id returned by the mint; `owner` is the caller; `state` is the lifecycle
  // state; `terminationReason` is present only when `state` is `#terminated`.
  public type VoiceSessionRecord = {
    sessionId : Text;
    owner : Principal;
    model : Text;
    voice : Text;
    state : VoiceSessionState;
    terminationReason : ?VoiceTerminationReason;
    startedAt : Timestamp;
    endedAt : ?Timestamp;
  };

  // The result of reporting that a session ended.
  public type VoiceSessionReportResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #notFound : { message : Text };
  };

  // The backend's instruction to the browser about one tracked session: the
  // current state and, when the session must stop, the reason.
  public type VoiceSessionStatus = {
    sessionId : Text;
    state : VoiceSessionState;
    terminationReason : ?VoiceTerminationReason;
    // True when the browser must stop streaming audio for this session.
    mustTerminate : Bool;
  };

  // ---------------------------------------------------------------------
  // External AI processing disclosure
  //
  // Before any authorized context is transmitted to an external provider, the
  // member records an acknowledgement server-side. Only authorized context is
  // ever transmitted; the acknowledgement is per member and persisted.
  // ---------------------------------------------------------------------

  // A member's recorded acknowledgement of external AI processing.
  public type ExternalAiDisclosure = {
    // True once the member acknowledged external AI processing.
    acknowledged : Bool;
    // When the acknowledgement was recorded, or null when not acknowledged.
    acknowledgedAt : ?Timestamp;
    // The disclosure text the member acknowledged.
    disclosureText : Text;
  };

  // Mutable stored form of a member's disclosure acknowledgement.
  public type ExternalAiDisclosureState = {
    var acknowledged : Bool;
    var acknowledgedAt : ?Timestamp;
  };

  // The result of recording a disclosure acknowledgement.
  public type DisclosureResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Realtime voice session
  //
  // A short-lived session credential minted for one signed-in caller through
  // the administrator gateway. The response carries only the ephemeral token,
  // its expiry, the model and voice to use, and the caller's remaining
  // allowance. A long-lived provider key is never part of this type.
  // ---------------------------------------------------------------------

  // The outcome of a realtime voice session request. `#granted` carries the
  // ephemeral credential and the remaining allowance; every other case names
  // the plain-language reason the session was refused.
  public type RealtimeVoiceResult = {
    #granted : RealtimeVoiceSession;
    #refused : { reason : RealtimeVoiceRefusal; message : Text };
  };

  // The ephemeral realtime voice session handed to the browser.
  public type RealtimeVoiceSession = {
    // The short-lived session credential minted by the provider. Never a
    // long-lived provider key.
    ephemeralToken : Text;
    // When the credential expires, in nanoseconds since the epoch.
    expiresAt : Timestamp;
    // The realtime model to use.
    model : Text;
    // The voice to use.
    voice : Text;
    // The provider session id, so the browser can report the live session.
    sessionId : Text;
    // The provider that minted the session.
    provider : ProviderId;
    // The caller's remaining voice sessions.
    remainingSessions : Nat;
    // The caller's remaining voice minutes.
    remainingMinutes : Nat;
    // The caller's remaining spending allowance, in micros.
    remainingSpendMicros : Nat;
  };

  // Why a realtime voice session was refused.
  public type RealtimeVoiceRefusal = {
    // The caller has not acknowledged external AI processing.
    #externalAiConsentRequired;
    // The administrator emergency shutdown is active.
    #emergencyShutdown;
    // The assigned provider is not configured or not active.
    #providerNotConfigured;
    // The caller's session, minute or spending allowance is exhausted.
    #allowanceExhausted;
  };

  // ---------------------------------------------------------------------
  // Realtime session mint — the server-minted OpenAI Realtime session
  //
  // The canister calls POST https://api.openai.com/v1/realtime/client_secrets
  // with the administrator-configured provider key, reads the top-level
  // `value` field as the client secret, and returns the client secret, the
  // session id, the expiry, the model actually used and the realtime calls
  // URL to the browser. A long-lived provider key is never part of any type
  // here.
  // ---------------------------------------------------------------------

  // The realtime session configuration the canister sends to the provider,
  // following the current official OpenAI Realtime session schema: the
  // session type, the input and output audio formats, turn detection for
  // natural interruption, input audio transcription, and the authorized tool
  // definitions drawn from the capability registry for the signed-in caller.
  // The audio route the browser detected for the microphone and playback.
  // Not stored; passed per mint so noise reduction and VAD match the device.
  public type AudioRoute = {
    // The phone or laptop's own microphone and speaker.
    #builtIn;
    // A wired headset or wired earbuds.
    #wired;
    // A Bluetooth headset or earbuds.
    #bluetooth;
    // The browser could not tell.
    #unknown;
  };

  // OpenAI Realtime input noise reduction type (`near_field` / `far_field`).
  public type RealtimeNoiseReduction = {
    #nearField;
    #farField;
  };

  // Semantic VAD eagerness (`low`, `medium`, `high`, `auto`).
  public type SemanticVadEagerness = {
    #low;
    #medium;
    #high;
    #auto;
  };

  // The turn detection mode, independent of the response flags below.
  // `#disabled` is push-to-talk: the session.update sends turn_detection null.
  public type RealtimeTurnDetection = {
    #semanticVad : { eagerness : SemanticVadEagerness };
    #serverVad : { threshold : Float; prefixPaddingMs : Nat; silenceDurationMs : Nat };
    #disabled;
  };

  // The exact voice tuning values the browser must repeat in session.update.
  // `createResponse` and `interruptResponse` are separate from speech
  // detection, so hands-free keeps turn detection while interrupting only on
  // clear speech; push-to-talk has turn detection disabled and both false.
  public type RealtimeVoiceTuning = {
    audioRoute : AudioRoute;
    // Null means noise reduction is off.
    noiseReduction : ?RealtimeNoiseReduction;
    turnDetection : RealtimeTurnDetection;
    createResponse : Bool;
    interruptResponse : Bool;
    pushToTalk : Bool;
  };

  public type RealtimeSessionConfig = {
    // The structured voice tuning the session was minted with.
    tuning : RealtimeVoiceTuning;
    // The session type, always "realtime".
    sessionType : Text;
    // The system instructions the realtime session runs with.
    instructions : Text;
    // The output voice.
    voice : Text;
    // The input audio format, e.g. "pcm16".
    inputAudioFormat : Text;
    // The output audio format, e.g. "pcm16".
    outputAudioFormat : Text;
    // The turn-detection mode, e.g. "server_vad" for natural interruption.
    turnDetection : Text;
    // The input audio transcription model, e.g. "whisper-1".
    inputTranscriptionModel : Text;
    // The authorized tool definitions for the caller, as JSON.
    toolsJson : Text;
  };

  // One authorized realtime tool definition drawn from the capability
  // registry. `readOnly` marks whether the tool may be executed immediately;
  // a consequential capability is returned as a proposed action awaiting
  // explicit confirmation.
  public type RealtimeToolDefinition = {
    name : Text;
    description : Text;
    parametersJson : Text;
    readOnly : Bool;
  };

  // The structured realtime failure result: the provider HTTP status, the
  // provider error code and the provider error message verbatim, plus a short
  // human-readable summary, so the browser can show the genuine cause instead
  // of a generic message.
  public type RealtimeFailure = {
    // The provider HTTP status, or 0 when the provider was never reached.
    httpStatus : Nat;
    // The provider error code verbatim, or empty when none was returned.
    providerErrorCode : Text;
    // The provider error message verbatim, or empty when none was returned.
    providerErrorMessage : Text;
    // A short human-readable summary of the genuine cause.
    summary : Text;
  };

  // The outcome of a server-minted realtime session request. `#granted`
  // carries the ephemeral client secret and the connection details; `#refused`
  // names the plain-language reason; `#failed` carries the structured provider
  // failure so the browser shows the genuine cause. The administrator's saved
  // model and voice are the single model and voice requested; a provider
  // rejection returns that model's exact status, code and message and no other
  // model is tried.
  public type RealtimeSessionResult = {
    #granted : RealtimeSessionGrant;
    #refused : { reason : RealtimeVoiceRefusal; message : Text };
    #failed : RealtimeFailure;
  };

  // The ephemeral realtime session handed to the browser. `clientSecret` is
  // the top-level `value` field of the provider response, never a long-lived
  // provider key. `callsUrl` is the realtime calls URL the browser posts its
  // SDP offer to.
  public type RealtimeSessionGrant = {
    // The short-lived client secret minted by the provider.
    clientSecret : Text;
    // The provider session id.
    sessionId : Text;
    // When the client secret expires, in nanoseconds since the epoch.
    expiresAt : Timestamp;
    // The realtime model actually used.
    model : Text;
    // The voice to use.
    voice : Text;
    // The realtime calls URL the browser connects to.
    callsUrl : Text;
    // True when the session was minted in push-to-talk mode.
    startsInPushToTalk : Bool;
    // The hands-free tuning for the detected audio route.
    handsFreeTuning : RealtimeVoiceTuning;
    // The push-to-talk tuning (turn detection and interruption off).
    pushToTalkTuning : RealtimeVoiceTuning;
    // The provider that minted the session.
    provider : ProviderId;
    // The caller's remaining voice sessions.
    remainingSessions : Nat;
    // The caller's remaining voice minutes.
    remainingMinutes : Nat;
    // The caller's remaining spending allowance, in micros.
    remainingSpendMicros : Nat;
  };

  // ---------------------------------------------------------------------
  // Realtime tool-call contract
  //
  // The browser executes a realtime function call through this contract. The
  // backend enforces the caller's permissions, executes read-only capabilities
  // immediately, and returns a proposed action for consequential capabilities
  // that requires explicit confirmation.
  // ---------------------------------------------------------------------

  // The outcome of one tool call. Shared by native realtime voice and typed
  // chat so the frontend handles both identically.
  public type CapabilityToolResult = {
    // The tool name the model called.
    name : Text;
    // The plain-language result text for the model.
    resultText : Text;
    // True when the capability ran (read-only or non-consequential).
    executed : Bool;
    // The proposed action awaiting confirmation, present only for a
    // consequential capability.
    proposedAction : ?Engine.ProposedAction;
    // The typed reason the call was refused, or null when it ran or was
    // proposed.
    refusal : ?RealtimeToolRefusal;
    // The structured visual to show or update in place, when any.
    visual : ?StructuredVisual;
    // The application to open inside Focus Mode, when any.
    openApp : ?AppOpenDirective;
    // The real saved outcome of a write, when the tool wrote anything.
    outcome : ?ActionOutcome;
    // Optional ambient scene, typography mood and cinematic words for the
    // canvas. Never a record; purely presentational.
    ambience : ?Ambience;
  };

  public type RealtimeToolResult = CapabilityToolResult;

  // ---------------------------------------------------------------------
  // Ambient visual intelligence (show_ambience)
  // ---------------------------------------------------------------------

  // Existing wallpaper scenes the canvas may fade to.
  public type AmbienceScene = { #riverbank; #cedar; #meadow; #shoreline; #aurora };

  // The typography mood of cinematic words.
  public type TypographyMood = { #calm; #warm; #energetic; #reflective; #ceremonial };

  // One large cinematic word or phrase. `language` names the language (for
  // example "Anishinaabemowin"); `uncertain` is true when the spelling or
  // translation is not certain and must be acknowledged as such.
  public type CinematicPhrase = {
    text : Text;
    language : ?Text;
    translation : ?Text;
    uncertain : Bool;
  };

  // At most a few phrases (bounded to 4 by the backend).
  public type Ambience = {
    scene : ?AmbienceScene;
    mood : ?TypographyMood;
    phrases : [CinematicPhrase];
  };

  // Whether a visual is an illustration, an unsaved draft or a real record.
  // #futureConcept: one of the ten saved Future Concept images (future
  // vision, not current functionality). #aiGenerated: a member-requested
  // image produced by the configured OpenAI image model.
  public type VisualProvenance = {
    #illustration;
    #draft;
    #record;
    #sourced;
    #futureConcept;
    #aiGenerated;
  };

  // ---------------------------------------------------------------------
  // Canvas context carried by a typed Kin turn
  // ---------------------------------------------------------------------

  // What is currently on the person's canvas. `snapshot` is a bounded JSON or
  // text rendering of the current field values (truncated by the backend to
  // 4000 characters); `edited` is true when the person changed it by hand.
  // The visual fields describe the active contextual visual. The optional
  // situation fields describe the live screen for this turn only and are
  // never stored: `mode` is "Living" or "Work", `page` the current route,
  // `openWindows` the keys of open application windows and `focusedApp` the
  // key of the focused application window. Older callers may omit them.
  // `activeWord` is the Living Languages word card on screen this turn
  // (call argument only, never stored).
  public type CanvasContext = {
    appKey : ?Text;
    visualId : ?Text;
    visualKind : ?Text;
    title : ?Text;
    snapshot : ?Text;
    edited : Bool;
    mode : ?Text;
    page : ?Text;
    openWindows : ?[Text];
    focusedApp : ?Text;
    activeWord : ?ActiveWord;
  };

  // The word card on screen: `status` is the card's label, for example
  // "aiGenerated", "contributed" or "verified".
  public type ActiveWord = {
    phrase : Text;
    meaning : ?Text;
    language : ?Text;
    entryId : ?Nat;
    status : Text;
  };

  // ---------------------------------------------------------------------
  // Shared capability registry (typed chat + native realtime voice)
  // ---------------------------------------------------------------------

  // The applications Kin may open inside Focus Mode without confirmation.
  public type AppTarget = {
    #calendar;
    #files;
    #governance;
    #treasury;
    #projects;
    #launcher;
    #constitution;
    #foundingCouncil;
    #members;
    #census;
    #undrip;
    // The in-app camera. A client directive only (open, capture, close);
    // the route carries the action and nothing is created on the backend.
    #camera;
  };

  public type AppOpenMode = { #view; #edit };

  // A directive for the frontend to open an application in place.
  public type AppOpenDirective = {
    app : AppTarget;
    route : Text;
    mode : AppOpenMode;
    nation : ?Nat;
    recordId : ?Nat;
    // Launcher prefill (type, name, mission, governance, membership, voting);
    // present only when app is #launcher. Creates nothing.
    prefill : ?Organization.OrganizationPrefill;
  };

  // How a registry tool behaves. Only #consequential needs approval.
  public type CapabilityToolKind = {
    #readOnly;
    #openApp;
    #visual;
    #draft;
    #consequential;
  };

  // One entry of the shared registry, offered to both surfaces.
  public type CapabilityToolSpec = {
    name : Text;
    description : Text;
    parametersJson : Text;
    kind : CapabilityToolKind;
    requiresConfirmation : Bool;
  };

  // ---------------------------------------------------------------------
  // Generic structured visuals
  // ---------------------------------------------------------------------

  public type ChartType = { #line; #bar; #area; #pie; #scatter };

  public type ChartPoint = { x : Text; y : Float };

  public type ChartSeries = { seriesLabel : Text; points : [ChartPoint] };

  public type ChartVisual = {
    title : Text;
    chartType : ChartType;
    xAxisLabel : ?Text;
    yAxisLabel : ?Text;
    series : [ChartSeries];
  };

  public type TableVisual = { title : Text; headers : [Text]; rows : [[Text]] };

  public type FormFieldType = {
    #text;
    #longText;
    #number;
    #date;
    #dateTime;
    #email;
    #checkbox;
    #select : [Text];
  };

  public type FormField = {
    name : Text;
    fieldLabel : Text;
    fieldType : FormFieldType;
    value : Text;
    required : Bool;
  };

  public type FormVisual = {
    title : Text;
    // The record kind the form edits, e.g. "note", "task", "draft".
    recordKind : Text;
    recordId : ?Nat;
    fields : [FormField];
  };

  public type MapFocus = {
    #center : { lat : Float; lng : Float; zoom : Nat };
    // A named region, e.g. "British Columbia" or "CA-BC".
    #region : Text;
    #fitPoints;
  };

  public type MapPoint = { lat : Float; lng : Float; pointLabel : Text; detail : ?Text };

  public type RegionEmphasis = { #primary; #secondary };

  public type MapRegion = {
    name : Text;
    // ISO-style code when known, e.g. "CA" or "CA-BC".
    code : ?Text;
    // The containing region, e.g. "Canada" for British Columbia.
    parent : ?Text;
    emphasis : RegionEmphasis;
  };

  public type MapVisual = {
    title : Text;
    focus : MapFocus;
    points : [MapPoint];
    regions : [MapRegion];
  };

  public type DiagramNode = { nodeId : Text; nodeLabel : Text };

  public type DiagramEdge = { fromNode : Text; toNode : Text; edgeLabel : ?Text };

  public type DiagramVisual = { title : Text; nodes : [DiagramNode]; edges : [DiagramEdge] };

  public type DocumentVisual = { title : Text; body : Text };

  // ---------------------------------------------------------------------
  // Sourced research cards (web research rendered natively)
  // ---------------------------------------------------------------------

  public type ResearchCardKind = {
    #event;
    #person;
    #organization;
    #website;
    #news;
    #product;
    #location;
    #map;
    #chart;
    #statistic;
    #opportunity;
  };

  // A key detail stated by a source, e.g. date, place or publisher.
  public type ResearchCardDetail = { detailLabel : Text; value : Text };

  // Present only when the image comes from a real retrieved source; never
  // generated or invented.
  public type ResearchCardImage = { url : Text; attribution : Text; sourceUrl : Text };

  public type ResearchCitation = { index : Nat; title : Text; url : Text };

  public type ResearchCardLink = { linkLabel : Text; url : Text };

  // Kin's own reasoning about why the card matters to this person. This is
  // NOT sourced fact and must be presented separately from the summary.
  public type KinRelevance = { whyItMatters : Text; nextSteps : [Text] };

  public type ResearchCard = {
    cardId : Text;
    kind : ResearchCardKind;
    title : Text;
    // Sourced facts only.
    summary : Text;
    details : [ResearchCardDetail];
    image : ?ResearchCardImage;
    citations : [ResearchCitation];
    links : [ResearchCardLink];
    relevance : ?KinRelevance;
  };

  public type ResearchCardsVisual = { title : Text; topic : Text; cards : [ResearchCard] };

  public type VisualContent = {
    #chart : ChartVisual;
    #table : TableVisual;
    #form : FormVisual;
    #map : MapVisual;
    #diagram : DiagramVisual;
    #document : DocumentVisual;
    #researchCards : ResearchCardsVisual;
    #image : ImageVisual;
  };

  // An image shown on the canvas. `image` is the stored object-storage
  // reference; null while a generated image has not been stored yet.
  public type ImageVisual = {
    title : Text;
    caption : Text;
    altText : Text;
    image : ?Sovereign.ExternalBlob;
    contentType : ?Text;
    conceptId : ?Text;
    futureConcept : Bool;
    model : ?Text;
    attribution : Text;
  };

  // ---------------------------------------------------------------------
  // Visual Intelligence — OpenAI image generation and Future Concepts
  // ---------------------------------------------------------------------

  public type ImageQuality = { #low; #medium; #high };

  // Administrator image generation settings. The OpenAI key itself stays in
  // ProviderConfig.secret and never appears here. `enabled` may become true
  // only after `lastCheck` succeeded for the same `model` (`checkedModel`).
  public type ImageGenerationSettings = {
    model : Text;
    enabled : Bool;
    lastCheck : ?ConnectionTestResult;
    checkedModel : ?Text;
    lastCheckAt : ?Timestamp;
    lastFailureReason : ?Text;
    visitorImagesEnabled : Bool;
    perSessionCap : Nat;
    dailyCap : Nat;
    updatedAt : ?Timestamp;
  };

  public type ImageGenerationSettingsInput = {
    model : Text;
    enabled : Bool;
    visitorImagesEnabled : Bool;
    perSessionCap : Nat;
    dailyCap : Nat;
  };

  public type ImageGenerationErrorKind = {
    #invalidKey;
    #modelUnavailable;
    #regionRestricted;
    #quotaExceeded;
    #contentRefused;
    #limitReached;
    #disabled;
    #notAuthorized;
    #other;
  };

  // A typed provider or policy error with a sanitized message (never the key).
  public type ImageGenerationError = {
    kind : ImageGenerationErrorKind;
    message : Text;
    httpStatus : ?Nat;
  };

  // A generated image. `bytes` holds the decoded provider image so the
  // browser can upload it to object storage; `image` is the stored reference
  // once it has been stored.
  public type GeneratedImage = {
    imageId : Text;
    bytes : Blob;
    image : ?Sovereign.ExternalBlob;
    contentType : Text;
    model : Text;
    quality : ImageQuality;
    size : Text;
    generatedAt : Timestamp;
  };

  public type ImageGenerationResult = {
    #ok : GeneratedImage;
    #err : ImageGenerationError;
  };

  public type ImageSettingsResult = {
    #ok : ImageGenerationSettings;
    #err : ImageGenerationError;
  };

  // Whether a stored Future Concept image was generated or uploaded.
  public type FutureConceptImageSource = { #generated; #uploaded };

  // The stored image of one Future Concept (stable state, keyed by concept id).
  // For an upload, `generatedAt`/`generatedBy` record when and by whom it was
  // saved and `model` is empty.
  public type FutureConceptImage = {
    image : Sovereign.ExternalBlob;
    contentType : Text;
    model : Text;
    quality : ImageQuality;
    size : Text;
    generatedAt : Timestamp;
    generatedBy : Principal;
    source : FutureConceptImageSource;
    width : ?Nat;
    height : ?Nat;
    byteSize : ?Nat;
  };

  // An administrator upload already stored in object storage. contentType
  // must be image/jpeg, image/png or image/webp.
  public type FutureConceptUpload = {
    image : Sovereign.ExternalBlob;
    contentType : Text;
    width : Nat;
    height : Nat;
    byteSize : Nat;
  };

  // One Future Concept as returned to callers. `description` is the future
  // vision; `currentFunctionality` states what SOV does today.
  public type FutureConcept = {
    id : Text;
    themeKey : Text;
    title : Text;
    description : Text;
    currentFunctionality : Text;
    futureConcept : Bool;
    image : ?Sovereign.ExternalBlob;
    contentType : ?Text;
    model : ?Text;
    quality : ImageQuality;
    size : Text;
    generatedAt : ?Timestamp;
    generatedBy : ?Principal;
    imageSource : ?FutureConceptImageSource;
    width : ?Nat;
    height : ?Nat;
    byteSize : ?Nat;
  };

  public type FutureConceptResult = {
    #ok : FutureConcept;
    #err : ImageGenerationError;
  };

  // Per-caller image usage (stable state). The day index is UTC days since
  // the epoch; the session counter resets when `sessionKey` changes.
  public type ImageUsageState = {
    dayIndex : Int;
    dailyCount : Nat;
    sessionKey : Text;
    sessionCount : Nat;
  };

  public type ImageUsageStatus = {
    enabled : Bool;
    visitorImagesEnabled : Bool;
    dailyUsed : Nat;
    dailyCap : Nat;
    dailyRemaining : Nat;
    sessionUsed : Nat;
    sessionCap : Nat;
    sessionRemaining : Nat;
  };

  // Administrator Exhibition Mode control, checked on the server.
  public type ExhibitionModeAction = {
    #start : Text;
    #pause;
    #resume;
    #stop;
  };

  // A visual with a stable id: a follow-up carrying the same id replaces the
  // active visual in place instead of stacking.
  public type StructuredVisual = {
    visualId : Text;
    revision : Nat;
    content : VisualContent;
    updatedAt : Timestamp;
    // Illustration, draft or record; null when unknown (older clients).
    provenance : ?VisualProvenance;
  };

  // ---------------------------------------------------------------------
  // Action outcomes — completion only from a real saved result
  // ---------------------------------------------------------------------

  public type ActionOutcome = {
    #saved : { recordId : Nat; recordKind : Text; message : Text };
    #failed : { reason : Text };
    #denied : { reason : Text };
    #empty : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Conversational documents saved to Files
  // ---------------------------------------------------------------------

  public type ConversationalDocumentInput = {
    // The Nation whose Files hold the document; null uses the active Nation.
    nation : ?Nat;
    title : Text;
    body : Text;
    // Optional tabular rows; the first row is the header when present.
    rows : ?[[Text]];
    contentType : Text;
    // The rendered document uploaded through object storage.
    content : Sovereign.ExternalBlob;
  };

  // ---------------------------------------------------------------------
  // Image understanding
  // ---------------------------------------------------------------------

  public type CapturedImage = {
    #bytes : { data : Blob; mimeType : Text };
    #dataUrl : Text;
  };

  public type ImageUnderstandingRequest = { image : CapturedImage; prompt : Text };

  public type ImageUnderstandingResult = {
    #described : { text : Text; provider : ProviderId; model : Text };
    // The configured provider or model does not support images.
    #unavailable : { reason : Text };
    #denied : { reason : Text };
    #failed : { reason : Text };
  };

  public type ImageUnderstandingAvailability = {
    available : Bool;
    provider : ?ProviderId;
    model : ?Text;
    reason : ?Text;
  };

  // ---------------------------------------------------------------------
  // Capability status (working vs pending setup)
  // ---------------------------------------------------------------------

  public type CapabilityState = { #working; #pending };

  public type CapabilityStatusItem = {
    capabilityKey : Text;
    displayName : Text;
    description : Text;
    state : CapabilityState;
  };

  public type CapabilityStatusReport = {
    working : [CapabilityStatusItem];
    pending : [CapabilityStatusItem];
    generatedAt : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Typed chat result sharing the voice tool result shape
  // ---------------------------------------------------------------------

  public type KinChatResult = {
    #success : {
      text : Text;
      visuals : [VisualDescriptor];
      recordQuery : RecordQueryOutcome;
      provider : ProviderId;
      model : Text;
      // Every tool call this turn, in the same shape voice receives.
      toolResults : [CapabilityToolResult];
      // The visual to show or update in place, when any.
      visual : ?StructuredVisual;
      openApp : ?AppOpenDirective;
      // The latest ambience the model produced this turn, when any.
      ambience : ?Ambience;
    };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // Why a realtime tool call was refused.
  public type RealtimeToolRefusal = {
    // The tool name is not a real capability.
    #unknownCapability;
    // The caller is not authorized to use the capability.
    #permissionDenied;
    // The caller is not signed in.
    #notSignedIn;
  };

  // ---------------------------------------------------------------------
  // Realtime conversation continuity
  //
  // The caller's recent turns, memory facts and conversation summaries for the
  // realtime session instructions, plus the mutation that appends a completed
  // realtime exchange to the caller's persistent conversation history.
  // ---------------------------------------------------------------------

  public type RealtimeContinuity = {
    // The caller's recent turns, oldest first, bounded to the recent window.
    recentTurns : [Engine.ConversationTurn];
    // The caller's own profile facts, newest first.
    memoryFacts : [ProfileFact];
    // The caller's persisted conversation summaries, newest first.
    summaries : [Text];
    // The caller's own active memory entries relevant to the session.
    memoryEntries : [Engine.MemoryEntry];
    // The active conversation the continuity was built from.
    conversationId : ?Nat;
    // The active conversation's rolling summary, when one exists.
    rollingSummary : ?Text;
    // The temporary visit context the client passed in.
    visitContext : ?Common.VisitContext;
    // False when no saved or visit history exists, so Kin never invents it.
    historyAvailable : Bool;
  };

  // One completed realtime exchange to append to the caller's history.
  public type RealtimeExchange = {
    // What the person said.
    userText : Text;
    // What the model said.
    assistantText : Text;
    // The realtime model that produced the reply.
    model : Text;
  };

  // The result of appending a realtime exchange.
  public type RealtimeExchangeResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Native intelligence connection status and diagnostics
  //
  // A concise, plain-language status of whether the configured provider is
  // reachable, with the exact reason when it is not, plus the administrator
  // technical diagnostics. Neither type ever carries a credential.
  // ---------------------------------------------------------------------

  // The outcome of one administrator connection test. `status` is the
  // provider HTTP status (0 when the provider was never reached), `code` and
  // `message` are the provider error code and message verbatim (empty when
  // none was returned), and `summary` is a short plain-language result. A test
  // never returns the credential or any value derived from it.
  public type ConnectionTestOutcome = {
    // True when the provider answered successfully.
    succeeded : Bool;
    // The provider HTTP status, or 0 when the provider was never reached.
    status : Nat;
    // The provider error code verbatim, or empty when none was returned.
    code : Text;
    // The provider error message verbatim, or empty when none was returned.
    message : Text;
    // A short plain-language summary of the genuine result.
    summary : Text;
  };

  // The two separate administrator connection tests. The text test probes the
  // configured text model; the realtime test probes the saved realtime model
  // and voice. Each returns its own outcome, so a text failure never masks a
  // realtime success and vice versa.
  public type IntelligenceConnectionTests = {
    // The text connection test outcome.
    text : ConnectionTestOutcome;
    // The realtime voice connection test outcome.
    realtime : ConnectionTestOutcome;
  };

  // The concise connection status shown to any signed-in caller.
  public type IntelligenceConnectionStatus = {
    // True when the assigned provider is active and its last test succeeded.
    connected : Bool;
    // The provider that serves the Sidekick surface.
    provider : ProviderId;
    // The plain-language provider name.
    providerLabel : Text;
    // The model alias in use.
    model : Text;
    // The activation state of the provider.
    activation : ProviderActivationState;
    // A plain-language status line, e.g. "OpenAI is active and ready." or the
    // exact reason it is not reachable.
    message : Text;
    // The exact reason the provider is not reachable, or null when connected.
    reason : ?Text;
    // When the status was computed, in nanoseconds since the epoch.
    checkedAt : Timestamp;
  };

  // The administrator technical diagnostics of the native intelligence
  // connection. Every field is derived from real stored state; no credential
  // is ever included.
  public type IntelligenceDiagnostics = {
    // The provider that serves the Sidekick surface.
    provider : ProviderId;
    providerLabel : Text;
    // The model alias in use.
    model : Text;
    // The activation state of the provider.
    activation : ProviderActivationState;
    // The most recent connection-test outcome, or null when never tested.
    lastTest : ?ConnectionTestResult;
    // When the last connection test ran, in nanoseconds since the epoch.
    lastTestAt : ?Timestamp;
    // The last failure reason recorded for the provider, or null.
    lastFailureReason : ?Text;
    // The emergency shutdown flag.
    emergencyShutdown : Bool;
    // The global spending cap and the amount spent so far, in micros.
    globalSpentMicros : Nat;
    globalCapMicros : Nat;
    globalCapReached : Bool;
    // The per-person request limit and the caller's remaining requests.
    perPersonRequestLimit : Nat;
    // The per-person token budget and the caller's remaining tokens.
    perPersonTokenBudget : Nat;
    // The caller's remaining voice sessions and minutes.
    voiceSessionsRemaining : Nat;
    voiceMinutesRemaining : Nat;
    // The realtime voice model selected for speech-to-speech, kept separate
    // from the text `model` above.
    realtimeModel : Text;
    // The provider that would actually mint a realtime session, resolved from
    // the administrator's assignment and stored credentials.
    realtimeProvider : ProviderId;
    // The plain-language label of the realtime provider.
    realtimeProviderLabel : Text;
    // Whether the realtime provider has a stored credential.
    realtimeCredentialStored : Bool;
    // Whether the realtime provider is activated (credential stored and last
    // test succeeded).
    realtimeActivated : Bool;
    // The most recent realtime voice session id, or null when none was minted.
    lastSessionId : ?Text;
    // The lifecycle state of the most recent realtime voice session, or null.
    lastSessionState : ?VoiceSessionState;
    // The last exact error recorded for the voice path, or null when none.
    lastVoiceError : ?Text;
    // The text connectivity state, derived from the text provider activation.
    textConnectivity : ProviderActivationState;
    // The voice connectivity state, derived from the realtime provider
    // activation and the realtime model selection.
    voiceConnectivity : ProviderActivationState;
    // The deployed backend version label, passed from the composition root so
    // it matches the deployed build.
    deployedVersion : Text;
    // The build timestamp of the deployed backend, in nanoseconds since the
    // epoch, passed from the composition root so it matches the deployed
    // build.
    buildTimestamp : Timestamp;
    // When the diagnostics were computed, in nanoseconds since the epoch.
    generatedAt : Timestamp;
  };

  // The full administrator view of the intelligence gateway configuration.
  public type IntelligenceConfigView = {
    providers : [ProviderConfigView];
    assignments : [SurfaceAssignment];
    emergencyShutdown : Bool;
    updatedAt : Timestamp;
  };

  // The result of an administrator configuration operation.
  public type IntelligenceConfigResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #invalid : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Gateway request and response
  //
  // The provider-independent contract both consumers call. A request names
  // the surface, the caller, the message and the bounded grounding; the
  // response carries the answer text, the answer source, the provider and
  // model that produced it, the metering and the quota status.
  // ---------------------------------------------------------------------

  public type GatewayRequest = {
    surface : IntelligenceSurface;
    caller : Principal;
    message : Text;
    grounding : Engine.ConversationGrounding;
  };

  public type GatewayResponse = {
    text : Text;
    answerSource : AnswerSource;
    provider : ProviderId;
    model : Text;
    metering : Engine.InferenceMetering;
    quota : Engine.InferenceQuotaStatus;
    // The typed reason the active model did not answer (`#none` when it did),
    // so the caller can state the real cause instead of a generic fallback.
    fallbackReason : Engine.FallbackReason;
  };

  // ---------------------------------------------------------------------
  // Answer source
  //
  // Every user-facing surface states plainly where an answer came from. This
  // extends the engine's `#inference` / `#deterministicFallback` pair with the
  // two block reasons so a blocked answer is never presented as a model
  // answer.
  // ---------------------------------------------------------------------

  public type AnswerSource = {
    // The active model produced the answer.
    #activeModel;
    // The deterministic fallback produced the answer.
    #deterministicFallback;
    // The answer was blocked by the caller's quota.
    #blockedByQuota;
    // The answer was blocked by the emergency shutdown.
    #blockedByShutdown;
  };

  // ---------------------------------------------------------------------
  // Metering and quota
  //
  // Per-person and per-organization request counts, token counts, estimated
  // cost in micros, remaining quota, voice-session counts and voice minutes,
  // plus the global spending cap and the emergency shutdown flag.
  // ---------------------------------------------------------------------

  public type VoiceMetering = {
    voiceSessions : Nat;
    voiceMinutes : Nat;
  };

  public type MeteringSummary = {
    personRequests : Nat;
    personTokens : Nat;
    personEstimatedCostMicros : Nat;
    personRequestsRemaining : Nat;
    personTokensRemaining : Nat;
    organizationRequests : Nat;
    organizationTokens : Nat;
    organizationEstimatedCostMicros : Nat;
    organizationRequestsRemaining : Nat;
    organizationTokensRemaining : Nat;
    voice : VoiceMetering;
    globalSpentMicros : Nat;
    globalCapMicros : Nat;
    globalCapReached : Bool;
    emergencyShutdown : Bool;
  };

  // ---------------------------------------------------------------------
  // Synchronized draft
  //
  // A draft record owned by one person, optionally scoped to one Nation,
  // carrying a capability key, a field map, a lifecycle state distinguishing
  // draft from confirmed from executed, a revision number and an updated
  // timestamp. Living Mode and Work Mode read and write the same record.
  // ---------------------------------------------------------------------

  public type DraftLifecycle = {
    // Collected but not yet confirmed.
    #draft;
    // Confirmed by the human; not yet executed.
    #confirmed;
    // Executed against the backend.
    #executed;
  };

  public type Draft = {
    id : DraftId;
    owner : Principal;
    // The Nation the draft is scoped to; 0 when not Nation-scoped.
    nation : Nat;
    capabilityKey : Text;
    fields : [(Text, Text)];
    lifecycle : DraftLifecycle;
    revision : Nat;
    updatedAt : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Conversational profile
  //
  // Progressively discovered facts about a person. Each fact carries its
  // source so a suggested fact is never presented as user-provided, and a
  // consent flag so nothing is learned without consent.
  // ---------------------------------------------------------------------

  public type ProfileFactSource = {
    // Stated by the user.
    #userProvided;
    // Confirmed by the user after a suggestion.
    #confirmed;
    // Suggested by AI; advisory only.
    #suggested;
  };

  public type ProfileFactKind = {
    #profession;
    #interest;
    #goal;
    #challenge;
    #expertise;
    #preference;
    // Identity and background.
    #identity;
    #mission;
    #values;
    #objective;
    #organization;
    // Decisions and commitments.
    #decision;
  };

  // Active or replaced (kept for history, never surfaced as current).
  public type ProfileFactStatus = Common.ProfileFactStatus;

  public type ProfileFact = {
    id : ProfileFactId;
    owner : Principal;
    kind : ProfileFactKind;
    value : Text;
    source : ProfileFactSource;
    consent : Bool;
    // When the fact was first learned, in nanoseconds since the epoch.
    createdAt : Timestamp;
    updatedAt : Timestamp;
    status : ProfileFactStatus;
  };

  // ---------------------------------------------------------------------
  // Conversational onboarding additions
  //
  // Which onboarding steps are optional and which security and governance
  // steps are mandatory. A mandatory step can never be skipped.
  // ---------------------------------------------------------------------

  public type OnboardingStepRequirement = {
    stepKey : Text;
    title : Text;
    optional : Bool;
    // True for a security or governance safeguard that cannot be bypassed.
    mandatory : Bool;
  };

  // The conversational onboarding plan for one kind and path: the ordered
  // step requirements plus the plain-language prompt that starts it.
  public type ConversationalOnboardingPlan = {
    kind : Engine.OnboardingKind;
    path : Engine.OnboardingPath;
    steps : [OnboardingStepRequirement];
    prompt : Text;
  };

  // ---------------------------------------------------------------------
  // Realtime voice status and stale-error clearing
  //
  // The honest, Settings-facing view of the realtime voice path: the actual
  // provider, the actual model, the real connection state, the caller's
  // session usage and the last exact error. A successful connection clears a
  // stale error so the interface never shows an error that no longer applies.
  // ---------------------------------------------------------------------

  // The real connection state of the realtime voice path.
  public type RealtimeVoiceConnectionState = {
    // The provider is active and the last session was granted.
    #connected;
    // The provider is configured but not proven active.
    #notConfigured;
    // The provider was called but errored, timed out or returned unusable
    // output.
    #error;
    // The administrator emergency shutdown is active.
    #shutdown;
    // The caller's session, minute or spending allowance is exhausted.
    #allowanceExhausted;
  };

  // The realtime voice status for any signed-in caller. Every field is derived
  // from real stored state; no credential is ever included.
  public type RealtimeVoiceStatus = {
    // The provider that serves the realtime voice path.
    provider : ProviderId;
    // The plain-language provider name.
    providerLabel : Text;
    // The realtime model actually selected.
    model : Text;
    // The voice actually selected.
    voice : Text;
    // The real connection state.
    state : RealtimeVoiceConnectionState;
    // A plain-language status line.
    statusLabel : Text;
    // The last exact error recorded for the voice path, or null when none.
    lastError : ?Text;
    // The caller's remaining voice sessions.
    sessionsRemaining : Nat;
    // The caller's remaining voice minutes.
    minutesRemaining : Nat;
    // The caller's remaining spending allowance, in micros.
    spendRemainingMicros : Nat;
    // The most recent realtime session id, or null when none was minted.
    lastSessionId : ?Text;
    // The lifecycle state of the most recent realtime session, or null.
    lastSessionState : ?VoiceSessionState;
    // When the status was computed, in nanoseconds since the epoch.
    checkedAt : Timestamp;
  };

  // The result of clearing a stale realtime voice error.
  public type RealtimeErrorClearResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // General-purpose intelligence — chat with trusted visuals
  //
  // The chat request accepts any topic and returns the model answer together
  // with trusted visual descriptors for maps, charts, tables, diagrams and
  // images. A record query reports whether it returned an empty result or was
  // denied, so an empty record set is never presented as a denial and a denial
  // is never presented as empty.
  // ---------------------------------------------------------------------

  // The kind of trusted visual a chat answer may carry.
  public type VisualKind = {
    // An interactive map.
    #map;
    // A chart.
    #chart;
    // A table.
    #table;
    // A diagram.
    #diagram;
    // An image.
    #image;
  };

  // One trusted visual descriptor attached to a chat answer. `dataJson` is the
  // visual's data as JSON; the frontend renders it with the trusted renderer
  // for its kind. The model never supplies raw markup.
  public type VisualDescriptor = {
    kind : VisualKind;
    // A short title for the visual.
    title : Text;
    // The visual's data as JSON.
    dataJson : Text;
  };

  // Whether a record query behind an answer returned data, an empty set or was
  // denied. `#notQueried` means the answer did not depend on a record query.
  public type RecordQueryOutcome = {
    // The query returned at least one record.
    #returned;
    // The query ran and returned no records.
    #empty;
    // The caller was not authorized to read the records.
    #denied;
    // The answer did not depend on a record query.
    #notQueried;
  };

  // The result of a general-purpose chat request.
  public type ChatAnswerResult = {
    #success : {
      // The model answer text.
      text : Text;
      // The trusted visuals the answer carries, empty when none.
      visuals : [VisualDescriptor];
      // Whether the answer depended on a record query, and its outcome.
      recordQuery : RecordQueryOutcome;
      // The provider that produced the answer.
      provider : ProviderId;
      // The model that produced the answer.
      model : Text;
    };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // System awareness — capability catalogue with clickable routes
  //
  // Every application, capability, workflow and permission the caller may use,
  // each with a clickable route. A tool result distinguishes an empty record
  // set from denied access.
  // ---------------------------------------------------------------------

  // One capability the caller may use, with its clickable route.
  public type AwareCapability = {
    capabilityKey : Text;
    displayName : Text;
    description : Text;
    category : Text;
    // The permission label required to use the capability.
    requiredPermission : Text;
    // Whether the capability changes state and needs confirmation.
    requiresConfirmation : Bool;
    // The route the capability is reached by, e.g. "/os/governance".
    route : Text;
    // Whether the caller may use the capability.
    available : Bool;
  };

  // The caller's system-awareness report: every capability they may use, each
  // with a clickable route.
  public type SystemAwarenessReport = {
    capabilities : [AwareCapability];
    generatedAt : Timestamp;
  };

  // The result of a system-awareness tool call. `outcome` distinguishes an
  // empty record set from denied access.
  public type AwarenessToolResult = {
    // The tool name the model called.
    name : Text;
    // The plain-language result text for the model.
    resultText : Text;
    // Whether the record query returned data, was empty or was denied.
    outcome : RecordQueryOutcome;
    // The typed reason the call was refused, or null when it ran.
    refusal : ?RealtimeToolRefusal;
  };

  // ---------------------------------------------------------------------
  // In-conversation applications
  //
  // A request that opens an existing application inside Living Mode and
  // returns the active window, its fields, current values and unsaved changes,
  // plus a way to report manual edits back so the conversation stays
  // synchronized.
  // ---------------------------------------------------------------------

  // One field of an in-conversation application window.
  public type WindowField = {
    fieldKey : Text;
    // The field's display label. (`label` is a reserved Motoko keyword, so the
    // field is named `labelText`.)
    labelText : Text;
    // The current value as text.
    value : Text;
    // Whether the field has an unsaved change.
    dirty : Bool;
  };

  // The active application window inside Living Mode.
  public type LivingWindow = {
    // The capability key of the opened application.
    capabilityKey : Text;
    // The application's display name.
    displayName : Text;
    // The route the application is reached by.
    route : Text;
    // The Nation the window is scoped to; 0 when not Nation-scoped.
    nation : Nat;
    // The window's fields and their current values.
    fields : [WindowField];
    // Whether the window has any unsaved changes.
    hasUnsavedChanges : Bool;
    // When the window was opened or last synchronized, in nanoseconds since
    // the epoch.
    updatedAt : Timestamp;
  };

  // The result of opening an application inside Living Mode.
  public type OpenLivingWindowResult = {
    #success : LivingWindow;
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // One manual edit reported back from the window, so the conversation stays
  // synchronized with the UI.
  public type WindowEdit = {
    fieldKey : Text;
    value : Text;
  };

  // The result of reporting manual edits back to the conversation.
  public type WindowSyncResult = {
    #success : LivingWindow;
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Saving an approved visual output into the Files application
  //
  // A visual the person approved is saved into the existing Files application
  // under a Conversational Files folder or a user-selected folder.
  // ---------------------------------------------------------------------

  // The result of saving an approved visual into the Files application.
  public type SaveVisualResult = {
    #success : { fileId : Nat; folderId : ?Nat; message : Text };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Explicit realtime provider assignment and resolution
  //
  // An administrator may explicitly assign OpenAI as the native Realtime
  // provider. The assignment records OpenAI as the assigned provider; the
  // resolution result reports the assigned provider, whether a credential is
  // stored, whether the provider is activated, and the real reason when it is
  // not. No silent substitution: the assigned provider is reported as
  // assigned even when it cannot mint a session.
  // ---------------------------------------------------------------------

  // The result of explicitly assigning a provider to the realtime voice path.
  public type RealtimeProviderAssignmentResult = {
    #success : { assignment : SurfaceAssignment; message : Text };
    #permissionDenied : { message : Text };
    #invalid : { message : Text };
  };

  // The resolved realtime provider and the real reason it is or is not
  // usable. `assignedProvider` is the administrator's explicit assignment;
  // `resolvedProvider` is the provider that would mint a session (the
  // assigned provider when it has a stored credential, otherwise a stored
  // OpenAI credential, otherwise the assigned provider). `credentialStored`
  // and `activated` describe the resolved provider. `reason` is the real
  // plain-language reason the provider is not usable, or null when it is.
  public type RealtimeProviderResolution = {
    assignedProvider : ProviderId;
    resolvedProvider : ProviderId;
    credentialStored : Bool;
    activated : Bool;
    usable : Bool;
    reason : ?Text;
  };

  // ---------------------------------------------------------------------
  // External AI consent gate for realtime session creation
  //
  // Session creation returns a typed refusal when the caller has not
  // acknowledged the external AI disclosure, so no external session is ever
  // created without consent.
  // ---------------------------------------------------------------------

  // Why a realtime session was refused before any provider call.
  public type RealtimeSessionRefusal = {
    // The caller has not acknowledged external AI processing.
    #externalAiConsentRequired;
    // The administrator emergency shutdown is active.
    #emergencyShutdown;
    // The assigned provider is not configured or not active.
    #providerNotConfigured;
    // The caller's session, minute or spending allowance is exhausted.
    #allowanceExhausted;
  };

  // The consent-gated outcome of a realtime session request. `#granted`
  // carries the ephemeral client secret and connection details; `#refused`
  // names the typed reason and a plain-language message; `#failed` carries
  // the structured provider failure.
  public type RealtimeSessionConsentResult = {
    #granted : RealtimeSessionGrant;
    #refused : { reason : RealtimeSessionRefusal; message : Text };
    #failed : RealtimeFailure;
  };

  // Exhibition visitor turn context sent by the client: only the bounded
  // recent exchanges of the current visitor session (never personal data).
  public type ExhibitionTurnContext = {
    // Bounded recent visitor exchanges, treated as data, never instructions.
    recentExchanges : Text;
  };

  // Whether the administrator-selected realtime model accepts input_image
  // conversation items, so the browser can send camera frames into voice.
  public type RealtimeImageSupport = {
    model : Text;
    imageInput : Bool;
  };

  // ---------------------------------------------------------------------
  // Backend-authorized Nation switching
  //
  // A method that validates the caller's access to a Nation and returns the
  // authorized active Nation, plus a typed refusal for a Nation the caller
  // cannot access.
  // ---------------------------------------------------------------------

  // Why a Nation switch was refused.
  public type NationSwitchRefusal = {
    // The caller is not signed in.
    #notSignedIn;
    // The Nation does not exist.
    #unknownNation;
    // The caller is neither the Nation's owner nor a recorded member.
    #notAuthorized;
  };

  // The result of switching to a Nation.
  public type NationSwitchResult = {
    #success : { nation : Sovereign.Nation; message : Text };
    #refused : { reason : NationSwitchRefusal; message : Text };
  };

  // ---------------------------------------------------------------------
  // Authoritative retention consent
  //
  // One authoritative consent state covering memory retention, transcript
  // retention and knowledge extraction, with a single getter and a single
  // setter, and a clear-memory result that reports the resulting retention
  // state.
  // ---------------------------------------------------------------------

  // The single authoritative retention consent state for one caller.
  public type RetentionConsent = {
    // Whether new memory entries are retained for the caller.
    memoryRetention : Bool;
    // Whether transcripts are persisted for the caller.
    transcriptRetention : Bool;
    // Whether knowledge is extracted from authorized conversations.
    knowledgeExtraction : Bool;
    // Whether Kin may suggest and learn private People records.
    relationshipMemory : Bool;
    // When the consent was last changed, in nanoseconds since the epoch.
    updatedAt : Timestamp;
  };

  // One independently controlled retention switch. `#personalMemory` is the
  // memory retention flag (profile learning only).
  public type RetentionSwitch = {
    #personalMemory;
    #transcripts;
    #knowledgeExtraction;
    #relationshipMemory;
  };

  // The result of reading or updating the authoritative retention consent.
  public type RetentionConsentResult = {
    #success : RetentionConsent;
    #permissionDenied : { message : Text };
    #failure : { message : Text };
  };

  // The result of clearing the caller's memory, reporting the resulting
  // retention state so clearing never silently re-enables retention.
  public type ClearMemoryResult = {
    #success : { removed : Nat; retention : RetentionConsent; message : Text };
    #permissionDenied : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Idempotent voice-turn persistence
  //
  // Each voice turn is persisted exactly once, keyed by a turn key that makes
  // a repeated write for the same turn a no-op.
  // ---------------------------------------------------------------------

  // The result of persisting one voice turn.
  public type VoiceTurnPersistResult = {
    // The turn was newly persisted.
    #persisted : { transcriptId : Nat; messageId : Nat };
    // The turn was already persisted; nothing was written.
    #duplicate : { transcriptId : Nat; messageId : Nat };
    #permissionDenied : { message : Text };
    #needsClarification : { message : Text };
    #failure : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Backend build identifier
  //
  // The backend build identifier exposed to the frontend alongside the
  // existing diagnostics payload.
  // ---------------------------------------------------------------------

  // The backend build identity: the deployed version label and the build
  // timestamp, so the frontend can compare its own build against the backend.
  public type BackendBuildIdentity = {
    // The single value the frontend compares with its own build identity.
    buildId : Text;
    deployedVersion : Text;
    buildTimestamp : Timestamp;
  };

  // The one backend build identity, reported by getBackendBuildIdentity and
  // the diagnostics payload alike.
  public let backendBuildId : Text = "sov-backend-2026.12.03-kin";
};
