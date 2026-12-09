import Int "mo:core/Int";
import Principal "mo:core/Principal";
import SovereignIntelligence "../types/sovereign-intelligence";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Universal Intelligence Framework (pure logic).
//
// Every authenticated identity inherits six foundational principles:
// Serve, Protect, Discover, Connect, Empower, Evolve. An identity may add
// its own principles on top of that baseline, and an individual, Nation,
// organization or DAO may establish its own principles, constitution, rules
// and specialized knowledge topics as an organization framework.
//
// This module is deterministic and side-effect free. It builds and updates
// the principles, organization-framework, discovery-observation and
// reflection values; the mixin owns the stable maps, the id counters and
// every authorization check.
//
// Sovereignty model: AI facilitates, humans govern. A discovery observation
// is advisory context, never authority. A reflection is a question offered
// back to the person, never a decision made for them. Nothing here grants a
// permission, infers authority, casts a vote, moves funds or writes
// governance state.
// ---------------------------------------------------------------------

module {
  // The six foundational principles, in their canonical order.
  public func foundationalPrinciples() : [SovereignIntelligence.FoundationalPrinciple] {
    [#serve, #protect, #discover, #connect, #empower, #evolve];
  };

  // The plain-language name of one foundational principle.
  public func principleName(p : SovereignIntelligence.FoundationalPrinciple) : Text {
    switch (p) {
      case (#serve) { "Serve" };
      case (#protect) { "Protect" };
      case (#discover) { "Discover" };
      case (#connect) { "Connect" };
      case (#empower) { "Empower" };
      case (#evolve) { "Evolve" };
    };
  };

  // The inherited baseline principles record for one identity. The six
  // foundational principles are always present; the identity starts with no
  // additional principles of its own.
  public func baselinePrinciples(
    owner : Principal,
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.IdentityPrinciples {
    {
      owner;
      foundational = foundationalPrinciples();
      additional = [];
      updatedAt = now;
    };
  };

  // Add one additional principle to an identity's record. A blank principle
  // is refused (null); a duplicate is a no-op so the list never repeats.
  public func withAdditionalPrinciple(
    record : SovereignIntelligence.IdentityPrinciples,
    principle : Text,
    now : SovereignIntelligence.Timestamp,
  ) : ?SovereignIntelligence.IdentityPrinciples {
    let trimmed = principle.trim(#predicate(func(c) = c == ' ' or c == '\n' or c == '\t'));
    if (trimmed.size() == 0) { return null };
    if (record.additional.any(func(p) = p == trimmed)) {
      return ?record;
    };
    ?{
      record with
      additional = record.additional.concat([trimmed]);
      updatedAt = now;
    };
  };

  // A new organization framework owned by `owner`. `scopeId` identifies the
  // Nation, organization or DAO it belongs to (0 when not scoped).
  public func newOrganizationFramework(
    id : SovereignIntelligence.OrganizationFrameworkId,
    owner : Principal,
    scopeId : Nat,
    name : Text,
    principles : [Text],
    knowledgeTopics : [Text],
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.OrganizationFramework {
    {
      id;
      owner;
      scopeId;
      name;
      principles;
      knowledgeTopics;
      createdAt = now;
      updatedAt = now;
    };
  };

  // Whether the caller may read an organization framework: its owner, or a
  // member of the Nation it is scoped to. `isNationMember` is supplied by the
  // mixin from the real Nation roster, so this module never invents
  // membership.
  public func isFrameworkReadableBy(
    framework : SovereignIntelligence.OrganizationFramework,
    caller : Principal,
    isNationMember : (Principal, Nat) -> Bool,
  ) : Bool {
    if (Principal.equal(framework.owner, caller)) { return true };
    if (framework.scopeId == 0) { return false };
    isNationMember(caller, framework.scopeId);
  };

  // A new discovery observation about `subject`, recorded by `recordedBy`.
  // The confidence is clamped to 0–100 so a caller can never report an
  // out-of-range value.
  public func newObservation(
    id : SovereignIntelligence.DiscoveryObservationId,
    subject : Principal,
    recordedBy : Principal,
    sessionId : ?SovereignIntelligence.ExhibitionSessionId,
    observation : Text,
    confidence : Nat,
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.DiscoveryObservation {
    {
      id;
      subject;
      recordedBy;
      sessionId;
      observation;
      confidence = if (confidence > 100) { 100 } else { confidence };
      createdAt = now;
    };
  };

  // A new unresolved reflection about `subject`.
  public func newReflection(
    id : SovereignIntelligence.ReflectionId,
    subject : Principal,
    kind : SovereignIntelligence.ReflectionKind,
    text : Text,
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.Reflection {
    {
      id;
      subject;
      kind;
      text;
      resolved = false;
      createdAt = now;
      resolvedAt = null;
    };
  };

  // Mark a reflection resolved. The kind is updated to the person's response
  // so the record shows whether the understanding was confirmed, clarified or
  // corrected. Resolving an already-resolved reflection is a no-op.
  public func resolveReflection(
    reflection : SovereignIntelligence.Reflection,
    kind : SovereignIntelligence.ReflectionKind,
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.Reflection {
    if (reflection.resolved) { return reflection };
    {
      reflection with
      kind;
      resolved = true;
      resolvedAt = ?now;
    };
  };

  // The observations about one subject, newest first.
  public func observationsForSubject(
    all : [SovereignIntelligence.DiscoveryObservation],
    subject : Principal,
  ) : [SovereignIntelligence.DiscoveryObservation] {
    let matched = all.filter(func(o) = Principal.equal(o.subject, subject));
    matched.sort(func(a, b) = Int.compare(b.createdAt, a.createdAt));
  };

  // The reflections about one subject, newest first.
  public func reflectionsForSubject(
    all : [SovereignIntelligence.Reflection],
    subject : Principal,
  ) : [SovereignIntelligence.Reflection] {
    let matched = all.filter(func(r) = Principal.equal(r.subject, subject));
    matched.sort(func(a, b) = Int.compare(b.createdAt, a.createdAt));
  };

  // The plain-language summary of an identity's principles, used by the
  // conversational layer so the model can speak to them without inventing
  // any.
  public func describePrinciples(record : SovereignIntelligence.IdentityPrinciples) : Text {
    let base = record.foundational.map(principleName).values().join(", ");
    if (record.additional.size() == 0) {
      "Your foundational principles are " # base # ".";
    } else {
      "Your foundational principles are " # base # ". You have also adopted: " # record.additional.values().join(", ") # ".";
    };
  };
};
