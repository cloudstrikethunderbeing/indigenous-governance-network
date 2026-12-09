import Map "mo:core/Map";
import List "mo:core/List";
import Principal "mo:core/Principal";
import Collective "../types/collective";

// SOVEREIGN OS — Messaging domain.
//
// One-to-one direct messages and group chats between members of the same
// Nation. Everything here is deterministic and side-effect free: participant
// checks, unread computation, read-marker updates and the conversation
// summary projection. The stateful endpoints live in
// `mixins/messaging-api.mo`.
//
// Privacy: a conversation is readable only by its participants. A direct
// conversation is between exactly two principals; a group conversation has a
// title and a participant list. Each participant carries a read marker whose
// `lastReadMessageId` drives the unread indicator.
module {
  // The maximum message body length. Bounds storage and keeps one message
  // from dominating a conversation.
  public let maxMessageLength : Nat = 4000;

  // The maximum number of participants in a group conversation.
  public let maxGroupParticipants : Nat = 100;

  // A conversation summary for the conversation list: the stored
  // conversation plus the caller's unread count and the id of its most
  // recent message.
  public type ConversationSummary = {
    conversation : Collective.Conversation;
    // The number of messages in the conversation newer than the caller's
    // read marker.
    unreadCount : Nat;
    // The id of the most recent message, or null when the conversation has
    // no messages yet.
    lastMessageId : ?Collective.MessageId;
  };

  // Whether `caller` is a participant of the conversation.
  public func isParticipant(conversation : Collective.Conversation, caller : Principal) : Bool {
    conversation.participants.any(func(p) = Principal.equal(p, caller));
  };

  // The caller's read marker for a conversation, or null when the caller has
  // none (a freshly created conversation, or a participant added later).
  public func readMarkerOf(conversation : Collective.Conversation, caller : Principal) : ?Collective.ReadMarker {
    conversation.readMarkers.find(func(m) = Principal.equal(m.participant, caller));
  };

  // The last message id the caller has read, or 0 when the caller has no
  // marker yet.
  public func lastReadId(conversation : Collective.Conversation, caller : Principal) : Collective.MessageId {
    switch (readMarkerOf(conversation, caller)) {
      case (?m) { m.lastReadMessageId };
      case null { 0 };
    };
  };

  // The messages of one conversation, oldest first.
  public func messagesOf(
    messages : Map.Map<Collective.MessageId, Collective.Message>,
    conversation : Collective.ConversationId,
  ) : [Collective.Message] {
    let acc = List.empty<Collective.Message>();
    for (m in messages.values()) {
      if (m.conversation == conversation) { acc.add(m) };
    };
    acc.toArray().sort(func(a, b) = if (a.id < b.id) { #less } else if (a.id > b.id) { #greater } else { #equal });
  };

  // The caller's unread count in a conversation: messages newer than the
  // caller's read marker that the caller did not send.
  public func unreadCount(
    messages : Map.Map<Collective.MessageId, Collective.Message>,
    conversation : Collective.Conversation,
    caller : Principal,
  ) : Nat {
    let lastRead = lastReadId(conversation, caller);
    var count = 0;
    for (m in messages.values()) {
      if (m.conversation == conversation.id and m.id > lastRead and not Principal.equal(m.sender, caller)) {
        count += 1;
      };
    };
    count;
  };

  // The id of the most recent message in a conversation, or null when it has
  // none.
  public func lastMessageId(
    messages : Map.Map<Collective.MessageId, Collective.Message>,
    conversation : Collective.ConversationId,
  ) : ?Collective.MessageId {
    var latest : ?Collective.MessageId = null;
    for (m in messages.values()) {
      if (m.conversation == conversation) {
        switch (latest) {
          case (null) { latest := ?m.id };
          case (?id) { if (m.id > id) { latest := ?m.id } };
        };
      };
    };
    latest;
  };

  // Build the conversation summary for the caller.
  public func summarize(
    messages : Map.Map<Collective.MessageId, Collective.Message>,
    conversation : Collective.Conversation,
    caller : Principal,
  ) : ConversationSummary {
    {
      conversation;
      unreadCount = unreadCount(messages, conversation, caller);
      lastMessageId = lastMessageId(messages, conversation.id);
    };
  };

  // Set the caller's read marker to `lastReadMessageId`, replacing any
  // existing marker. Returns the updated conversation.
  public func markRead(
    conversation : Collective.Conversation,
    caller : Principal,
    lastReadMessageId : Collective.MessageId,
    now : Collective.Timestamp,
  ) : Collective.Conversation {
    let marker : Collective.ReadMarker = {
      participant = caller;
      lastReadMessageId;
      timestamp = now;
    };
    let others = conversation.readMarkers.filter(func(m) = not Principal.equal(m.participant, caller));
    { conversation with readMarkers = others.concat([marker]) };
  };

  // Validate a message body. Returns the first validation error, or null when
  // the body is acceptable.
  public func validateBody(body : Text) : ?Collective.CollectiveError {
    if (body.size() == 0) { return ?#missingBody };
    if (body.size() > maxMessageLength) { return ?#bodyTooLong(maxMessageLength) };
    null;
  };

  // Validate a group conversation title. Returns the first validation error,
  // or null when the title is acceptable.
  public func validateTitle(title : Text) : ?Collective.CollectiveError {
    if (title.size() == 0) { return ?#missingTitle };
    null;
  };

  // Deduplicate a participant list, preserving first-seen order.
  public func dedupeParticipants(participants : [Principal]) : [Principal] {
    let acc = List.empty<Principal>();
    for (p in participants.values()) {
      if (not acc.toArray().any(func(q) = Principal.equal(q, p))) { acc.add(p) };
    };
    acc.toArray();
  };
};
