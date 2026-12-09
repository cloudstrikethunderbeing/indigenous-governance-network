import Map "mo:core/Map";

module {
  // Final refinement: Future Concept images record whether they were
  // generated or uploaded (with optional dimensions and byte size), the
  // invitation store for the three invitation pathways, and the
  // administrator's pre-Exhibition conversation id. Existing images carry
  // through as #generated; every other field is unchanged.
  type Timestamp = Int;
  type ExternalBlob = Blob;

  type ImageQuality = { #low; #medium; #high };

  type OldFutureConceptImage = {
    image : ExternalBlob;
    contentType : Text;
    model : Text;
    quality : ImageQuality;
    size : Text;
    generatedAt : Timestamp;
    generatedBy : Principal;
  };

  type FutureConceptImageSource = { #generated; #uploaded };

  type FutureConceptImage = {
    image : ExternalBlob;
    contentType : Text;
    model : Text;
    quality : ImageQuality;
    size : Text;
    generatedAt : Timestamp;
    generatedBy : Principal;
    source : FutureConceptImageSource;
    width : ?Nat;
    height : ?Nat;
    byteSize : ?Nat;
  };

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
  };

  type ReferralConversion = {
    recipient : Principal;
    invitationId : ?Nat;
    acceptedAt : Timestamp;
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
    futureConceptImages : Map.Map<Text, OldFutureConceptImage>;
  };

  public type NewActor = {
    futureConceptImages : Map.Map<Text, FutureConceptImage>;
    invitationStore : InvitationStore;
    exhibitionReturnConversations : Map.Map<Principal, Nat>;
  };

  public func migration(old : OldActor) : NewActor {
    {
      futureConceptImages = old.futureConceptImages.map(
        func(_, i) = { i with source = #generated; width = null; height = null; byteSize = null }
      );
      invitationStore = {
        invitations = Map.empty();
        tokens = Map.empty();
        referralCodes = Map.empty();
        referralOwners = Map.empty();
        referralConversions = Map.empty();
        var nextInvitationId = 0;
      };
      exhibitionReturnConversations = Map.empty();
    };
  };
};
