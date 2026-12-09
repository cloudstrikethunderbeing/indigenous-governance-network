import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Int "mo:core/Int";
import Text "mo:core/Text";
import Char "mo:core/Char";
import Array "mo:core/Array";
import Iter "mo:core/Iter";
import Principal "mo:core/Principal";
import Common "common";
import Engine "engine";
import Knowledge "knowledge";

// SOV — logical conversation identity for Kin.
//
// Voice turns, typed turns, Quiet Work and reconnects all attach to one
// logical conversation owned by one signed-in identity. Each owner has a
// conversation index (id, title, createdAt, updatedAt) and one rolling
// summary per conversation, built only from saved turns. Every save and
// summary path consults the single retention decision below.
module {
  public type Timestamp = Common.Timestamp;

  // A logical conversation id. Global counter; ownership is enforced by the
  // per-owner conversation index.
  public type SidekickConversationId = Nat;

  // One entry in the caller's conversation index.
  public type SidekickConversation = {
    id : SidekickConversationId;
    owner : Principal;
    title : Text;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  // The rolling summary of one conversation, built only from saved turns.
  public type ConversationSummary = {
    conversationId : SidekickConversationId;
    owner : Principal;
    summary : Text;
    // Number of saved turns the summary covers.
    turnCount : Nat;
    // The newest saved turn id folded into the summary.
    lastTurnId : ?Engine.SidekickTurnId;
    updatedAt : Timestamp;
  };

  // Per-owner conversation index: owner -> (conversation id -> entry).
  public type ConversationIndex = Map.Map<Principal, Map.Map<SidekickConversationId, SidekickConversation>>;

  // Rolling summaries keyed by conversation id.
  public type ConversationSummaries = Map.Map<SidekickConversationId, ConversationSummary>;

  // The conversation id counter.
  public type ConversationState = { var nextSidekickConversationId : Nat };

  public type ConversationResult = {
    #success : SidekickConversation;
    #permissionDenied : { message : Text };
    #notFound : { message : Text };
  };

  public type ConversationListResult = {
    #success : [SidekickConversation];
    #permissionDenied : { message : Text };
  };

  public type ConversationTurnsResult = {
    #success : [Engine.ConversationTurn];
    #permissionDenied : { message : Text };
    #notFound : { message : Text };
  };

  public type ResumeConversationResult = {
    #success : {
      conversation : SidekickConversation;
      recentTurns : [Engine.ConversationTurn];
      summary : ?ConversationSummary;
    };
    #permissionDenied : { message : Text };
    #notFound : { message : Text };
  };

  public type ConversationSummaryResult = {
    // null when no saved turns exist yet or retention is off.
    #success : ?ConversationSummary;
    #permissionDenied : { message : Text };
    #notFound : { message : Text };
  };

  // Metadata of an image captured by the in-app camera. The image itself is
  // never stored by this endpoint; only its analysis text is attached.
  public type CapturedImageMetadata = {
    mimeType : Text;
    width : ?Nat;
    height : ?Nat;
    byteSize : ?Nat;
    // Client capture time in nanoseconds since the epoch.
    capturedAt : ?Timestamp;
  };

  public type AttachImageAnalysisResult = {
    // The saved turn carrying the analysis, or null when retention is off
    // (nothing saved).
    #success : { turn : ?Engine.ConversationTurn; message : Text };
    #permissionDenied : { message : Text };
    #notFound : { message : Text };
    #needsClarification : { message : Text };
  };

  // Camera Kin tools are client directives: they create nothing on the
  // backend.
  public type CameraDirective = { #openCamera; #capturePhoto; #closeCamera };

  // The one authoritative retention decision for a caller, read by both voice
  // and typing. Each switch controls exactly one thing:
  //   * transcriptRetention -> saveTurns / buildSummary (stored summary)
  //   * memoryRetention     -> learnProfile
  //   * knowledgeExtraction -> extractKnowledge
  //   * relationshipMemory  -> learnPeople (People suggestions)
  // Temporary visit context always travels with the conversation. The memory
  // retention sentinel ("retention:off") always wins for profile learning:
  // clearing memory never turns it back on.
  public type RetentionDecision = {
    memoryRetention : Bool;
    transcriptRetention : Bool;
    knowledgeExtraction : Bool;
    relationshipMemory : Bool;
    // Whether conversation turns may be saved.
    saveTurns : Bool;
    // Whether a rolling summary may be stored or returned from storage.
    buildSummary : Bool;
    // Whether profile facts may be learned from voice and typing.
    learnProfile : Bool;
    // Whether knowledge items may be extracted from the conversation.
    extractKnowledge : Bool;
    // Whether Kin may suggest People records.
    learnPeople : Bool;
  };

  public type RetentionDecisionResult = {
    #success : RetentionDecision;
    #permissionDenied : { message : Text };
  };

  // Per-caller relationship-memory switch; absent = off.
  public type RelationshipMemoryConsent = Map.Map<Principal, Bool>;

  // The fixed character budget of recent conversation context carried into a
  // turn or realtime session. Older context folds into the rolling summary,
  // refreshed only when this budget overflows.
  public let contextCharacterBudget : Nat = 12_000;

  // The result of refreshing the active conversation's rolling summary.
  public type RollingSummaryResult = {
    // `summary` is the refreshed summary; `saved` is true only when
    // transcript retention is on and it was stored.
    #success : { summary : ?ConversationSummary; saved : Bool };
    #permissionDenied : { message : Text };
    #notFound : { message : Text };
  };

  // The single retention decision helper used by every save and summary path.
  public func decideRetention(
    memoryEntries : Map.Map<Engine.MemoryEntryId, Engine.MemoryEntry>,
    knowledgeConsent : Map.Map<Principal, Knowledge.KnowledgeConsent>,
    relationshipMemoryConsent : RelationshipMemoryConsent,
    caller : Principal,
  ) : RetentionDecision {
    let memoryRetention = switch (
      memoryEntries.values().find(
        func(e : Engine.MemoryEntry) : Bool {
          Principal.equal(e.owner, caller) and e.kind == #preference and e.content == "retention:off"
        }
      )
    ) {
      case (?_) { false };
      case null { true };
    };
    let (transcriptRetention, knowledgeExtraction) = switch (knowledgeConsent.get(caller)) {
      case (?c) { (c.transcriptRetention, c.knowledgeExtraction) };
      case null { (false, false) };
    };
    let relationshipMemory = relationshipMemoryConsent.get(caller) == ?true;
    {
      memoryRetention;
      transcriptRetention;
      knowledgeExtraction;
      relationshipMemory;
      saveTurns = transcriptRetention;
      buildSummary = transcriptRetention;
      learnProfile = memoryRetention;
      extractKnowledge = knowledgeExtraction;
      learnPeople = relationshipMemory;
    };
  };

  // The owner's saved turns in one conversation, oldest first.
  public func savedTurns(
    turns : Map.Map<Engine.SidekickTurnId, Engine.ConversationTurn>,
    owner : Principal,
    conversationId : SidekickConversationId,
  ) : [Engine.ConversationTurn] {
    turns.values().toArray()
      .filter(func(t : Engine.ConversationTurn) : Bool = Principal.equal(t.owner, owner) and t.conversationId == conversationId)
      .sort(func(a : Engine.ConversationTurn, b : Engine.ConversationTurn) : { #less; #equal; #greater } = Nat.compare(a.id, b.id));
  };

  // The conversation of the owner's newest saved turn, if any.
  public func latestSavedConversation(
    turns : Map.Map<Engine.SidekickTurnId, Engine.ConversationTurn>,
    owner : Principal,
  ) : ?SidekickConversationId {
    var best : ?Engine.ConversationTurn = null;
    for (t in turns.values()) {
      if (Principal.equal(t.owner, owner)) {
        switch (best) {
          case (?b) { if (t.id > b.id) best := ?t };
          case null { best := ?t };
        };
      };
    };
    switch (best) { case (?b) ?b.conversationId; case null null };
  };

  // The last `n` items of a list of turns.
  public func lastTurns(turns : [Engine.ConversationTurn], n : Nat) : [Engine.ConversationTurn] {
    if (turns.size() <= n) { turns } else { turns.sliceToArray(Nat.sub(turns.size(), n).toInt(), turns.size().toInt()) };
  };

  func shortText(t : Text, n : Nat) : Text {
    if (t.size() <= n) { return t };
    var out = "";
    var i = 0;
    for (c in t.chars()) {
      if (i < n) { out #= c.toText() };
      i += 1;
    };
    out # "…";
  };

  // The told-to-Kin note used when no earlier history or summary exists.
  public let historyUnavailableNote : Text = "Earlier history of this conversation is not available to you. Do not invent or claim to remember past conversation; if the person refers to something earlier, say you do not have it and ask them to remind you.";

  // The total characters of a list of turns.
  public func turnChars(turns : [Engine.ConversationTurn]) : Nat {
    var n = 0;
    for (t in turns.values()) { n += t.text.size() };
    n;
  };

  // The most recent turns, oldest first, whose combined text fits `budget`
  // characters. The newest turn is always kept when any exists.
  public func budgetTurns(turns : [Engine.ConversationTurn], budget : Nat) : [Engine.ConversationTurn] {
    var used = 0;
    var count = 0;
    var i = turns.size();
    label scan while (i > 0) {
      let t = turns[i - 1];
      if (count > 0 and used + t.text.size() > budget) { break scan };
      used += t.text.size();
      count += 1;
      i -= 1;
    };
    lastTurns(turns, count);
  };

  // The minimum characters of older, not yet summarized context that trigger
  // a summary refresh, so the summary is refreshed once per long stretch of
  // conversation rather than on every turn.
  public let summaryRefreshChars : Nat = 3_000;

  // The maximum length of a rolling summary, in characters.
  public let summaryMaxChars : Nat = 2_400;

  // The older saved turns that fall outside the budgeted recent window.
  public func olderThanWindow(saved : [Engine.ConversationTurn]) : [Engine.ConversationTurn] {
    let window = budgetTurns(saved, contextCharacterBudget);
    if (saved.size() > window.size()) { saved.sliceToArray(0, Nat.sub(saved.size(), window.size()).toInt()) } else { [] };
  };

  // The older turns not yet folded into `existing`.
  public func unsummarized(older : [Engine.ConversationTurn], existing : ?ConversationSummary) : [Engine.ConversationTurn] {
    switch (existing) {
      case (?s) {
        switch (s.lastTurnId) {
          case (?last) { older.filter(func(t : Engine.ConversationTurn) : Bool = t.id > last) };
          case null { older };
        };
      };
      case null { older };
    };
  };

  // Whether the saved conversation overflowed the budget far enough past the
  // existing summary that the summary needs refreshing.
  public func needsSummaryRefresh(saved : [Engine.ConversationTurn], existing : ?ConversationSummary) : Bool {
    let pending = unsummarized(olderThanWindow(saved), existing);
    if (pending.size() == 0) { return false };
    existing == null or turnChars(pending) >= summaryRefreshChars;
  };

  // The phrases that mark a line worth keeping in a summary: introductions,
  // identity, mission, values, objectives, decisions and commitments.
  let keyPhrases : [Text] = [
    "my name", "call me", "i am ", "i'm ", "introduc", "meet ", "background", "i grew up", "i was born", "i live", "i'm from", "i am from",
    "mission", "value", "objective", "goal", "priority", "priorities", "focus", "plan", "want to", "aim",
    "decide", "decision", "agreed", "commit", "promise", "will ", "deadline", "next step", "organization", "organisation", "team",
  ];

  func isKeyLine(text : Text) : Bool {
    let lowered = text.toLower();
    keyPhrases.any(func(p : Text) : Bool = lowered.contains(#text p));
  };

  // Deterministic condensation of older context into a rolling summary: the
  // previous summary is kept, then every older line that carries an
  // introduction, identity, mission, value, objective, decision or commitment
  // is added (shortened), so those survive while small talk is dropped.
  // Bounded to `summaryMaxChars`, keeping the newest key lines.
  public func condenseSummary(previous : ?Text, lines : [SummaryLine]) : Text {
    var kept : [Text] = [];
    for (l in lines.values()) {
      if (isKeyLine(l.text)) { kept := kept.concat([(if (l.who == "") { "" } else { l.who # ": " }) # shortText(l.text, 240)]) };
    };
    var body = "";
    var i = kept.size();
    label fill while (i > 0) {
      let line = kept[i - 1];
      if (body.size() + line.size() + 1 > summaryMaxChars) { break fill };
      body := if (body == "") { line } else { line # "\n" # body };
      i -= 1;
    };
    let head = switch (previous) {
      case (?p) { if (p == "") { "" } else { shortText(p, Nat.sub(summaryMaxChars, Nat.min(body.size(), summaryMaxChars - 200))) } };
      case null { "" };
    };
    let text = if (head == "") { body } else if (body == "") { head } else { head # "\n" # body };
    if (text == "") { "Earlier conversation covered general topics with no stated introductions, objectives or decisions." } else { text };
  };

  // One speaker-labelled line for condensation or a model summary request.
  public type SummaryLine = { who : Text; text : Text };

  // The speaker label and text of each turn, for condensation or a model
  // summary request.
  public func turnLines(turns : [Engine.ConversationTurn]) : [SummaryLine] {
    turns.map(func(t : Engine.ConversationTurn) : SummaryLine {
      { who = switch (t.speaker) { case (#user) "Person"; case _ "Kin" }; text = t.text };
    });
  };

  // The visit context's exchanges as lines for condensation.
  public func visitLines(visit : Common.VisitContext) : [SummaryLine] {
    visit.recentExchanges.split(#char '\n').filter(func(l : Text) : Bool = l.size() > 0).map(func(l : Text) : SummaryLine = { who = ""; text = l }).toArray();
  };

  // The lines as plain text for a model summary request.
  public func linesText(lines : [SummaryLine]) : Text {
    lines.map(func(l : SummaryLine) : Text = if (l.who == "") { l.text } else { l.who # ": " # l.text }).values().join("\n");
  };

  // A rolling summary record over the given saved turns.
  public func summaryRecord(
    owner : Principal,
    conversationId : SidekickConversationId,
    text : Text,
    covered : [Engine.ConversationTurn],
    turnCount : Nat,
    now : Timestamp,
  ) : ConversationSummary {
    {
      conversationId;
      owner;
      summary = shortText(text, summaryMaxChars);
      turnCount;
      lastTurnId = if (covered.size() == 0) { null } else { ?covered[covered.size() - 1].id };
      updatedAt = now;
    };
  };

  // The rolling summary of a conversation, built only from the saved turns
  // passed in (null when there are none). Deterministic: it lists the most
  // recent saved exchanges in order, each shortened.
  public func buildSummary(
    saved : [Engine.ConversationTurn],
    owner : Principal,
    conversationId : SidekickConversationId,
    now : Timestamp,
  ) : ?ConversationSummary {
    if (saved.size() == 0) { return null };
    let recent = lastTurns(saved, 16);
    var text = "Saved conversation so far (" # saved.size().toText() # " turns" #
      (if (recent.size() < saved.size()) { ", latest " # recent.size().toText() # " shown" } else { "" }) # "):";
    for (t in recent.values()) {
      let who = switch (t.speaker) { case (#user) "Person"; case _ "Kin" };
      text #= "\n" # who # ": " # shortText(t.text, 160);
    };
    ?{
      conversationId;
      owner;
      summary = text;
      turnCount = saved.size();
      lastTurnId = ?saved[saved.size() - 1].id;
      updatedAt = now;
    };
  };
};
