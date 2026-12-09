import Map "mo:core/Map";

module {
  // Kin knowledge privacy. Subset migration: every existing knowledge packet
  // gains privacy = #private_ (the default), and a new per-fact privacy map
  // for Living Profile facts starts empty (absent = private). All other state
  // carries through unchanged.
  type Timestamp = Int;

  type KnowledgeLabel = { #userConfirmed; #verified; #aiInferred };

  type KnowledgeSource = {
    transcriptId : Nat;
    sessionId : Text;
    messageId : ?Nat;
    extractedAt : Timestamp;
  };

  type KnowledgeVisibility = { #personal; #nation : Nat };

  type KnowledgePrivacy = { #private_; #discoverable; #restricted };

  type OldKnowledgePacket = {
    id : Nat;
    owner : Principal;
    topic : Text;
    content : Text;
    labelText : KnowledgeLabel;
    source : KnowledgeSource;
    visibility : KnowledgeVisibility;
    active : Bool;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  type NewKnowledgePacket = {
    id : Nat;
    owner : Principal;
    topic : Text;
    content : Text;
    labelText : KnowledgeLabel;
    source : KnowledgeSource;
    visibility : KnowledgeVisibility;
    privacy : KnowledgePrivacy;
    active : Bool;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  public type OldActor = {
    knowledgePackets : Map.Map<Nat, OldKnowledgePacket>;
  };

  public type NewActor = {
    knowledgePackets : Map.Map<Nat, NewKnowledgePacket>;
    profileFactPrivacy : Map.Map<Nat, KnowledgePrivacy>;
  };

  public func migration(old : OldActor) : NewActor {
    {
      knowledgePackets = old.knowledgePackets.map(
        func(_, packet) = { packet with privacy = #private_ }
      );
      profileFactPrivacy = Map.empty();
    };
  };
};
