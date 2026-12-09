// SOVEREIGN OS — Living Intelligence, Discovery & Exhibition contracts.
//
// Additive to every existing domain. This module declares the shared shapes
// for four new capabilities:
//
//   1. An administrator-bound UNDRIP knowledge framework: an indexed record
//      for each of the 46 articles, a framework status, and a three-stage
//      collective authorization record with an explicit activation state.
//   2. Exhibition sessions and consent-based visitor profiles, kept separate
//      from any personal Living Profile, with a visitor transition marker so
//      one visitor's information never mixes with another's.
//   3. The universal intelligence framework: the six foundational principles,
//      a per-identity principles record, an organization-defined principles
//      and knowledge framework record, a discovery observation record and a
//      reflection record used to confirm, clarify or correct understanding.
//   4. The restricted visitor capability boundary, enforced by the backend and
//      distinct from the administrator's own permissions.
//
// Sovereignty model: AI facilitates, humans govern. Nothing here grants a
// permission, infers authority, casts a vote, moves funds or writes
// governance state. The UNDRIP framework belongs to one specific
// administrator identity and is never imposed on another user, Nation,
// organization or DAO. A visitor profile is stored only with informed
// consent and is never merged into a personal Living Profile.
import Common "common";
import Engine "engine";

module {
  // Shared types reused from the common module.
  public type Timestamp = Common.Timestamp;

  // ---------------------------------------------------------------------
  // Identifiers
  // ---------------------------------------------------------------------

  public type UndripArticleNumber = Nat;
  public type UndripAuthorizationStageId = Nat;
  public type ExhibitionSessionId = Nat;
  public type VisitorProfileId = Nat;
  public type VisitorTransitionId = Nat;
  public type DiscoveryObservationId = Nat;
  public type ReflectionId = Nat;
  public type OrganizationFrameworkId = Nat;

  // ---------------------------------------------------------------------
  // Administrator-bound UNDRIP knowledge framework
  //
  // The complete, official text of all 46 articles of the United Nations
  // Declaration on the Rights of Indigenous Peoples, indexed so every
  // individual article can be retrieved, discussed and referenced. The
  // framework is bound to one specific administrator principal, not a
  // generic administrator role.
  // ---------------------------------------------------------------------

  // The thematic tags an article may carry. The four required themes are
  // self-determination, economic sovereignty, traditional governance and
  // seven-generation stewardship; `#other` covers any further theme.
  public type UndripTheme = {
    #selfDetermination;
    #economicSovereignty;
    #traditionalGovernance;
    #sevenGenerationStewardship;
    #other;
  };

  // One indexed UNDRIP article. `articleNumber` is 1..46; `title` is the
  // article's short heading; `fullText` is the complete official text of the
  // article; `themes` are the thematic tags it covers.
  public type UndripArticle = {
    articleNumber : UndripArticleNumber;
    title : Text;
    fullText : Text;
    themes : [UndripTheme];
  };

  // The lifecycle status of the administrator's UNDRIP framework.
  // `#notLoaded` has no articles; `#loaded` holds all 46 articles and is
  // ready for retrieval; `#active` is loaded and currently activated for the
  // administrator's Exhibition Mode.
  public type UndripFrameworkStatus = {
    #notLoaded;
    #loaded;
    #active;
  };

  // The activation state of a formal legislative initiative. A legislative
  // initiative is never activated until all three collective authorization
  // stages are complete; `#notActivated` is the default and `#activated` is
  // reachable only through the three-stage record below.
  public type LegislativeInitiativeActivation = {
    #notActivated;
    #activated;
  };

  // The three distinct stages of informed, legitimate collective
  // authorization required before any formal legislative initiative may be
  // activated. Each stage is a distinct value, so a stage can never be
  // confused with another.
  public type UndripAuthorizationStage = {
    // Stage 1 — the affected Indigenous Nation or community has been
    // informed and has authorized the initiative.
    #communityAuthorization;
    // Stage 2 — the collective leadership or traditional governance body has
    // authorized the initiative.
    #collectiveGovernanceAuthorization;
    // Stage 3 — the final, formal collective consent that activates the
    // initiative.
    #formalCollectiveConsent;
  };

  // The completion state of one authorization stage.
  public type UndripAuthorizationStageState = {
    // Not yet started.
    #pending;
    // Underway; not yet complete.
    #inProgress;
    // Completed and recorded.
    #complete;
  };

  // One recorded authorization stage: which stage, its state, who recorded
  // it, when, and an optional plain-language note.
  public type UndripAuthorizationStageRecord = {
    stage : UndripAuthorizationStage;
    state : UndripAuthorizationStageState;
    recordedBy : ?Principal;
    recordedAt : ?Timestamp;
    note : ?Text;
  };

  // The three-stage collective authorization record for one legislative
  // initiative. `stages` holds exactly one record per stage; `activation` is
  // `#activated` only once every stage is `#complete`.
  public type UndripAuthorizationRecord = {
    id : UndripAuthorizationStageId;
    // The administrator principal the framework and initiative belong to.
    owner : Principal;
    // The plain-language title of the proposed legislative initiative.
    initiativeTitle : Text;
    stages : [UndripAuthorizationStageRecord];
    activation : LegislativeInitiativeActivation;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  // The administrator's UNDRIP framework: the bound owner, the status, the
  // indexed articles and the collective authorization records. `articles` is
  // empty until the framework is loaded.
  public type UndripFramework = {
    // The specific administrator principal this framework belongs to.
    owner : Principal;
    status : UndripFrameworkStatus;
    articles : [UndripArticle];
    authorizations : [UndripAuthorizationRecord];
    loadedAt : ?Timestamp;
    updatedAt : Timestamp;
  };

  // The UNDRIP articles relevant to one conversational question, returned by
  // the backend for the companion's realtime and text instructions. `articles`
  // is empty unless the caller is the administrator who owns an active
  // Exhibition Mode session; `active` states whether the framework was
  // activated for this question.
  public type UndripConversationalContext = {
    // The relevant articles, most relevant first.
    articles : [UndripArticle];
    // True when the framework was active for this caller and question.
    active : Bool;
  };

  // The result of an UNDRIP framework operation.
  public type UndripFrameworkResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #invalid : { message : Text };
    #notFound : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Exhibition sessions and consent-based visitor profiles
  //
  // An exhibition session is owned by the administrator and runs in
  // Exhibition Mode. A visitor profile is kept separate from any personal
  // Living Profile and is stored only with informed consent. A visitor
  // transition marker records when one visitor's session ends and another
  // begins, so information never mixes between visitors.
  // ---------------------------------------------------------------------

  // The lifecycle state of one exhibition session.
  public type ExhibitionSessionState = {
    // The session is open and a visitor may converse.
    #open;
    // The session is paused (e.g. between visitors).
    #paused;
    // The session is closed.
    #closed;
  };

  // The consent state of a visitor profile. `#notAsked` has not been asked;
  // `#granted` was explicitly consented to and may be saved; `#declined` was
  // refused and nothing is saved.
  public type VisitorConsentState = {
    #notAsked;
    #granted;
    #declined;
  };

  // One exhibition session owned by the administrator. `activeVisitor` is the
  // current visitor's transition marker, or null when no visitor is present.
  public type ExhibitionSession = {
    id : ExhibitionSessionId;
    // The administrator principal that owns the session.
    owner : Principal;
    // The plain-language place or context the session is running in.
    context : Text;
    state : ExhibitionSessionState;
    // The current visitor's transition marker, or null between visitors.
    activeVisitor : ?VisitorTransitionId;
    startedAt : Timestamp;
    endedAt : ?Timestamp;
  };

  // A visitor transition marker: one visitor's presence within a session.
  // `sequence` increases with each new visitor so a later visitor never
  // inherits an earlier visitor's information.
  public type VisitorTransition = {
    id : VisitorTransitionId;
    sessionId : ExhibitionSessionId;
    sequence : Nat;
    startedAt : Timestamp;
    endedAt : ?Timestamp;
  };

  // A consent-based visitor profile, kept separate from any personal Living
  // Profile. `consent` must be `#granted` before the profile is saved.
  // `confirmedFacts` are the facts the visitor confirmed; `suggestedFacts`
  // are advisory only and never presented as confirmed.
  public type VisitorProfile = {
    id : VisitorProfileId;
    // The exhibition session the profile was captured in.
    sessionId : ExhibitionSessionId;
    // The visitor transition marker the profile belongs to.
    transitionId : VisitorTransitionId;
    // The administrator principal that owns the session.
    owner : Principal;
    // The visitor's display name, when the visitor gave one.
    displayName : ?Text;
    // Facts the visitor confirmed.
    confirmedFacts : [(Text, Text)];
    // Facts suggested by AI; advisory only.
    suggestedFacts : [(Text, Text)];
    consent : VisitorConsentState;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  // The result of an exhibition or visitor-profile operation.
  public type ExhibitionResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #invalid : { message : Text };
    #notFound : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Universal intelligence framework
  //
  // Every authenticated identity inherits six foundational principles:
  // Serve, Protect, Discover, Connect, Empower, Evolve. An identity may also
  // belong to an organization, Nation or DAO that defines its own principles
  // and knowledge framework.
  // ---------------------------------------------------------------------

  // The six foundational principles every authenticated identity inherits.
  public type FoundationalPrinciple = {
    #serve;
    #protect;
    #discover;
    #connect;
    #empower;
    #evolve;
  };

  // A per-identity principles record: the six inherited foundational
  // principles plus any additional principles the identity has adopted.
  public type IdentityPrinciples = {
    owner : Principal;
    foundational : [FoundationalPrinciple];
    additional : [Text];
    updatedAt : Timestamp;
  };

  // An organization-defined principles and knowledge framework. `scopeId`
  // identifies the Nation, organization or DAO the framework belongs to
  // (0 when not scoped). `principles` are the organization's own principles;
  // `knowledgeTopics` are the specialized knowledge areas it declares.
  public type OrganizationFramework = {
    id : OrganizationFrameworkId;
    // The principal that created and may edit the framework.
    owner : Principal;
    // The Nation, organization or DAO the framework belongs to; 0 when not
    // scoped.
    scopeId : Nat;
    name : Text;
    principles : [Text];
    knowledgeTopics : [Text];
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  // A discovery observation: something the intelligence has learned about
  // who it is speaking with and what they want to achieve. `subject` is the
  // principal the observation is about; `observation` is the plain-language
  // finding; `confidence` is a 0–100 self-reported confidence.
  public type DiscoveryObservation = {
    id : DiscoveryObservationId;
    // The principal the observation is about.
    subject : Principal;
    // The principal that recorded the observation (the subject or the
    // administrator running an exhibition session).
    recordedBy : Principal;
    // The exhibition session the observation was made in, or null.
    sessionId : ?ExhibitionSessionId;
    observation : Text;
    confidence : Nat;
    createdAt : Timestamp;
  };

  // The kind of reflection the intelligence offers back to a person.
  public type ReflectionKind = {
    // Reflect understanding back for confirmation.
    #confirmation;
    // Ask a clarifying question.
    #clarification;
    // Offer a correction of a prior understanding.
    #correction;
  };

  // A reflection record used to confirm, clarify or correct understanding.
  // `resolved` is true once the person has responded.
  public type Reflection = {
    id : ReflectionId;
    // The principal the reflection is about.
    subject : Principal;
    kind : ReflectionKind;
    // The plain-language reflection text.
    text : Text;
    resolved : Bool;
    createdAt : Timestamp;
    resolvedAt : ?Timestamp;
  };

  // The result of a universal-intelligence-framework operation.
  public type IntelligenceFrameworkResult = {
    #success : { message : Text };
    #permissionDenied : { message : Text };
    #invalid : { message : Text };
    #notFound : { message : Text };
  };

  // ---------------------------------------------------------------------
  // Restricted visitor capability boundary
  //
  // The backend-enforced set of capability keys a visitor session may reach.
  // This is distinct from the administrator's own permissions: a visitor
  // never inherits the administrator's authority, and the boundary is
  // enforced by the backend, not by model instructions.
  // ---------------------------------------------------------------------

  // The restricted capability boundary for visitor sessions. `allowedKeys`
  // is the closed set of capability keys a visitor may reach; any key not in
  // the set is refused by the backend.
  public type VisitorCapabilityBoundary = {
    // The administrator principal that owns the boundary.
    owner : Principal;
    // The capability keys a visitor session may reach.
    allowedKeys : [Text];
    // True when the boundary is enforced; a visitor session is refused when
    // this is false.
    enforced : Bool;
    updatedAt : Timestamp;
  };

  // The result of a visitor capability check.
  public type VisitorCapabilityDecision = {
    // True when the visitor may reach the capability.
    allowed : Bool;
    // The plain-language reason for the decision.
    reason : Text;
  };

  // ---------------------------------------------------------------------
  // Shared references
  //
  // The framework reuses the existing engine's memory and conversation
  // shapes so a visitor profile and a personal Living Profile are never
  // confused: a personal profile uses `Engine.MemoryEntry`, while a visitor
  // profile uses `VisitorProfile` above.
  // ---------------------------------------------------------------------

  // A bounded view of the caller's own Living Profile, reused from the
  // engine so the universal framework and the existing memory surface agree.
  public type LivingProfileSnapshot = {
    owner : Principal;
    memoryEntries : [Engine.MemoryEntry];
    principles : IdentityPrinciples;
    generatedAt : Timestamp;
  };
};
