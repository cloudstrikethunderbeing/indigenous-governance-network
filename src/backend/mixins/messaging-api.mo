import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Collective "../types/collective";
import Sovereign "../types/sovereign";
import MessagingLib "../domains/messaging";

// SOVEREIGN OS — Messaging public API.
//
// One-to-one direct messages and group chats between members of the same
// Nation, with unread indicators. The mixin receives the conversation and
// message stable state plus the shared id counters by reference.
//
// Privacy: a conversation is readable only by its participants. A direct
// conversation is between exactly two members of the same Nation; a group
// conversation is created for a project team or ad hoc, and its membership is
// limited to authorized members of the same Nation. Every message persists
// with its sender and time.
mixin (
  accessControlState : AccessControl.AccessControlState,
  nations : Map.Map<Sovereign.NationId, Sovereign.Nation>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  conversations : Map.Map<Collective.ConversationId, Collective.Conversation>,
  messages : Map.Map<Collective.MessageId, Collective.Message>,
  counters : {
    var nextConversationId : Nat;
    var nextMessageId : Nat;
  },
) {
  // Whether the caller is a registered signed-in user (user or admin role).
  // This is platform registration only and grants no Nation membership.
  func isRegisteredMessaging(caller : Principal) : Bool {
    AccessControl.hasPermission(accessControlState, caller, #user);
  };

  // Whether the caller is the recorded creator/owner of a Nation.
  func isNationOwnerMessaging(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };

  // Whether the caller is a member of one specific Nation: recorded in that
  // Nation's own member roster or its recorded owner. Platform administration
  // grants no Nation membership.
  func isMemberOfNationMessaging(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (isNationOwnerMessaging(caller, nation)) { return true };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // The write gate shared by every messaging mutation: a signed-in caller
  // that is a member of the conversation's Nation.
  func messagingWriteError(caller : Principal, nation : Sovereign.NationId) : ?Collective.CollectiveError {
    if (not isRegisteredMessaging(caller)) { return ?#notAuthorized };
    if (not nations.containsKey(nation)) { return ?#unknownNation };
    if (not isMemberOfNationMessaging(caller, nation)) { return ?#notNationMember };
    null;
  };

  // ---------------------------------------------------------------------
  // Conversations
  // ---------------------------------------------------------------------

  // Start a one-to-one direct conversation with another member of the same
  // Nation. If a direct conversation between the two already exists, its id
  // is returned instead of creating a duplicate.
  public shared ({ caller }) func startDirectConversation(
    nation : Sovereign.NationId,
    other : Principal,
  ) : async Collective.SaveConversationResult {
    switch (messagingWriteError(caller, nation)) {
      case (?e) { return #err(e) };
      case null {};
    };
    if (Principal.equal(caller, other)) { return #err(#invalidRecipient) };
    if (not isMemberOfNationMessaging(other, nation)) { return #err(#invalidRecipient) };
    // Reuse an existing direct conversation between the two principals.
    let existing = conversations.values().find(func(c) =
      c.nation == nation and
      (switch (c.kind) { case (#direct) { true }; case (#group) { false } }) and
      c.participants.size() == 2 and
      c.participants.any(func(p) = Principal.equal(p, caller)) and
      c.participants.any(func(p) = Principal.equal(p, other))
    );
    switch (existing) {
      case (?c) { return #ok(c.id) };
      case null {};
    };
    let now = Time.now();
    let id = counters.nextConversationId;
    counters.nextConversationId += 1;
    conversations.add(id, {
      id;
      nation;
      kind = #direct;
      title = "";
      participants = [caller, other];
      project = null;
      readMarkers = [
        { participant = caller; lastReadMessageId = 0; timestamp = now },
        { participant = other; lastReadMessageId = 0; timestamp = now },
      ];
      timestamp = now;
    });
    #ok(id);
  };

  // Create a group conversation for a project team or ad hoc. The caller is
  // always a participant; every other participant must be a member of the
  // same Nation.
  public shared ({ caller }) func createGroupConversation(
    nation : Sovereign.NationId,
    title : Text,
    participants : [Principal],
    project : ?Collective.ProjectId,
  ) : async Collective.SaveConversationResult {
    switch (messagingWriteError(caller, nation)) {
      case (?e) { return #err(e) };
      case null {};
    };
    switch (MessagingLib.validateTitle(title)) {
      case (?e) { return #err(e) };
      case null {};
    };
    let members = MessagingLib.dedupeParticipants(participants.concat([caller]));
    if (members.size() > MessagingLib.maxGroupParticipants) { return #err(#invalidRecipient) };
    // Every participant must be a member of the same Nation.
    if (members.any(func(p) = not isMemberOfNationMessaging(p, nation))) {
      return #err(#invalidRecipient);
    };
    let now = Time.now();
    let id = counters.nextConversationId;
    counters.nextConversationId += 1;
    conversations.add(id, {
      id;
      nation;
      kind = #group;
      title;
      participants = members;
      project;
      readMarkers = members.map(func(p) = { participant = p; lastReadMessageId = 0; timestamp = now });
      timestamp = now;
    });
    #ok(id);
  };

  // List the caller's conversations in one Nation, each with its unread
  // count and most recent message id. Only conversations the caller
  // participates in are returned.
  public query ({ caller }) func listMyConversations(
    nation : Sovereign.NationId,
  ) : async [MessagingLib.ConversationSummary] {
    if (not isRegisteredMessaging(caller)) { return [] };
    let mine = conversations.values().toArray().filter(func(c) =
      c.nation == nation and MessagingLib.isParticipant(c, caller)
    );
    mine.map(func(c) = MessagingLib.summarize(messages, c, caller));
  };

  // Read one conversation. Only a participant may read it.
  public query ({ caller }) func getConversation(
    conversation : Collective.ConversationId,
  ) : async ?Collective.Conversation {
    switch (conversations.get(conversation)) {
      case (null) { null };
      case (?c) {
        if (not MessagingLib.isParticipant(c, caller)) { return null };
        ?c;
      };
    };
  };

  // ---------------------------------------------------------------------
  // Messages
  // ---------------------------------------------------------------------

  // Send a message to a conversation. Only a participant may send. The
  // message persists with its sender and time, and the sender's read marker
  // advances to the new message.
  public shared ({ caller }) func sendMessage(
    conversation : Collective.ConversationId,
    body : Text,
  ) : async Collective.SendMessageResult {
    let c = switch (conversations.get(conversation)) {
      case (?c) { c };
      case null { return #err(#unknownConversation) };
    };
    if (not MessagingLib.isParticipant(c, caller)) { return #err(#notParticipant) };
    switch (messagingWriteError(caller, c.nation)) {
      case (?e) { return #err(e) };
      case null {};
    };
    switch (MessagingLib.validateBody(body)) {
      case (?e) { return #err(e) };
      case null {};
    };
    let now = Time.now();
    let id = counters.nextMessageId;
    counters.nextMessageId += 1;
    messages.add(id, {
      id;
      nation = c.nation;
      conversation;
      sender = caller;
      body;
      timestamp = now;
    });
    // The sender has read their own message.
    conversations.add(conversation, MessagingLib.markRead(c, caller, id, now));
    #ok(id);
  };

  // List the messages of a conversation, oldest first. Only a participant
  // may read them.
  public query ({ caller }) func listMessages(
    conversation : Collective.ConversationId,
  ) : async [Collective.Message] {
    switch (conversations.get(conversation)) {
      case (null) { [] };
      case (?c) {
        if (not MessagingLib.isParticipant(c, caller)) { return [] };
        MessagingLib.messagesOf(messages, conversation);
      };
    };
  };

  // Mark a conversation read up to `lastReadMessageId`. Only a participant
  // may mark it read; the marker never moves backwards.
  public shared ({ caller }) func markConversationRead(
    conversation : Collective.ConversationId,
    lastReadMessageId : Collective.MessageId,
  ) : async Collective.SaveConversationResult {
    let c = switch (conversations.get(conversation)) {
      case (?c) { c };
      case null { return #err(#unknownConversation) };
    };
    if (not MessagingLib.isParticipant(c, caller)) { return #err(#notParticipant) };
    let current = MessagingLib.lastReadId(c, caller);
    let target = if (lastReadMessageId > current) { lastReadMessageId } else { current };
    conversations.add(conversation, MessagingLib.markRead(c, caller, target, Time.now()));
    #ok(conversation);
  };
};
