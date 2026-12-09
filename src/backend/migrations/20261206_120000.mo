import Map "mo:core/Map";
import Principal "mo:core/Principal";

module {
  // Unified intelligence. Subset migration:
  //   * Every profile fact gains `createdAt` (from its existing `updatedAt`)
  //     and `status = #active`. Kind, value, source and consent are kept.
  //   * Every knowledge packet's `source.transcriptId` becomes optional,
  //     wrapping the existing id.
  //   * New relationship-memory switch map, empty: off for every existing
  //     user, so nothing off becomes on.
  //   * New replaced-fact status map, empty: every Living Profile fact stays
  //     active.
  //   * New private People records, suggestions and invitation links, empty,
  //     plus their id counters. No permission is granted or expanded.
  // All other state carries through unchanged. Self-contained: these types
  // mirror, but do not import, the project types.

  type OldProfileFactKind = {
    #profession;
    #interest;
    #goal;
    #challenge;
    #expertise;
    #preference;
  };

  type NewProfileFactKind = {
    #profession;
    #interest;
    #goal;
    #challenge;
    #expertise;
    #preference;
    #identity;
    #mission;
    #values;
    #objective;
    #organization;
    #decision;
  };

  type ProfileFactSource = { #userProvided; #confirmed; #suggested };

  type ProfileFactStatus = {
    #active;
    #replaced : { replacedBy : ?Nat; replacedAt : Int };
  };

  type OldProfileFact = {
    id : Nat;
    owner : Principal;
    kind : OldProfileFactKind;
    value : Text;
    source : ProfileFactSource;
    consent : Bool;
    updatedAt : Int;
  };

  type NewProfileFact = {
    id : Nat;
    owner : Principal;
    kind : NewProfileFactKind;
    value : Text;
    source : ProfileFactSource;
    consent : Bool;
    createdAt : Int;
    updatedAt : Int;
    status : ProfileFactStatus;
  };

  type KnowledgeLabel = { #userConfirmed; #verified; #aiInferred };
  type KnowledgeVisibility = { #personal; #nation : Nat };
  type KnowledgePrivacy = { #private_; #discoverable; #restricted };

  type OldKnowledgeSource = {
    transcriptId : Nat;
    sessionId : Text;
    messageId : ?Nat;
    extractedAt : Int;
  };

  type NewKnowledgeSource = {
    transcriptId : ?Nat;
    sessionId : Text;
    messageId : ?Nat;
    extractedAt : Int;
  };

  type OldKnowledgePacket = {
    id : Nat;
    owner : Principal;
    topic : Text;
    content : Text;
    labelText : KnowledgeLabel;
    source : OldKnowledgeSource;
    visibility : KnowledgeVisibility;
    privacy : KnowledgePrivacy;
    active : Bool;
    createdAt : Int;
    updatedAt : Int;
  };

  type NewKnowledgePacket = {
    id : Nat;
    owner : Principal;
    topic : Text;
    content : Text;
    labelText : KnowledgeLabel;
    source : NewKnowledgeSource;
    visibility : KnowledgeVisibility;
    privacy : KnowledgePrivacy;
    active : Bool;
    createdAt : Int;
    updatedAt : Int;
  };

  type PersonStatus = {
    #mentioned;
    #selfIdentifiedUser;
    #confirmedConnection;
    #invited;
    #organizationMember;
  };

  type InvitationKind = { #membership; #founding; #general };
  type InvitationRef = { kind : InvitationKind; id : Nat };

  type PersonRecord = {
    id : Nat;
    name : Text;
    context : Text;
    notes : Text;
    linkedObjectives : [Text];
    status : PersonStatus;
    linkedPrincipal : ?Principal;
    linkedInvitation : ?InvitationRef;
    createdAt : Int;
    updatedAt : Int;
  };

  type SuggestionSurface = { #voice; #typed };

  type PeopleSuggestion = {
    id : Nat;
    name : Text;
    context : Text;
    reason : Text;
    surface : SuggestionSurface;
    conversationId : ?Nat;
    existingPersonId : ?Nat;
    createdAt : Int;
  };

  type InvitationLinkState = {
    #awaitingAcceptance;
    #awaitingConfirmation;
    #confirmed;
    #rejected;
  };

  type InvitationPersonLink = {
    personId : Nat;
    invitation : InvitationRef;
    state : InvitationLinkState;
    acceptedBy : ?Principal;
    linkedAt : Int;
    updatedAt : Int;
  };

  public type OldActor = {
    profileFacts : Map.Map<Nat, OldProfileFact>;
    knowledgePackets : Map.Map<Nat, OldKnowledgePacket>;
  };

  public type NewActor = {
    profileFacts : Map.Map<Nat, NewProfileFact>;
    knowledgePackets : Map.Map<Nat, NewKnowledgePacket>;
    relationshipMemoryConsent : Map.Map<Principal, Bool>;
    livingProfileFactStatus : Map.Map<Nat, ProfileFactStatus>;
    people : Map.Map<Principal, Map.Map<Nat, PersonRecord>>;
    peopleSuggestions : Map.Map<Principal, Map.Map<Nat, PeopleSuggestion>>;
    peopleInvitationLinks : Map.Map<Principal, Map.Map<Text, InvitationPersonLink>>;
    peopleState : { var nextPersonId : Nat; var nextPeopleSuggestionId : Nat };
  };

  public func migration(old : OldActor) : NewActor {
    let profileFacts = old.profileFacts.map<Nat, OldProfileFact, NewProfileFact>(
      func(_id, f) {
        {
          id = f.id;
          owner = f.owner;
          kind = f.kind;
          value = f.value;
          source = f.source;
          consent = f.consent;
          createdAt = f.updatedAt;
          updatedAt = f.updatedAt;
          status = #active;
        };
      },
    );

    let knowledgePackets = old.knowledgePackets.map<Nat, OldKnowledgePacket, NewKnowledgePacket>(
      func(_id, p) {
        { p with source = { p.source with transcriptId = ?p.source.transcriptId } };
      },
    );

    {
      profileFacts;
      knowledgePackets;
      relationshipMemoryConsent = Map.empty();
      livingProfileFactStatus = Map.empty();
      people = Map.empty();
      peopleSuggestions = Map.empty();
      peopleInvitationLinks = Map.empty();
      peopleState = { var nextPersonId = 1; var nextPeopleSuggestionId = 1 };
    };
  };
};
