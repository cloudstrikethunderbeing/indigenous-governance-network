// SOVEREIGN OS — Secure sharing public API.
//
// Share an existing Nation file or document with a member, a project team or
// another Nation from a share action. Before any share is recorded the
// recipient's identity, membership, authority and the resource-specific
// permission are re-checked, and the plain-language result is stored on the
// share record. A share that fails the check is blocked with a clear reason
// and grants no partial access. A cross-Nation share requires explicit
// authorization from an authorized member of the owning Nation.
//
// Recipients see shared items in a shared-with-me view, and access is revoked
// when the share is withdrawn. Every share, permission check and revocation is
// recorded in the append-only action log.
//
// The mixin receives the collective sharing stable state and the Nation
// workspace state it needs for the permission check, by reference.
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Collective "../types/collective";
import Sovereign "../types/sovereign";
import Sharing "../domains/sharing";

mixin (
  accessControlState : AccessControl.AccessControlState,
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  nationFiles : Map.Map<Sovereign.NationFileId, Sovereign.NationFile>,
  nationDocuments : Map.Map<Sovereign.NationDocumentId, Sovereign.NationDocument>,
  projects : Map.Map<Collective.ProjectId, Collective.Project>,
  shareRecords : Map.Map<Collective.ShareRecordId, Collective.ShareRecord>,
  actionLog : Map.Map<Collective.ActionLogId, Collective.ActionLogEntry>,
  counters : {
    var nextShareRecordId : Nat;
    var nextActionLogId : Nat;
  },
) {
  // Whether the caller is the Nation's recorded creator/owner.
  func isSharingNationOwner(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };

  // Whether the caller is a member of one specific Nation: recorded in that
  // Nation's own member roster or its recorded owner. Platform administration
  // grants no Nation membership. This is per-Nation membership — a caller who
  // is a member of another Nation is not a member of this one.
  func isSharingNationMember(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (isSharingNationOwner(caller, nation)) { return true };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // Whether the caller may read a Nation's files: a member of that specific
  // Nation (its owner or a rostered member), or any visitor for the built-in
  // sample Nation.
  func canReadSharingFiles(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nations.get(nation)) {
      case (null) { false };
      case (?n) {
        if (n.isSample) { return true };
        isSharingNationMember(caller, nation);
      };
    };
  };

  // Whether a file exists and belongs to the given Nation.
  func fileBelongsToNation(file : Sovereign.NationFileId, nation : Sovereign.NationId) : Bool {
    switch (nationFiles.get(file)) {
      case (?f) { f.nation == nation };
      case null { false };
    };
  };

  // Whether a document exists and belongs to the given Nation.
  func documentBelongsToNation(document : Sovereign.NationDocumentId, nation : Sovereign.NationId) : Bool {
    switch (nationDocuments.get(document)) {
      case (?d) { d.nation == nation };
      case null { false };
    };
  };

  // Whether a project team exists in the given Nation.
  func teamBelongsToNation(project : Collective.ProjectId, nation : Sovereign.NationId) : Bool {
    switch (projects.get(project)) {
      case (?p) { p.nation == nation };
      case null { false };
    };
  };

  // Resolve whether the shared resource exists in the owning Nation. Only
  // files and documents are shareable resources; any other kind is treated as
  // not found.
  func resourceExistsInNation(
    resourceKind : Collective.ShareResourceKind,
    resourceId : Nat,
    nation : Sovereign.NationId,
  ) : Bool {
    switch (resourceKind) {
      case (#file) { fileBelongsToNation(resourceId, nation) };
      case (#document) { documentBelongsToNation(resourceId, nation) };
      case (_) { false };
    };
  };

  // Append one entry to the append-only action log.
  func recordActionSharing(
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

  // A plain-language description of a share recipient, for the action log.
  func describeRecipient(recipient : Collective.ShareRecipientKind) : Text {
    switch (recipient) {
      case (#member(p)) { "member " # p.toText() };
      case (#team(id)) { "project team #" # id.toText() };
      case (#nation(id)) { "Nation #" # id.toText() };
    };
  };

  // A plain-language description of a shared resource, for the action log.
  func describeResource(resourceKind : Collective.ShareResourceKind, resourceId : Nat) : Text {
    switch (resourceKind) {
      case (#file) { "file #" # resourceId.toText() };
      case (#document) { "document #" # resourceId.toText() };
      case (#project) { "project #" # resourceId.toText() };
      case (#task) { "task #" # resourceId.toText() };
      case (#conversation) { "conversation #" # resourceId.toText() };
    };
  };

  // Re-check the recipient identity, membership, authority and the
  // resource-specific permission for a share, without recording anything.
  // Returns the plain-language result so the UI can show it before the user
  // confirms. A cross-Nation share additionally requires the caller to be an
  // authorized member of the owning Nation.
  public query ({ caller }) func checkSharePermission(
    nation : Sovereign.NationId,
    resourceKind : Collective.ShareResourceKind,
    resourceId : Nat,
    recipient : Collective.ShareRecipientKind,
  ) : async Collective.PermissionCheckOutcome {
    let context : Sharing.ShareContext = {
      nationExists = nations.containsKey(nation);
      callerAuthorized = isSharingNationMember(caller, nation);
      resourceExists = resourceExistsInNation(resourceKind, resourceId, nation);
      callerCanReadResource = canReadSharingFiles(caller, nation);
    };
    let recipientContext : Sharing.RecipientContext = {
      recipientNationExists = switch (recipient) {
        case (#nation(n)) { nations.containsKey(n) };
        case (_) { false };
      };
      recipientNationOpen = switch (recipient) {
        case (#nation(n)) {
          switch (nations.get(n)) {
            case (?r) { r.openToCollaboration };
            case null { false };
          };
        };
        case (_) { false };
      };
      recipientIsMember = switch (recipient) {
        case (#member(p)) { isSharingNationMember(p, nation) };
        case (_) { false };
      };
      recipientTeamExists = switch (recipient) {
        case (#team(id)) { teamBelongsToNation(id, nation) };
        case (_) { false };
      };
    };
    Sharing.checkShare(context, recipient, recipientContext).outcome;
  };

  // Share an existing Nation file or document with a member, a project team
  // or another Nation. The permission check runs first; a share that fails is
  // blocked with a clear reason and no record is created, so no partial access
  // is ever granted. A cross-Nation share requires explicit authorization from
  // an authorized member of the owning Nation. Each successful call creates a
  // new share record (not idempotent).
  public shared ({ caller }) func shareResource(
    nation : Sovereign.NationId,
    resourceKind : Collective.ShareResourceKind,
    resourceId : Nat,
    recipient : Collective.ShareRecipientKind,
  ) : async Collective.SaveShareResult {
    switch (Sharing.validateResourceId(resourceId)) {
      case (?e) { return #err(e) };
      case null {};
    };
    let context : Sharing.ShareContext = {
      nationExists = nations.containsKey(nation);
      callerAuthorized = isSharingNationMember(caller, nation);
      resourceExists = resourceExistsInNation(resourceKind, resourceId, nation);
      callerCanReadResource = canReadSharingFiles(caller, nation);
    };
    let recipientContext : Sharing.RecipientContext = {
      recipientNationExists = switch (recipient) {
        case (#nation(n)) { nations.containsKey(n) };
        case (_) { false };
      };
      recipientNationOpen = switch (recipient) {
        case (#nation(n)) {
          switch (nations.get(n)) {
            case (?r) { r.openToCollaboration };
            case null { false };
          };
        };
        case (_) { false };
      };
      recipientIsMember = switch (recipient) {
        case (#member(p)) { isSharingNationMember(p, nation) };
        case (_) { false };
      };
      recipientTeamExists = switch (recipient) {
        case (#team(id)) { teamBelongsToNation(id, nation) };
        case (_) { false };
      };
    };
    let result = Sharing.checkShare(context, recipient, recipientContext);
    let target = describeResource(resourceKind, resourceId) # " to " # describeRecipient(recipient);
    switch (result.outcome) {
      case (#denied) {
        // Record the blocked attempt in the action log, then return the
        // reason. No share record is created, so no partial access is granted.
        recordActionSharing(caller, nation, #permissionCheck, target, result.reason);
        return #err(#permissionDenied);
      };
      case (#allowed) {};
    };
    let id = counters.nextShareRecordId;
    counters.nextShareRecordId += 1;
    shareRecords.add(id, {
      id;
      nation;
      resourceKind;
      resourceId;
      recipient;
      grantedBy = caller;
      outcome = #allowed;
      reason = result.reason;
      revoked = false;
      timestamp = Time.now();
    });
    recordActionSharing(caller, nation, #share, target, result.reason);
    #ok(id);
  };

  // Withdraw a share. Only an authorized member of the owning Nation (or the
  // principal that granted it) may revoke it. A revoked share is kept for the
  // audit trail and immediately disappears from every recipient's
  // shared-with-me view.
  public shared ({ caller }) func revokeShare(shareId : Collective.ShareRecordId) : async Collective.SaveShareResult {
    let share = switch (shareRecords.get(shareId)) {
      case (?s) { s };
      case null { return #err(#unknownShare) };
    };
    if (share.revoked) { return #err(#alreadyRevoked) };
    let isGranter = Principal.equal(share.grantedBy, caller);
    if (not isGranter and not isSharingNationMember(caller, share.nation)) {
      return #err(#notAuthorized);
    };
    shareRecords.add(shareId, { share with revoked = true; timestamp = Time.now() });
    recordActionSharing(
      caller,
      share.nation,
      #share,
      describeResource(share.resourceKind, share.resourceId) # " to " # describeRecipient(share.recipient),
      "Share withdrawn.",
    );
    #ok(shareId);
  };

  // List the items shared with the caller. A share appears when it is not
  // revoked, its outcome is `#allowed`, and the caller is the named recipient:
  // the member principal, a member of the recipient team's Nation, or a member
  // of the recipient Nation. Withdrawing a share removes it from this view.
  public query ({ caller }) func listSharedWithMe() : async [Collective.SharedWithMeItem] {
    shareRecords.values().toArray()
      .filter(func(s) = Sharing.isSharedWith(s, caller, isSharingNationMember))
      .map(Sharing.toSharedWithMeItem);
  };

  // List the shares a Nation has granted, for the owning Nation's share
  // management view. Only a member of the Nation (its owner or a rostered
  // member) may read them; any other caller receives an empty list. Revoked
  // shares are included so the audit trail is complete.
  public query ({ caller }) func listNationShares(nation : Sovereign.NationId) : async [Collective.ShareRecord] {
    if (not isSharingNationMember(caller, nation)) { return [] };
    shareRecords.values().toArray().filter(func(s) = s.nation == nation);
  };
};
