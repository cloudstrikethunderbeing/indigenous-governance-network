import Map "mo:core/Map";
import List "mo:core/List";
import Array "mo:core/Array";
import Int "mo:core/Int";
import Nat "mo:core/Nat";
import Nat32 "mo:core/Nat32";
import Text "mo:core/Text";
import Char "mo:core/Char";
import Intelligence "../types/intelligence";
import InferenceUsage "../domains/inference-usage";

// The ten SOV Future Concepts, OpenAI Images API request/response handling
// and the Kin conversational actions for Discovery, Exhibition Mode and
// Visual Intelligence. Future Concepts illustrate future vision; each entry
// separately states what SOV does today.
module {
  public type ConceptDefinition = {
    id : Text;
    themeKey : Text;
    title : Text;
    description : Text;
    currentFunctionality : Text;
    prompt : Text;
  };

  public let imagesUrl = "https://api.openai.com/v1/images/generations";
  public let modelsUrlPrefix = "https://api.openai.com/v1/models/";
  public let defaultImageModel = "gpt-image-2";
  public let conceptSize = "1536x1024";
  public let memberSize = "1024x1024";
  public let outputFormat = "jpeg";
  public let outputCompression : Nat = 70;
  public let contentType = "image/jpeg";
  public let imageMaxResponseBytes : Nat64 = 1_000_000;
  public let defaultDailyCap : Nat = 20;
  public let defaultPerSessionCap : Nat = 3;
  public let maxPromptChars : Nat = 4000;
  public let maxSessionKeyChars : Nat = 100;

  // Administrator uploads: dimensions and byte cap the client compresses to.
  public let uploadMaxWidth : Nat = 1920;
  public let uploadMaxHeight : Nat = 1080;
  public let uploadMaxBytes : Nat = 600_000;
  public let uploadContentTypes : [Text] = ["image/jpeg", "image/png", "image/webp"];

  // The one plain-language sentence used wherever the image model is not available.
  public let modelUnavailableMessage = "The image model is not available yet, so check it in Intelligence Settings first.";

  // Null when the upload is acceptable, otherwise a plain reason.
  public func uploadProblem(upload : Intelligence.FutureConceptUpload) : ?Text {
    let kind = upload.contentType.trim(#char ' ').toLower();
    if (not uploadContentTypes.contains(kind)) {
      return ?"Upload a JPEG, PNG or WebP image.";
    };
    if (upload.width == 0 or upload.height == 0) {
      return ?"The image has no width or height.";
    };
    if (upload.width > uploadMaxWidth or upload.height > uploadMaxHeight) {
      return ?"The image must be at most 1920 by 1080 pixels.";
    };
    if (upload.byteSize == 0 or upload.byteSize > uploadMaxBytes) {
      return ?"The image must be smaller than 600 KB.";
    };
    null;
  };

  // The stored record for an administrator upload.
  public func uploadedImage(upload : Intelligence.FutureConceptUpload, caller : Principal, now : Int) : Intelligence.FutureConceptImage {
    {
      image = upload.image;
      contentType = upload.contentType.trim(#char ' ').toLower();
      model = "";
      quality = #high;
      size = upload.width.toText() # "x" # upload.height.toText();
      generatedAt = now;
      generatedBy = caller;
      source = #uploaded;
      width = ?upload.width;
      height = ?upload.height;
      byteSize = ?upload.byteSize;
    };
  };

  // Shared style suffix appended to every concept prompt at generation time.
  // Titles and the Future Concept label are rendered by the UI, never in the image.
  public let promptStyle = " Cinematic widescreen composition, sophisticated emerald and teal palette with deep shadows and soft luminous highlights, photorealistic where appropriate, elegant, calm and hopeful. Absolutely no text, letters, words, numbers, logos, captions, watermarks or signage anywhere in the image; no flags, no sacred or ceremonial imagery, no identifiable real people.";

  public let definitions : [ConceptDefinition] = [
    {
      id = "personal-sovereign-intelligence";
      themeKey = "personalSovereignIntelligence";
      title = "Personal Intelligence";
      description = "Intelligence that understands your purpose and works for you.";
      currentFunctionality = "Today each signed-in person has a personalized Kin with consent-based memory, a Living Profile and voice and text conversation.";
      prompt = "A person in a calm, softly lit modern space interacting with a luminous Kin companion made of gentle light, connected threads of their personal knowledge and goals orbiting around them as glowing linked nodes.";
    },
    {
      id = "collective-intelligence-dao";
      themeKey = "collectiveIntelligenceDaoGovernance";
      title = "Collective Intelligence";
      description = "Shared knowledge without surrendering individual sovereignty.";
      currentFunctionality = "Today SOV runs constitutional DAO governance with founding authorities, proposals, voting thresholds and auditable history; AI only advises.";
      prompt = "Diverse people collaborating together through a shared constellation of connected intelligence nodes, each person keeping their own softly bounded sphere of light while knowledge flows freely between them.";
    },
    {
      id = "autonomous-ai-principals";
      themeKey = "autonomousAiPrincipals";
      title = "AI Principals";
      description = "Intelligence discovering opportunities and performing authorized work.";
      currentFunctionality = "Today Kin acts only through the signed-in person's own authorized capabilities and never votes, moves funds or grants permissions.";
      prompt = "Independent luminous intelligence nodes, each contained within its own clearly bounded field of authority, discovering opportunities across a vast evergreen landscape and carrying out carefully delimited work.";
    },
    {
      id = "self-writing-applications";
      themeKey = "selfWritingApplications";
      title = "Self-Writing Internet";
      description = "Describe what you need and watch your digital environment adapt.";
      currentFunctionality = "Today Kin composes charts, tables, forms, maps and documents from trusted components and opens existing applications in place.";
      prompt = "Applications and interface panels assembling themselves from streams of light around a person's spoken intention, abstract shapes and surfaces visibly reorganizing as their digital environment adapts.";
    },
    {
      id = "self-distributing-products";
      themeKey = "selfDistributingProducts";
      title = "Self-Distributing Internet";
      description = "Products discovering opportunities through genuine utility.";
      currentFunctionality = "Today SOV supports organization launch, collaboration and opt-in discovery; self-distribution is a future ambition.";
      prompt = "Entrepreneurs connecting with customers, investors and partners through glowing pathways that link a modern town and the surrounding countryside, products travelling along those paths to the people who genuinely need them.";
    },
    {
      id = "sovereign-cloud-opensaas";
      themeKey = "sovereignCloudOpenSaas";
      title = "Sovereign Cloud, OpenSaaS & Cloud Engines";
      description = "Greater control over your infrastructure, data and intelligence.";
      currentFunctionality = "Today SOV's applications, identity, data and memory run on the Internet Computer with Internet Identity sign-in.";
      prompt = "A serene landscape of distributed computing nodes built from stone, glass and timber, each an independent digital space glowing softly, linked by luminous open pathways, with no central tower.";
    },
    {
      id = "entrepreneurship-capital-discovery";
      themeKey = "entrepreneurshipCapitalDiscovery";
      title = "Entrepreneurship";
      description = "Transform ideas into meaningful businesses.";
      currentFunctionality = "Today Kin helps people plan objectives, find collaborators and draft documents; capital discovery is a future concept.";
      prompt = "An entrepreneur in a sunlit studio where a business plan, an abstract financial model of rising luminous forms and a commercialization roadmap materialize as holographic shapes, an idea becoming a meaningful business.";
    },
    {
      id = "institutional-intelligence";
      themeKey = "institutionalIntelligence";
      title = "Institutional Intelligence";
      description = "Intelligence supporting institutional knowledge and responsibilities.";
      currentFunctionality = "Today organizations keep isolated workspaces with Files, Calendar, Projects, Governance and permission-aware sharing.";
      prompt = "A calm modern institution of glass and cedar where coordinated professional, legal and administrative workflows flow as orderly luminous streams between clearly separated rooms, people working alongside gentle intelligence.";
    },
    {
      id = "conservation-food-security";
      themeKey = "environmentalConservationFoodSecurity";
      title = "Conservation & Global Food Security";
      description = "Intelligence protecting what makes life possible.";
      currentFunctionality = "Today SOV captures field observations with the camera and shows maps and charts; ecosystem intelligence is a future concept.";
      prompt = "Pristine old-growth forest above a restored watershed with a clear winding river, regenerative agricultural fields along its banks, subtle luminous threads of intelligence quietly protecting land, water and soil.";
    },
    {
      id = "sovereign-nations-seven-generations";
      themeKey = "sovereignNationsSevenGenerations";
      title = "Seven Generations";
      description = "Sovereign Nations governing their own intelligence.";
      currentFunctionality = "Today Nations are private by default with community-controlled permissions, constitutional governance and data isolation.";
      prompt = "A multigenerational community of elders, parents and children standing together on a ridge at golden hour, overlooking a vast protected wilderness of forests, lakes and mountains, a gentle aurora of knowledge overhead.";
    },
  ];

  // The definition for a concept id or theme key, case-insensitive.
  public func definitionFor(idOrTheme : Text) : ?ConceptDefinition {
    let wanted = idOrTheme.trim(#char ' ').toLower();
    definitions.find(func(d : ConceptDefinition) : Bool = d.id == wanted or d.themeKey.toLower() == wanted);
  };

  // The caller-facing concept merging the definition and any stored image.
  public func view(definition : ConceptDefinition, stored : ?Intelligence.FutureConceptImage) : Intelligence.FutureConcept {
    let base = {
      id = definition.id;
      themeKey = definition.themeKey;
      title = definition.title;
      description = definition.description;
      currentFunctionality = definition.currentFunctionality;
      futureConcept = true;
    };
    switch (stored) {
      case (?s) {
        {
          base with
          image = ?s.image;
          contentType = ?s.contentType;
          model = if (s.model.size() == 0) { null } else { ?s.model };
          quality = s.quality;
          size = s.size;
          generatedAt = ?s.generatedAt;
          generatedBy = ?s.generatedBy;
          imageSource = ?s.source;
          width = s.width;
          height = s.height;
          byteSize = s.byteSize;
        };
      };
      case null {
        {
          base with
          image = null;
          contentType = null;
          model = null;
          quality = #high;
          size = conceptSize;
          generatedAt = null;
          generatedBy = null;
          imageSource = null;
          width = null;
          height = null;
          byteSize = null;
        };
      };
    };
  };

  // Every concept in definition order, with saved images reused.
  public func listConcepts(images : Map.Map<Text, Intelligence.FutureConceptImage>) : [Intelligence.FutureConcept] {
    definitions.map(func(d : ConceptDefinition) : Intelligence.FutureConcept = view(d, images.get(d.id)));
  };

  public func defaultSettings() : Intelligence.ImageGenerationSettings {
    {
      model = defaultImageModel;
      enabled = false;
      lastCheck = null;
      checkedModel = null;
      lastCheckAt = null;
      lastFailureReason = null;
      visitorImagesEnabled = false;
      perSessionCap = defaultPerSessionCap;
      dailyCap = defaultDailyCap;
      updatedAt = null;
    };
  };

  public func qualityText(quality : Intelligence.ImageQuality) : Text {
    switch (quality) {
      case (#low) { "low" };
      case (#medium) { "medium" };
      case (#high) { "high" };
    };
  };

  // The JSON body for POST /v1/images/generations (n = 1, jpeg, compressed).
  public func requestBody(model : Text, prompt : Text, quality : Intelligence.ImageQuality, size : Text) : Text {
    "{\"model\":\"" # InferenceUsage.jsonEscape(model) #
    "\",\"prompt\":\"" # InferenceUsage.jsonEscape(prompt) #
    "\",\"n\":1,\"quality\":\"" # qualityText(quality) #
    "\",\"size\":\"" # InferenceUsage.jsonEscape(size) #
    "\",\"output_format\":\"" # outputFormat #
    "\",\"output_compression\":" # outputCompression.toText() # "}";
  };

  // The decoded image bytes from data[0].b64_json, or null when absent.
  // Scans the raw text directly: the base64 payload can be several hundred
  // kilobytes, so it is never copied through the generic JSON reader.
  public func parseImageBytes(body : Text) : ?Blob {
    let parts = body.split(#text "\"b64_json\"");
    ignore parts.next();
    let ?rest = parts.next() else { return null };
    let chars = rest.chars();
    label seek loop {
      switch (chars.next()) {
        case (?'\"') { break seek };
        case (?_) {};
        case null { return null };
      };
    };
    let inner = {
      next = func() : ?Char {
        switch (chars.next()) {
          case (?'\"') { null };
          case other { other };
        };
      };
    };
    decodeChars(inner);
  };

  // Input and output token counts from the response `usage` object, (0, 0)
  // when absent. Reads only the small tail after the image payload.
  public func usageTokens(body : Text) : (Nat, Nat) {
    var last = "";
    var first = true;
    for (part in body.split(#text "\"usage\"")) {
      if (first) { first := false } else { last := part };
    };
    if (last.size() == 0) { return (0, 0) };
    let obj = "{\"usage\"" # last;
    (
      Int.abs(InferenceUsage.jsonInt(obj, ["usage", "input_tokens"])),
      Int.abs(InferenceUsage.jsonInt(obj, ["usage", "output_tokens"])),
    );
  };

  // A typed, sanitized error from a non-2xx provider response (or a 2xx
  // response that carried no image data).
  public func classifyError(httpStatus : Nat, body : Text) : Intelligence.ImageGenerationError {
    let code = InferenceUsage.jsonText(body, ["error", "code"]).toLower();
    let errType = InferenceUsage.jsonText(body, ["error", "type"]).toLower();
    let providerMessage = InferenceUsage.sanitizeDiagnostic(InferenceUsage.jsonText(body, ["error", "message"]));
    let lowerMessage = providerMessage.toLower();
    let detail = if (providerMessage.size() == 0) { "" } else { " Provider message: " # providerMessage };
    let status = " (HTTP " # httpStatus.toText() # ")";
    func err(kind : Intelligence.ImageGenerationErrorKind, summary : Text) : Intelligence.ImageGenerationError {
      { kind; message = summary # status # "." # detail; httpStatus = ?httpStatus };
    };
    if (httpStatus >= 200 and httpStatus < 300) {
      return err(#other, "OpenAI answered without image data, so no image was produced");
    };
    if (code == "unsupported_country_region_territory" or lowerMessage.contains(#text "country, region, or territory")) {
      return err(#regionRestricted, "OpenAI does not serve image generation from this request's country, region or territory");
    };
    if (httpStatus == 401 or code == "invalid_api_key") {
      return err(#invalidKey, "OpenAI rejected the stored API key");
    };
    if (code == "insufficient_quota" or code == "billing_hard_limit_reached" or httpStatus == 429) {
      return err(#quotaExceeded, "The OpenAI account has reached its quota, billing limit or rate limit");
    };
    if (code == "moderation_blocked" or code == "content_policy_violation" or errType == "image_generation_user_error" or lowerMessage.contains(#text "safety system")) {
      return err(#contentRefused, "OpenAI declined this prompt under its content policy");
    };
    if (httpStatus == 404 or httpStatus == 403 or code == "model_not_found" or lowerMessage.contains(#text "must be verified")) {
      return { kind = #modelUnavailable; message = modelUnavailableMessage; httpStatus = ?httpStatus };
    };
    err(#other, "OpenAI image generation failed");
  };

  public func base64Decode(t : Text) : ?Blob {
    decodeChars(t.chars());
  };

  func base64Value(c : Char) : ?Nat32 {
    let n = c.toNat32();
    if (c >= 'A' and c <= 'Z') { ?(n -% 65) } else if (c >= 'a' and c <= 'z') {
      ?(n -% 71);
    } else if (c >= '0' and c <= '9') { ?(n +% 4) } else if (c == '+' or c == '-') {
      ?62;
    } else if (c == '/' or c == '_') { ?63 } else { null };
  };

  // Standard or URL-safe base64; whitespace, JSON escape backslashes and
  // padding are skipped. Null on any other character or an empty result.
  func decodeChars(chars : { next : () -> ?Char }) : ?Blob {
    let out = List.empty<Nat8>();
    var buffer : Nat32 = 0;
    var bits : Nat32 = 0;
    loop {
      switch (chars.next()) {
        case null {
          if (out.size() == 0) { return null };
          return ?out.toArray().toBlob();
        };
        case (?c) {
          if (not (c == '=' or c == '\\' or c == ' ' or c == '\n' or c == '\r' or c == '\t')) {
            let ?v = base64Value(c) else { return null };
            buffer := ((buffer << 6) | v) & 0xFFFFFF;
            bits +%= 6;
            if (bits >= 8) {
              bits -%= 8;
              out.add(Nat32.toNat((buffer >> bits) & 0xFF).toNat8());
            };
          };
        };
      };
    };
  };

  // UTC day index (days since the epoch) for a nanosecond timestamp.
  public func dayIndex(now : Int) : Int {
    now / 86_400_000_000_000;
  };

  // The caller's usage status against the settings at `now`.
  public func usageStatus(settings : Intelligence.ImageGenerationSettings, usage : ?Intelligence.ImageUsageState, sessionKey : Text, now : Int) : Intelligence.ImageUsageStatus {
    let today = dayIndex(now);
    let (dailyUsed, sessionUsed) = switch (usage) {
      case (?u) {
        (
          if (u.dayIndex == today) { u.dailyCount } else { 0 },
          if (u.sessionKey == sessionKey) { u.sessionCount } else { 0 },
        );
      };
      case null { (0, 0) };
    };
    {
      enabled = settings.enabled;
      visitorImagesEnabled = settings.visitorImagesEnabled;
      dailyUsed;
      dailyCap = settings.dailyCap;
      dailyRemaining = InferenceUsage.remaining(settings.dailyCap, dailyUsed);
      sessionUsed;
      sessionCap = settings.perSessionCap;
      sessionRemaining = InferenceUsage.remaining(settings.perSessionCap, sessionUsed);
    };
  };

  // ---------------------------------------------------------------------
  // Kin conversational actions (shared tool registry entries)
  // ---------------------------------------------------------------------

  public func toolSpecs() : [Intelligence.CapabilityToolSpec] {
    [
      {
        name = "tour_control";
        description = "Control the SOV Discovery tour: start, pause, resume, next, back, go_to_step (with a zero-based step index) or exit. Runs immediately, no confirmation. Quiet Work silences narration without stopping the tour.";
        parametersJson = "{\"type\":\"object\",\"properties\":{\"action\":{\"type\":\"string\",\"enum\":[\"start\",\"pause\",\"resume\",\"next\",\"back\",\"go_to_step\",\"exit\"]},\"step\":{\"type\":\"integer\",\"minimum\":0}},\"required\":[\"action\"]}";
        kind = #openApp;
        requiresConfirmation = false;
      },
      {
        name = "exhibition_control";
        description = "Start, pause, resume or stop Exhibition Mode. Only for administrators and holders of an accepted, unrevoked Exhibition invitation, checked on the server; for anyone else it is refused. Runs immediately for an allowed caller.";
        parametersJson = "{\"type\":\"object\",\"properties\":{\"action\":{\"type\":\"string\",\"enum\":[\"start\",\"pause\",\"resume\",\"stop\"]},\"context\":{\"type\":\"string\",\"description\":\"Where and why, when starting\"}},\"required\":[\"action\"]}";
        kind = #openApp;
        requiresConfirmation = false;
      },
      {
        name = "show_concept";
        description = "Show one of SOV's ten Future Concepts by concept id or theme: returns its title, narration line and whether a saved image exists. Future Concepts are future ambitions, not current capabilities; say so. Never generates or regenerates an image.";
        parametersJson = "{\"type\":\"object\",\"properties\":{\"concept\":{\"type\":\"string\",\"enum\":[\"personal-sovereign-intelligence\",\"collective-intelligence-dao\",\"autonomous-ai-principals\",\"self-writing-applications\",\"self-distributing-products\",\"sovereign-cloud-opensaas\",\"entrepreneurship-capital-discovery\",\"institutional-intelligence\",\"conservation-food-security\",\"sovereign-nations-seven-generations\"]}},\"required\":[\"concept\"]}";
        kind = #visual;
        requiresConfirmation = false;
      },
      {
        name = "generate_image";
        description = "Generate a new image with the configured OpenAI image model from a prompt the person asked for. Counts against the person's session and daily image limits; report genuine provider errors exactly.";
        parametersJson = "{\"type\":\"object\",\"properties\":{\"prompt\":{\"type\":\"string\"}},\"required\":[\"prompt\"]}";
        kind = #visual;
        requiresConfirmation = false;
      },
    ];
  };

  func directive(name : Text, extra : Text) : Text {
    "{\"directive\":\"" # name # "\"" # extra # "}";
  };

  func field(name : Text, value : Text) : Text {
    ",\"" # name # "\":\"" # InferenceUsage.jsonEscape(value) # "\"";
  };

  // `{"directive":"tour_control","action":...,"step":...}` plus a short
  // confirmation line, or a plain refusal when the action is invalid.
  public func tourControlResult(argumentsJson : Text) : { text : Text; executed : Bool } {
    let action = InferenceUsage.jsonField(argumentsJson, "action").trim(#char ' ').toLower();
    let valid = ["start", "pause", "resume", "next", "back", "go_to_step", "exit"];
    if (valid.find(func(a : Text) : Bool = a == action) == null) {
      return { text = "That Discovery tour action is not recognised. Use start, pause, resume, next, back, go_to_step or exit."; executed = false };
    };
    if (action == "go_to_step") {
      let ?step = InferenceUsage.jsonField(argumentsJson, "step").trim(#char ' ').toNat() else {
        return { text = "go_to_step needs a zero-based step number."; executed = false };
      };
      return {
        text = directive("tour_control", field("action", action) # ",\"step\":" # step.toText()) # "\nThe Discovery tour moves to step " # step.toText() # ".";
        executed = true;
      };
    };
    {
      text = directive("tour_control", field("action", action)) # "\nThe Discovery tour applies \"" # action # "\". Quiet Work only silences narration; the tour keeps its place.";
      executed = true;
    };
  };

  // The exhibition_control directive for a caller with Exhibition access, or refusal text.
  public func exhibitionControlResult(argumentsJson : Text, callerAllowed : Bool) : { text : Text; executed : Bool } {
    if (not callerAllowed) {
      return { text = "Exhibition Mode needs Exhibition access, which this account does not have. Nothing was changed."; executed = false };
    };
    let action = InferenceUsage.jsonField(argumentsJson, "action").trim(#char ' ').toLower();
    if (not (action == "start" or action == "pause" or action == "resume" or action == "stop")) {
      return { text = "That Exhibition Mode action is not recognised. Use start, pause, resume or stop."; executed = false };
    };
    let context = InferenceUsage.jsonField(argumentsJson, "context").trim(#char ' ');
    let extra = field("action", action) # (if (action == "start") { field("context", context) } else { "" });
    {
      text = directive("exhibition_control", extra) # "\nThe app applies Exhibition Mode \"" # action # "\" through the access-checked control; confirm only after it reports the result.";
      executed = true;
    };
  };

  // The show_concept directive and narration text plus an #image visual with
  // #futureConcept provenance; a plain message when no image is saved yet.
  public func showConceptResult(images : Map.Map<Text, Intelligence.FutureConceptImage>, argumentsJson : Text, now : Int) : { text : Text; executed : Bool; visual : ?Intelligence.StructuredVisual } {
    let requested = InferenceUsage.jsonField(argumentsJson, "concept");
    let ?definition = definitionFor(requested) else {
      return { text = "There is no Future Concept called \"" # requested # "\"."; executed = false; visual = null };
    };
    let storedOpt = images.get(definition.id);
    let narration = "Future Concept (a future ambition, not a current capability): " # definition.title # ". Narration line: \"" # definition.description # "\" Saved image: " # (if (storedOpt == null) { "no" } else { "yes" }) # ". What SOV does today: " # definition.currentFunctionality # " Present this as a future ambition, not current functionality.";
    let ?stored = storedOpt else {
      return {
        text = "The Future Concept \"" # definition.title # "\" has no saved image yet; the administrator can upload one in the Future Concepts library. " # narration;
        executed = false;
        visual = null;
      };
    };
    {
      text = directive("show_concept", field("concept", definition.id)) # "\n" # narration;
      executed = true;
      visual = ?{
        visualId = "future-concept-" # definition.id;
        revision = 1;
        content = #image({
          title = definition.title;
          caption = definition.description;
          altText = definition.title # " — Future Concept illustration";
          image = ?stored.image;
          contentType = ?stored.contentType;
          conceptId = ?definition.id;
          futureConcept = true;
          model = if (stored.model.size() == 0) { null } else { ?stored.model };
          attribution = switch (stored.source) {
            case (#uploaded) { "Future Concept — illustration provided by the administrator, not current functionality" };
            case (#generated) { "Future Concept — AI-generated illustration (" # stored.model # "), not current functionality" };
          };
        });
        updatedAt = now;
        provenance = ?#futureConcept;
      };
    };
  };

  // The generate_image directive the frontend turns into a generateImage call.
  public func generateImageResult(argumentsJson : Text) : { text : Text; executed : Bool } {
    let prompt = InferenceUsage.jsonField(argumentsJson, "prompt").trim(#char ' ');
    if (prompt.size() == 0) {
      return { text = "generate_image needs a description of the image to create."; executed = false };
    };
    {
      text = directive("generate_image", field("prompt", prompt)) # "\nThe image is being generated. Wait for the real result before describing it; report any provider error exactly.";
      executed = true;
    };
  };
};
