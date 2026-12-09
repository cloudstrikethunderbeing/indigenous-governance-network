import Invitations "../types/invitations";
import Sovereign "../types/sovereign";
import AccessControl "mo:caffeineai-authorization/access-control";

// ---------------------------------------------------------------------
// SOVEREIGN OS — invitation domain logic.
//
// Pure helpers for the invitations mixin: draft validation, the review
// preview, effective status (pending past expiry reads as expired), the
// public acceptance view, email content and the founding summary. Nothing
// here grants a permission or shares private data.
// ---------------------------------------------------------------------

module {
  let dayNanos : Nat = 86_400_000_000_000;
  let defaultDays : Nat = 14;
  let maxDays : Nat = 90;
  let maxLabelChars : Nat = 120;
  let maxMessageChars : Nat = 1000;

  // Minimal email shape check: one "@", non-empty local part, dotted domain,
  // no whitespace.
  public func isValidEmail(email : Text) : Bool {
    let trimmed = email.trim(#char ' ');
    if (trimmed.size() == 0 or trimmed.size() > 254) { return false };
    if (trimmed.contains(#char ' ')) { return false };
    let parts = trimmed.split(#char '@').toArray();
    if (parts.size() != 2) { return false };
    if (parts[0].size() == 0 or parts[1].size() == 0) { return false };
    let domainParts = parts[1].split(#char '.').toArray();
    if (domainParts.size() < 2) { return false };
    domainParts.all(func p = p.size() > 0);
  };

  // Escape user-supplied text for the HTML email body.
  func escapeHtml(t : Text) : Text {
    t.replace(#char '&', "&amp;")
      .replace(#char '<', "&lt;")
      .replace(#char '>', "&gt;")
      .replace(#char '\"', "&quot;")
      .replace(#char '\'', "&#39;");
  };

  // Validate a draft for the caller; null when it is acceptable.
  public func validateDraft(draft : Invitations.InvitationDraft, caller : Principal) : ?Invitations.InvitationError {
    if (caller.isAnonymous()) {
      return ?error(#notSignedIn, "Please sign in to send an invitation.");
    };
    let recipientName = draft.recipientLabel.trim(#char ' ');
    if (recipientName.size() == 0) {
      return ?error(#invalidRecipient, "Please say who the invitation is for.");
    };
    if (recipientName.size() > maxLabelChars) {
      return ?error(#invalidRecipient, "The recipient name is too long.");
    };
    switch (draft.message) {
      case (?m) {
        if (m.size() > maxMessageChars) {
          return ?error(#invalidRecipient, "The personal message is too long.");
        };
      };
      case null {};
    };
    switch (draft.recipientEmail) {
      case (?e) {
        if (not isValidEmail(e)) {
          return ?error(#invalidEmail, "That email address does not look right.");
        };
      };
      case null {};
    };
    switch (draft.purpose) {
      case (#workspaceCollaborator) {
        if (draft.workspace == null) {
          return ?error(#workspaceNotFound, "Choose the shared workspace to invite this person into.");
        };
        for (p in draft.permissions.values()) {
          if (p.resourceId == 0) {
            return ?error(#resourceNotAvailable, "One of the selected items could not be found.");
          };
        };
      };
      case (#introduction) {};
    };
    null;
  };

  // The expiry timestamp for a draft created at `now`.
  public func expiryFor(draft : Invitations.InvitationDraft, now : Int) : Int {
    let requested = draft.expiresInDays ?? defaultDays;
    let days = if (requested == 0) { 1 } else if (requested > maxDays) { maxDays } else { requested };
    now + days * dayNanos;
  };

  // A stored pending invitation past its expiry reads as #expired.
  public func effectiveStatus(invitation : Invitations.Invitation, now : Int) : Invitations.InvitationStatus {
    switch (invitation.status) {
      case (#pending) { if (now > invitation.expiresAt) { #expired } else { #pending } };
      case (other) { other };
    };
  };

  // The email subject and body for an invitation link token.
  public func emailContent(
    purpose : Invitations.InvitationPurpose,
    recipientLabel : Text,
    message : ?Text,
    workspaceName : ?Text,
    token : Text,
  ) : { subject : Text; body : Text } {
    let greeting = "<p>Hello " # escapeHtml(recipientLabel.trim(#char ' ')) # ",</p>";
    let personal = switch (message) {
      case (?m) {
        let trimmed = m.trim(#char ' ');
        if (trimmed.size() == 0) { "" } else { "<p>" # escapeHtml(trimmed) # "</p>" };
      };
      case null { "" };
    };
    let codeBlock = "<p>Open SOV, choose <strong>Accept an invitation</strong> and enter this invitation code:</p><p><strong>" # escapeHtml(token) # "</strong></p>";
    let footer = "<p>Accepting needs a free Internet Identity sign-in. Nothing private is shared and no authority is granted unless you choose to accept.</p>";
    switch (purpose) {
      case (#introduction) {
        {
          subject = "You're invited to SOV";
          body = greeting # "<p>Someone you know thinks you'd enjoy SOV, a personal operating system with your own Kin companion. Your account and your Kin are entirely your own.</p>" # personal # codeBlock # footer;
        };
      };
      case (#workspaceCollaborator) {
        let name = escapeHtml(workspaceName ?? "a shared workspace");
        {
          subject = "Invitation to collaborate in " # (workspaceName ?? "a shared workspace") # " on SOV";
          body = greeting # "<p>You've been invited to collaborate in <strong>" # name # "</strong> on SOV. You will see only the items the inviter chose to share with you.</p>" # personal # codeBlock # footer;
        };
      };
    };
  };

  // The review of exactly what will be sent and granted.
  public func buildPreview(
    draft : Invitations.InvitationDraft,
    workspaceName : ?Text,
    emailAvailable : Bool,
    now : Int,
  ) : Invitations.InvitationPreview {
    let recipientName = draft.recipientLabel.trim(#char ' ');
    let emailOk = switch (draft.recipientEmail) {
      case (?e) { isValidEmail(e) };
      case null { false };
    };
    let deliveryChannel : Invitations.DeliveryChannel = if (draft.deliverByEmail and emailOk and emailAvailable) {
      #email;
    } else { #link };
    let content = emailContent(draft.purpose, recipientName, draft.message, workspaceName, "(your invitation code)");
    let grantCount = draft.permissions.size();
    let deliveryText = switch (deliveryChannel) {
      case (#email) { " It will be sent by email, and you'll also get a link to share." };
      case (#link) { " You'll get a link to share yourself." };
    };
    let summary = switch (draft.purpose) {
      case (#introduction) {
        let exhibition = if (draft.exhibitionAccess == ?true) {
          " Includes exclusive Exhibition access for the Internet Identity that accepts, until you revoke it; no administrative authority, Nation membership, governance permission or private information."
        } else { " Exhibition access is not included." };
        "Introduce " # recipientName # " to SOV for their own account and Kin. Nothing of yours is shared and no authority is granted." # exhibition # deliveryText;
      };
      case (#workspaceCollaborator) {
        let ws = workspaceName ?? "this workspace";
        let grants = if (grantCount == 0) {
          "No items will be shared until you choose them."
        } else if (grantCount == 1) {
          "Exactly 1 item will be shared once they accept."
        } else {
          "Exactly " # grantCount.toText() # " items will be shared once they accept."
        };
        "Invite " # recipientName # " to collaborate in " # ws # ". " # grants # " No authority or membership role is granted." # deliveryText;
      };
    };
    {
      purpose = draft.purpose;
      recipientLabel = recipientName;
      recipientEmail = draft.recipientEmail;
      workspace = draft.workspace;
      workspaceName;
      permissions = draft.permissions;
      grantsAuthority = false;
      sharesPrivateData = grantCount > 0;
      deliveryChannel;
      emailAvailable;
      emailSubject = content.subject;
      emailBody = content.body;
      expiresAt = expiryFor(draft, now);
      summary;
      exhibitionAccess = draft.exhibitionAccess == ?true;
    };
  };

  // What the acceptance page may show.
  public func publicView(
    invitation : Invitations.Invitation,
    workspaceName : ?Text,
    now : Int,
  ) : Invitations.InvitationPublicView {
    {
      purpose = invitation.purpose;
      recipientLabel = invitation.recipientLabel;
      message = invitation.message;
      workspaceName;
      permissions = invitation.requestedPermissions;
      status = effectiveStatus(invitation, now);
      expiresAt = invitation.expiresAt;
      exhibitionAccess = invitation.exhibitionAccess;
    };
  };

  // A typed invitation error with a plain-language message.
  public func error(kind : Invitations.InvitationErrorKind, message : Text) : Invitations.InvitationError {
    { kind; message };
  };

  // The one shared Exhibition access check: a platform administrator, or the
  // accepting principal of an accepted, unrevoked Exhibition-access
  // introduction whose inviter is still an administrator. Never traps.
  public func exhibitionAllowed(store : Invitations.InvitationStore, accessControlState : AccessControl.AccessControlState, caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    if (accessControlState.userRoles.get(caller) == ?#admin) { return true };
    store.invitations.values().any(func(i : Invitations.Invitation) : Bool =
      i.exhibitionAccess and i.purpose == #introduction and i.status == #accepted and i.revokedAt == null
      and i.acceptedBy == ?caller and accessControlState.userRoles.get(i.inviter) == ?#admin
    );
  };

  // Founding authority invitation status summary from existing founding state.
  public func foundingSummary(
    nation : Sovereign.NationId,
    appointments : [Sovereign.FoundingAppointment],
    links : [Sovereign.FoundingInvitationLink],
    now : Int,
  ) : Invitations.FoundingInvitationSummary {
    var totalAppointments = 0;
    var pendingAppointments = 0;
    var acceptedAppointments = 0;
    for (a in appointments.values()) {
      if (a.nation == nation) {
        totalAppointments += 1;
        switch (a.status) {
          case (#pending) { if (now <= a.expiresAt) { pendingAppointments += 1 } };
          case (#accepted) { acceptedAppointments += 1 };
          case (_) {};
        };
      };
    };
    var activeLinks = 0;
    var acceptedLinks = 0;
    var revokedLinks = 0;
    var expiredLinks = 0;
    for (l in links.values()) {
      if (l.nation == nation) {
        switch (l.status) {
          case (#active) {
            if (now > l.expiresAt) { expiredLinks += 1 } else { activeLinks += 1 };
          };
          case (#accepted) { acceptedLinks += 1 };
          case (#revoked) { revokedLinks += 1 };
          case (#expired) { expiredLinks += 1 };
        };
      };
    };
    {
      nation;
      totalAppointments;
      pendingAppointments;
      acceptedAppointments;
      activeLinks;
      acceptedLinks;
      revokedLinks;
      expiredLinks;
    };
  };
};
