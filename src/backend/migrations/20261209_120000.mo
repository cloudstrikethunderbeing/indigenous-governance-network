import Map "mo:core/Map";

module {
  // Exhibition access on Introduction invitations: every stored invitation
  // gains exhibitionAccess, false for all existing records. Tokens, referral
  // codes, conversions and the id counter carry through unchanged.
  type Timestamp = Int;

  type ShareResourceKind = {
    #document;
    #file;
    #project;
    #task;
    #conversation;
  };

  type WorkspacePermission = {
    resourceKind : ShareResourceKind;
    resourceId : Nat;
  };

  type InvitationPurpose = { #introduction; #workspaceCollaborator };

  type InvitationStatus = { #pending; #accepted; #expired; #revoked };

  type DeliveryChannel = { #email; #link };

  type OldInvitation = {
    id : Nat;
    purpose : InvitationPurpose;
    token : Text;
    inviter : Principal;
    recipientLabel : Text;
    recipientEmail : ?Text;
    message : ?Text;
    workspace : ?Nat;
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
    appliedShareIds : [Nat];
  };

  type Invitation = {
    id : Nat;
    purpose : InvitationPurpose;
    token : Text;
    inviter : Principal;
    recipientLabel : Text;
    recipientEmail : ?Text;
    message : ?Text;
    workspace : ?Nat;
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
    appliedShareIds : [Nat];
    exhibitionAccess : Bool;
  };

  type ReferralConversion = {
    recipient : Principal;
    invitationId : ?Nat;
    acceptedAt : Timestamp;
  };

  type OldInvitationStore = {
    invitations : Map.Map<Nat, OldInvitation>;
    tokens : Map.Map<Text, Nat>;
    referralCodes : Map.Map<Principal, Text>;
    referralOwners : Map.Map<Text, Principal>;
    referralConversions : Map.Map<Principal, Map.Map<Principal, ReferralConversion>>;
    var nextInvitationId : Nat;
  };

  type InvitationStore = {
    invitations : Map.Map<Nat, Invitation>;
    tokens : Map.Map<Text, Nat>;
    referralCodes : Map.Map<Principal, Text>;
    referralOwners : Map.Map<Text, Principal>;
    referralConversions : Map.Map<Principal, Map.Map<Principal, ReferralConversion>>;
    var nextInvitationId : Nat;
  };

  public type OldActor = {
    invitationStore : OldInvitationStore;
  };

  public type NewActor = {
    invitationStore : InvitationStore;
  };

  public func migration(old : OldActor) : NewActor {
    let s = old.invitationStore;
    {
      invitationStore = {
        invitations = s.invitations.map(
          func(_, i) = { i with exhibitionAccess = false }
        );
        tokens = s.tokens;
        referralCodes = s.referralCodes;
        referralOwners = s.referralOwners;
        referralConversions = s.referralConversions;
        var nextInvitationId = s.nextInvitationId;
      };
    };
  };
};
