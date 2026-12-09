import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Int "mo:core/Int";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Engine "../types/engine";
import Intelligence "../types/intelligence";
import Sovereign "../types/sovereign";
import SovereignIntelligence "../types/sovereign-intelligence";
import ExhibitionLib "../domains/exhibition";
import InferenceUsage "../domains/inference-usage";
import Providers "../domains/intelligence-providers";
import FutureConcepts "../lib/future-concepts";
import Invitations "../types/invitations";
import InvitationsLib "../domains/invitations";

// Visual Intelligence: administrator image generation settings, the ten
// saved Future Concepts and member image generation through OpenAI's Images
// API with the administrator-stored key (never returned or logged), plus the
// administrator-checked Exhibition Mode control used by Kin and manual
// controls.
mixin (
  accessControlState : AccessControl.AccessControlState,
  intelligenceProviderConfigs : Map.Map<Text, Intelligence.ProviderConfig>,
  intelligenceGatewayState : Intelligence.IntelligenceGatewayState,
  externalAiDisclosures : Map.Map<Principal, Intelligence.ExternalAiDisclosureState>,
  exhibitionSessions : Map.Map<SovereignIntelligence.ExhibitionSessionId, SovereignIntelligence.ExhibitionSession>,
  visitorTransitions : Map.Map<SovereignIntelligence.VisitorTransitionId, SovereignIntelligence.VisitorTransition>,
  inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
  inferenceQuotaSettings : { var settings : Engine.InferenceQuotaSettings },
  inferenceUsageWindow : { var settings : Engine.UsageWindowSettings },
  counters : {
    var nextInferenceUsageId : Nat;
    var nextExhibitionSessionId : Nat;
  },
  imageGenerationState : { var settings : Intelligence.ImageGenerationSettings },
  futureConceptImages : Map.Map<Text, Intelligence.FutureConceptImage>,
  pendingConceptImages : Map.Map<Text, Intelligence.GeneratedImage>,
  imageUsage : Map.Map<Principal, Intelligence.ImageUsageState>,
  transform : OutCall.Transform,
  invitationStore : Invitations.InvitationStore,
) {
  func isImageAdmin(caller : Principal) : Bool {
    not caller.isAnonymous() and AccessControl.isAdmin(accessControlState, caller);
  };

  func isImageMember(caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    switch (accessControlState.userRoles.get(caller)) {
      case (?#admin) { true };
      case (?#user) { true };
      case _ { false };
    };
  };

  func imageError(kind : Intelligence.ImageGenerationErrorKind, message : Text) : Intelligence.ImageGenerationError {
    { kind; message; httpStatus = null };
  };

  func adminOnly() : Intelligence.ImageGenerationError {
    imageError(#other, "Only the administrator can do this.");
  };

  func clip(t : Text, limit : Nat) : Text {
    if (t.size() <= limit) { return t };
    var out = "";
    var n = 0;
    for (c in t.chars()) {
      if (n >= limit) { return out };
      out #= c.toText();
      n += 1;
    };
    out;
  };

  func validModelName(model : Text) : Bool {
    if (model.size() == 0 or model.size() > 64) { return false };
    for (c in model.chars()) {
      if (not (c.isAlphabetic() or c.isDigit() or c == '-' or c == '.' or c == '_')) { return false };
    };
    true;
  };

  func openAIKey() : Text {
    Providers.secretFor(intelligenceProviderConfigs, #openAI) ?? "";
  };

  func recordFailure(reason : Text) {
    imageGenerationState.settings := {
      imageGenerationState.settings with
      lastFailureReason = ?InferenceUsage.sanitizeDiagnostic(reason);
    };
  };

  func hasOpenExhibition(caller : Principal) : Bool {
    exhibitionSessions.values().any(func(s : SovereignIntelligence.ExhibitionSession) : Bool = s.owner == caller and s.state == #open);
  };

  // One Images API call: real decoded bytes plus token counts, or a typed,
  // sanitized error. Never succeeds without bytes.
  func callImages(model : Text, prompt : Text, quality : Intelligence.ImageQuality, size : Text, key : Text) : async* {
    #ok : (Blob, Nat, Nat);
    #err : Intelligence.ImageGenerationError;
  } {
    let reply = await InferenceUsage.openAIImageRequest(
      FutureConcepts.imagesUrl,
      ?FutureConcepts.requestBody(model, prompt, quality, size),
      key,
      FutureConcepts.imageMaxResponseBytes,
      transform,
    );
    let ?r = reply else {
      return #err(imageError(#other, "The OpenAI Images API could not be reached, or its response exceeded the 1 MB outcall limit. No image was produced."));
    };
    if (r.status < 200 or r.status >= 300) {
      return #err(FutureConcepts.classifyError(r.status, r.body));
    };
    switch (FutureConcepts.parseImageBytes(r.body)) {
      case (?bytes) {
        let (promptTokens, completionTokens) = FutureConcepts.usageTokens(r.body);
        #ok((bytes, promptTokens, completionTokens));
      };
      case null { #err(FutureConcepts.classifyError(r.status, r.body)) };
    };
  };

  func meter(caller : Principal, capability : Text, model : Text, quality : Intelligence.ImageQuality, promptTokens : Nat, completionTokens : Nat, startedAt : Int) {
    let elapsed = Time.now() - startedAt;
    ignore InferenceUsage.recordUsage(inferenceUsage, counters, caller, 0, capability, {
      source = #inference;
      model;
      promptTokens;
      completionTokens;
      latencyMs = if (elapsed > 0) { Int.abs(elapsed) / 1_000_000 } else { 0 };
      estimatedCostMicros = InferenceUsage.imageCostMicros(quality);
    });
  };

  // ---------------------------------------------------------------------
  // Settings (administrator)
  // ---------------------------------------------------------------------

  public query ({ caller }) func getImageGenerationSettings() : async Intelligence.ImageSettingsResult {
    if (not isImageAdmin(caller)) { return #err(adminOnly()) };
    #ok(imageGenerationState.settings);
  };

  // Enabling requires a successful availability check for the same model.
  public shared ({ caller }) func setImageGenerationSettings(input : Intelligence.ImageGenerationSettingsInput) : async Intelligence.ImageSettingsResult {
    if (not isImageAdmin(caller)) { return #err(adminOnly()) };
    let model = input.model.trim(#char ' ');
    if (not validModelName(model)) {
      return #err(imageError(#other, "Enter a valid image model name, for example " # FutureConcepts.defaultImageModel # "."));
    };
    let current = imageGenerationState.settings;
    let checkedOk = switch (current.lastCheck, current.checkedModel) {
      case (?#succeeded(_), ?checked) { checked == model };
      case _ { false };
    };
    if (input.enabled and not checkedOk) {
      return #err(imageError(#modelUnavailable, FutureConcepts.modelUnavailableMessage));
    };
    imageGenerationState.settings := {
      current with
      model;
      enabled = input.enabled;
      visitorImagesEnabled = input.visitorImagesEnabled;
      perSessionCap = input.perSessionCap;
      dailyCap = input.dailyCap;
      updatedAt = ?Time.now();
    };
    #ok(imageGenerationState.settings);
  };

  // Probes GET /v1/models/{model} with the stored OpenAI key and records the
  // sanitized result.
  public shared ({ caller }) func checkImageModelAvailability() : async Intelligence.ImageSettingsResult {
    if (not isImageAdmin(caller)) { return #err(adminOnly()) };
    let model = imageGenerationState.settings.model;
    let key = openAIKey();
    let failure : ?Intelligence.ImageGenerationError = if (key.size() == 0) {
      ?imageError(#invalidKey, "No OpenAI API key is stored. Add it under OpenAI in Intelligence Settings first.");
    } else if (not validModelName(model)) {
      ?imageError(#modelUnavailable, FutureConcepts.modelUnavailableMessage);
    } else {
      let reply = await InferenceUsage.openAIImageRequest(FutureConcepts.modelsUrlPrefix # model, null, key, 100_000, transform);
      switch (reply) {
        case null { ?imageError(#other, "The OpenAI models endpoint could not be reached.") };
        case (?r) {
          if (r.status >= 200 and r.status < 300 and InferenceUsage.jsonText(r.body, ["id"]).size() > 0) {
            null;
          } else {
            ?FutureConcepts.classifyError(if (r.status >= 200 and r.status < 300) { 502 } else { r.status }, r.body);
          };
        };
      };
    };
    let now = Time.now();
    let current = imageGenerationState.settings;
    switch (failure) {
      case null {
        imageGenerationState.settings := {
          current with
          lastCheck = ?#succeeded({ message = "The image model \"" # model # "\" is available to the stored OpenAI key." });
          checkedModel = ?model;
          lastCheckAt = ?now;
          lastFailureReason = null;
        };
        #ok(imageGenerationState.settings);
      };
      case (?e) {
        let message = InferenceUsage.sanitizeDiagnostic(e.message);
        imageGenerationState.settings := {
          current with
          enabled = false;
          lastCheck = ?#failed({ message });
          checkedModel = ?model;
          lastCheckAt = ?now;
          lastFailureReason = ?message;
        };
        #err({ e with message });
      };
    };
  };

  // ---------------------------------------------------------------------
  // Future Concepts
  // ---------------------------------------------------------------------

  // Public: saved images are reused, never regenerated.
  public query func listFutureConcepts() : async [Intelligence.FutureConcept] {
    FutureConcepts.listConcepts(futureConceptImages);
  };

  public query func getFutureConcept(id : Text) : async ?Intelligence.FutureConcept {
    switch (FutureConcepts.definitionFor(id)) {
      case (?d) { ?FutureConcepts.view(d, futureConceptImages.get(d.id)) };
      case null { null };
    };
  };

  func generateConcept(caller : Principal, id : Text, allowReplace : Bool) : async* Intelligence.ImageGenerationResult {
    if (not isImageAdmin(caller)) { return #err(adminOnly()) };
    let ?definition = FutureConcepts.definitionFor(id) else {
      return #err(imageError(#other, "There is no Future Concept with that id."));
    };
    if (not allowReplace and futureConceptImages.get(definition.id) != null) {
      return #err(imageError(#other, "This Future Concept already has a saved image. Use regenerate to replace it."));
    };
    if (intelligenceGatewayState.emergencyShutdown) {
      return #err(imageError(#disabled, "Intelligence is under emergency shutdown, so no image can be generated."));
    };
    let settings = imageGenerationState.settings;
    let checkedOk = switch (settings.lastCheck, settings.checkedModel) {
      case (?#succeeded(_), ?checked) { checked == settings.model };
      case _ { false };
    };
    if (not checkedOk) {
      return #err(imageError(#modelUnavailable, FutureConcepts.modelUnavailableMessage));
    };
    switch (InferenceUsage.windowedRefusal(inferenceUsage, inferenceQuotaSettings.settings, inferenceUsageWindow.settings.window, caller, 0, Time.now())) {
      case (?reason) { return #err(imageError(#limitReached, reason)) };
      case null {};
    };
    let key = openAIKey();
    if (key.size() == 0) {
      return #err(imageError(#invalidKey, "No OpenAI API key is stored. Add it under OpenAI in Intelligence Settings first."));
    };
    let startedAt = Time.now();
    switch (await* callImages(settings.model, definition.prompt # FutureConcepts.promptStyle, #high, FutureConcepts.conceptSize, key)) {
      case (#err(e)) {
        recordFailure(e.message);
        #err(e);
      };
      case (#ok((bytes, promptTokens, completionTokens))) {
        let now = Time.now();
        let image : Intelligence.GeneratedImage = {
          imageId = "concept-" # definition.id # "-" # now.toText();
          bytes;
          image = null;
          contentType = FutureConcepts.contentType;
          model = settings.model;
          quality = #high;
          size = FutureConcepts.conceptSize;
          generatedAt = now;
        };
        pendingConceptImages.add(definition.id, image);
        meter(caller, "future_concept_image", settings.model, #high, promptTokens, completionTokens, startedAt);
        imageGenerationState.settings := { imageGenerationState.settings with lastFailureReason = null };
        #ok(image);
      };
    };
  };

  // Administrator: high quality, widescreen, compressed jpeg. Refuses when an
  // image is already saved (use regenerateFutureConcept). The decoded bytes
  // are held as pending until storeFutureConceptImage saves the reference.
  public shared ({ caller }) func generateFutureConcept(id : Text) : async Intelligence.ImageGenerationResult {
    await* generateConcept(caller, id, false);
  };

  public shared ({ caller }) func regenerateFutureConcept(id : Text) : async Intelligence.ImageGenerationResult {
    await* generateConcept(caller, id, true);
  };

  // Administrator: the pending generated image awaiting storage, for retry.
  public query ({ caller }) func getPendingFutureConceptImage(id : Text) : async ?Intelligence.GeneratedImage {
    if (not isImageAdmin(caller)) { return null };
    switch (FutureConcepts.definitionFor(id)) {
      case (?d) { pendingConceptImages.get(d.id) };
      case null { null };
    };
  };

  // Administrator: save the object-storage reference of the uploaded pending
  // image as the concept's image, and clear the pending bytes.
  public shared ({ caller }) func storeFutureConceptImage(id : Text, image : Sovereign.ExternalBlob) : async Intelligence.FutureConceptResult {
    if (not isImageAdmin(caller)) { return #err(adminOnly()) };
    let ?definition = FutureConcepts.definitionFor(id) else {
      return #err(imageError(#other, "There is no Future Concept with that id."));
    };
    let ?pending = pendingConceptImages.get(definition.id) else {
      return #err(imageError(#other, "No generated image is waiting to be saved for this Future Concept. Generate it first."));
    };
    let stored : Intelligence.FutureConceptImage = {
      image;
      contentType = pending.contentType;
      model = pending.model;
      quality = pending.quality;
      size = pending.size;
      generatedAt = pending.generatedAt;
      generatedBy = caller;
      source = #generated;
      width = null;
      height = null;
      byteSize = null;
    };
    futureConceptImages.add(definition.id, stored);
    pendingConceptImages.remove(definition.id);
    #ok(FutureConcepts.view(definition, ?stored));
  };

  // ---------------------------------------------------------------------
  // Administrator uploads (no HTTP outcalls on these paths)
  // ---------------------------------------------------------------------

  // Administrator: save an uploaded image (already in object storage) for a
  // concept that has no saved image yet. JPEG, PNG or WebP only.
  public shared ({ caller }) func uploadFutureConceptImage(id : Text, upload : Intelligence.FutureConceptUpload) : async Intelligence.FutureConceptResult {
    saveUpload(caller, id, upload, false);
  };

  // Administrator: replace a concept's saved image with an uploaded one.
  public shared ({ caller }) func replaceFutureConceptImage(id : Text, upload : Intelligence.FutureConceptUpload) : async Intelligence.FutureConceptResult {
    saveUpload(caller, id, upload, true);
  };

  // Administrator: remove a concept's saved image (generated or uploaded).
  public shared ({ caller }) func removeFutureConceptImage(id : Text) : async Intelligence.FutureConceptResult {
    if (not isImageAdmin(caller)) { return #err(uploadAdminOnly()) };
    let ?definition = FutureConcepts.definitionFor(id) else {
      return #err(imageError(#other, "There is no Future Concept with that id."));
    };
    futureConceptImages.remove(definition.id);
    #ok(FutureConcepts.view(definition, null));
  };

  func uploadAdminOnly() : Intelligence.ImageGenerationError {
    imageError(#notAuthorized, "Only the administrator can change Future Concept images.");
  };

  func saveUpload(caller : Principal, id : Text, upload : Intelligence.FutureConceptUpload, allowReplace : Bool) : Intelligence.FutureConceptResult {
    if (not isImageAdmin(caller)) { return #err(uploadAdminOnly()) };
    let ?definition = FutureConcepts.definitionFor(id) else {
      return #err(imageError(#other, "There is no Future Concept with that id."));
    };
    switch (FutureConcepts.uploadProblem(upload)) {
      case (?reason) { return #err(imageError(#other, reason)) };
      case null {};
    };
    if (not allowReplace and futureConceptImages.get(definition.id) != null) {
      return #err(imageError(#other, "This Future Concept already has a saved image. Use replace to change it."));
    };
    let stored = FutureConcepts.uploadedImage(upload, caller, Time.now());
    futureConceptImages.add(definition.id, stored);
    #ok(FutureConcepts.view(definition, ?stored));
  };

  // ---------------------------------------------------------------------
  // Member image generation
  // ---------------------------------------------------------------------

  // Signed-in member, medium quality. Enforces session and daily caps,
  // disclosure acknowledgement, emergency shutdown, the spending quota and
  // visitor limits during Exhibition Mode on the server.
  public shared ({ caller }) func generateImage(prompt : Text, sessionKey : Text) : async Intelligence.ImageGenerationResult {
    if (not isImageMember(caller)) {
      return #err(imageError(#other, "Sign in to generate images."));
    };
    let cleanPrompt = clip(prompt.trim(#char ' '), FutureConcepts.maxPromptChars);
    if (cleanPrompt.size() == 0) {
      return #err(imageError(#other, "Describe the image you would like."));
    };
    let key = clip(sessionKey, FutureConcepts.maxSessionKeyChars);
    let settings = imageGenerationState.settings;
    if (not settings.enabled) {
      return #err(imageError(#disabled, "Image generation is turned off by the administrator."));
    };
    if (intelligenceGatewayState.emergencyShutdown) {
      return #err(imageError(#disabled, "Intelligence is under emergency shutdown, so no image can be generated."));
    };
    if (hasOpenExhibition(caller) and not settings.visitorImagesEnabled) {
      return #err(imageError(#disabled, "Visitor image generation is turned off during Exhibition Mode."));
    };
    if (not Providers.hasAcknowledgedDisclosure(externalAiDisclosures, caller)) {
      return #err(imageError(#disabled, "Accept the external AI notice before generating images."));
    };
    let now = Time.now();
    let previous = imageUsage.get(caller);
    let status = FutureConcepts.usageStatus(settings, previous, key, now);
    if (status.sessionRemaining == 0) {
      return #err(imageError(#limitReached, "You have used all " # settings.perSessionCap.toText() # " images for this session."));
    };
    if (status.dailyRemaining == 0) {
      return #err(imageError(#limitReached, "You have reached today's limit of " # settings.dailyCap.toText() # " images."));
    };
    switch (InferenceUsage.windowedRefusal(inferenceUsage, inferenceQuotaSettings.settings, inferenceUsageWindow.settings.window, caller, 0, now)) {
      case (?reason) { return #err(imageError(#limitReached, reason)) };
      case null {};
    };
    let apiKey = openAIKey();
    if (apiKey.size() == 0) {
      return #err(imageError(#invalidKey, "No OpenAI API key is stored for image generation."));
    };
    // Reserve the slot before the outcall so concurrent calls cannot exceed
    // the caps; released again when no image is produced.
    let today = FutureConcepts.dayIndex(now);
    imageUsage.add(caller, {
      dayIndex = today;
      dailyCount = status.dailyUsed + 1;
      sessionKey = key;
      sessionCount = status.sessionUsed + 1;
    });
    switch (await* callImages(settings.model, cleanPrompt, #medium, FutureConcepts.memberSize, apiKey)) {
      case (#err(e)) {
        switch (imageUsage.get(caller)) {
          case (?u) {
            imageUsage.add(caller, {
              u with
              dailyCount = if (u.dayIndex == today and u.dailyCount > 0) { u.dailyCount - 1 } else { u.dailyCount };
              sessionCount = if (u.sessionKey == key and u.sessionCount > 0) { u.sessionCount - 1 } else { u.sessionCount };
            });
          };
          case null {};
        };
        recordFailure(e.message);
        #err(e);
      };
      case (#ok((bytes, promptTokens, completionTokens))) {
        let done = Time.now();
        meter(caller, "image_generation", settings.model, #medium, promptTokens, completionTokens, now);
        #ok({
          imageId = "image-" # done.toText();
          bytes;
          image = null;
          contentType = FutureConcepts.contentType;
          model = settings.model;
          quality = #medium;
          size = FutureConcepts.memberSize;
          generatedAt = done;
        });
      };
    };
  };

  public query ({ caller }) func getImageUsageStatus(sessionKey : Text) : async Intelligence.ImageUsageStatus {
    FutureConcepts.usageStatus(imageGenerationState.settings, imageUsage.get(caller), clip(sessionKey, FutureConcepts.maxSessionKeyChars), Time.now());
  };

  // ---------------------------------------------------------------------
  // Exhibition Mode (administrator, checked on the server)
  // ---------------------------------------------------------------------

  func newestSession(caller : Principal, accept : SovereignIntelligence.ExhibitionSessionState -> Bool) : ?SovereignIntelligence.ExhibitionSession {
    var best : ?SovereignIntelligence.ExhibitionSession = null;
    for (s in exhibitionSessions.values()) {
      if (s.owner == caller and accept(s.state)) {
        switch (best) {
          case (?b) { if (s.startedAt > b.startedAt or (s.startedAt == b.startedAt and s.id > b.id)) { best := ?s } };
          case null { best := ?s };
        };
      };
    };
    best;
  };

  // Start opens a session; pause, resume and stop act on the caller's newest
  // open or paused session. Every action requires Exhibition access.
  public shared ({ caller }) func setExhibitionMode(action : Intelligence.ExhibitionModeAction) : async ExhibitionLib.ExhibitionResult {
    if (not InvitationsLib.exhibitionAllowed(invitationStore, accessControlState, caller)) {
      return #permissionDenied({ message = "Exhibition Mode needs Exhibition access. Your account does not have it." });
    };
    switch (action) {
      case (#start(context)) {
        switch (newestSession(caller, func(s) = s == #open)) {
          case (?open) { return #success({ message = "Exhibition session #" # open.id.toText() # " is already running." }) };
          case null {};
        };
        switch (newestSession(caller, func(s) = s == #paused)) {
          case (?paused) {
            exhibitionSessions.add(paused.id, { paused with state = #open });
            return #success({ message = "Exhibition session #" # paused.id.toText() # " resumed." });
          };
          case null {};
        };
        let trimmed = context.trim(#char ' ');
        let place = if (trimmed.size() == 0) { "Exhibition Mode started by the administrator." } else { clip(trimmed, 500) };
        let id = counters.nextExhibitionSessionId;
        counters.nextExhibitionSessionId += 1;
        exhibitionSessions.add(id, ExhibitionLib.newSession(id, caller, place, Time.now()));
        #success({ message = "Exhibition session #" # id.toText() # " opened." });
      };
      case (#pause) {
        let ?session = newestSession(caller, func(s) = s == #open) else {
          return #notFound({ message = "There is no running exhibition session to pause." });
        };
        switch (ExhibitionLib.pauseSession(session)) {
          case (#success({ message })) {
            exhibitionSessions.add(session.id, { session with state = #paused });
            #success({ message });
          };
          case (other) { other };
        };
      };
      case (#resume) {
        let ?session = newestSession(caller, func(s) = s == #paused) else {
          return #notFound({ message = "There is no paused exhibition session to resume." });
        };
        switch (ExhibitionLib.resumeSession(session)) {
          case (#success({ message })) {
            exhibitionSessions.add(session.id, { session with state = #open });
            #success({ message });
          };
          case (other) { other };
        };
      };
      case (#stop) {
        // Idempotent: with nothing open or paused, Exhibition Mode is already stopped.
        let ?session = newestSession(caller, func(s) = s != #closed) else {
          return #success({ message = "Exhibition Mode is already stopped." });
        };
        switch (ExhibitionLib.closeSession(session)) {
          case (#success({ message })) {
            let now = Time.now();
            switch (session.activeVisitor) {
              case (?transitionId) {
                switch (visitorTransitions.get(transitionId)) {
                  case (?t) { visitorTransitions.add(transitionId, { t with endedAt = ?now }) };
                  case null {};
                };
              };
              case null {};
            };
            exhibitionSessions.add(session.id, {
              session with
              state = #closed;
              activeVisitor = null;
              endedAt = ?now;
            });
            #success({ message });
          };
          case (other) { other };
        };
      };
    };
  };
};
