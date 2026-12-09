import Map "mo:core/Map";
import Int "mo:core/Int";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import Random "mo:core/Random";
import AccessControl "mo:caffeineai-authorization/access-control";
import EmailClient "mo:caffeineai-email/emailClient";
import Invitations "../types/invitations";
import Sovereign "../types/sovereign";
import Collective "../types/collective";
import SovereignIntelligence "../types/sovereign-intelligence";
import InvitationsLib "../domains/invitations";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Frictionless invitations public API.
//
// Personal referral codes and introduction invitations, workspace
// collaborator invitations with explicit per-resource grants (applied only
// through share records on acceptance), and a founding authority summary
// over the existing constitution founding invitations. Acceptance requires a
// signed-in principal, binds the invitation to it, never shares private data
// and never grants authority beyond what the inviter confirmed.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  nationFiles : Map.Map<Sovereign.NationFileId, Sovereign.NationFile>,
  nationDocuments : Map.Map<Sovereign.NationDocumentId, Sovereign.NationDocument>,
  projects : Map.Map<Collective.ProjectId, Collective.Project>,
  shareRecords : Map.Map<Collective.ShareRecordId, Collective.ShareRecord>,
  foundingAppointments : Map.Map<Nat, Sovereign.FoundingAppointment>,
  foundingInvitationLinks : Map.Map<Nat, Sovereign.FoundingInvitationLink>,
  invitationStore : Invitations.InvitationStore,
  counters : {
    var nextShareRecordId : Nat;
  },
  // Exhibition sessions, closed here when an Exhibition-access invitation is
  // revoked so the recipient's open or paused session ends immediately.
  exhibitionSessions : Map.Map<SovereignIntelligence.ExhibitionSessionId, SovereignIntelligence.ExhibitionSession>,
  visitorTransitions : Map.Map<SovereignIntelligence.VisitorTransitionId, SovereignIntelligence.VisitorTransition>,
) {
  // Whether the caller is an authorized member of one Nation: platform
  // administrator, recorded owner or recorded member of that Nation.
  func invIsWorkspaceMember(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (caller.isAnonymous()) { return false };
    switch (nationOwners.get(nation)) {
      case (?o) { if (Principal.equal(o.creator, caller)) { return true } };
      case null {};
    };
    nationMembers.values().any(func(m) = m.nation == nation and Principal.equal(m.member, caller));
  };

  // Whether a resource exists inside the Nation and may be shared from it.
  func invResourceInNation(p : Invitations.WorkspacePermission, nation : Sovereign.NationId) : Bool {
    switch (p.resourceKind) {
      case (#file) {
        switch (nationFiles.get(p.resourceId)) { case (?f) { f.nation == nation }; case null { false } };
      };
      case (#document) {
        switch (nationDocuments.get(p.resourceId)) { case (?d) { d.nation == nation }; case null { false } };
      };
      case (#project) {
        switch (projects.get(p.resourceId)) { case (?pr) { pr.nation == nation }; case null { false } };
      };
      case (_) { false };
    };
  };

  func invWorkspaceName(workspace : ?Sovereign.NationId) : ?Text {
    switch (workspace) {
      case (?id) { switch (nations.get(id)) { case (?n) { ?n.name }; case null { null } } };
      case null { null };
    };
  };

  // Introductions carry no workspace or grants; grants are de-duplicated.
  func invNormalize(draft : Invitations.InvitationDraft) : Invitations.InvitationDraft {
    switch (draft.purpose) {
      case (#introduction) { { draft with workspace = null; permissions = [] } };
      case (#workspaceCollaborator) {
        var unique : [Invitations.WorkspacePermission] = [];
        for (p in draft.permissions.values()) {
          if (not unique.any(func(u) = u.resourceKind == p.resourceKind and u.resourceId == p.resourceId)) {
            unique := unique.concat([p]);
          };
        };
        { draft with recipientLabel = draft.recipientLabel.trim(#char ' '); permissions = unique };
      };
    };
  };

  // Full validation against live state; null when the draft may be sent.
  func invCheckDraft(caller : Principal, draft : Invitations.InvitationDraft) : ?Invitations.InvitationError {
    switch (InvitationsLib.validateDraft(draft, caller)) {
      case (?e) { return ?e };
      case null {};
    };
    if (draft.exhibitionAccess == ?true) {
      if (draft.purpose != #introduction or accessControlState.userRoles.get(caller) != ?#admin) {
        return ?InvitationsLib.error(#exhibitionAccessNotAllowed, "Only the platform administrator can include Exhibition access, and only on an Introduction invitation.");
      };
    };
    switch (draft.purpose) {
      case (#introduction) { null };
      case (#workspaceCollaborator) {
        let ws = switch (draft.workspace) {
          case (?w) { w };
          case null { return ?InvitationsLib.error(#workspaceNotFound, "Choose the shared workspace to invite this person into.") };
        };
        switch (nations.get(ws)) {
          case (?n) {
            if (n.isSample) {
              return ?InvitationsLib.error(#workspaceNotFound, "The sample Nation is a demonstration and cannot take collaborators.");
            };
          };
          case null { return ?InvitationsLib.error(#workspaceNotFound, "That workspace could not be found.") };
        };
        if (not invIsWorkspaceMember(caller, ws)) {
          return ?InvitationsLib.error(#notAuthorized, "Only members of this workspace can invite collaborators into it.");
        };
        for (p in draft.permissions.values()) {
          if (not invResourceInNation(p, ws)) {
            return ?InvitationsLib.error(#resourceNotAvailable, "One of the selected items is not in this workspace or cannot be shared.");
          };
        };
        null;
      };
    };
  };

  func invEmailAvailable<system>() : Bool {
    EmailClient.gatewayConfig<system>() != null;
  };

  // A hard-to-guess token from the management canister's randomness.
  func invRandomText(prefix : Text) : async Text {
    let a = await Random.nat64();
    let b = await Random.nat64();
    prefix # a.toText() # b.toText();
  };

  // Send the invitation email when requested, valid and configured, then
  // record the delivery on the stored invitation. Never fails the send.
  func invDeliver<system>(id : Invitations.InvitationId, wantEmail : Bool) : async Invitations.DeliveryOutcome {
    let inv = switch (invitationStore.invitations.get(id)) {
      case (?i) { i };
      case null { return { channel = #link; emailSent = false; emailError = ?"Invitation not found."; shareToken = "" } };
    };
    var emailSent = false;
    var emailError : ?Text = null;
    if (wantEmail) {
      switch (inv.recipientEmail) {
        case (?address) {
          if (not InvitationsLib.isValidEmail(address)) {
            emailError := ?"The email address is not valid; share the link instead.";
          } else if (not invEmailAvailable<system>()) {
            emailError := ?"Email delivery is not configured; share the link instead.";
          } else {
            let content = InvitationsLib.emailContent(inv.purpose, inv.recipientLabel, inv.message, invWorkspaceName(inv.workspace), inv.token);
            let result = await EmailClient.sendServiceEmail("no-reply", [address.trim(#char ' ')], content.subject, content.body);
            switch (result) {
              case (#ok) { emailSent := true };
              case (#err(reason)) { emailError := ?reason };
            };
          };
        };
        case null { emailError := ?"No email address was given; share the link instead." };
      };
    };
    let channel : Invitations.DeliveryChannel = if (emailSent) { #email } else { #link };
    let now = Time.now();
    switch (invitationStore.invitations.get(id)) {
      case (?cur) {
        invitationStore.invitations.add(id, { cur with lastSentAt = ?now; sendCount = cur.sendCount + 1; lastDelivery = ?channel });
      };
      case null {};
    };
    { channel; emailSent; emailError; shareToken = inv.token };
  };

  // Record a referral conversion once per recipient across all referrers.
  func invRecordConversion(referrer : Principal, recipient : Principal, invitationId : ?Invitations.InvitationId, now : Int) {
    if (Principal.equal(referrer, recipient)) { return };
    for ((_, m) in invitationStore.referralConversions.entries()) {
      if (m.containsKey(recipient)) { return };
    };
    let conversions = switch (invitationStore.referralConversions.get(referrer)) {
      case (?m) { m };
      case null {
        let m = Map.empty<Principal, Invitations.ReferralConversion>();
        invitationStore.referralConversions.add(referrer, m);
        m;
      };
    };
    conversions.add(recipient, { recipient; invitationId; acceptedAt = now });
  };

  // Review exactly what will be sent and granted. Stores nothing.
  public shared ({ caller }) func previewInvitation(draft : Invitations.InvitationDraft) : async Invitations.InvitationPreviewResult {
    let normalized = invNormalize(draft);
    switch (invCheckDraft(caller, normalized)) {
      case (?e) { return #err(e) };
      case null {};
    };
    #ok(InvitationsLib.buildPreview(normalized, invWorkspaceName(normalized.workspace), invEmailAvailable<system>(), Time.now()));
  };

  // Create an invitation and deliver it by app email when configured and
  // requested; always returns the shareable link token.
  public shared ({ caller }) func sendInvitation(draft : Invitations.InvitationDraft) : async Invitations.SendInvitationResult {
    let normalized = invNormalize(draft);
    switch (invCheckDraft(caller, normalized)) {
      case (?e) { return #err(e) };
      case null {};
    };
    var token = await invRandomText("inv-");
    while (invitationStore.tokens.containsKey(token)) {
      token := await invRandomText("inv-");
    };
    let now = Time.now();
    let id = invitationStore.nextInvitationId;
    invitationStore.nextInvitationId += 1;
    let invitation : Invitations.Invitation = {
      id;
      purpose = normalized.purpose;
      token;
      inviter = caller;
      recipientLabel = normalized.recipientLabel.trim(#char ' ');
      recipientEmail = switch (normalized.recipientEmail) { case (?e) { ?e.trim(#char ' ') }; case null { null } };
      message = normalized.message;
      workspace = normalized.workspace;
      requestedPermissions = normalized.permissions;
      createdAt = now;
      expiresAt = InvitationsLib.expiryFor(normalized, now);
      status = #pending;
      acceptedBy = null;
      acceptedAt = null;
      revokedAt = null;
      lastSentAt = null;
      sendCount = 0;
      lastDelivery = null;
      appliedShareIds = [];
      exhibitionAccess = normalized.exhibitionAccess == ?true;
    };
    invitationStore.invitations.add(id, invitation);
    invitationStore.tokens.add(token, id);
    let delivery = await invDeliver<system>(id, normalized.deliverByEmail);
    #ok({ invitation = invitationStore.invitations.get(id) ?? invitation; delivery });
  };

  // Deliver a pending invitation again (same token).
  public shared ({ caller }) func resendInvitation(id : Invitations.InvitationId) : async Invitations.SendInvitationResult {
    let inv = switch (invitationStore.invitations.get(id)) {
      case (?i) { i };
      case null { return #err(InvitationsLib.error(#notFound, "That invitation could not be found.")) };
    };
    if (not Principal.equal(inv.inviter, caller)) {
      return #err(InvitationsLib.error(#notAuthorized, "Only the person who sent this invitation can resend it."));
    };
    switch (InvitationsLib.effectiveStatus(inv, Time.now())) {
      case (#pending) {};
      case (#accepted) { return #err(InvitationsLib.error(#alreadyAccepted, "This invitation has already been accepted.")) };
      case (#expired) { return #err(InvitationsLib.error(#expired, "This invitation has expired. Send a new one instead.")) };
      case (#revoked) { return #err(InvitationsLib.error(#revoked, "This invitation was revoked.")) };
    };
    let delivery = await invDeliver<system>(id, inv.recipientEmail != null);
    #ok({ invitation = invitationStore.invitations.get(id) ?? inv; delivery });
  };

  // Inviter revokes an invitation; shares applied through it are withdrawn.
  public shared ({ caller }) func revokeInvitation(id : Invitations.InvitationId) : async Invitations.InvitationResult {
    let inv = switch (invitationStore.invitations.get(id)) {
      case (?i) { i };
      case null { return #err(InvitationsLib.error(#notFound, "That invitation could not be found.")) };
    };
    if (not Principal.equal(inv.inviter, caller)) {
      return #err(InvitationsLib.error(#notAuthorized, "Only the person who sent this invitation can revoke it."));
    };
    if (inv.status == #revoked) {
      return #err(InvitationsLib.error(#revoked, "This invitation was already revoked."));
    };
    let now = Time.now();
    for (shareId in inv.appliedShareIds.values()) {
      switch (shareRecords.get(shareId)) {
        case (?s) {
          if (not s.revoked) { shareRecords.add(shareId, { s with revoked = true; timestamp = now }) };
        };
        case null {};
      };
    };
    let updated = { inv with status = #revoked; revokedAt = ?now };
    invitationStore.invitations.add(id, updated);
    // Revoking Exhibition access ends the recipient's open or paused sessions
    // unless they still hold access another way (administrator or another
    // unrevoked Exhibition invitation).
    switch (inv.exhibitionAccess, inv.acceptedBy) {
      case (true, ?recipient) {
        if (not InvitationsLib.exhibitionAllowed(invitationStore, accessControlState, recipient)) {
          for (s in exhibitionSessions.values().toArray().values()) {
            if (Principal.equal(s.owner, recipient) and s.state != #closed) {
              switch (s.activeVisitor) {
                case (?tid) {
                  switch (visitorTransitions.get(tid)) {
                    case (?t) { visitorTransitions.add(tid, { t with endedAt = ?now }) };
                    case null {};
                  };
                };
                case null {};
              };
              exhibitionSessions.add(s.id, { s with state = #closed; activeVisitor = null; endedAt = ?now });
            };
          };
        };
      };
      case _ {};
    };
    #ok(updated);
  };

  // Whether the caller may use Exhibition Mode; false for anonymous callers.
  public query ({ caller }) func hasExhibitionAccess() : async Bool {
    InvitationsLib.exhibitionAllowed(invitationStore, accessControlState, caller);
  };

  // Accept by token as a signed-in principal; rejects expired or revoked.
  public shared ({ caller }) func acceptInvitation(token : Text) : async Invitations.AcceptInvitationResult {
    if (caller.isAnonymous()) {
      return #err(InvitationsLib.error(#notSignedIn, "Please sign in with Internet Identity to accept this invitation."));
    };
    let inv = switch (invitationStore.tokens.get(token.trim(#char ' '))) {
      case (?id) {
        switch (invitationStore.invitations.get(id)) {
          case (?i) { i };
          case null { return #err(InvitationsLib.error(#notFound, "That invitation could not be found.")) };
        };
      };
      case null { return #err(InvitationsLib.error(#notFound, "That invitation could not be found.")) };
    };
    let now = Time.now();
    switch (inv.status) {
      case (#revoked) { return #err(InvitationsLib.error(#revoked, "This invitation was withdrawn by the sender.")) };
      case (#accepted) { return #err(InvitationsLib.error(#alreadyAccepted, "This invitation has already been accepted.")) };
      case (_) {};
    };
    if (InvitationsLib.effectiveStatus(inv, now) == #expired) {
      return #err(InvitationsLib.error(#expired, "This invitation has expired. Ask the sender for a new one."));
    };
    if (Principal.equal(inv.inviter, caller)) {
      return #err(InvitationsLib.error(#selfInvitation, "You can't accept an invitation you sent yourself."));
    };
    var applied : [Collective.ShareRecordId] = [];
    switch (inv.purpose) {
      case (#introduction) {
        invRecordConversion(inv.inviter, caller, ?inv.id, now);
      };
      case (#workspaceCollaborator) {
        let ws = switch (inv.workspace) {
          case (?w) { w };
          case null { return #err(InvitationsLib.error(#workspaceNotFound, "The shared workspace no longer exists.")) };
        };
        if (not nations.containsKey(ws)) {
          return #err(InvitationsLib.error(#workspaceNotFound, "The shared workspace no longer exists."));
        };
        // Grants apply only while the inviter is still authorized to share.
        if (invIsWorkspaceMember(inv.inviter, ws)) {
          for (p in inv.requestedPermissions.values()) {
            if (invResourceInNation(p, ws)) {
              let shareId = counters.nextShareRecordId;
              counters.nextShareRecordId += 1;
              shareRecords.add(shareId, {
                id = shareId;
                nation = ws;
                resourceKind = p.resourceKind;
                resourceId = p.resourceId;
                recipient = #member(caller);
                grantedBy = inv.inviter;
                outcome = #allowed;
                reason = "Shared through an accepted collaborator invitation confirmed by the sender.";
                revoked = false;
                timestamp = now;
              });
              applied := applied.concat([shareId]);
            };
          };
        };
      };
    };
    invitationStore.invitations.add(inv.id, {
      inv with
      status = #accepted;
      acceptedBy = ?caller;
      acceptedAt = ?now;
      appliedShareIds = applied;
    });
    #ok({ invitationId = inv.id; purpose = inv.purpose; workspace = inv.workspace; appliedShareIds = applied });
  };

  // What the acceptance page may show for a token; null when unknown.
  public query func lookupInvitationByToken(token : Text) : async ?Invitations.InvitationPublicView {
    let id = invitationStore.tokens.get(token.trim(#char ' ')) ?? (return null);
    let inv = invitationStore.invitations.get(id) ?? (return null);
    ?InvitationsLib.publicView(inv, invWorkspaceName(inv.workspace), Time.now());
  };

  // The caller's sent invitations with effective status, newest first.
  public query ({ caller }) func listMyInvitations() : async [Invitations.Invitation] {
    let now = Time.now();
    invitationStore.invitations.values().toArray()
      .filter(func(i) = Principal.equal(i.inviter, caller))
      .map(func(i) = { i with status = InvitationsLib.effectiveStatus(i, now) })
      .sort(func(a, b) = Int.compare(b.createdAt, a.createdAt));
  };

  // The caller's stable personal referral code, created on first call.
  public shared ({ caller }) func getMyReferralCode() : async Invitations.ReferralCodeResult {
    if (caller.isAnonymous()) {
      return #err(InvitationsLib.error(#notSignedIn, "Please sign in to get your personal invitation link."));
    };
    switch (invitationStore.referralCodes.get(caller)) {
      case (?code) { return #ok({ code }) };
      case null {};
    };
    var code = await invRandomText("sov-");
    while (invitationStore.referralOwners.containsKey(code)) {
      code := await invRandomText("sov-");
    };
    // Another call may have created a code while awaiting randomness.
    switch (invitationStore.referralCodes.get(caller)) {
      case (?existing) { return #ok({ code = existing }) };
      case null {};
    };
    invitationStore.referralCodes.add(caller, code);
    invitationStore.referralOwners.add(code, caller);
    #ok({ code });
  };

  // Whether a referral code is valid (for the acceptance page).
  public query func lookupReferralCode(code : Text) : async Bool {
    invitationStore.referralOwners.containsKey(code.trim(#char ' '));
  };

  // Record a signed-in recipient arriving through a referral code. Grants and
  // shares nothing.
  public shared ({ caller }) func acceptReferral(code : Text) : async Invitations.AcceptReferralResult {
    if (caller.isAnonymous()) {
      return #err(InvitationsLib.error(#notSignedIn, "Please sign in with Internet Identity first."));
    };
    let referrer = switch (invitationStore.referralOwners.get(code.trim(#char ' '))) {
      case (?p) { p };
      case null { return #err(InvitationsLib.error(#invalidCode, "That invitation link is not valid.")) };
    };
    if (Principal.equal(referrer, caller)) {
      return #err(InvitationsLib.error(#selfInvitation, "That's your own invitation link."));
    };
    invRecordConversion(referrer, caller, null, Time.now());
    #ok;
  };

  // The caller's referral conversions.
  public query ({ caller }) func getMyReferralConversions() : async Invitations.ReferralConversions {
    switch (invitationStore.referralConversions.get(caller)) {
      case (?m) {
        let list = m.values().toArray().sort(func(a, b) = Int.compare(b.acceptedAt, a.acceptedAt));
        { count = list.size(); acceptedRecipients = list };
      };
      case null { { count = 0; acceptedRecipients = [] } };
    };
  };

  // Collaborators who accepted the caller's workspace invitations, with grants.
  public query ({ caller }) func listMyWorkspaceCollaborators() : async [Invitations.WorkspaceCollaborator] {
    let result = invitationStore.invitations.values().toArray().filter(func(i) =
      Principal.equal(i.inviter, caller) and i.purpose == #workspaceCollaborator and i.status == #accepted
    );
    var out : [Invitations.WorkspaceCollaborator] = [];
    for (i in result.values()) {
      switch (i.acceptedBy, i.workspace, i.acceptedAt) {
        case (?collaborator, ?workspace, ?acceptedAt) {
          let active = i.appliedShareIds.filter(func(sid) =
            switch (shareRecords.get(sid)) { case (?s) { not s.revoked }; case null { false } }
          );
          out := out.concat([{
            collaborator;
            invitationId = i.id;
            workspace;
            grants = i.requestedPermissions;
            activeShareIds = active;
            acceptedAt;
          }]);
        };
        case _ {};
      };
    };
    out.sort(func(a, b) = Int.compare(b.acceptedAt, a.acceptedAt));
  };

  // Founding authority invitation status for a Nation the caller may view.
  public query ({ caller }) func getFoundingInvitationSummary(nation : Sovereign.NationId) : async Invitations.FoundingInvitationSummaryResult {
    if (caller.isAnonymous()) {
      return #err(InvitationsLib.error(#notSignedIn, "Please sign in to view founding invitations."));
    };
    if (not nations.containsKey(nation)) {
      return #err(InvitationsLib.error(#workspaceNotFound, "That Nation could not be found."));
    };
    let isAuthority = foundingAppointments.values().any(func(a) =
      a.nation == nation and a.status == #accepted and Principal.equal(a.authority, caller)
    );
    if (not isAuthority and not invIsWorkspaceMember(caller, nation)) {
      return #err(InvitationsLib.error(#notAuthorized, "Only members of this Nation can view its founding invitations."));
    };
    #ok(InvitationsLib.foundingSummary(
      nation,
      foundingAppointments.values().toArray(),
      foundingInvitationLinks.values().toArray(),
      Time.now(),
    ));
  };
};
