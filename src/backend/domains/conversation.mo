import List "mo:core/List";
import Char "mo:core/Char";
import Text "mo:core/Text";
import Engine "../types/engine";
import Intelligence "../types/intelligence";
import ConversationTypes "../types/conversation";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";

// ---------------------------------------------------------------------
// SOVEREIGN OS — genuine multi-turn conversation domain logic.
//
// Pure, side-effect-free helpers for the conversational layer. The mixin
// owns the stable maps, the counters and the authorization checks; this
// module owns the rules that make a conversation feel continuous:
//
//   * A later turn can reference and revise an earlier one: a correction
//     ("actually", "no, I meant", "change that to") is detected and the
//     revised value is extracted so the caller can update the earlier fact.
//   * A follow-up question ("what about", "and then", "tell me more") is
//     detected so the answer continues the current thread instead of
//     starting over.
//   * A topic change is detected so the conversation moves on cleanly.
//   * Progressive discovery extracts a profession, interest, goal, challenge,
//     expertise or preference from a plain-language statement, with the
//     source marked as user-provided, confirmed or suggested.
//
// Nothing here grants a permission, infers authority, casts a vote, moves
// funds or writes governance state. A discovered fact is advisory context
// only, and it is stored only when the person has consented to memory
// retention (the mixin enforces that).
// ---------------------------------------------------------------------

