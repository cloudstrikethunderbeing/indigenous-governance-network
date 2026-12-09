import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Collective "../types/collective";
import Sovereign "../types/sovereign";
import NationCollabLib "../domains/nation-collab";

// SOVEREIGN OS — opt-in Nation-to-Nation collaboration public API.
//
// The mixin receives the shared stable state by reference. Cross-Nation
// isolation is enforced against each record's Nation fields.
//
// Privacy model:
// - A Nation appears in cross-Nation discovery only after the Nation's own
//   constitutional authority opts it in. Until then it is private and not
//   participating. Platform administration grants no Nation authority.
// - Discovery returns only the expertise and profile a Nation chose to
//   publish, never private membership, governance, financial or document
//   information.
// - A collaboration request shares nothing until an authorized member of each
//   Nation has approved it.
mixin (
  accessControlState : AccessControl.AccessControlState,
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  networkNationProfiles : Map.Map<Sovereign.NationId, Sovereign.NetworkNationProfile>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  publishedExpertise : Map.Map<Collective.PublishedExpertiseId, Collective.PublishedExpertise>,
  collaborationRequests : Map.Map<Collective.CollaborationRequestId, Collective.CollaborationRequest>,
  actionLog : Map.Map<Collective.ActionLogId, Collective.ActionLogEntry>,
  counters : {
    var nextPublishedExpertiseId : Nat;
    var nextCollaborationRequestId : Nat;
    var nextActionLogId : Nat;
  },
) {
  // Whether the caller may administer a Nation's collaboration: only its
  // recorded owner, the Nation's constitutional authority. Platform
  // administration grants no Nation authority. This is the write gate for a
  // Nation's own collaboration settings.
  func canAdministerNationCollab(caller : Principal, nation : Sovereign.NationId) : Bool {
    NationCollabLib.ownsNation(caller, nation, nationOwners);
  };

  // Append an entry to the append-only action log. Entries are never updated
  // or deleted.
  func logAction(
    actorPrincipal : Principal,
    nation : Sovereign.NationId,
    kind : Collective.ActionKind,
    targetDescription : Text,
    outcome : Text,
  ) {
    let id = counters.nextActionLogId;
    counters.nextActionLogId += 1;
    actionLog.add(id, {
      id;
      actorPrincipal;
      nation;
      kind;
      targetDescription;
      outcome;
      timestamp = Time.now();
    });
  };

  // ---------------------------------------------------------------------
  // Cross-Nation discovery
  // ---------------------------------------------------------------------

  // List the Nations participating in cross-Nation discovery, each with the
  // expertise it chose to publish. A Nation that has not opted in is never
  // returned. Only published expertise and the public profile are exposed.
  public query func listCollaboratingNations() : async [NationCollabLib.DiscoveryView] {
    let entries = publishedExpertise.values().toArray();
    let acc = Map.empty<Sovereign.NationId, NationCollabLib.DiscoveryView>();
    for (profile in networkNationProfiles.values()) {
      switch (NationCollabLib.discoveryView(profile.nation, ?profile, entries)) {
        case (?view) { acc.add(profile.nation, view) };
        case null {};
      };
    };
    acc.values().toArray();
  };

  // Read one Nation's cross-Nation discovery view. Returns null when the
  // Nation is not participating, so a private Nation is never discoverable.
  public query func getCollaboratingNation(nation : Sovereign.NationId) : async ?NationCollabLib.DiscoveryView {
    NationCollabLib.discoveryView(
      nation,
      networkNationProfiles.get(nation),
      publishedExpertise.values().toArray(),
    );
  };

  // List the expertise a Nation has published to other Nations. Only
  // published entries are returned; a Nation that has not opted in returns
  // nothing.
  public query func listPublishedExpertise(nation : Sovereign.NationId) : async [Collective.PublishedExpertise] {
    if (not NationCollabLib.isParticipating(networkNationProfiles.get(nation))) {
      return [];
    };
    NationCollabLib.publishedEntriesFor(nation, publishedExpertise.values().toArray());
  };

  // Publish an expertise entry for a Nation. Only the Nation's owner may
  // publish. The Nation must be opted in to discovery first.
  public shared ({ caller }) func publishExpertise(
    nation : Sovereign.NationId,
    labelText : Text,
    description : Text,
    member : ?Principal,
  ) : async Collective.SavePublishedExpertiseResult {
    if (not canAdministerNationCollab(caller, nation)) {
      return #err(#notAuthorized);
    };
    if (not nations.containsKey(nation)) {
      return #err(#unknownNation);
    };
    switch (NationCollabLib.validatePublishedExpertise(labelText)) {
      case (?e) { return #err(e) };
      case null {};
    };
    if (not NationCollabLib.isParticipating(networkNationProfiles.get(nation))) {
      return #err(#notAuthorized);
    };
    let id = counters.nextPublishedExpertiseId;
    counters.nextPublishedExpertiseId += 1;
    publishedExpertise.add(id, {
      id;
      nation;
      labelText;
      description;
      member;
      published = true;
      timestamp = Time.now();
    });
    logAction(caller, nation, #share, "Published expertise: " # labelText, "Published to cross-Nation discovery.");
    #ok(id);
  };

  // Withdraw a published expertise entry. Only the Nation's owner may
  // withdraw it.
  public shared ({ caller }) func unpublishExpertise(
    nation : Sovereign.NationId,
    entry : Collective.PublishedExpertiseId,
  ) : async Collective.SavePublishedExpertiseResult {
    if (not canAdministerNationCollab(caller, nation)) {
      return #err(#notAuthorized);
    };
    let e = switch (publishedExpertise.get(entry)) {
      case (?e) { e };
      case null { return #err(#unknownNation) };
    };
    if (e.nation != nation) {
      return #err(#notAuthorized);
    };
    publishedExpertise.add(entry, { e with published = false; timestamp = Time.now() });
    logAction(caller, nation, #share, "Withdrew expertise: " # e.labelText, "Removed from cross-Nation discovery.");
    #ok(entry);
  };

  // ---------------------------------------------------------------------
  // Collaboration requests
  // ---------------------------------------------------------------------

  // List the collaboration requests that involve a Nation, either as the
  // requesting or the target Nation. Only that Nation's owner may read them.
  public query ({ caller }) func listCollaborationRequests(nation : Sovereign.NationId) : async [Collective.CollaborationRequest] {
    if (not canAdministerNationCollab(caller, nation)) { return [] };
    NationCollabLib.requestsForNation(nation, collaborationRequests.values().toArray());
  };

  // Read one collaboration request. Only the owner of one of the two Nations
  // involved may read it.
  public query ({ caller }) func getCollaborationRequest(request : Collective.CollaborationRequestId) : async ?Collective.CollaborationRequest {
    switch (collaborationRequests.get(request)) {
      case (?r) {
        if (not (canAdministerNationCollab(caller, r.requestingNation) or canAdministerNationCollab(caller, r.targetNation))) {
          return null;
        };
        ?r;
      };
      case null { null };
    };
  };

  // Create a collaboration request from one Nation to another. Only the
  // requesting Nation's owner may create it, and
  // both Nations must be participating in discovery. Nothing is shared until
  // both Nations approve.
  public shared ({ caller }) func createCollaborationRequest(
    requestingNation : Sovereign.NationId,
    targetNation : Sovereign.NationId,
    sharedScope : Text,
  ) : async Collective.SaveCollaborationRequestResult {
    if (not canAdministerNationCollab(caller, requestingNation)) {
      return #err(#notAuthorized);
    };
    if (not nations.containsKey(requestingNation) or not nations.containsKey(targetNation)) {
      return #err(#unknownNation);
    };
    if (requestingNation == targetNation) {
      return #err(#invalidRecipient);
    };
    switch (NationCollabLib.validateScope(sharedScope)) {
      case (?e) { return #err(e) };
      case null {};
    };
    if (not NationCollabLib.isParticipating(networkNationProfiles.get(requestingNation)) or
      not NationCollabLib.isParticipating(networkNationProfiles.get(targetNation))) {
      return #err(#notAuthorized);
    };
    let id = counters.nextCollaborationRequestId;
    counters.nextCollaborationRequestId += 1;
    collaborationRequests.add(id, {
      id;
      requestingNation;
      targetNation;
      requestingPrincipal = caller;
      requestingApprover = null;
      targetApprover = null;
      status = #pending;
      sharedScope;
      timestamp = Time.now();
    });
    logAction(caller, requestingNation, #crossNationApproval, "Collaboration request to Nation " # targetNation.toText(), "Request created; awaiting approval from both Nations.");
    #ok(id);
  };

  // Approve a collaboration request on behalf of one of the two Nations
  // involved. Only that Nation's owner may approve. The request becomes `#approved` only once both Nations have
  // approved; until then no information is shared.
  public shared ({ caller }) func approveCollaborationRequest(
    request : Collective.CollaborationRequestId,
    nation : Sovereign.NationId,
  ) : async Collective.SaveCollaborationRequestResult {
    let r = switch (collaborationRequests.get(request)) {
      case (?r) { r };
      case null { return #err(#unknownCollaborationRequest) };
    };
    if (not NationCollabLib.involvesNation(r, nation)) {
      return #err(#notAuthorized);
    };
    if (not canAdministerNationCollab(caller, nation)) {
      return #err(#notAuthorized);
    };
    if (r.status != #pending) {
      return #err(#invalidStatus);
    };
    let now = Time.now();
    let updated : Collective.CollaborationRequest = if (nation == r.requestingNation) {
      { r with requestingApprover = ?caller; timestamp = now };
    } else {
      { r with targetApprover = ?caller; timestamp = now };
    };
    let fullyApproved = switch (updated.requestingApprover, updated.targetApprover) {
      case (?_, ?_) { true };
      case (_, _) { false };
    };
    let final : Collective.CollaborationRequest = if (fullyApproved) {
      { updated with status = #approved };
    } else {
      updated;
    };
    collaborationRequests.add(request, final);
    logAction(
      caller,
      nation,
      #crossNationApproval,
      "Collaboration request " # request.toText(),
      if (fullyApproved) { "Approved by both Nations; information sharing may begin." } else { "Approved by one Nation; awaiting the other." },
    );
    #ok(request);
  };

  // Decline a collaboration request on behalf of one of the two Nations
  // involved. Only that Nation's owner may decline. A declined request
  // shares nothing.
  public shared ({ caller }) func declineCollaborationRequest(
    request : Collective.CollaborationRequestId,
    nation : Sovereign.NationId,
  ) : async Collective.SaveCollaborationRequestResult {
    let r = switch (collaborationRequests.get(request)) {
      case (?r) { r };
      case null { return #err(#unknownCollaborationRequest) };
    };
    if (not NationCollabLib.involvesNation(r, nation)) {
      return #err(#notAuthorized);
    };
    if (not canAdministerNationCollab(caller, nation)) {
      return #err(#notAuthorized);
    };
    if (r.status != #pending) {
      return #err(#invalidStatus);
    };
    collaborationRequests.add(request, { r with status = #declined; timestamp = Time.now() });
    logAction(caller, nation, #crossNationApproval, "Collaboration request " # request.toText(), "Declined; no information shared.");
    #ok(request);
  };
};
