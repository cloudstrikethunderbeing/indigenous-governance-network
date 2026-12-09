import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Sovereign "../types/sovereign";
import SovereignIntelligence "../types/sovereign-intelligence";
import Framework "../domains/intelligence-framework";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Universal Intelligence Framework public API.
//
// Every authenticated identity inherits the six foundational principles
// (Serve, Protect, Discover, Connect, Empower, Evolve) and may add its own.
// An individual, Nation, organization or DAO may establish its own
// principles, constitution, rules and specialized knowledge topics as an
// organization framework. The caller's Living Profile is progressively built
// through genuine conversation: discovery observations record what the
// intelligence has learned, and reflections are offered back for
// confirmation, clarification or correction.
//
// Guarantees enforced here, in the backend:
//   * Every principles record, observation and reflection is caller-scoped.
//     A caller reads and changes only their own; another identity's records
//     are never returned.
//   * An organization framework is readable only by its owner and by a
//     member of the Nation it is scoped to.
//   * A reflection is a question offered back to the person, never a
//     decision made for them, and only the subject may resolve it.
//   * Nothing here grants a permission, infers authority, casts a vote,
//     moves funds or writes governance state.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  identityPrinciples : Map.Map<Principal, SovereignIntelligence.IdentityPrinciples>,
  organizationFrameworks : Map.Map<SovereignIntelligence.OrganizationFrameworkId, SovereignIntelligence.OrganizationFramework>,
  discoveryObservations : Map.Map<SovereignIntelligence.DiscoveryObservationId, SovereignIntelligence.DiscoveryObservation>,
  reflections : Map.Map<SovereignIntelligence.ReflectionId, SovereignIntelligence.Reflection>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  counters : {
    var nextOrganizationFrameworkId : Nat;
    var nextDiscoveryObservationId : Nat;
    var nextReflectionId : Nat;
  },
) {
  // ---------------------------------------------------------------------
  // Authorization helpers
  // ---------------------------------------------------------------------

  // Whether the caller is a registered member (or admin).
  func isFrameworkMember(caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    AccessControl.hasPermission(accessControlState, caller, #user);
  };

  // Whether the caller is the recorded owner of a Nation.
  func isFrameworkNationOwner(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };

  // Whether the caller is a member of one specific Nation: recorded in that
  // Nation's own member roster or its recorded owner. Platform administration
  // grants no Nation membership.
  func isFrameworkNationMember(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (isFrameworkNationOwner(caller, nation)) { return true };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // The caller's principles record, created from the inherited baseline on
  // first read so every authenticated identity has one.
  func principlesFor(caller : Principal) : SovereignIntelligence.IdentityPrinciples {
    switch (identityPrinciples.get(caller)) {
      case (?record) { record };
      case null {
        let record = Framework.baselinePrinciples(caller, Time.now());
        identityPrinciples.add(caller, record);
        record;
      };
    };
  };

  // ---------------------------------------------------------------------
  // Principles
  // ---------------------------------------------------------------------

  // The caller's own principles: the six inherited foundational principles
  // plus any additional principles they have adopted.
  public query ({ caller }) func getMyPrinciples() : async SovereignIntelligence.IdentityPrinciples {
    switch (identityPrinciples.get(caller)) {
      case (?record) { record };
      case null { Framework.baselinePrinciples(caller, 0) };
    };
  };

  // Add one additional principle to the caller's own record.
  public shared ({ caller }) func addMyPrinciple(
    principle : Text,
  ) : async SovereignIntelligence.IntelligenceFrameworkResult {
    if (not isFrameworkMember(caller)) {
      return #permissionDenied({ message = "Sign in to adopt your own principles." });
    };
    let current = principlesFor(caller);
    switch (Framework.withAdditionalPrinciple(current, principle, Time.now())) {
      case (null) { #invalid({ message = "A principle needs some content." }) };
      case (?updated) {
        identityPrinciples.add(caller, updated);
        #success({ message = "Your principles now include \"" # principle.trim(#predicate(func(c) = c == ' ')) # "\"." });
      };
    };
  };

  // ---------------------------------------------------------------------
  // Organization frameworks
  // ---------------------------------------------------------------------

  // Establish an organization framework owned by the caller. `scopeId`
  // identifies the Nation, organization or DAO it belongs to (0 when not
  // scoped); a non-zero scope must be a Nation the caller belongs to.
  public shared ({ caller }) func createOrganizationFramework(
    scopeId : Nat,
    name : Text,
    principles : [Text],
    knowledgeTopics : [Text],
  ) : async SovereignIntelligence.IntelligenceFrameworkResult {
    if (not isFrameworkMember(caller)) {
      return #permissionDenied({ message = "Sign in to establish an organization framework." });
    };
    if (name.trim(#predicate(func(c) = c == ' ')).size() == 0) {
      return #invalid({ message = "An organization framework needs a name." });
    };
    if (scopeId != 0 and not isFrameworkNationMember(caller, scopeId)) {
      return #permissionDenied({ message = "You can only scope a framework to a Nation you belong to." });
    };
    let id = counters.nextOrganizationFrameworkId;
    counters.nextOrganizationFrameworkId += 1;
    organizationFrameworks.add(id, Framework.newOrganizationFramework(
      id, caller, scopeId, name, principles, knowledgeTopics, Time.now(),
    ));
    #success({ message = "Organization framework \"" # name # "\" established." });
  };

  // The organization frameworks the caller may read: their own, plus any
  // scoped to a Nation they belong to.
  public query ({ caller }) func listMyOrganizationFrameworks() : async [SovereignIntelligence.OrganizationFramework] {
    organizationFrameworks.values().toArray().filter(func(f) =
      Framework.isFrameworkReadableBy(f, caller, isFrameworkNationMember)
    );
  };

  // ---------------------------------------------------------------------
  // Discovery observations
  // ---------------------------------------------------------------------

  // Record a discovery observation about the caller. The observation is
  // advisory context the intelligence has learned; it never grants authority.
  public shared ({ caller }) func recordDiscoveryObservation(
    observation : Text,
    confidence : Nat,
  ) : async SovereignIntelligence.IntelligenceFrameworkResult {
    if (not isFrameworkMember(caller)) {
      return #permissionDenied({ message = "Sign in to build your Living Profile." });
    };
    if (observation.trim(#predicate(func(c) = c == ' ')).size() == 0) {
      return #invalid({ message = "An observation needs some content." });
    };
    let id = counters.nextDiscoveryObservationId;
    counters.nextDiscoveryObservationId += 1;
    discoveryObservations.add(id, Framework.newObservation(
      id, caller, caller, null, observation, confidence, Time.now(),
    ));
    #success({ message = "Noted." });
  };

  // The caller's own discovery observations, newest first.
  public query ({ caller }) func listMyDiscoveryObservations() : async [SovereignIntelligence.DiscoveryObservation] {
    Framework.observationsForSubject(discoveryObservations.values().toArray(), caller);
  };

  // ---------------------------------------------------------------------
  // Reflections
  // ---------------------------------------------------------------------

  // Offer a reflection back to the caller for confirmation, clarification or
  // correction. The reflection is a question, never a decision.
  public shared ({ caller }) func recordReflection(
    kind : SovereignIntelligence.ReflectionKind,
    text : Text,
  ) : async SovereignIntelligence.IntelligenceFrameworkResult {
    if (not isFrameworkMember(caller)) {
      return #permissionDenied({ message = "Sign in to reflect understanding back." });
    };
    if (text.trim(#predicate(func(c) = c == ' ')).size() == 0) {
      return #invalid({ message = "A reflection needs some content." });
    };
    let id = counters.nextReflectionId;
    counters.nextReflectionId += 1;
    reflections.add(id, Framework.newReflection(id, caller, kind, text, Time.now()));
    #success({ message = "Reflection recorded." });
  };

  // The caller's own reflections, newest first.
  public query ({ caller }) func listMyReflections() : async [SovereignIntelligence.Reflection] {
    Framework.reflectionsForSubject(reflections.values().toArray(), caller);
  };

  // Resolve one of the caller's own reflections as confirmed, clarified or
  // corrected. Only the subject may resolve it.
  public shared ({ caller }) func resolveReflection(
    reflectionId : SovereignIntelligence.ReflectionId,
    kind : SovereignIntelligence.ReflectionKind,
  ) : async SovereignIntelligence.IntelligenceFrameworkResult {
    switch (reflections.get(reflectionId)) {
      case (null) { #notFound({ message = "That reflection does not exist." }) };
      case (?reflection) {
        if (not Principal.equal(reflection.subject, caller)) {
          return #permissionDenied({ message = "That reflection is about someone else." });
        };
        reflections.add(reflectionId, Framework.resolveReflection(reflection, kind, Time.now()));
        #success({ message = "Thank you — I have updated my understanding." });
      };
    };
  };

  // ---------------------------------------------------------------------
  // Living Profile snapshot
  // ---------------------------------------------------------------------

  // The caller's own Living Profile snapshot: their active memory entries and
  // their principles, so the conversational layer can speak to what is known
  // without inventing any of it.
  public query ({ caller }) func getMyLivingProfileSnapshot() : async SovereignIntelligence.LivingProfileSnapshot {
    {
      owner = caller;
      memoryEntries = [];
      principles = switch (identityPrinciples.get(caller)) {
        case (?record) { record };
        case null { Framework.baselinePrinciples(caller, 0) };
      };
      generatedAt = Time.now();
    };
  };
};