module {
  // Whether a stored conversation id may be reused by the caller.
  public type ConversationOwnership = {
    #owned;
    #notFound;
    #notOwned;
  };

  // Classify a conversation id against the per-owner index for `caller`.
  public func conversationOwnership(
    index : ConversationTypes.ConversationIndex,
    caller : Principal,
    conversationId : ConversationTypes.SidekickConversationId,
  ) : ConversationOwnership {
    switch (index.get(caller)) {
      case (?own) { if (own.containsKey(conversationId)) { return #owned } };
      case null {};
    };
    for (entries in index.values()) {
      if (entries.containsKey(conversationId)) { return #notOwned };
    };
    #notFound;
  };
  // The kind of conversational move a message makes relative to the thread.
  public type ConversationalMove = {
    // A brand-new request or question.
    #newTopic;
    // A follow-up that continues the current thread.
    #followUp;
    // A correction that revises an earlier statement.
    #correction;
    // A topic change away from the current thread.
    #topicChange;
  };

  // Split a text into lower-cased whitespace/punctuation-separated tokens.
  func _tokens(text : Text) : [Text] {
    let lowered = text.toLower();
    let parts = lowered.split(#predicate(func(c) = c == ' ' or c == '\n' or c == '\t' or c == ',' or c == '.' or c == '?' or c == '!' or c == ':' or c == ';'));
    let acc = List.empty<Text>();
    for (part in parts) {
      let trimmed = part.trim(#predicate(func(c) = c == ' '));
      if (trimmed.size() > 0) { acc.add(trimmed) };
    };
    acc.toArray();
  };

  // A letter or digit: the characters that make up a word.
  func isWordChar(c : Char) : Bool { c.isAlphabetic() or c.isDigit() };

  // Whether `pat` occurs at character `i` of `hay` as whole words: a pattern
  // that starts (ends) with a word character must not be preceded (followed)
  // by another word character. "i like" does not match "i liked"; "now" does
  // not match "know".
  func matchesAt(hay : [Char], i : Nat, pat : [Char]) : Bool {
    let p = pat.size();
    if (p == 0 or i + p > hay.size()) { return false };
    var j = 0;
    while (j < p) {
      if (hay[i + j] != pat[j]) { return false };
      j += 1;
    };
    if (isWordChar(pat[0]) and i > 0 and isWordChar(hay[i - 1])) { return false };
    if (isWordChar(pat[p - 1]) and i + p < hay.size() and isWordChar(hay[i + p])) { return false };
    true;
  };

  // The character index of the first whole-word occurrence of `phrase`.
  func findWhole(hay : [Char], phrase : Text) : ?Nat {
    let pat = phrase.chars().toArray();
    var i = 0;
    while (i + pat.size() <= hay.size()) {
      if (matchesAt(hay, i, pat)) { return ?i };
      i += 1;
    };
    null;
  };

  // The character index of the first whole-word occurrence of `phrase` in
  // `lowered`, or null.
  public func wholeIndex(lowered : Text, phrase : Text) : ?Nat {
    findWhole(lowered.chars().toArray(), phrase);
  };

  // Whether the message mentions `value` (a stored fact) as whole words.
  public func mentionsWhole(message : Text, value : Text) : Bool {
    let v = value.trim(#char ' ').toLower();
    v.size() > 0 and findWhole(message.toLower().chars().toArray(), v) != null;
  };

  // Whether the lowered text contains a phrase as whole words.
  func hasPhrase(lowered : Text, phrase : Text) : Bool {
    findWhole(lowered.chars().toArray(), phrase) != null;
  };

  // Whether any of the phrases appears in the lowered text as whole words.
  func hasAnyPhrase(lowered : Text, phrases : [Text]) : Bool {
    let hay = lowered.chars().toArray();
    phrases.any(func(p) = findWhole(hay, p) != null);
  };

  // Whether the lowered text starts with any of the phrases as whole words.
  func startsWithAny(lowered : Text, phrases : [Text]) : Bool {
    let hay = lowered.chars().toArray();
    phrases.any(func(p) = matchesAt(hay, 0, p.chars().toArray()));
  };

  // ---------------------------------------------------------------------
  // Intentional personal disclosure
  //
  // Automatic learning only considers a statement the person makes about
  // themselves. Questions, requests addressed to Kin, application commands,
  // instructions about Kin's replies and temporary intentions are not
  // disclosures, so they never become or replace a profile fact. Explicit
  // memory edits do not pass through this filter.
  // ---------------------------------------------------------------------

  let fillerWords : [Text] = ["ok", "okay", "hey", "hi", "so", "and", "then", "just", "now", "um", "uh", "well", "oh", "alright", "right", "yes", "yeah", "no"];
  let questionWords : [Text] = ["what", "why", "how", "when", "where", "who", "whom", "whose", "which", "can", "could", "would", "will", "do", "does", "did", "is", "are", "should", "shall", "may"];
  let kinAddress : [Text] = ["kin", "can you", "could you", "would you", "will you", "please", "i want you to", "i need you to", "i'd like you to", "i would like you to", "help me", "i need help", "i need some help", "tell me", "show me", "let me", "let's", "lets"];
  let replyInstructions : [Text] = ["your response", "your responses", "your answer", "your answers", "your reply", "your replies", "your voice", "be more concise", "be concise", "be brief", "keep it short", "keep it shorter", "speak slower", "speak faster", "talk slower", "slow down"];
  let commandWords : [Text] = ["open", "close", "show", "hide", "remove", "delete", "clear", "go to", "navigate", "switch", "start", "stop", "pause", "resume", "play", "read", "search", "find", "look up", "set", "turn on", "turn off", "mute", "take a photo", "capture", "create", "add", "schedule", "remind"];
  let imperativeStarts : [Text] = ["keep", "be", "say", "speak", "talk", "answer", "respond", "reply", "explain", "give", "make", "use", "call", "write", "draft", "send", "check", "get", "tell", "list", "summarize", "summarise", "translate", "describe", "repeat", "continue", "forget", "try", "go", "exit", "leave", "save", "edit", "upload", "download", "print", "view", "see"];
  let temporaryPhrases : [Text] = ["right now", "today", "tonight", "this morning", "this afternoon", "for a moment", "for a second", "for now", "just now", "in a minute", "later today", "real quick", "quickly"];
  let valueCommandStarts : [Text] = ["see", "view", "check", "test", "try", "save", "edit", "upload", "download", "print", "exit", "leave", "ask", "talk", "hear", "listen", "know"];
  // Passing everyday intentions ("I want to grab lunch") are not ambitions.
  let passingValueStarts : [Text] = ["grab", "eat", "drink", "have a", "have some", "have lunch", "have dinner", "have breakfast", "take a", "watch", "sleep", "nap", "rest", "order", "cook", "head out", "head home", "head to", "pop", "step out", "go eat", "go grab", "go get", "go for a", "go to bed", "go home", "go out", "get some", "get a coffee", "get coffee", "get lunch", "get dinner", "get food", "buy", "pick up", "chat", "hang out", "relax"];

  // The lowered text without leading filler words ("ok so open ..." -> "open ...").
  func withoutFillers(lowered : Text) : Text {
    let tokens = _tokens(lowered);
    var i = 0;
    while (i < tokens.size() and fillerWords.contains(tokens[i])) { i += 1 };
    tokens.sliceToArray(i.toInt(), tokens.size().toInt()).values().join(" ");
  };

  // Whether a message is an intentional personal disclosure rather than a
  // question, a request to Kin, an app command, an instruction about Kin's
  // replies or a temporary intention. Deterministic; no state.
  public func isIntentionalDisclosure(message : Text) : Bool {
    let lowered = message.toLower().trim(#predicate(func(c) = c == ' ' or c == '\n' or c == '\t' or c == '\r'));
    if (lowered.size() == 0 or lowered.contains(#char '?')) { return false };
    let core = withoutFillers(lowered);
    if (core.size() == 0) { return false };
    if (startsWithAny(core, questionWords) or startsWithAny(core, commandWords) or startsWithAny(core, imperativeStarts)) {
      return false;
    };
    not (hasAnyPhrase(lowered, kinAddress) or hasAnyPhrase(lowered, replyInstructions) or hasAnyPhrase(lowered, temporaryPhrases));
  };

  // The sentences of a message (split on . ! ? ; and newlines) that are
  // intentional disclosures. A sentence ending in '?' is always skipped.
  func disclosureSentences(message : Text) : [Text] {
    let out = List.empty<Text>();
    let buf = List.empty<Char>();
    for (c in message.chars()) {
      if (c == '.' or c == '!' or c == '?' or c == ';' or c == '\n') {
        let sentence = Text.fromIter(buf.values()).trim(#predicate(func(ch) = ch == ' ' or ch == '\t' or ch == '\r'));
        if (c != '?' and isIntentionalDisclosure(sentence)) { out.add(sentence) };
        buf.clear();
      } else {
        buf.add(c);
      };
    };
    let last = Text.fromIter(buf.values()).trim(#predicate(func(ch) = ch == ' ' or ch == '\t' or ch == '\r'));
    if (isIntentionalDisclosure(last)) { out.add(last) };
    out.toArray();
  };

  // Whether an extracted value is a suitable personal fact.
  func suitableValue(v : Text) : Bool {
    let n = v.size();
    if (n < 2 or n > 120 or v.contains(#char '?')) { return false };
    let lowered = v.toLower();
    if (startsWithAny(lowered, ["you", "your", "kin", "to you"]) or hasAnyPhrase(lowered, ["you", "your", "kin"])) {
      return false;
    };
    not (startsWithAny(lowered, commandWords) or startsWithAny(lowered, valueCommandStarts) or startsWithAny(lowered, passingValueStarts));
  };

  // The character index of the first occurrence of `needle` in `haystack`, or
  // null when it does not occur. mo:core Text has no substring search, so scan
  // the characters manually.
  func indexOf(haystack : Text, needle : Text) : ?Nat {
    let hay = haystack.chars().toArray();
    let pat = needle.chars().toArray();
    let h = hay.size();
    let p = pat.size();
    if (p == 0) { return ?0 };
    if (p > h) { return null };
    var i = 0;
    while (i + p <= h) {
      var j = 0;
      var matched = true;
      while (j < p) {
        if (hay[i + j] != pat[j]) { matched := false; break };
        j += 1;
      };
      if (matched) { return ?i };
      i += 1;
    };
    null;
  };

  // ---------------------------------------------------------------------
  // Conversational move detection
  // ---------------------------------------------------------------------

  // The correction markers that signal the person is revising an earlier
  // statement rather than asking something new.
  let correctionMarkers : [Text] = [
    "actually",
    "no, i meant",
    "no i meant",
    "i meant",
    "change that to",
    "change it to",
    "correction",
    "that's wrong",
    "that is wrong",
    "not what i said",
    "let me correct",
    "i was wrong",
    "instead",
    "rather than",
  ];

  // The follow-up markers that signal the person is continuing the current
  // thread.
  let followUpMarkers : [Text] = [
    "what about",
    "and then",
    "tell me more",
    "go on",
    "continue",
    "more detail",
    "what else",
    "and what",
    "how about",
    "why is that",
    "can you explain",
    "elaborate",
    "the same",
    "that one",
    "this one",
  ];

  // The topic-change markers that signal the person is moving on.
  let topicChangeMarkers : [Text] = [
    "different question",
    "new question",
    "change the subject",
    "moving on",
    "something else",
    "on another note",
    "unrelated",
    "forget that",
    "never mind",
    "let's talk about",
    "lets talk about",
  ];

  // Classify the conversational move a message makes. A correction is
  // checked first (it revises the thread), then an explicit topic change,
  // then a follow-up, and finally a new topic.
  public func classifyMove(message : Text) : ConversationalMove {
    let lowered = message.toLower();
    if (hasAnyPhrase(lowered, correctionMarkers)) { return #correction };
    if (hasAnyPhrase(lowered, topicChangeMarkers)) { return #topicChange };
    if (hasAnyPhrase(lowered, followUpMarkers)) { return #followUp };
    #newTopic;
  };

  // Whether a message is a correction of an earlier statement.
  public func isCorrection(message : Text) : Bool {
    hasAnyPhrase(message.toLower(), correctionMarkers);
  };

  // Whether a message is a follow-up that continues the current thread.
  public func isFollowUp(message : Text) : Bool {
    hasAnyPhrase(message.toLower(), followUpMarkers);
  };

  // The revised value a correction carries: the text after the first
  // correction marker, trimmed. Returns null when the message is not a
  // correction or carries no revised value.
  public func revisedValue(message : Text) : ?Text {
    if (not isIntentionalDisclosure(message)) { return null };
    let hay = message.toLower().chars().toArray();
    for (m in correctionMarkers.values()) {
      switch (findWhole(hay, m)) {
        case (?i) {
          // Take everything after the marker in the original message.
          let after = Text.fromIter(message.chars().drop(i + m.size()));
          let cleaned = after.trim(#predicate(func(c) = c == ' ' or c == ',' or c == ':' or c == '.' or c == '\t'));
          if (cleaned.size() == 0) { return null };
          return ?cleaned;
        };
        case null {};
      };
    };
    null;
  };

  // ---------------------------------------------------------------------
  // Progressive discovery
  //
  // Extract a profile fact from a plain-language statement. The kind is
  // inferred from the phrasing; the value is the meaningful remainder. A
  // statement that names no fact returns null. The source is always
  // `#userProvided` here — a fact the person stated — and the mixin stores it
  // only when retention is enabled.
  // ---------------------------------------------------------------------

  // The phrase patterns that introduce each fact kind, most specific first.
  let professionMarkers : [Text] = ["i work as", "i work in", "i am a", "i'm a", "my job is", "my profession is", "i am an", "i'm an"];
  let interestMarkers : [Text] = ["i am interested in", "i'm interested in", "i care about", "i love", "i enjoy", "i like", "my interests are", "i am passionate about", "i'm passionate about"];
  let goalMarkers : [Text] = ["my goal is", "i want to", "i would like to", "i hope to", "i aim to", "my objective is", "i plan to"];
  let challengeMarkers : [Text] = ["i struggle with", "my challenge is", "i am struggling with", "i'm struggling with", "i find it hard to", "the problem is"];
  let expertiseMarkers : [Text] = ["i am an expert in", "i'm an expert in", "i have expertise in", "i specialize in", "i am skilled in", "i'm skilled in", "i know a lot about"];
  let preferenceMarkers : [Text] = ["i prefer", "i would rather", "i'd rather", "my preference is", "i like it when"];

  // The suitable clause after the first whole-word marker in one sentence,
  // or null.
  func valueAfterMarker(sentence : Text, markers : [Text]) : ?Text {
    let hay = sentence.toLower().chars().toArray();
    for (m in markers.values()) {
      switch (findWhole(hay, m)) {
        case (?i) {
          let after = Text.fromIter(sentence.chars().drop(i + m.size()));
          let cleaned = clause(after.trim(#predicate(func(c) = c == ' ' or c == ',' or c == ':' or c == '.' or c == '\t')));
          if (suitableValue(cleaned)) { return ?cleaned };
        };
        case null {};
      };
    };
    null;
  };

  // The value for the first sentence that yields one for these markers.
  func valueInSentences(sentences : [Text], markers : [Text]) : ?Text {
    for (s in sentences.values()) {
      switch (valueAfterMarker(s, markers)) {
        case (?v) { return ?v };
        case null {};
      };
    };
    null;
  };

  // The discovered fact: its kind, its value and its source.
  public type DiscoveredFact = {
    kind : Intelligence.ProfileFactKind;
    value : Text;
    source : Intelligence.ProfileFactSource;
  };

  // Extract a profile fact from a plain-language statement, or null when the
  // statement names no fact. Only intentional-disclosure sentences count. The
  // source is `#userProvided` because the person stated it themselves.
  public func discoverFact(message : Text) : ?DiscoveredFact {
    let sentences = disclosureSentences(message);
    if (sentences.size() == 0) { return null };
    let ordered : [([Text], Intelligence.ProfileFactKind)] = [
      (expertiseMarkers, #expertise),
      (professionMarkers, #profession),
      (challengeMarkers, #challenge),
      (goalMarkers, #goal),
      (interestMarkers, #interest),
      (preferenceMarkers, #preference),
    ];
    for ((markers, kind) in ordered.values()) {
      switch (valueInSentences(sentences, markers)) {
        case (?v) { return ?{ kind; value = v; source = #userProvided } };
        case null {};
      };
    };
    null;
  };

  // Markers for the identity and background, mission, values, objective,
  // organization and decision/commitment kinds. Each is only what the person
  // states about themselves; nothing is inferred.
  let identityMarkers : [Text] = ["i grew up in", "i was born in", "i'm from", "i am from", "my background is", "i live in", "i come from"];
  let missionMarkers : [Text] = ["my mission is", "our mission is", "my purpose is", "my life's work is"];
  let valuesMarkers : [Text] = ["my values are", "i value", "what matters most to me is", "what matters to me is", "i believe in"];
  let objectiveMarkers : [Text] = ["my objective is", "my main objective is", "my priority is", "my top priority is", "my main priority is", "my focus is", "i'm focused on", "i am focused on", "this year i want to", "my new goal is"];
  let organizationMarkers : [Text] = ["my organization is", "my organisation is", "my company is", "i founded", "i co-founded", "i run an organization called", "i run a company called", "i'm part of", "i am part of", "i belong to"];
  let decisionMarkers : [Text] = ["i decided to", "i've decided to", "i have decided to", "i commit to", "i'm committing to", "i am committing to", "i promise to", "i will make sure", "we agreed to", "i agreed to"];

  // The words that signal a stated change replacing an earlier fact.
  let changeWords : [Text] = ["now", "instead", "new ", "changed", "no longer", "anymore", "any more", "switch", "shifted", "from now on"];

  // Whether the statement says it changes an earlier fact (whole-word match:
  // "now" does not match "know").
  public func statesChange(message : Text) : Bool {
    let lowered = message.toLower();
    changeWords.any(func(w) = hasPhrase(lowered, w));
  };

  // The value up to the end of its clause, bounded.
  func clause(v : Text) : Text {
    let first = switch (v.split(#predicate(func(c) = c == '.' or c == '!' or c == '?' or c == ';' or c == '\n')).next()) {
      case (?c) { c.trim(#char ' ') };
      case null { v };
    };
    if (first.size() <= 200) { first } else { Text.fromIter(first.chars().take(200)) };
  };

  // Every fact the statement names, the new kinds first, then the earlier
  // single-fact discovery. Only what the person stated.
  public func discoverFacts(message : Text) : [DiscoveredFact] {
    let sentences = disclosureSentences(message);
    if (sentences.size() == 0) { return [] };
    let found = List.empty<DiscoveredFact>();
    let add = func(markers : [Text], kind : Intelligence.ProfileFactKind) {
      switch (valueInSentences(sentences, markers)) {
        case (?v) { found.add({ kind; value = v; source = #userProvided }) };
        case null {};
      };
    };
    add(identityMarkers, #identity);
    add(missionMarkers, #mission);
    add(valuesMarkers, #values);
    add(objectiveMarkers, #objective);
    add(organizationMarkers, #organization);
    add(decisionMarkers, #decision);
    if (found.size() == 0) {
      switch (discoverFact(message)) {
        case (?f) { found.add(f) };
        case null {};
      };
    };
    found.toArray();
  };

  // Relationship words that introduce a named person ("my friend Maria").
  let relationWords : [Text] = [
    "friend", "colleague", "coworker", "co-worker", "partner", "wife", "husband", "sister", "brother", "mother", "father", "mom", "dad",
    "daughter", "son", "cousin", "aunt", "uncle", "grandmother", "grandfather", "mentor", "boss", "manager", "neighbour", "neighbor",
    "teacher", "client", "cofounder", "co-founder", "elder", "advisor", "adviser",
  ];
  // Verbs that introduce a named person ("I met Maria").
  let meetingMarkers : [Text] = ["i met ", "i spoke with ", "i spoke to ", "i talked to ", "i talked with ", "i'm meeting ", "i am meeting ", "introduce me to ", "i work with ", "i'm working with ", "i am working with "];
  let notNames : [Text] = ["I", "The", "A", "An", "My", "Our", "Him", "Her", "Them", "You", "Kin", "Today", "Tomorrow", "Yesterday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "Someone", "Everyone", "People"];

  func isCapitalized(w : Text) : Bool {
    switch (w.chars().next()) {
      case (?c) { c >= 'A' and c <= 'Z' };
      case null { false };
    };
  };

  func cleanWord(w : Text) : Text {
    w.trim(#predicate(func(c) = c == ',' or c == '.' or c == '!' or c == '?' or c == ';' or c == ':' or c == '\'' or c == '\"' or c == ')' or c == '('));
  };

  // The capitalized name (one or two words) starting at word `i`, or null.
  func nameAt(words : [Text], i : Nat) : ?Text {
    if (i >= words.size()) { return null };
    let first = cleanWord(words[i]);
    if (first.size() < 2 or not isCapitalized(first) or notNames.find(func(n : Text) : Bool = n == first) != null) { return null };
    // A possessive ends the name ("Maria's").
    if (first.endsWith(#text "'s")) { return ?Text.fromIter(first.chars().take(first.size() - 2)) };
    if (words[i].endsWith(#char ',') or words[i].endsWith(#char '.')) { return ?first };
    if (i + 1 < words.size()) {
      let second = cleanWord(words[i + 1]);
      if (second.size() >= 2 and isCapitalized(second) and notNames.find(func(n : Text) : Bool = n == second) == null) {
        return ?(first # " " # second);
      };
    };
    ?first;
  };

  // Named people the person mentions, with the short context of the mention:
  // "my friend Maria", "my sister Ana Lopez", "I met Joseph". Only
  // capitalized names that follow a relationship word or meeting verb; the
  // person's own name is never a mention. Advisory: the caller only creates
  // a pending suggestion the owner must confirm.
  public func peopleMentions(message : Text) : [(Text, Text)] {
    let found = List.empty<(Text, Text)>();
    let words = message.split(#predicate(func(c) = c == ' ' or c == '\n' or c == '\t')).filter(func(w : Text) : Bool = w.size() > 0).toArray();
    let addName = func(name : Text, context : Text) {
      if (found.find(func((n, _) : (Text, Text)) : Bool = n == name) == null and found.size() < 5) { found.add((name, context)) };
    };
    var i = 0;
    while (i + 1 < words.size()) {
      let w = cleanWord(words[i]).toLower();
      let prev = if (i > 0) { cleanWord(words[i - 1]).toLower() } else { "" };
      if ((prev == "my" or prev == "our") and relationWords.find(func(r : Text) : Bool = r == w) != null) {
        switch (nameAt(words, i + 1)) {
          case (?name) { addName(name, prev # " " # w) };
          case null {};
        };
      };
      i += 1;
    };
    let lowered = message.toLower();
    for (m in meetingMarkers.values()) {
      switch (indexOf(lowered, m)) {
        case (?idx) {
          let rest = Text.fromIter(message.chars().drop(idx + m.size()));
          let restWords = rest.split(#char ' ').filter(func(w : Text) : Bool = w.size() > 0).toArray();
          switch (nameAt(restWords, 0)) {
            case (?name) { addName(name, clause(m # rest)) };
            case null {};
          };
        };
        case null {};
      };
    };
    found.toArray();
  };

  // The plain-language label of a fact kind.
  public func factKindLabel(kind : Intelligence.ProfileFactKind) : Text {
    switch (kind) {
      case (#profession) "profession";
      case (#interest) "interest";
      case (#goal) "goal";
      case (#challenge) "challenge";
      case (#expertise) "expertise";
      case (#preference) "preference";
      case (#identity) "background";
      case (#mission) "mission";
      case (#values) "values";
      case (#objective) "objective";
      case (#organization) "organization";
      case (#decision) "decision";
    };
  };

  // The plain-language label of a fact source, so a suggested fact is never
  // presented as user-provided.
  public func factSourceLabel(source : Intelligence.ProfileFactSource) : Text {
    switch (source) {
      case (#userProvided) "you told me";
      case (#confirmed) "you confirmed";
      case (#suggested) "suggested";
    };
  };

  // A plain-language note that a fact was remembered, or that it was not
  // because retention is off.
  public func rememberNote(fact : DiscoveredFact, retained : Bool) : Text {
    let kindLabel = factKindLabel(fact.kind);
    if (retained) {
      "I'll remember that your " # kindLabel # " is \"" # fact.value # "\". You can correct or clear this any time.";
    } else {
      "I noted your " # kindLabel # " for this conversation. Memory retention is off, so I will not keep it.";
    };
  };

  // ---------------------------------------------------------------------
  // Returning-person recognition
  // ---------------------------------------------------------------------

  // A plain-language greeting that recognises a returning person and names
  // what is already known, so onboarding questions are not repeated. Built
  // only from the caller's own stored facts and turns.
  public func returningGreeting(
    facts : [Intelligence.ProfileFact],
    priorTurnCount : Nat,
  ) : ?Text {
    if (priorTurnCount == 0 and facts.size() == 0) { return null };
    let lines = List.empty<Text>();
    lines.add("Welcome back. I remember where we left off.");
    if (facts.size() > 0) {
      let cap = if (facts.size() > 4) { 4 } else { facts.size() };
      let shown = facts.sliceToArray(0, cap.toInt());
      let factLines = shown.map(func(f) = "- Your " # factKindLabel(f.kind) # ": " # f.value);
      lines.add("Here is what I already know about you:\n" # factLines.values().join("\n"));
    };
    ?lines.toArray().values().join("\n");
  };

  // ---------------------------------------------------------------------
  // Recommendations with plain-language reasons
  // ---------------------------------------------------------------------

  // One recommendation: what it is, its capability key and why it is
  // relevant.
  public type Recommendation = {
    title : Text;
    capabilityKey : Text;
    reason : Text;
  };

  // Build recommendations from the caller's own discovered facts and the
  // real capability catalogue. Each recommendation carries a plain-language
  // reason derived from a stored fact — never invented activity. Returns an
  // empty list when there is nothing to base a recommendation on.
  public func recommend(
    facts : [Intelligence.ProfileFact],
    catalogue : [Engine.CapabilityDescriptor],
  ) : [Recommendation] {
    let recs = List.empty<Recommendation>();
    for (f in facts.values()) {
      let (capabilityKey, title) = switch (f.kind) {
        case (#goal) { ("governance", "Turn your goal into a proposal") };
        case (#challenge) { ("discovery", "Find people who can help") };
        case (#expertise) { ("discovery", "Share your expertise") };
        case (#interest) { ("projects", "Start a project in your interest") };
        case (#profession) { ("discovery", "Connect with peers in your field") };
        case (#preference) { ("settings", "Adjust your workspace") };
        case (#identity) { ("discovery", "Connect with people who share your background") };
        case (#mission) { ("projects", "Start a project for your mission") };
        case (#values) { ("discovery", "Find people who share your values") };
        case (#objective) { ("projects", "Plan your objective") };
        case (#organization) { ("discovery", "Connect with your organization") };
        case (#decision) { ("projects", "Track your commitment") };
      };
      // Only recommend a capability that really exists in the catalogue.
      if (catalogue.any(func(d) = d.capabilityKey == capabilityKey)) {
        recs.add({
          title;
          capabilityKey;
          reason = "Because your " # factKindLabel(f.kind) # " is \"" # f.value # "\".";
        });
      };
    };
    recs.toArray();
  };
};
