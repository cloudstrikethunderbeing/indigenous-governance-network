// SOVEREIGN OS — Collective intelligence layer.
//
// Additive to every existing domain. This module defines the stored shapes
// for the permission-aware expertise and relationship network, project teams
// and tasks, messaging, secure sharing, opt-in Nation-to-Nation
// collaboration, the append-only action log and the capability registry.
//
// Privacy model: every record is scoped to a Nation or to the principals it
// names. AI is advisory only — an AI-suggested expertise entry is a
// suggestion, never a grant of authority, and a correction record keeps a
// corrected or removed suggestion from being suggested again.
import Common "common";
import Sovereign "sovereign";

module {
  // Shared types reused from the common and sovereign modules.
  public type Timestamp = Common.Timestamp;
  public type NationId = Sovereign.NationId;

  // ---------------------------------------------------------------------
  // Identifiers
  // ---------------------------------------------------------------------

  public type ExpertiseEntryId = Nat;
  public type ExpertiseCorrectionId = Nat;
  public type MemberAvailabilityId = Nat;
  public type MemberAffiliationId = Nat;
  public type RelationshipId = Nat;
  public type ProjectId = Nat;
  public type TaskId = Nat;
  public type ProjectHistoryId = Nat;
  public type ConversationId = Nat;
  public type MessageId = Nat;
  public type ShareRecordId = Nat;
  public type PublishedExpertiseId = Nat;
  public type CollaborationRequestId = Nat;
  public type ActionLogId = Nat;
  public type CapabilityRegistryId = Nat;

  // ---------------------------------------------------------------------
  // Expertise and relationship network
  //
  // Expertise is kept distinct by provenance: a Verified entry was confirmed
  // by an authorized source, a Self-reported entry was entered by the member,
  // and an AI-suggested entry is advisory only. A correction record marks a
  // corrected or removed AI-suggested entry so it is never suggested again.
  // ---------------------------------------------------------------------

  public type ExpertiseProvenance = {
    // Confirmed by an authorized source.
    #verified;
    // Entered by the member.
    #selfReported;
    // Suggested by AI; advisory only, never a grant of authority.
    #aiSuggested;
  };

  // A member's expertise or interest entry. `labelText` is the skill or
  // interest label; `credentialReference` is an optional reference to a stored
  // credential document.
  public type ExpertiseEntry = {
    id : ExpertiseEntryId;
    nation : NationId;
    member : Principal;
    // The skill or interest label, e.g. "Treaty law".
    labelText : Text;
    provenance : ExpertiseProvenance;
    // An optional reference to a stored credential document.
    credentialReference : ?Text;
    timestamp : Timestamp;
  };

  // Why an AI-suggested expertise entry was corrected or removed.
  public type ExpertiseCorrectionKind = {
    // The member corrected the suggestion.
    #corrected;
    // The member removed the suggestion.
    #removed;
  };

  // A correction record for an AI-suggested expertise entry. Once recorded,
  // the corrected or removed suggestion is never suggested again.
  public type ExpertiseCorrection = {
    id : ExpertiseCorrectionId;
    nation : NationId;
    member : Principal;
    // The label that was corrected or removed.
    labelText : Text;
    kind : ExpertiseCorrectionKind;
    // The member's plain-language note, when one was given.
    note : ?Text;
    correctedBy : Principal;
    timestamp : Timestamp;
  };

  // A member's availability. `availabilityLabel` is a plain-language label,
  // e.g. "Available for mentoring".
  public type MemberAvailability = {
    id : MemberAvailabilityId;
    nation : NationId;
    member : Principal;
    availabilityLabel : Text;
    // Optional weekly hours the member can offer.
    hoursPerWeek : ?Nat;
    timestamp : Timestamp;
  };

  // A member's affiliation with an organization or community.
  public type MemberAffiliation = {
    id : MemberAffiliationId;
    nation : NationId;
    member : Principal;
    // The organization or community name.
    organizationName : Text;
    // The member's role there, e.g. "Research lead".
    roleLabel : Text;
    timestamp : Timestamp;
  };

  // The kind of relationship between two members.
  public type RelationshipKind = {
    #colleague;
    #mentor;
    #collaborator;
  };

  // A relationship record. It exists only after both sides confirm; either
  // side can edit or remove it.
  public type Relationship = {
    id : RelationshipId;
    nation : NationId;
    // The two members in the relationship.
    memberA : Principal;
    memberB : Principal;
    kind : RelationshipKind;
    // True once both sides have confirmed.
    confirmedByA : Bool;
    confirmedByB : Bool;
    // An editable context note describing the relationship.
    contextNote : Text;
    timestamp : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Project teams and tasks
  // ---------------------------------------------------------------------

  public type TaskStatus = {
    #open;
    #inProgress;
    #done;
  };

  // A project owned by one Nation. `contextNote` is editable project context
  // that learns from confirmed relationships and completed collaborations.
  public type Project = {
    id : ProjectId;
    nation : NationId;
    title : Text;
    description : Text;
    // The principal that owns the project.
    owner : Principal;
    // The member principals on the project team.
    members : [Principal];
    // Editable project context note.
    contextNote : Text;
    timestamp : Timestamp;
  };

  // A task within a project.
  public type Task = {
    id : TaskId;
    nation : NationId;
    project : ProjectId;
    title : Text;
    // The principal the task is assigned to.
    assignee : Principal;
    // The due date, in nanoseconds since epoch.
    dueDate : Timestamp;
    status : TaskStatus;
    timestamp : Timestamp;
  };

  // A history record for a completed project.
  public type ProjectHistory = {
    id : ProjectHistoryId;
    nation : NationId;
    project : ProjectId;
    title : Text;
    // The member principals who took part.
    participants : [Principal];
    // A short summary of the completed collaboration.
    summary : Text;
    completedAt : Timestamp;
    timestamp : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Messaging
  //
  // A direct conversation is between exactly two principals; a group
  // conversation has a title, participant principals and an optional project
  // reference. Each message carries a per-participant read marker that drives
  // unread indicators.
  // ---------------------------------------------------------------------

  public type ConversationKind = {
    // A direct conversation between two principals.
    #direct;
    // A group conversation with a title.
    #group;
  };

  // One participant's read marker for a conversation.
  public type ReadMarker = {
    participant : Principal;
    // The last message id the participant has read.
    lastReadMessageId : MessageId;
    timestamp : Timestamp;
  };

  public type Conversation = {
    id : ConversationId;
    nation : NationId;
    kind : ConversationKind;
    // The conversation title; empty for a direct conversation.
    title : Text;
    participants : [Principal];
    // An optional project reference.
    project : ?ProjectId;
    // One read marker per participant.
    readMarkers : [ReadMarker];
    timestamp : Timestamp;
  };

  public type Message = {
    id : MessageId;
    nation : NationId;
    conversation : ConversationId;
    sender : Principal;
    body : Text;
    timestamp : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Secure sharing
  //
  // A share record names the resource, the owning Nation, the recipient and
  // the granting principal, and records the permission-check outcome with its
  // plain-language reason. A revoked share is kept for the audit trail.
  // ---------------------------------------------------------------------

  // The kind of resource being shared.
  public type ShareResourceKind = {
    #document;
    #file;
    #project;
    #task;
    #conversation;
  };

  // The kind of recipient a resource is shared with.
  public type ShareRecipientKind = {
    // A member principal.
    #member : Principal;
    // A project team, identified by its project id.
    #team : ProjectId;
    // Another Nation.
    #nation : NationId;
  };

  // The outcome of the permission check performed before sharing.
  public type PermissionCheckOutcome = {
    // The recipient is verified and permitted.
    #allowed;
    // The recipient is not permitted; `reason` explains why in plain language.
    #denied;
  };

  public type ShareRecord = {
    id : ShareRecordId;
    // The owning Nation.
    nation : NationId;
    resourceKind : ShareResourceKind;
    // The resource id, interpreted according to `resourceKind`.
    resourceId : Nat;
    recipient : ShareRecipientKind;
    // The principal that granted the share.
    grantedBy : Principal;
    outcome : PermissionCheckOutcome;
    // The plain-language reason for the outcome.
    reason : Text;
    // True once the share is revoked.
    revoked : Bool;
    timestamp : Timestamp;
  };

  // A shared-with-me projection: one resource shared with the caller.
  public type SharedWithMeItem = {
    shareId : ShareRecordId;
    nation : NationId;
    resourceKind : ShareResourceKind;
    resourceId : Nat;
    grantedBy : Principal;
    reason : Text;
    timestamp : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Opt-in Nation-to-Nation collaboration
  //
  // A Nation publishes the expertise it chooses to expose. A collaboration
  // request between two Nations carries the requesting principal, the
  // approving principal of each Nation, a status and the scope of information
  // to be shared.
  // ---------------------------------------------------------------------

  // A per-Nation published expertise entry the Nation chooses to expose.
  public type PublishedExpertise = {
    id : PublishedExpertiseId;
    nation : NationId;
    // The expertise label the Nation exposes.
    labelText : Text;
    // A short description of the expertise.
    description : Text;
    // The member principal the expertise belongs to, when one is named.
    member : ?Principal;
    // True while the Nation exposes this entry.
    published : Bool;
    timestamp : Timestamp;
  };

  public type CollaborationRequestStatus = {
    #pending;
    #approved;
    #declined;
  };

  // A collaboration request between two Nations.
  public type CollaborationRequest = {
    id : CollaborationRequestId;
    // The Nation making the request.
    requestingNation : NationId;
    // The Nation the request is made to.
    targetNation : NationId;
    // The principal that made the request.
    requestingPrincipal : Principal;
    // The approving principal of the requesting Nation, once approved.
    requestingApprover : ?Principal;
    // The approving principal of the target Nation, once approved.
    targetApprover : ?Principal;
    status : CollaborationRequestStatus;
    // The scope of information to be shared, in plain language.
    sharedScope : Text;
    timestamp : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Append-only action log
  //
  // Every share, permission check, cross-Nation approval, role change and
  // AI-suggested action is recorded here. Entries are never updated or
  // deleted.
  // ---------------------------------------------------------------------

  public type ActionKind = {
    #share;
    #permissionCheck;
    #crossNationApproval;
    #roleChange;
    #aiSuggestedAction;
  };

  public type ActionLogEntry = {
    id : ActionLogId;
    actorPrincipal : Principal;
    nation : NationId;
    kind : ActionKind;
    // A plain-language description of the target.
    targetDescription : Text;
    // The plain-language outcome.
    outcome : Text;
    timestamp : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Capability registry
  //
  // A structured registry of the capabilities the conversational layer can
  // reach. Each entry has a stable key, a display name, a description, the
  // permission it requires, its availability state and the route it is
  // reached by.
  // ---------------------------------------------------------------------

  public type CapabilityAvailability = {
    // Working today.
    #available;
    // Labelled Preview.
    #preview;
    // Not yet built.
    #unavailable;
  };

  public type CapabilityRegistryEntry = {
    id : CapabilityRegistryId;
    // Stable capability key, e.g. "governance".
    capabilityKey : Text;
    displayName : Text;
    description : Text;
    // The permission label required to use the capability.
    requiredPermission : Text;
    availability : CapabilityAvailability;
    // The route the capability is reached by, e.g. "/os/governance".
    route : Text;
    timestamp : Timestamp;
  };

  // ---------------------------------------------------------------------
  // Results and errors
  // ---------------------------------------------------------------------

  public type CollectiveError = {
    #missingTitle;
    #missingBody;
    #missingLabel;
    // Over-length text; each carries the maximum allowed length.
    #titleTooLong : Nat;
    #bodyTooLong : Nat;
    #labelTooLong : Nat;
    #descriptionTooLong : Nat;
    #noteTooLong : Nat;
    #unknownNation;
    #unknownProject;
    #unknownTask;
    #unknownConversation;
    #unknownMessage;
    #unknownRelationship;
    #unknownShare;
    #unknownCollaborationRequest;
    #unknownCapability;
    #notAuthorized;
    #notNationMember;
    #notParticipant;
    #notProjectMember;
    #alreadyConfirmed;
    #notConfirmedByBoth;
    #duplicateEntry;
    #invalidRecipient;
    #permissionDenied;
    #alreadyRevoked;
    #invalidStatus;
  };

  public type SaveExpertiseResult = {
    #ok : ExpertiseEntryId;
    #err : CollectiveError;
  };

  public type SaveCorrectionResult = {
    #ok : ExpertiseCorrectionId;
    #err : CollectiveError;
  };

  public type SaveAvailabilityResult = {
    #ok : MemberAvailabilityId;
    #err : CollectiveError;
  };

  public type SaveAffiliationResult = {
    #ok : MemberAffiliationId;
    #err : CollectiveError;
  };

  public type SaveRelationshipResult = {
    #ok : RelationshipId;
    #err : CollectiveError;
  };

  public type SaveProjectResult = {
    #ok : ProjectId;
    #err : CollectiveError;
  };

  public type SaveTaskResult = {
    #ok : TaskId;
    #err : CollectiveError;
  };

  public type SaveProjectHistoryResult = {
    #ok : ProjectHistoryId;
    #err : CollectiveError;
  };

  public type SaveConversationResult = {
    #ok : ConversationId;
    #err : CollectiveError;
  };

  public type SendMessageResult = {
    #ok : MessageId;
    #err : CollectiveError;
  };

  public type SaveShareResult = {
    #ok : ShareRecordId;
    #err : CollectiveError;
  };

  public type SavePublishedExpertiseResult = {
    #ok : PublishedExpertiseId;
    #err : CollectiveError;
  };

  public type SaveCollaborationRequestResult = {
    #ok : CollaborationRequestId;
    #err : CollectiveError;
  };

  public type SaveCapabilityResult = {
    #ok : CapabilityRegistryId;
    #err : CollectiveError;
  };
};
