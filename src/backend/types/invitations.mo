import Map "mo:core/Map";
import Common "common";
import Collective "collective";
import Sovereign "sovereign";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Frictionless invitations.
//
// Three independent pathways, none of which requires a DAO:
//   * #introduction — introduce anyone to SOV for their own independent
//     account and personalized Kin. Acceptance shares nothing of the inviter.
//   * #workspaceCollaborator — invite a person into a shared workspace (a
//     Nation) with an explicit per-resource permission list, empty by
//     default. Acceptance applies only those grants through sharing.
//   * Founding authorities reuse the existing constitution founding
//     invitation and link endpoints; this module only summarizes them.
// ---------------------------------------------------------------------

module {
  public type Timestamp = Common.Timestamp;

  public type InvitationId = Nat;

  public type InvitationPurpose = {
    #introduction;
    #workspaceCollaborator;
  };

  public type InvitationStatus = {
    #pending;
    #accepted;
    #expired;
    #revoked;
  };

  // One confirmed per-resource grant inside a workspace.
  public type WorkspacePermission = {
    resourceKind : Collective.ShareResourceKind;
    resourceId : Nat;
  };

  public type DeliveryChannel = {
    #email;
    #link;
  };

  // A stored invitation (stable state).
  public type Invitation = {
    id : InvitationId;
    purpose : InvitationPurpose;
    token : Text;
    inviter : Principal;
    recipientLabel : Text;
    recipientEmail : ?Text;
    message : ?Text;
    // The shared workspace for a collaborator invitation; null otherwise.
    workspace : ?Sovereign.NationId;
    requestedPermissions : [WorkspacePermission];
    createdAt : Timestamp;
    expiresAt : Timestamp;
    status : InvitationStatus;
    acceptedBy : ?Principal;
    acceptedAt : ?Timestamp;
    revokedAt : ?Timestamp;
    lastSentAt : ?Timestamp;
    sendCount : Nat;
    lastDelivery : ?DeliveryChannel;
    // Share records created on acceptance, exactly the confirmed grants.
    appliedShareIds : [Collective.ShareRecordId];
    // Administrator-issued introductions only: the accepting principal may
    // use Exhibition Mode until the invitation is revoked. Grants nothing else.
    exhibitionAccess : Bool;
  };

  // What the caller asks to send. Nothing is stored by a preview.
  public type InvitationDraft = {
    purpose : InvitationPurpose;
    recipientLabel : Text;
    recipientEmail : ?Text;
    message : ?Text;
    workspace : ?Sovereign.NationId;
    permissions : [WorkspacePermission];
    // Defaults to 14 days when null.
    expiresInDays : ?Nat;
    deliverByEmail : Bool;
    // Include exclusive Exhibition access; administrators and #introduction
    // only. Null or false means a standard invitation.
    exhibitionAccess : ?Bool;
  };

  // The review of exactly what will be sent and granted.
  public type InvitationPreview = {
    purpose : InvitationPurpose;
    recipientLabel : Text;
    recipientEmail : ?Text;
    workspace : ?Sovereign.NationId;
    workspaceName : ?Text;
    permissions : [WorkspacePermission];
    grantsAuthority : Bool;
    sharesPrivateData : Bool;
    deliveryChannel : DeliveryChannel;
    emailAvailable : Bool;
    emailSubject : Text;
    emailBody : Text;
    expiresAt : Timestamp;
    summary : Text;
    exhibitionAccess : Bool;
  };

  public type InvitationErrorKind = {
    #notSignedIn;
    #notAuthorized;
    #invalidRecipient;
    #invalidEmail;
    #workspaceNotFound;
    #resourceNotAvailable;
    #notFound;
    #expired;
    #revoked;
    #alreadyAccepted;
    #selfInvitation;
    #invalidCode;
    #exhibitionAccessNotAllowed;
  };

  public type InvitationError = {
    kind : InvitationErrorKind;
    message : Text;
  };

  public type InvitationPreviewResult = {
    #ok : InvitationPreview;
    #err : InvitationError;
  };

  public type DeliveryOutcome = {
    channel : DeliveryChannel;
    emailSent : Bool;
    emailError : ?Text;
    // Always returned so the inviter can share the link directly.
    shareToken : Text;
  };

  public type SendInvitationResult = {
    #ok : { invitation : Invitation; delivery : DeliveryOutcome };
    #err : InvitationError;
  };

  public type InvitationResult = {
    #ok : Invitation;
    #err : InvitationError;
  };

  // What the acceptance page may show; never includes inviter private data.
  public type InvitationPublicView = {
    purpose : InvitationPurpose;
    recipientLabel : Text;
    message : ?Text;
    workspaceName : ?Text;
    permissions : [WorkspacePermission];
    status : InvitationStatus;
    expiresAt : Timestamp;
    exhibitionAccess : Bool;
  };

  public type AcceptInvitationResult = {
    #ok : {
      invitationId : InvitationId;
      purpose : InvitationPurpose;
      workspace : ?Sovereign.NationId;
      appliedShareIds : [Collective.ShareRecordId];
    };
    #err : InvitationError;
  };

  // A referral conversion: a recipient who accepted through a personal
  // referral code or an introduction invitation.
  public type ReferralConversion = {
    recipient : Principal;
    invitationId : ?InvitationId;
    acceptedAt : Timestamp;
  };

  public type ReferralCodeResult = {
    #ok : { code : Text };
    #err : InvitationError;
  };

  public type AcceptReferralResult = {
    #ok;
    #err : InvitationError;
  };

  public type ReferralConversions = {
    count : Nat;
    acceptedRecipients : [ReferralConversion];
  };

  public type WorkspaceCollaborator = {
    collaborator : Principal;
    invitationId : InvitationId;
    workspace : Sovereign.NationId;
    grants : [WorkspacePermission];
    activeShareIds : [Collective.ShareRecordId];
    acceptedAt : Timestamp;
  };

  public type FoundingInvitationSummary = {
    nation : Sovereign.NationId;
    totalAppointments : Nat;
    pendingAppointments : Nat;
    acceptedAppointments : Nat;
    activeLinks : Nat;
    acceptedLinks : Nat;
    revokedLinks : Nat;
    expiredLinks : Nat;
  };

  public type FoundingInvitationSummaryResult = {
    #ok : FoundingInvitationSummary;
    #err : InvitationError;
  };

  // All invitation state in one stable record.
  public type InvitationStore = {
    invitations : Map.Map<InvitationId, Invitation>;
    tokens : Map.Map<Text, InvitationId>;
    referralCodes : Map.Map<Principal, Text>;
    referralOwners : Map.Map<Text, Principal>;
    referralConversions : Map.Map<Principal, Map.Map<Principal, ReferralConversion>>;
    var nextInvitationId : Nat;
  };
};
