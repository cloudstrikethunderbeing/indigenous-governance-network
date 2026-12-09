import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Int "mo:core/Int";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Char "mo:core/Char";
import Nat32 "mo:core/Nat32";
import Float "mo:core/Float";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Engine "../types/engine";
import Intelligence "../types/intelligence";
import KinTypes "../types/kin";

// ---------------------------------------------------------------------
// SOVEREIGN OS — inference usage, quota and spending-cap rules.
//
// Pure domain logic for metering one inference request, enforcing the
// per-person and per-Nation request limits and token budgets, and enforcing
// the global spending cap. No state lives here; the mixin owns the stable
// maps and passes them in.
//
// Ordinary members can never change a limit or a cap: only the
// administrator-only settings endpoints in mixins/inference-usage-api.mo
// write the settings records.
// ---------------------------------------------------------------------

module {
  // The default per-person and per-Nation limits and the default global cap,
  // used when no administrator has configured them yet.
  public func defaultSettings() : Engine.InferenceQuotaSettings {
    {
      perPersonRequestLimit = 200;
      perPersonTokenBudget = 400000;
      perNationRequestLimit = 2000;
      perNationTokenBudget = 4000000;
      globalSpendingCapMicros = 50000000;
      estimatedCostPerThousandTokensMicros = 1000;
    };
  };

  // Estimate the cost in micro-units for a token count at the configured
  // rate. Pure arithmetic; never traps.
  public func estimateCostMicros(tokens : Nat, costPerThousandTokensMicros : Nat) : Nat {
    (tokens * costPerThousandTokensMicros) / 1000;
  };

  // Whether a caller may make one more request given their recorded usage
  // and the configured per-person limits.
  public func withinPersonQuota(
    usedRequests : Nat,
    usedTokens : Nat,
    perPersonRequestLimit : Nat,
    perPersonTokenBudget : Nat,
  ) : Bool {
    usedRequests < perPersonRequestLimit and usedTokens < perPersonTokenBudget;
  };

  // Whether a Nation may make one more request given its recorded usage and
  // the configured per-Nation limits.
  public func withinNationQuota(
    usedRequests : Nat,
    usedTokens : Nat,
    perNationRequestLimit : Nat,
    perNationTokenBudget : Nat,
  ) : Bool {
    usedRequests < perNationRequestLimit and usedTokens < perNationTokenBudget;
  };

  // Whether the global spending cap still allows one more request.
  public func withinGlobalCap(spentMicros : Nat, globalSpendingCapMicros : Nat) : Bool {
    spentMicros < globalSpendingCapMicros;
  };

  // The remaining budget for a limit given the amount used. Never negative.
  public func remaining(limit : Nat, used : Nat) : Nat {
    if (used >= limit) { 0 } else { limit - used };
  };

  // ---------------------------------------------------------------------
  // Usage aggregation over the persisted records
  // ---------------------------------------------------------------------

  // The caller's own usage records, newest first.
  public func listForOwner(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    owner : Principal,
  ) : [Engine.InferenceUsageRecord] {
    let mine = inferenceUsage.values().filter(func(r) = Principal.equal(r.owner, owner)).toArray();
    mine.sort(func(a, b) = Nat.compare(b.id, a.id));
  };

  // The caller's own request count and token total.
  public func personUsage(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    owner : Principal,
  ) : { requests : Nat; tokens : Nat } {
    var requests = 0;
    var tokens = 0;
    for (r in inferenceUsage.values()) {
      if (Principal.equal(r.owner, owner)) {
        requests += 1;
        tokens += r.metering.promptTokens + r.metering.completionTokens;
      };
    };
    { requests; tokens };
  };

  // One Nation's request count and token total.
  public func nationUsage(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    nation : Nat,
  ) : { requests : Nat; tokens : Nat } {
    var requests = 0;
    var tokens = 0;
    for (r in inferenceUsage.values()) {
      if (r.nation == nation) {
        requests += 1;
        tokens += r.metering.promptTokens + r.metering.completionTokens;
      };
    };
    { requests; tokens };
  };

  // The total estimated spend across every recorded request.
  public func globalSpentMicros(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
  ) : Nat {
    var spent = 0;
    for (r in inferenceUsage.values()) {
      spent += r.metering.estimatedCostMicros;
    };
    spent;
  };

  // The caller's current quota and remaining budget, plus the global cap
  // status.
  public func quotaStatus(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    settings : Engine.InferenceQuotaSettings,
    owner : Principal,
    nation : Nat,
  ) : Engine.InferenceQuotaStatus {
    let person = personUsage(inferenceUsage, owner);
    let nationUsed = nationUsage(inferenceUsage, nation);
    let spent = globalSpentMicros(inferenceUsage);
    {
      personRequestsUsed = person.requests;
      personRequestsRemaining = Nat.sub(settings.perPersonRequestLimit, person.requests);
      personTokensUsed = person.tokens;
      personTokensRemaining = Nat.sub(settings.perPersonTokenBudget, person.tokens);
      nationRequestsUsed = nationUsed.requests;
      nationTokensUsed = nationUsed.tokens;
      globalSpentMicros = spent;
      globalCapMicros = settings.globalSpendingCapMicros;
      globalCapReached = not withinGlobalCap(spent, settings.globalSpendingCapMicros);
      settings;
    };
  };

  // ---------------------------------------------------------------------
  // Internal helpers for the Sidekick and Discovery paths
  // ---------------------------------------------------------------------

  // Whether a new request is allowed for this caller and Nation, given the
  // recorded usage and the configured limits and cap.
  public func isRequestAllowed(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    settings : Engine.InferenceQuotaSettings,
    owner : Principal,
    nation : Nat,
  ) : Bool {
    // Paths that do not pass the configured window use the default daily
    // allowance; the global spending cap is always enforced.
    windowedRefusal(inferenceUsage, settings, #daily, owner, nation, Time.now()) == null;
  };

  // Append one usage record attributed to the caller and the Nation, and
  // advance the id counter. Returns the stored record.
  public func recordUsage(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    counters : { var nextInferenceUsageId : Nat },
    owner : Principal,
    nation : Nat,
    capabilityKey : Text,
    metering : Engine.InferenceMetering,
  ) : Engine.InferenceUsageRecord {
    let id = counters.nextInferenceUsageId;
    counters.nextInferenceUsageId := id + 1;
    let record : Engine.InferenceUsageRecord = {
      id;
      owner;
      nation;
      capabilityKey;
      metering;
      timestamp = Time.now();
    };
    inferenceUsage.add(id, record);
    record;
  };

  // ---------------------------------------------------------------------
  // Realtime voice session allowance
  //
  // A voice session is metered against the same per-person and global
  // spending records as an inference request, plus the per-person voice
  // counters. The allowance is derived from the configured limits so an
  // administrator changes it through the existing quota settings.
  // ---------------------------------------------------------------------

  // Escape a text value for embedding in a JSON string literal.
  public func jsonEscape(text : Text) : Text {
    var out = "";
    for (c in text.chars()) {
      if (c == '\"') {
        out #= "\\\"";
      } else if (c == '\\') {
        out #= "\\\\";
      } else if (c == '\n') {
        out #= "\\n";
      } else if (c == '\r') {
        out #= "\\r";
      } else if (c == '\t') {
        out #= "\\t";
      } else {
        out #= c.toText();
      };
    };
    out;
  };

  // ---------------------------------------------------------------------
  // Whitespace-tolerant JSON reading
  //
  // The provider returns pretty-printed JSON (spaces, tabs and newlines around
  // colons and values). These helpers walk the JSON structure itself, so a
  // field is read from the exact object path requested (for example the
  // top-level `value`, or `id` nested inside `session`) and never from the
  // first matching key anywhere in the body. Escaped quotes inside string
  // values are decoded correctly.
  // ---------------------------------------------------------------------

  func isJsonSpace(c : Char) : Bool {
    c == ' ' or c == '\t' or c == '\n' or c == '\r';
  };

  func skipSpace(cs : [Char], start : Nat) : Nat {
    var i = start;
    while (i < cs.size() and isJsonSpace(cs[i])) { i += 1 };
    i;
  };

  // Read a JSON string starting at its opening quote. Returns the decoded
  // text and the index just after the closing quote.
  func readString(cs : [Char], start : Nat) : ?(Text, Nat) {
    if (start >= cs.size() or cs[start] != '\"') { return null };
    var out = "";
    var i = start + 1;
    while (i < cs.size()) {
      let c = cs[i];
      if (c == '\"') { return ?(out, i + 1) };
      if (c == '\\') {
        if (i + 1 >= cs.size()) { return null };
        let e = cs[i + 1];
        out #= (
          if (e == 'n') { "\n" } else if (e == 't') { "\t" } else if (e == 'r') {
            "\r";
          } else if (e == 'b' or e == 'f') { "" } else if (e == 'u') { "\\u" } else {
            e.toText();
          }
        );
        i += 2;
      } else {
        out #= c.toText();
        i += 1;
      };
    };
    null;
  };

  // Skip one JSON value starting at `start`; returns the index after it.
  func skipValue(cs : [Char], start : Nat) : Nat {
    let i = skipSpace(cs, start);
    if (i >= cs.size()) { return i };
    let c = cs[i];
    if (c == '\"') {
      switch (readString(cs, i)) {
        case (?(_, next)) { next };
        case null { cs.size() };
      };
    } else if (c == '{' or c == '[') {
      var depth : Int = 0;
      var j = i;
      while (j < cs.size()) {
        let d = cs[j];
        if (d == '\"') {
          j := switch (readString(cs, j)) {
            case (?(_, next)) { next };
            case null { cs.size() };
          };
        } else {
          if (d == '{' or d == '[') {
            depth += 1;
          } else if (d == '}' or d == ']') {
            depth -= 1;
            if (depth == 0) { return j + 1 };
          };
          j += 1;
        };
      };
      cs.size();
    } else {
      var j = i;
      while (j < cs.size() and cs[j] != ',' and cs[j] != '}' and cs[j] != ']' and not isJsonSpace(cs[j])) {
        j += 1;
      };
      j;
    };
  };

  // The index where the value of `key` starts inside the object that begins
  // at `objStart` (direct members only), or null when absent.
  func fieldStart(cs : [Char], objStart : Nat, key : Text) : ?Nat {
    var i = skipSpace(cs, objStart);
    if (i >= cs.size() or cs[i] != '{') { return null };
    i += 1;
    loop {
      i := skipSpace(cs, i);
      if (i >= cs.size() or cs[i] == '}') { return null };
      let ?(name, afterKey) = readString(cs, i) else { return null };
      i := skipSpace(cs, afterKey);
      if (i >= cs.size() or cs[i] != ':') { return null };
      let valueStart = skipSpace(cs, i + 1);
      if (name == key) { return ?valueStart };
      i := skipSpace(cs, skipValue(cs, valueStart));
      if (i < cs.size() and cs[i] == ',') { i += 1 } else { return null };
    };
  };

  // The index where the value at an object path starts, from the root object.
  func pathStart(cs : [Char], path : [Text]) : ?Nat {
    var at = 0;
    for (key in path.values()) {
      let ?next = fieldStart(cs, at, key) else { return null };
      at := next;
    };
    ?at;
  };

  // The string at an exact object path (for example `["session", "id"]`).
  // Returns "" when the path is absent or the value is not a string.
  public func jsonText(body : Text, path : [Text]) : Text {
    let cs = body.toArray();
    let ?start = pathStart(cs, path) else { return "" };
    switch (readString(cs, start)) {
      case (?(t, _)) { t };
      case null { "" };
    };
  };

  // The integer at an exact object path. Returns 0 when absent or not a number.
  public func jsonInt(body : Text, path : [Text]) : Int {
    let cs = body.toArray();
    let ?start = pathStart(cs, path) else { return 0 };
    var i = start;
    var negative = false;
    if (i < cs.size() and cs[i] == '-') {
      negative := true;
      i += 1;
    };
    var digits = "";
    while (i < cs.size() and cs[i] >= '0' and cs[i] <= '9') {
      digits #= cs[i].toText();
      i += 1;
    };
    let n : Int = digits.toNat() ?? 0;
    if (negative) { -n } else { n };
  };

  // ---------------------------------------------------------------------
  // Raw JSON value access for model-supplied tool arguments
  //
  // The model supplies arbitrary visual data (series, rows, points, regions).
  // These helpers return a value's raw JSON text so nested arrays and objects
  // can be walked one level at a time.
  // ---------------------------------------------------------------------

  func charsText(cs : [Char], from : Nat, to : Nat) : Text {
    var out = "";
    var i = from;
    while (i < to and i < cs.size()) {
      out #= cs[i].toText();
      i += 1;
    };
    out;
  };

  // The raw JSON text of the value at an object path ([] is the whole body),
  // or null when absent.
  public func jsonRaw(body : Text, path : [Text]) : ?Text {
    let cs = body.toArray();
    let ?start = pathStart(cs, path) else { return null };
    let s = skipSpace(cs, start);
    if (s >= cs.size()) { return null };
    ?charsText(cs, s, skipValue(cs, s));
  };

  // The raw JSON text of every element of a JSON array value. Returns [] when
  // the value is not an array.
  public func jsonArrayItems(raw : Text) : [Text] {
    let cs = raw.toArray();
    var i = skipSpace(cs, 0);
    if (i >= cs.size() or cs[i] != '[') { return [] };
    i += 1;
    var items : [Text] = [];
    loop {
      i := skipSpace(cs, i);
      if (i >= cs.size() or cs[i] == ']') { return items };
      let end = skipValue(cs, i);
      if (end <= i) { return items };
      items := items.concat([charsText(cs, i, end)]);
      i := skipSpace(cs, end);
      if (i < cs.size() and cs[i] == ',') { i += 1 } else { return items };
    };
  };

  // A raw JSON scalar as text: a string is decoded, a number, boolean or null
  // is returned as written. Objects and arrays return "".
  public func jsonScalarText(raw : Text) : Text {
    let cs = raw.toArray();
    let i = skipSpace(cs, 0);
    if (i >= cs.size()) { return "" };
    if (cs[i] == '\"') {
      switch (readString(cs, i)) { case (?(t, _)) { t }; case null { "" } };
    } else if (cs[i] == '{' or cs[i] == '[') { "" } else {
      let t = charsText(cs, i, skipValue(cs, i));
      if (t == "null") { "" } else { t };
    };
  };

  // The scalar text at a path inside a raw JSON object; "" when absent.
  public func jsonField(raw : Text, key : Text) : Text {
    switch (jsonRaw(raw, [key])) {
      case (?v) { jsonScalarText(v) };
      case null { "" };
    };
  };

  // Parse a decimal number such as "-12.5" or "3e2". Null when not a number.
  public func parseFloat(t : Text) : ?Float {
    let cs = t.trim(#char ' ').toArray();
    if (cs.size() == 0) { return null };
    var i = 0;
    var negative = false;
    if (cs[0] == '-' or cs[0] == '+') {
      negative := cs[0] == '-';
      i := 1;
    };
    var mantissa : Float = 0;
    var digits = 0;
    while (i < cs.size() and cs[i] >= '0' and cs[i] <= '9') {
      mantissa := mantissa * 10 + (cs[i].toNat32() - 48).toNat().toFloat();
      digits += 1;
      i += 1;
    };
    if (i < cs.size() and cs[i] == '.') {
      i += 1;
      var scale : Float = 0.1;
      while (i < cs.size() and cs[i] >= '0' and cs[i] <= '9') {
        mantissa += (cs[i].toNat32() - 48).toNat().toFloat() * scale;
        scale := scale / 10;
        digits += 1;
        i += 1;
      };
    };
    if (digits == 0) { return null };
    if (i < cs.size() and (cs[i] == 'e' or cs[i] == 'E')) {
      i += 1;
      var expNegative = false;
      if (i < cs.size() and (cs[i] == '-' or cs[i] == '+')) {
        expNegative := cs[i] == '-';
        i += 1;
      };
      var exp = 0;
      while (i < cs.size() and cs[i] >= '0' and cs[i] <= '9') {
        exp := exp * 10 + (cs[i].toNat32() - 48).toNat();
        i += 1;
      };
      var k = 0;
      while (k < exp and k < 308) {
        mantissa := if (expNegative) { mantissa / 10 } else { mantissa * 10 };
        k += 1;
      };
    };
    if (i != cs.size()) { return null };
    ?(if (negative) { -mantissa } else { mantissa });
  };

  // ---------------------------------------------------------------------
  // Windowed per-person allowance
  //
  // The per-person and per-Nation request limits and token budgets apply
  // within the administrator-configured window (daily, monthly or a custom
  // number of hours, in UTC) and reset when the window ends. The global
  // spending cap stays lifetime and is always enforced.
  // ---------------------------------------------------------------------

  let nanosPerHour : Int = 3_600_000_000_000;
  let nanosPerDay : Int = 86_400_000_000_000;

  func floorDiv(a : Int, b : Int) : Int {
    let q = a / b;
    if (a % b < 0) { q - 1 } else { q };
  };

  func daysFromCivil(year : Int, month : Int, day : Int) : Int {
    let y = if (month <= 2) { year - 1 } else { year };
    let era = floorDiv(y, 400);
    let yoe = y - era * 400;
    let mp = if (month > 2) { month - 3 } else { month + 9 };
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468;
  };

  func civilFromDays(days : Int) : (Int, Int) {
    let z = days + 719468;
    let era = floorDiv(z, 146097);
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let month = if (mp < 10) { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + (if (month <= 2) { 1 } else { 0 });
    (year, month);
  };

  // The start and end (exclusive) of the window containing `now`, in UTC.
  public func windowBounds(window : Engine.UsageWindowKind, now : Int) : (Int, Int) {
    switch (window) {
      case (#daily) {
        let start = floorDiv(now, nanosPerDay) * nanosPerDay;
        (start, start + nanosPerDay);
      };
      case (#hours(h)) {
        let length = (if (h == 0) { 1 } else { h }) * nanosPerHour;
        let start = floorDiv(now, length) * length;
        (start, start + length);
      };
      case (#monthly) {
        let (year, month) = civilFromDays(floorDiv(now, nanosPerDay));
        let start = daysFromCivil(year, month, 1) * nanosPerDay;
        let (nextYear, nextMonth) = if (month == 12) { (year + 1, 1) } else { (year, month + 1) };
        (start, daysFromCivil(nextYear, nextMonth, 1) * nanosPerDay);
      };
    };
  };

  // The caller's request count, tokens and estimated spend since `since`.
  public func personUsageSince(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    owner : Principal,
    since : Int,
  ) : { requests : Nat; tokens : Nat; spentMicros : Nat } {
    var requests = 0;
    var tokens = 0;
    var spentMicros = 0;
    for (r in inferenceUsage.values()) {
      if (r.timestamp >= since and Principal.equal(r.owner, owner)) {
        requests += 1;
        tokens += r.metering.promptTokens + r.metering.completionTokens;
        spentMicros += r.metering.estimatedCostMicros;
      };
    };
    { requests; tokens; spentMicros };
  };

  func nationUsageSince(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    nation : Nat,
    since : Int,
  ) : { requests : Nat; tokens : Nat } {
    var requests = 0;
    var tokens = 0;
    for (r in inferenceUsage.values()) {
      if (r.timestamp >= since and r.nation == nation) {
        requests += 1;
        tokens += r.metering.promptTokens + r.metering.completionTokens;
      };
    };
    { requests; tokens };
  };

  func windowName(window : Engine.UsageWindowKind) : Text {
    switch (window) {
      case (#daily) { "today's" };
      case (#monthly) { "this month's" };
      case (#hours(h)) { "the current " # h.toText() # "-hour" };
    };
  };

  // The plain refusal for one more request in the configured window, or null
  // when it is allowed. The global spending cap is checked first and is
  // lifetime; the per-person and per-Nation limits reset each window. Nation 0
  // (personal conversation) has no Nation limit.
  public func windowedRefusal(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    settings : Engine.InferenceQuotaSettings,
    window : Engine.UsageWindowKind,
    owner : Principal,
    nation : Nat,
    now : Int,
  ) : ?Text {
    if (not withinGlobalCap(globalSpentMicros(inferenceUsage), settings.globalSpendingCapMicros)) {
      return ?"The administrator's global AI spending cap has been reached, so no further AI requests can be made until an administrator raises it.";
    };
    let (start, end) = windowBounds(window, now);
    let person = personUsageSince(inferenceUsage, owner, start);
    let resetText = " It resets at " # (end / 1_000_000).toText() # " ms since the Unix epoch (UTC window).";
    if (person.requests >= settings.perPersonRequestLimit) {
      return ?("You have used all " # settings.perPersonRequestLimit.toText() # " AI requests in " # windowName(window) # " allowance." # resetText);
    };
    if (person.tokens >= settings.perPersonTokenBudget) {
      return ?("You have used " # windowName(window) # " AI token allowance of " # settings.perPersonTokenBudget.toText() # " tokens." # resetText);
    };
    if (nation != 0) {
      let n = nationUsageSince(inferenceUsage, nation, start);
      if (not withinNationQuota(n.requests, n.tokens, settings.perNationRequestLimit, settings.perNationTokenBudget)) {
        return ?("This Nation has used " # windowName(window) # " shared AI allowance." # resetText);
      };
    };
    null;
  };

  // Remove anything credential-like from a diagnostic text before it is
  // stored or returned: API keys (`sk-…`), ephemeral client secrets (`ek_…`)
  // and the token after `Bearer`. Whitespace is normalised and the result is
  // bounded to 500 characters. Raw response bodies are never stored.
  public func sanitizeDiagnostic(text : Text) : Text {
    let flat = text.map(func c = if (c == '\n' or c == '\r' or c == '\t') { ' ' } else { c });
    var out = "";
    var first = true;
    var redactNext = false;
    for (word in flat.split(#char ' ')) {
      let bare = word.trimStart(#predicate(func c = not (c.isAlphabetic() or c.isDigit()))).toLower();
      let secretLike = bare.startsWith(#text "sk-") or bare.startsWith(#text "ek_") or bare.startsWith(#text "sk_");
      let safe = if (redactNext or secretLike) { "[redacted]" } else { word };
      redactNext := bare == "bearer";
      out #= (if (first) { "" } else { " " }) # safe;
      first := false;
    };
    var bounded = "";
    var count = 0;
    label bound for (c in out.chars()) {
      if (count >= 500) { break bound };
      bounded #= c.toText();
      count += 1;
    };
    bounded;
  };

  // The sanitized one-line failure description recorded as the latest
  // realtime failure: the failing stage, HTTP status, provider code/message
  // and the summary.
  public func realtimeFailureReason(stage : Text, failure : Intelligence.RealtimeFailure) : Text {
    let code = if (failure.providerErrorCode.size() == 0) { "" } else {
      " code=" # failure.providerErrorCode;
    };
    let message = if (failure.providerErrorMessage.size() == 0) { "" } else {
      " message=" # failure.providerErrorMessage;
    };
    sanitizeDiagnostic(
      "Realtime failed at stage '" # stage # "' (HTTP " # failure.httpStatus.toText() # ")" # code # message # ": " # failure.summary
    );
  };

  // The fixed lifetime of one minted realtime voice session credential.
  let voiceSessionLifetimeNs : Int = 60_000_000_000;

  // The default realtime model and voice handed to the browser when no
  // administrator selection is stored. `gpt-realtime` is the documented OpenAI
  // Realtime model.
  let voiceModel : Text = "gpt-realtime";
  let voiceName : Text = "alloy";

  // The curated list of documented OpenAI realtime models an administrator may
  // select for native speech-to-speech conversation. `gpt-realtime` is the
  // default.
  public func realtimeModelOptions() : [Intelligence.RealtimeVoiceModelOption] {
    [
      { model = "gpt-realtime"; labelText = "GPT Realtime (default)" },
      { model = "gpt-realtime-2.1"; labelText = "GPT Realtime 2.1 (requires access on the OpenAI project)" },
      { model = "gpt-realtime-mini"; labelText = "GPT Realtime Mini" },
      { model = "gpt-4o-realtime-preview"; labelText = "GPT-4o Realtime Preview" },
      { model = "gpt-4o-mini-realtime-preview"; labelText = "GPT-4o Mini Realtime Preview" },
    ];
  };

  // The realtime calls URL the browser posts its SDP offer to.
  public func realtimeCallsUrl() : Text {
    "https://api.openai.com/v1/realtime/calls";
  };

  // The realtime session configuration the canister sends: instructions,
  // voice, turn detection for natural interruption, input audio transcription,
  // and the authorized tool definitions for the caller. `instructions` is the
  // caller's continuity-seeded instruction text, so a returning person resumes
  // the prior conversation.
  public func realtimeSessionConfig(
    instructions : Text,
    voice : Text,
    tools : [Intelligence.RealtimeToolDefinition],
  ) : Intelligence.RealtimeSessionConfig {
    realtimeSessionConfigFor(instructions, voice, tools, #natural, #unknown, false);
  };

  // The same configuration with the person's saved microphone preset and the
  // detected audio route applied from session start. The session is minted
  // with the hands-free tuning, or the push-to-talk tuning when the person
  // saved push-to-talk; input transcription is always on.
  public func realtimeSessionConfigFor(
    instructions : Text,
    voice : Text,
    tools : [Intelligence.RealtimeToolDefinition],
    preset : KinTypes.KinMicSensitivity,
    route : Intelligence.AudioRoute,
    startsInPushToTalk : Bool,
  ) : Intelligence.RealtimeSessionConfig {
    let toolJson = tools.map(func(t) : Text {
      "{\"type\":\"function\",\"name\":\"" # jsonEscape(t.name) #
      "\",\"description\":\"" # jsonEscape(t.description) #
      "\",\"parameters\":" # t.parametersJson # "}";
    });
    let tuning = if (startsInPushToTalk) { pushToTalkTuningFor(preset, route) } else {
      realtimeVoiceTuning(preset, route);
    };
    {
      tuning;
      sessionType = "realtime";
      instructions;
      voice;
      inputAudioFormat = "pcm16";
      outputAudioFormat = "pcm16";
      turnDetection = switch (tuning.turnDetection) {
        case (#semanticVad(_)) "semantic_vad";
        case (#serverVad(_)) "server_vad";
        case (#disabled) "disabled";
      };
      inputTranscriptionModel = "whisper-1";
      toolsJson = "[" # toolJson.values().join(",") # "]";
    };
  };

  // Input noise reduction matched to the microphone: `near_field` for a
  // close-talking wired or Bluetooth headset/earbuds, `far_field` for the
  // device's own microphone, an unknown route, and always for the Exhibition
  // preset (an open public space with a distant speaker).
  public func noiseReductionFor(
    preset : KinTypes.KinMicSensitivity,
    route : Intelligence.AudioRoute,
  ) : Intelligence.RealtimeNoiseReduction {
    switch (preset, route) {
      case (#exhibition, _) { #farField };
      case (_, #wired or #bluetooth) { #nearField };
      case (_, #builtIn or #unknown) { #farField };
    };
  };

  // The hands-free voice tuning for a preset and audio route.
  //
  // Turn detection decision: semantic_vad versus threshold server_vad.
  // server_vad starts a turn on any audio energy above its threshold, so fans,
  // wind, traffic and room chatter on a speakerphone-style built-in mic start
  // false turns. semantic_vad classifies speech semantically and ignores
  // non-speech noise, so it is the more noise-stable option on every route and
  // preset, and the GA client_secrets schema accepts it. Hands-free therefore
  // always sends semantic_vad; the threshold server_vad values below remain
  // only as the documented fallback (serverVadFallbackFor).
  // Presets stay distinguishable: Natural uses eagerness medium for a
  // responsive conversation; Reduced Sensitivity uses low (waits longer before
  // ending a turn); Exhibition uses low and always far_field noise reduction.
  //
  // Interruption is controlled independently of speech detection:
  // create_response true, interrupt_response false, so background sound never
  // auto-cancels Nova's reply; the browser handles clear intentional
  // interruption itself.
  public func realtimeVoiceTuning(
    preset : KinTypes.KinMicSensitivity,
    route : Intelligence.AudioRoute,
  ) : Intelligence.RealtimeVoiceTuning {
    let eagerness : Intelligence.SemanticVadEagerness = switch (preset) {
      case (#natural) { #medium };
      case (#reducedSensitivity) { #low };
      case (#exhibition) { #low };
    };
    {
      audioRoute = route;
      noiseReduction = ?noiseReductionFor(preset, route);
      turnDetection = #semanticVad({ eagerness });
      createResponse = true;
      interruptResponse = false;
      pushToTalk = false;
    };
  };

  // The hands-free tuning for a preset when the route is not known.
  public func handsFreeTuningFor(preset : KinTypes.KinMicSensitivity) : Intelligence.RealtimeVoiceTuning {
    realtimeVoiceTuning(preset, #unknown);
  };

  // The threshold server_vad fallback for a preset, used only if semantic_vad
  // cannot be sent. Prefix padding is 300 ms for every preset; Natural uses
  // the realtimeVad* constants below.
  public func serverVadFallbackFor(preset : KinTypes.KinMicSensitivity) : Intelligence.RealtimeTurnDetection {
    switch (preset) {
      case (#natural) {
        #serverVad({ threshold = 0.65; prefixPaddingMs = realtimeVadPrefixPaddingMs; silenceDurationMs = realtimeVadSilenceDurationMs });
      };
      case (#reducedSensitivity) {
        #serverVad({ threshold = 0.75; prefixPaddingMs = realtimeVadPrefixPaddingMs; silenceDurationMs = 800 });
      };
      case (#exhibition) {
        #serverVad({ threshold = 0.85; prefixPaddingMs = realtimeVadPrefixPaddingMs; silenceDurationMs = 900 });
      };
    };
  };

  // The push-to-talk tuning for a preset and route: turn detection disabled,
  // no automatic response or interruption; audio is sent on release. Noise
  // reduction still matches the microphone.
  public func pushToTalkTuningFor(
    preset : KinTypes.KinMicSensitivity,
    route : Intelligence.AudioRoute,
  ) : Intelligence.RealtimeVoiceTuning {
    {
      audioRoute = route;
      noiseReduction = ?noiseReductionFor(preset, route);
      turnDetection = #disabled;
      createResponse = false;
      interruptResponse = false;
      pushToTalk = true;
    };
  };

  // The push-to-talk tuning when the preset and route are not known.
  public func pushToTalkTuning() : Intelligence.RealtimeVoiceTuning {
    pushToTalkTuningFor(#natural, #unknown);
  };

  // The GA audio-format object for a stored format token. The current OpenAI
  // Realtime schema takes an object `{ type, rate }` for PCM audio, not the
  // retired beta string "pcm16"; a bare string is rejected by the provider.
  func audioFormatJson(format : Text) : Text {
    if (format == "pcm16" or format == "audio/pcm") {
      "{\"type\":\"audio/pcm\",\"rate\":24000}";
    } else if (format == "g711_ulaw" or format == "audio/pcmu") {
      "{\"type\":\"audio/pcmu\"}";
    } else if (format == "g711_alaw" or format == "audio/pcma") {
      "{\"type\":\"audio/pcma\"}";
    } else {
      "{\"type\":\"audio/pcm\",\"rate\":24000}";
    };
  };

  // The JSON body for the client-secret request built from the session config,
  // following the current official OpenAI Realtime session schema: the session
  // type, model, instructions, the GA audio-format objects for input and
  // output, input transcription, server VAD turn detection and the authorized
  // tool definitions.
  public func realtimeRequestBody(
    model : Text,
    config : Intelligence.RealtimeSessionConfig,
  ) : Text {
    "{\"session\":{\"type\":\"" # jsonEscape(config.sessionType) #
    "\",\"model\":\"" # jsonEscape(model) #
    "\",\"instructions\":\"" # jsonEscape(config.instructions) #
    "\",\"audio\":{\"input\":{\"format\":" # audioFormatJson(config.inputAudioFormat) #
    ",\"noise_reduction\":" # noiseReductionJson(config.tuning.noiseReduction) #
    ",\"transcription\":{\"model\":\"" # jsonEscape(config.inputTranscriptionModel) #
    "\"},\"turn_detection\":" # turnDetectionJson(config.tuning) #
    "},\"output\":{\"format\":" # audioFormatJson(config.outputAudioFormat) #
    ",\"voice\":\"" # jsonEscape(config.voice) #
    "\"}},\"tools\":" # config.toolsJson # "}}";
  };

  // The Natural preset's threshold server_vad fallback values (see
  // serverVadFallbackFor): 0.65 threshold, 300 ms prefix padding (every
  // preset) and 700 ms of silence before a turn ends.
  public let realtimeVadThreshold : Text = "0.65";
  public let realtimeVadPrefixPaddingMs : Nat = 300;
  public let realtimeVadSilenceDurationMs : Nat = 700;

  // The GA `session.audio.input.noise_reduction` value; null turns it off.
  func noiseReductionJson(noise : ?Intelligence.RealtimeNoiseReduction) : Text {
    switch (noise) {
      case (?#nearField) { "{\"type\":\"near_field\"}" };
      case (?#farField) { "{\"type\":\"far_field\"}" };
      case null { "null" };
    };
  };

  func boolJson(b : Bool) : Text { if (b) { "true" } else { "false" } };

  // The GA `session.audio.input.turn_detection` value rendered from the exact
  // tuning returned in the grant. Push-to-talk (`#disabled`) sends null.
  func turnDetectionJson(tuning : Intelligence.RealtimeVoiceTuning) : Text {
    let flags = ",\"create_response\":" # boolJson(tuning.createResponse) #
      ",\"interrupt_response\":" # boolJson(tuning.interruptResponse) # "}";
    switch (tuning.turnDetection) {
      case (#semanticVad({ eagerness })) {
        let e = switch (eagerness) {
          case (#low) { "low" };
          case (#medium) { "medium" };
          case (#high) { "high" };
          case (#auto) { "auto" };
        };
        "{\"type\":\"semantic_vad\",\"eagerness\":\"" # e # "\"" # flags;
      };
      case (#serverVad(v)) {
        "{\"type\":\"server_vad\",\"threshold\":" # v.threshold.format(#fix 2) #
        ",\"prefix_padding_ms\":" # v.prefixPaddingMs.toText() #
        ",\"silence_duration_ms\":" # v.silenceDurationMs.toText() # flags;
      };
      case (#disabled) { "null" };
    };
  };

  // The classified cause of a realtime provider failure. `#geographicRestriction`
  // is OpenAI HTTP 403 `unsupported_country_region_territory`, distinct from
  // `#credentialRejected`.
  public type RealtimeFailureKind = {
    #unreachable;
    #missingClientSecret;
    #credentialRejected;
    #geographicRestriction;
    #notFound;
    #rateLimited;
    #providerError;
    #rejected;
    // Billing or credits exhausted (HTTP 402, insufficient_quota).
    #billingExhausted;
    // Invalid or unauthorized key (HTTP 401/403 auth codes).
    #authenticationFailed;
    // Transport failure before any provider response.
    #networkFailure;
    // The app's own request was malformed or unsupported.
    #applicationError;
  };

  // Whether a provider code or message reports exhausted billing or credit.
  func billingMessage(code : Text, message : Text) : Bool {
    let m = message.toLower();
    code == "insufficient_quota" or code == "billing_hard_limit_reached" or code == "billing_not_active" or code == "credit_balance_too_low" or
    m.contains(#text "insufficient_quota") or m.contains(#text "billing") or m.contains(#text "credit balance") or m.contains(#text "exceeded your current quota");
  };

  // Whether a provider code or message reports an invalid key.
  func invalidKeyMessage(code : Text, message : Text) : Bool {
    let m = message.toLower();
    code == "invalid_api_key" or code == "authentication_error" or m.contains(#text "incorrect api key") or m.contains(#text "invalid api key") or m.contains(#text "invalid x-api-key");
  };

  // Whether a transport message reports a timeout or unreachable host.
  func networkMessage(message : Text) : Bool {
    let m = message.toLower();
    m.contains(#text "timed out") or m.contains(#text "timeout") or m.contains(#text "unreachable") or m.contains(#text "could not be reached") or m.contains(#text "connection");
  };

  // Classify a structured realtime failure by HTTP status and provider code.
  // Billing exhaustion is never retryable; callers must not retry it.
  public func classifyRealtimeFailure(failure : Intelligence.RealtimeFailure) : RealtimeFailureKind {
    let s = failure.httpStatus;
    let code = failure.providerErrorCode.toLower();
    let message = failure.providerErrorMessage # " " # failure.summary;
    if (code == "unsupported_country_region_territory") { return #geographicRestriction };
    if (s == 402 or (s != 0 and not (s >= 200 and s < 300) and billingMessage(code, failure.providerErrorMessage))) { return #billingExhausted };
    if (s == 401 or invalidKeyMessage(code, failure.providerErrorMessage)) { return #authenticationFailed };
    if (s == 0) { if (networkMessage(message)) { #networkFailure } else { #unreachable } }
    else if (s == 408 or s == 504) { #networkFailure }
    else if (s >= 200 and s < 300) { #missingClientSecret }
    else if (s == 403) { #credentialRejected }
    else if (s == 404) { #notFound }
    else if (s == 429) { #rateLimited }
    else if (s >= 500) { #providerError }
    else if (s == 400 or s == 422) { #applicationError }
    else { #rejected };
  };

  // The plain-language summary for the new failure classes, or null to keep
  // the existing status-based wording.
  func failureClassSummary(service : Text, httpStatus : Nat, code : Text, message : Text) : ?Text {
    let c = code.toLower();
    if (c == "unsupported_country_region_territory") { return null };
    if (httpStatus == 402 or (httpStatus >= 300 and billingMessage(c, message))) {
      return ?("The " # service # " account has no remaining billing credit (HTTP " # httpStatus.toText() # "). An administrator must add credit with the provider; retrying will not help.");
    };
    if (httpStatus == 401 or (httpStatus >= 300 and invalidKeyMessage(c, message))) {
      return ?("The " # service # " rejected the stored API key as invalid (HTTP " # httpStatus.toText() # "). An administrator must store a valid key.");
    };
    if (httpStatus == 400 or httpStatus == 422) {
      return ?("The " # service # " could not accept the app's request (HTTP " # httpStatus.toText() # "); this is an application error, not a credential problem.");
    };
    null;
  };

  // The plain-language summary of a geographic provider restriction. Names
  // only compliant options; never a relay or a purchase.
  public let geographicRestrictionSummary : Text =
    "The realtime provider does not serve the region this request came from (HTTP 403 unsupported_country_region_territory). This is not a rejected credential. Compliant options: use the app from a region the provider supports, or have an administrator switch to another configured provider.";

  // The structured failure for a provider response: the HTTP status, the
  // provider `error.code` and `error.message` (read with the whitespace-tolerant
  // parser and sanitized), and a short summary. A 2xx response reaching this
  // function is a success response that lacked the client secret, never a
  // provider rejection.
  public func realtimeFailure(
    httpStatus : Nat,
    body : Text,
  ) : Intelligence.RealtimeFailure {
    let errorCode = jsonText(body, ["error", "code"]);
    let code = if (errorCode.size() > 0) { errorCode } else {
      jsonText(body, ["error", "type"]);
    };
    let message = jsonText(body, ["error", "message"]);
    let summary = switch (failureClassSummary("realtime provider", httpStatus, code, message)) {
      case (?s) { s };
      case null {
    if (code == "unsupported_country_region_territory") {
      geographicRestrictionSummary;
    } else if (httpStatus == 0) {
      "The realtime provider could not be reached.";
    } else if (httpStatus >= 200 and httpStatus < 300) {
      "The realtime session response (HTTP " # httpStatus.toText() # ") was missing the client secret (top-level `value`).";
    } else if (httpStatus == 401 or httpStatus == 403) {
      "The realtime provider rejected the administrator credential (HTTP " # httpStatus.toText() # ").";
    } else if (httpStatus == 404) {
      "The realtime model or endpoint was not found (HTTP 404).";
    } else if (httpStatus == 429) {
      "The realtime provider rate limit or quota was reached (HTTP 429).";
    } else if (httpStatus >= 500) {
      "The realtime provider had a server error (HTTP " # httpStatus.toText() # ").";
    } else {
      "The realtime provider rejected the session request (HTTP " # httpStatus.toText() # ").";
    };
      };
    };
    {
      httpStatus;
      providerErrorCode = sanitizeDiagnostic(code);
      providerErrorMessage = sanitizeDiagnostic(message);
      summary;
    };
  };

  // The client secret, session id and expiry (nanoseconds) read from a
  // POST /v1/realtime/client_secrets response: top-level `value`, nested
  // `session.id` and top-level `expires_at` (seconds). The legacy
  // `client_secret.value` layout is not used.
  func readClientSecretResponse(body : Text) : { clientSecret : Text; sessionId : Text; expiresAt : Intelligence.Timestamp } {
    let clientSecret = jsonText(body, ["value"]);
    let providerSessionId = jsonText(body, ["session", "id"]);
    let now = Time.now();
    let sessionId = if (providerSessionId.size() > 0) { providerSessionId } else {
      "session-" # now.toText();
    };
    let expiresAtSeconds = jsonInt(body, ["expires_at"]);
    let expiresAt : Intelligence.Timestamp = if (expiresAtSeconds > 0) {
      expiresAtSeconds * 1_000_000_000;
    } else {
      now + voiceSessionLifetimeNs;
    };
    { clientSecret; sessionId; expiresAt };
  };

  // Mint one realtime session for the caller by calling the provider
  // client-secret endpoint with the administrator key. The administrator's
  // saved model is the single model requested; a provider rejection returns
  // that model's exact HTTP status, provider error code and provider error
  // message and no other model is tried. Returns `#granted` with the client
  // secret, session id, expiry, model and calls URL; `#failed` with the
  // structured provider failure; or `#refused` with the exact reason. The
  // provider key is sent only to the provider.
  public func mintRealtimeSession(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    settings : Engine.InferenceQuotaSettings,
    voiceMetering : Map.Map<Principal, Intelligence.VoiceMeteringState>,
    voiceSessions : Map.Map<Text, Intelligence.VoiceSessionRecord>,
    owner : Principal,
    provider : Intelligence.ProviderId,
    model : Text,
    voice : Text,
    tools : [Intelligence.RealtimeToolDefinition],
    instructions : Text,
    secret : ?Text,
    transform : OutCall.Transform,
    preset : KinTypes.KinMicSensitivity,
    route : Intelligence.AudioRoute,
    startsInPushToTalk : Bool,
  ) : async Intelligence.RealtimeSessionResult {
    // The administrator key is required; without it no session can be minted.
    let ?key = secret else {
      return #refused({ reason = #providerNotConfigured; message = refusalMessage(#providerNotConfigured) });
    };
    if (key.size() == 0) {
      return #refused({ reason = #providerNotConfigured; message = refusalMessage(#providerNotConfigured) });
    };

    let headers : [OutCall.Header] = [
      { name = "Content-Type"; value = "application/json" },
      { name = "Authorization"; value = "Bearer " # key },
    ];
    let config = realtimeSessionConfigFor(instructions, voice, tools, preset, route, startsInPushToTalk);

    let maybeResponse = try {
      ?(await OutCall.httpRequest({
        url = openAIRealtimeSessionsUrl;
        method = #post;
        headers;
        body = ?(realtimeRequestBody(model, config).encodeUtf8());
        maxResponseBytes = realtimeMaxResponseBytes;
        transform;
      }));
    } catch (_) {
      null;
    };
    let ?response = maybeResponse else {
      return #failed(realtimeFailure(0, ""));
    };
    let body = response.body.decodeUtf8() ?? "";
    if (response.status < 200 or response.status >= 300) {
      return #failed(realtimeFailure(response.status, body));
    };
    // A 2xx response with a non-empty top-level `value` is a success.
    let parsed = readClientSecretResponse(body);
    let clientSecret = parsed.clientSecret;
    if (clientSecret.size() == 0) {
      return #failed(realtimeFailure(response.status, body));
    };
    let sessionId = parsed.sessionId;
    let expiresAt = parsed.expiresAt;

    // Record the session as active and advance the caller's voice metering.
    let now = Time.now();
    voiceSessions.add(sessionId, {
      sessionId;
      owner;
      model;
      voice;
      state = #active;
      terminationReason = null;
      startedAt = now;
      endedAt = null;
    });
    let metering = switch (voiceMetering.get(owner)) {
      case (?s) { s };
      case null {
        let s : Intelligence.VoiceMeteringState = { var voiceSessions = 0; var voiceMinutes = 0 };
        voiceMetering.add(owner, s);
        s;
      };
    };
    metering.voiceSessions := metering.voiceSessions + 1;

    let allowance = voiceAllowance(inferenceUsage, settings, voiceMetering, owner);
    #granted({
      clientSecret;
      sessionId;
      expiresAt;
      model;
      voice;
      callsUrl = realtimeCallsUrl();
      // The minted tuning (config.tuning) is exactly one of these two, so
      // the browser can resend identical values via session.update.
      startsInPushToTalk;
      handsFreeTuning = realtimeVoiceTuning(preset, route);
      pushToTalkTuning = pushToTalkTuningFor(preset, route);
      provider;
      remainingSessions = allowance.sessions;
      remainingMinutes = allowance.minutes;
      remainingSpendMicros = allowance.spendMicros;
    });
  };

  // The honest realtime voice status for one caller, derived entirely from
  // real stored state: the actual provider, model and voice, the real
  // connection state, the caller's remaining allowance, the last session and
  // the last exact error. Never carries a credential.
  public func realtimeVoiceStatus(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    settings : Engine.InferenceQuotaSettings,
    voiceMetering : Map.Map<Principal, Intelligence.VoiceMeteringState>,
    voiceSessions : Map.Map<Text, Intelligence.VoiceSessionRecord>,
    owner : Principal,
    provider : Intelligence.ProviderId,
    providerLabel : Text,
    model : Text,
    voice : Text,
    providerUsable : Bool,
    emergencyShutdown : Bool,
    lastError : ?Text,
  ) : Intelligence.RealtimeVoiceStatus {
    let allowance = voiceAllowance(inferenceUsage, settings, voiceMetering, owner);
    let lastSession = lastVoiceSession(voiceSessions, owner);
    let lastSessionId : ?Text = switch (lastSession) {
      case (?s) { ?s.sessionId };
      case null { null };
    };
    let lastSessionState : ?Intelligence.VoiceSessionState = switch (lastSession) {
      case (?s) { ?s.state };
      case null { null };
    };
    let allowanceExhausted = allowance.sessions == 0 or allowance.minutes == 0 or allowance.spendMicros == 0;
    let state : Intelligence.RealtimeVoiceConnectionState = if (emergencyShutdown) {
      #shutdown;
    } else if (not providerUsable) {
      #notConfigured;
    } else if (allowanceExhausted) {
      #allowanceExhausted;
    } else {
      switch (lastError) {
        case (?_) { #error };
        case null { #connected };
      };
    };
    let statusLabel = switch (state) {
      case (#connected) { providerLabel # " is ready for realtime voice." };
      case (#notConfigured) { providerLabel # " has no stored credential. An administrator must store one." };
      case (#error) { lastError ?? (providerLabel # " reported an error on the last realtime attempt.") };
      case (#shutdown) { "Realtime voice is stopped by the administrator emergency shutdown." };
      case (#allowanceExhausted) { "Your realtime voice session, minute or spending allowance is exhausted." };
    };
    {
      provider;
      providerLabel;
      model;
      voice;
      state;
      statusLabel;
      lastError;
      sessionsRemaining = allowance.sessions;
      minutesRemaining = allowance.minutes;
      spendRemainingMicros = allowance.spendMicros;
      lastSessionId;
      lastSessionState;
      checkedAt = Time.now();
    };
  };

  // Probe the saved realtime model against the realtime client-secret
  // endpoint without recording a session or advancing metering. Returns the
  // genuine provider status, code and message so the administrator can see
  // exactly why a realtime connection would fail.
  public func probeRealtimeConnection(
    model : Text,
    voice : Text,
    instructions : Text,
    secret : ?Text,
    transform : OutCall.Transform,
  ) : async Intelligence.ConnectionTestOutcome {
    let ?key = secret else {
      return {
        succeeded = false;
        status = 0;
        code = "";
        message = "";
        summary = "No realtime provider credential is stored. Store one first.";
      };
    };
    if (key.size() == 0) {
      return {
        succeeded = false;
        status = 0;
        code = "";
        message = "";
        summary = "No realtime provider credential is stored. Store one first.";
      };
    };
    let headers : [OutCall.Header] = [
      { name = "Content-Type"; value = "application/json" },
      { name = "Authorization"; value = "Bearer " # key },
    ];
    let config = realtimeSessionConfig(instructions, voice, []);
    let maybeResponse = try {
      ?(await OutCall.httpRequest({
        url = openAIRealtimeSessionsUrl;
        method = #post;
        headers;
        body = ?(realtimeRequestBody(model, config).encodeUtf8());
        maxResponseBytes = realtimeMaxResponseBytes;
        transform;
      }));
    } catch (_) {
      null;
    };
    let ?response = maybeResponse else {
      return {
        succeeded = false;
        status = 0;
        code = "";
        message = "";
        summary = "The realtime provider could not be reached.";
      };
    };
    let body = response.body.decodeUtf8() ?? "";
    let httpOk = response.status >= 200 and response.status < 300;
    // Success only when a non-empty client secret is actually returned. The
    // secret itself is never included in the outcome.
    let succeeded = httpOk and readClientSecretResponse(body).clientSecret.size() > 0;
    let failure = realtimeFailure(response.status, body);
    {
      succeeded;
      status = response.status;
      code = if (succeeded) { "" } else { failure.providerErrorCode };
      message = if (succeeded) { "" } else { failure.providerErrorMessage };
      summary = if (succeeded) {
        "The realtime model " # model # " returned a session client secret.";
      } else {
        failure.summary;
      };
    };
  };

  // Whether a model alias is one of the curated realtime models.
  public func isRealtimeModel(model : Text) : Bool {
    realtimeModelOptions().any(func(o) = o.model == model);
  };

  // The default realtime voice selection.
  public func defaultRealtimeSelection() : Intelligence.RealtimeVoiceSelection {
    { model = voiceModel; voice = voiceName };
  };
  // The OpenAI Realtime GA client-secret endpoint that mints an ephemeral
  // client secret server-side. The administrator key is sent only here, never
  // to the browser.
  let openAIRealtimeSessionsUrl : Text = "https://api.openai.com/v1/realtime/client_secrets";

  // The response byte ceiling for the realtime session mint.
  let realtimeMaxResponseBytes : Nat64 = 200_000;

  // ---------------------------------------------------------------------
  // Global web research
  //
  // POST https://api.openai.com/v1/responses with OpenAI's built-in
  // `web_search` tool, using the administrator-configured OpenAI key over the
  // existing non-replicated outcall path. Only the person's query text is
  // sent (`store = false`); never memory or private records. The answer is
  // the `message` output's `output_text`, and the sources are its
  // `url_citation` annotations. Nothing is ever invented: an empty or
  // rejected response is returned as unavailable with the sanitized error.
  // ---------------------------------------------------------------------

  let openAIResponsesUrl : Text = "https://api.openai.com/v1/responses";
  let webResearchMaxResponseBytes : Nat64 = 400_000;

  // The model used for web research; documented as supporting `web_search`.
  public let webResearchModel : Text = "gpt-4o-mini";

  // The estimated per-call web search tool charge in micro-units, added to
  // the token cost so spending limits account for each search.
  public let webSearchCallMicros : Nat = 25_000;

  // One retrieved source. `url` is always an http(s) link the provider cited.
  public type WebResearchSource = { title : Text; url : Text };

  // `answer` is the cleaned spoken answer; `cards` are the sourced research
  // cards (every citation maps to a returned `url_citation` source; relevance
  // is left null for the caller to add).
  public type WebResearchResult = {
    #answered : {
      answer : Text;
      sources : [WebResearchSource];
      cards : [Intelligence.ResearchCard];
      model : Text;
      promptTokens : Nat;
      completionTokens : Nat;
    };
    #unavailable : Intelligence.RealtimeFailure;
  };

  // ---------------------------------------------------------------------
  // External text and URL sanitization for research results
  // ---------------------------------------------------------------------

  func hexDigit(c : Char) : ?Nat32 {
    let n = c.toNat32();
    if (c >= '0' and c <= '9') { ?(n - 48) } else if (c >= 'a' and c <= 'f') { ?(n - 87) } else if (c >= 'A' and c <= 'F') { ?(n - 55) } else { null };
  };

  // The value of four hex digits starting at `start`, or null.
  func hex4(cs : [Char], start : Nat) : ?Nat32 {
    if (start + 4 > cs.size()) { return null };
    var v : Nat32 = 0;
    var k = 0;
    while (k < 4) {
      let ?d = hexDigit(cs[start + k]) else { return null };
      v := v * 16 + d;
      k += 1;
    };
    ?v;
  };

  // Decode literal `\uXXXX` escapes (including surrogate pairs) left in text;
  // lone surrogates and NUL are dropped.
  public func decodeUnicodeEscapes(t : Text) : Text {
    if (not t.contains(#text "\\u")) { return t };
    let cs = t.toArray();
    var out = "";
    var i = 0;
    while (i < cs.size()) {
      if (cs[i] == '\\' and i + 1 < cs.size() and cs[i + 1] == 'u') {
        switch (hex4(cs, i + 2)) {
          case (?hi) {
            if (hi >= 0xD800 and hi <= 0xDBFF) {
              let lo = if (i + 7 < cs.size() and cs[i + 6] == '\\' and cs[i + 7] == 'u') { hex4(cs, i + 8) } else { null };
              switch (lo) {
                case (?l) {
                  if (l >= 0xDC00 and l <= 0xDFFF) {
                    out #= Char.fromNat32(0x10000 + ((hi - 0xD800) << 10) + (l - 0xDC00)).toText();
                    i += 12;
                  } else { i += 6 };
                };
                case null { i += 6 };
              };
            } else if (hi >= 0xDC00 and hi <= 0xDFFF) {
              i += 6;
            } else {
              if (hi != 0) { out #= Char.fromNat32(hi).toText() };
              i += 6;
            };
          };
          case null {
            out #= "\\";
            i += 1;
          };
        };
      } else {
        out #= cs[i].toText();
        i += 1;
      };
    };
    out;
  };

  func isAsciiLetter(c : Char) : Bool {
    (c >= 'a' and c <= 'z') or (c >= 'A' and c <= 'Z');
  };

  // Remove HTML tags such as `<b>` or `</p>`; a lone `<` is kept.
  func stripHtmlTags(t : Text) : Text {
    if (not t.contains(#char '<')) { return t };
    let cs = t.toArray();
    var out = "";
    var inTag = false;
    var i = 0;
    while (i < cs.size()) {
      let c = cs[i];
      if (inTag) {
        if (c == '>') { inTag := false };
      } else if (c == '<' and i + 1 < cs.size() and (isAsciiLetter(cs[i + 1]) or cs[i + 1] == '/' or cs[i + 1] == '!')) {
        inTag := true;
      } else {
        out #= c.toText();
      };
      i += 1;
    };
    out;
  };

  func entityText(name : Text) : ?Text {
    switch (name.toLower()) {
      case ("amp") { ?"&" };
      case ("lt") { ?"<" };
      case ("gt") { ?">" };
      case ("quot") { ?"\"" };
      case ("apos") { ?"'" };
      case ("nbsp") { ?" " };
      case ("ndash") { ?"–" };
      case ("mdash") { ?"—" };
      case ("hellip") { ?"…" };
      case ("rsquo" or "lsquo") { ?"'" };
      case ("rdquo" or "ldquo") { ?"\"" };
      case (_) {
        let cs = name.toArray();
        if (cs.size() < 2 or cs[0] != '#') { return null };
        var v : Nat = 0;
        var k = 1;
        let isHex = cs[1] == 'x' or cs[1] == 'X';
        if (isHex) { k := 2 };
        if (k >= cs.size()) { return null };
        while (k < cs.size()) {
          let d : Nat = if (isHex) {
            switch (hexDigit(cs[k])) { case (?x) { x.toNat() }; case null { return null } };
          } else if (cs[k] >= '0' and cs[k] <= '9') { (cs[k].toNat32() - 48).toNat() } else { return null };
          v := v * (if (isHex) { 16 } else { 10 }) + d;
          if (v > 0x10FFFF) { return null };
          k += 1;
        };
        if (v == 0 or (v >= 0xD800 and v <= 0xDFFF)) { return null };
        ?Char.fromNat32(Nat32.fromNat(v)).toText();
      };
    };
  };

  // Decode HTML entities such as `&amp;`, `&#39;` and `&#x2019;`.
  func decodeEntities(t : Text) : Text {
    if (not t.contains(#char '&')) { return t };
    let cs = t.toArray();
    var out = "";
    var i = 0;
    label scan while (i < cs.size()) {
      if (cs[i] == '&') {
        var j = i + 1;
        while (j < cs.size() and j < i + 12 and cs[j] != ';' and cs[j] != '&' and cs[j] != ' ') { j += 1 };
        if (j < cs.size() and cs[j] == ';' and j > i + 1) {
          switch (entityText(charsText(cs, i + 1, j))) {
            case (?r) {
              out #= r;
              i := j + 1;
              continue scan;
            };
            case null {};
          };
        };
      };
      out #= cs[i].toText();
      i += 1;
    };
    out;
  };

  // Replace Markdown links `[text](http…)` with their text and drop Markdown
  // emphasis and code markers.
  func stripMarkdown(t : Text) : Text {
    let cs = t.toArray();
    var out = "";
    var i = 0;
    label scan while (i < cs.size()) {
      let c = cs[i];
      if (c == '[') {
        var j = i + 1;
        while (j < cs.size() and cs[j] != ']' and cs[j] != '[') { j += 1 };
        if (j + 1 < cs.size() and cs[j] == ']' and cs[j + 1] == '(') {
          var k = j + 2;
          while (k < cs.size() and cs[k] != ')' and cs[k] != ' ') { k += 1 };
          let target = charsText(cs, j + 2, k);
          if (k < cs.size() and cs[k] == ')' and (target.startsWith(#text "http://") or target.startsWith(#text "https://"))) {
            out #= charsText(cs, i + 1, j);
            i := k + 1;
            continue scan;
          };
        };
      };
      if (c == '*' or c == '`') {
        i += 1;
        continue scan;
      };
      out #= c.toText();
      i += 1;
    };
    out;
  };

  // Collapse whitespace to single spaces, drop empty `()` left by removed
  // citations, trim and bound the length.
  func tidy(t : Text, limit : Nat) : Text {
    var out = "";
    var space = false;
    for (c in t.chars()) {
      if (c == ' ' or c == '\n' or c == '\r' or c == '\t' or c.toNat32() < 32) {
        space := true;
      } else {
        if (space and out != "") { out #= " " };
        space := false;
        out #= c.toText();
      };
    };
    out := out.replace(#text "( )", "").replace(#text "()", "").replace(#text " .", ".").replace(#text " ,", ",");
    if (out.size() <= limit) { out } else {
      Text.fromIter(out.chars().take(if (limit > 0) { limit - 1 } else { 0 })) # "…";
    };
  };

  // Sanitize external text: decode escaped unicode, strip HTML tags and
  // entities and Markdown links, collapse whitespace and bound the length.
  public func cleanExternalText(t : Text, limit : Nat) : Text {
    tidy(stripMarkdown(stripHtmlTags(decodeEntities(stripHtmlTags(decodeUnicodeEscapes(t))))), limit);
  };

  // A safe http(s) URL, or null: decoded, trimmed, bounded, with no spaces,
  // quotes, angle brackets or backslashes, a non-empty host, and the
  // provider's `utm_source=openai` marker removed.
  public func cleanUrl(raw : Text) : ?Text {
    let u = decodeEntities(decodeUnicodeEscapes(raw)).trim(#char ' ');
    if (not (u.startsWith(#text "https://") or u.startsWith(#text "http://"))) { return null };
    if (u.size() > 600) { return null };
    for (c in u.chars()) {
      if (c == ' ' or c == '\"' or c == '\'' or c == '<' or c == '>' or c == '\\' or c == '`' or c.toNat32() < 33) { return null };
    };
    if (urlHost(u) == "") { return null };
    let cleaned = u.replace(#text "?utm_source=openai&", "?").replace(#text "&utm_source=openai", "").replace(#text "?utm_source=openai", "");
    ?cleaned;
  };

  // The lowercase host of a URL without `www.`.
  public func urlHost(u : Text) : Text {
    let rest = if (u.startsWith(#text "https://")) { Text.fromIter(u.chars().drop(8)) } else if (u.startsWith(#text "http://")) {
      Text.fromIter(u.chars().drop(7));
    } else { return "" };
    let host = switch (rest.split(#predicate(func(c : Char) : Bool { c == '/' or c == '?' or c == '#' or c == ':' })).next()) {
      case (?h) { h.toLower() };
      case null { "" };
    };
    if (host.contains(#char '@')) { return "" };
    if (host.startsWith(#text "www.")) { Text.fromIter(host.chars().drop(4)) } else { host };
  };

  // A comparison key for matching a model-cited URL to a returned source.
  func urlKey(u : Text) : Text {
    let lowered = u.toLower();
    let noScheme = if (lowered.startsWith(#text "https://")) { Text.fromIter(lowered.chars().drop(8)) } else if (lowered.startsWith(#text "http://")) {
      Text.fromIter(lowered.chars().drop(7));
    } else { lowered };
    let noWww = if (noScheme.startsWith(#text "www.")) { Text.fromIter(noScheme.chars().drop(4)) } else { noScheme };
    let noFragment = switch (noWww.split(#char '#').next()) { case (?p) { p }; case null { noWww } };
    noFragment.trimEnd(#char '/');
  };

  func urlKeyNoQuery(u : Text) : Text {
    let k = urlKey(u);
    switch (k.split(#char '?').next()) { case (?p) { p.trimEnd(#char '/') }; case null { k } };
  };

  func researchKind(t : Text) : Intelligence.ResearchCardKind {
    switch (t.toLower().trim(#char ' ')) {
      case ("event") { #event };
      case ("person") { #person };
      case ("organization" or "organisation" or "company") { #organization };
      case ("news" or "article") { #news };
      case ("product") { #product };
      case ("location" or "place") { #location };
      case ("map") { #map };
      case ("chart") { #chart };
      case ("statistic" or "statistics" or "data") { #statistic };
      case ("opportunity") { #opportunity };
      case (_) { #website };
    };
  };

  // The 1-based index of the returned source a model-cited URL refers to.
  func sourceIndexFor(sources : [WebResearchSource], url : Text) : ?Nat {
    let key = urlKey(url);
    let bare = urlKeyNoQuery(url);
    var i = 0;
    for (s in sources.values()) {
      i += 1;
      if (urlKey(s.url) == key) { return ?i };
    };
    i := 0;
    for (s in sources.values()) {
      i += 1;
      if (urlKeyNoQuery(s.url) == bare) { return ?i };
    };
    null;
  };

  func sameSite(imageHost : Text, sourceHost : Text) : Bool {
    imageHost == sourceHost or imageHost.endsWith(#text ("." # sourceHost)) or sourceHost.endsWith(#text ("." # imageHost));
  };

  // The sourced research cards in a model's `###CARDS###` JSON array. A card
  // survives only when its title and summary are non-empty and at least one
  // of its cited URLs maps to a returned `url_citation` source; an image is
  // kept only when it is https and served from one of the card's cited
  // source sites. When no card survives but sources exist, one card carries
  // the cited answer and every source.
  public func researchCards(cardsJson : Text, sources : [WebResearchSource], answer : Text, topic : Text) : [Intelligence.ResearchCard] {
    var cards : [Intelligence.ResearchCard] = [];
    for (item in jsonArrayItems(cardsJson).values()) {
      if (cards.size() < 4) {
        let title = cleanExternalText(jsonField(item, "title"), 120);
        let summary = cleanExternalText(jsonField(item, "summary"), 600);
        var indexes : [Nat] = [];
        switch (jsonRaw(item, ["sources"])) {
          case (?raw) {
            for (s in jsonArrayItems(raw).values()) {
              switch (cleanUrl(jsonScalarText(s))) {
                case (?u) {
                  switch (sourceIndexFor(sources, u)) {
                    case (?n) { if (indexes.size() < 4 and indexes.find(func(x : Nat) : Bool { x == n }) == null) { indexes := indexes.concat([n]) } };
                    case null {};
                  };
                };
                case null {};
              };
            };
          };
          case null {};
        };
        if (title != "" and summary != "" and indexes.size() > 0) {
          let cited = indexes.map(func(n : Nat) : WebResearchSource { sources[n - 1] });
          var details : [Intelligence.ResearchCardDetail] = [];
          switch (jsonRaw(item, ["details"])) {
            case (?raw) {
              for (d in jsonArrayItems(raw).values()) {
                let detailLabel = cleanExternalText(jsonField(d, "label"), 40);
                let value = cleanExternalText(jsonField(d, "value"), 160);
                if (details.size() < 5 and detailLabel != "" and value != "") {
                  details := details.concat([{ detailLabel; value }]);
                };
              };
            };
            case null {};
          };
          var image : ?Intelligence.ResearchCardImage = null;
          switch (cleanUrl(jsonField(item, "image"))) {
            case (?imageUrl) {
              if (imageUrl.startsWith(#text "https://")) {
                let imageHost = urlHost(imageUrl);
                switch (cited.find(func(s : WebResearchSource) : Bool { sameSite(imageHost, urlHost(s.url)) })) {
                  case (?s) {
                    image := ?{ url = imageUrl; attribution = "Image from " # cleanExternalText(s.title, 80) # " (" # urlHost(s.url) # ")"; sourceUrl = s.url };
                  };
                  case null {};
                };
              };
            };
            case null {};
          };
          cards := cards.concat([{
            cardId = "card-" # (cards.size() + 1).toText();
            kind = researchKind(jsonField(item, "kind"));
            title;
            summary;
            details;
            image;
            citations = indexes.map(func(n : Nat) : Intelligence.ResearchCitation { { index = n; title = sources[n - 1].title; url = sources[n - 1].url } });
            links = cited.map(func(s : WebResearchSource) : Intelligence.ResearchCardLink { { linkLabel = "Open " # urlHost(s.url); url = s.url } });
            relevance = null;
          }]);
        };
      };
    };
    if (cards.size() == 0 and sources.size() > 0 and answer != "") {
      let shown = if (sources.size() > 6) { sources.sliceToArray(0, 6) } else { sources };
      var citations : [Intelligence.ResearchCitation] = [];
      for (s in shown.values()) {
        citations := citations.concat([{ index = citations.size() + 1; title = s.title; url = s.url }]);
      };
      cards := [{
        cardId = "card-1";
        kind = #website;
        title = cleanExternalText(topic, 120);
        summary = tidy(answer, 600);
        details = [];
        image = null;
        citations;
        links = shown.map(func(s : WebResearchSource) : Intelligence.ResearchCardLink { { linkLabel = "Open " # urlHost(s.url); url = s.url } });
        relevance = null;
      }];
    };
    cards;
  };

  // The text after the first `[` (the start of the cards JSON array), or "".
  func fromFirstBracket(t : Text) : Text {
    var started = false;
    var out = "";
    for (c in t.chars()) {
      if (not started and c == '[') { started := true };
      if (started) { out #= c.toText() };
    };
    out;
  };

  // The structured, sanitized failure for a web research response.
  public func webResearchFailure(httpStatus : Nat, body : Text) : Intelligence.RealtimeFailure {
    let errorCode = jsonText(body, ["error", "code"]);
    let code = if (errorCode.size() > 0) { errorCode } else { jsonText(body, ["error", "type"]) };
    let message = jsonText(body, ["error", "message"]);
    let summary = switch (failureClassSummary("web research provider", httpStatus, code, message)) {
      case (?s) { s };
      case null {
    if (code == "unsupported_country_region_territory") {
      "Web research is not available from this region (HTTP 403 unsupported_country_region_territory).";
    } else if (httpStatus == 0) {
      "Web research could not reach the provider.";
    } else if (httpStatus >= 200 and httpStatus < 300) {
      "Web research returned no answer.";
    } else if (httpStatus == 401 or httpStatus == 403) {
      "The provider refused web research (HTTP " # httpStatus.toText() # "); web search may not be enabled for this account or credential.";
    } else if (httpStatus == 404) {
      "The web research model or endpoint was not found (HTTP 404).";
    } else if (httpStatus == 429) {
      "The provider rate limit or quota was reached for web research (HTTP 429).";
    } else if (httpStatus >= 500) {
      "The provider had a server error during web research (HTTP " # httpStatus.toText() # ").";
    } else {
      "The provider rejected the web research request (HTTP " # httpStatus.toText() # ").";
    };
      };
    };
    {
      httpStatus;
      providerErrorCode = sanitizeDiagnostic(code);
      providerErrorMessage = sanitizeDiagnostic(message);
      summary;
    };
  };

  // The one-line diagnostic recorded for a failed web research call.
  public func webResearchFailureReason(failure : Intelligence.RealtimeFailure) : Text {
    let code = if (failure.providerErrorCode.size() == 0) { "" } else { " code=" # failure.providerErrorCode };
    let message = if (failure.providerErrorMessage.size() == 0) { "" } else { " message=" # failure.providerErrorMessage };
    sanitizeDiagnostic("Web research failed (HTTP " # failure.httpStatus.toText() # ")" # code # message # ": " # failure.summary);
  };

  // Run one web research request for `searchText` with the administrator key.
  public func webResearch(
    searchText : Text,
    key : Text,
    transform : OutCall.Transform,
  ) : async WebResearchResult {
    let instructions = "Search the public web and answer the question. First write a concise answer suitable for speaking aloud, in at most 120 words, citing the sources you used. " #
      "Then, on a new line, write exactly " # cardsMarker # " followed by a JSON array of 1 to 4 cards for the most relevant results. Each card is an object with: " #
      "\"kind\" (one of event, person, organization, website, news, product, location, map, chart, statistic, opportunity; choose whichever fits the content), " #
      "\"title\", \"summary\" (at most two sentences stating only what the sources say), " #
      "\"details\" (an array of {\"label\",\"value\"} with key facts such as date, place or publisher, only when a source states them), " #
      "\"sources\" (the exact URLs of the web pages you cited for this card) and " #
      "\"image\" (the https URL of an image published on one of those source pages, or null). " #
      "Never invent facts, URLs or images; omit anything a source does not state. If the web has no reliable answer, say so and write an empty array.";
    let body = "{\"model\":\"" # webResearchModel #
      "\",\"tools\":[{\"type\":\"web_search\"}],\"store\":false,\"max_output_tokens\":1400," #
      "\"instructions\":\"" # jsonEscape(instructions) # "\"," #
      "\"input\":\"" # jsonEscape(searchText) # "\"}";
    let maybeResponse = try {
      ?(await OutCall.httpRequest({
        url = openAIResponsesUrl;
        method = #post;
        headers = [
          { name = "Content-Type"; value = "application/json" },
          { name = "Authorization"; value = "Bearer " # key },
        ];
        body = ?body.encodeUtf8();
        maxResponseBytes = webResearchMaxResponseBytes;
        transform;
      }));
    } catch (_) { null };
    let ?response = maybeResponse else { return #unavailable(webResearchFailure(0, "")) };
    let text = response.body.decodeUtf8() ?? "";
    if (response.status < 200 or response.status >= 300) {
      return #unavailable(webResearchFailure(response.status, text));
    };
    var answer = "";
    var sources : [WebResearchSource] = [];
    switch (jsonRaw(text, ["output"])) {
      case (?output) {
        for (item in jsonArrayItems(output).values()) {
          if (jsonField(item, "type") == "message") {
            switch (jsonRaw(item, ["content"])) {
              case (?content) {
                for (part in jsonArrayItems(content).values()) {
                  if (jsonField(part, "type") == "output_text") {
                    answer #= jsonField(part, "text");
                    switch (jsonRaw(part, ["annotations"])) {
                      case (?annotations) {
                        for (a in jsonArrayItems(annotations).values()) {
                          let url = switch (cleanUrl(jsonField(a, "url"))) { case (?u) { u }; case null { "" } };
                          if (jsonField(a, "type") == "url_citation" and url != "" and sources.size() < 8 and not sources.any(func(s : WebResearchSource) : Bool { s.url == url })) {
                            let title = cleanExternalText(jsonField(a, "title"), 160);
                            sources := sources.concat([{ title = if (title == "") { urlHost(url) } else { title }; url }]);
                          };
                        };
                      };
                      case null {};
                    };
                  };
                };
              };
              case null {};
            };
          };
        };
      };
      case null {};
    };
    if (answer.trim(#char ' ').size() == 0) {
      return #unavailable(webResearchFailure(response.status, text));
    };
    // Split the spoken answer from the cards JSON.
    let parts = answer.split(#text cardsMarker).toArray();
    let spoken = cleanExternalText(if (parts.size() > 0) { parts[0] } else { answer }, 1_200);
    let cardsJson = if (parts.size() > 1) { fromFirstBracket(parts[1]) } else { "" };
    if (sources.size() == 0) {
      return #unavailable({
        httpStatus = response.status;
        providerErrorCode = "";
        providerErrorMessage = "";
        summary = "Web research found no sourced results for this question.";
      });
    };
    #answered({
      answer = spoken;
      sources;
      cards = researchCards(cardsJson, sources, spoken, searchText);
      model = jsonText(text, ["model"]);
      promptTokens = Int.abs(jsonInt(text, ["usage", "input_tokens"]));
      completionTokens = Int.abs(jsonInt(text, ["usage", "output_tokens"]));
    });
  };

  // The line that separates the spoken answer from the cards JSON.
  let cardsMarker : Text = "###CARDS###";

  // Kin's personal relevance note for research cards: one plain Responses
  // call (no tools) through the same administrator OpenAI key. Null on any
  // failure; the cards are then shown without relevance.
  public func kinRelevance(
    instructions : Text,
    input : Text,
    key : Text,
    transform : OutCall.Transform,
  ) : async ?{ text : Text; model : Text; promptTokens : Nat; completionTokens : Nat } {
    let body = "{\"model\":\"" # webResearchModel #
      "\",\"store\":false,\"max_output_tokens\":500," #
      "\"instructions\":\"" # jsonEscape(instructions) # "\"," #
      "\"input\":\"" # jsonEscape(input) # "\"}";
    let maybeResponse = try {
      ?(await OutCall.httpRequest({
        url = openAIResponsesUrl;
        method = #post;
        headers = [
          { name = "Content-Type"; value = "application/json" },
          { name = "Authorization"; value = "Bearer " # key },
        ];
        body = ?body.encodeUtf8();
        maxResponseBytes = webResearchMaxResponseBytes;
        transform;
      }));
    } catch (_) { null };
    let ?response = maybeResponse else { return null };
    if (response.status < 200 or response.status >= 300) { return null };
    let text = response.body.decodeUtf8() ?? "";
    var out = "";
    switch (jsonRaw(text, ["output"])) {
      case (?output) {
        for (item in jsonArrayItems(output).values()) {
          if (jsonField(item, "type") == "message") {
            switch (jsonRaw(item, ["content"])) {
              case (?content) {
                for (part in jsonArrayItems(content).values()) {
                  if (jsonField(part, "type") == "output_text") { out #= jsonField(part, "text") };
                };
              };
              case null {};
            };
          };
        };
      };
      case null {};
    };
    if (out.trim(#char ' ').size() == 0) { return null };
    ?{
      text = out;
      model = jsonText(text, ["model"]);
      promptTokens = Int.abs(jsonInt(text, ["usage", "input_tokens"]));
      completionTokens = Int.abs(jsonInt(text, ["usage", "output_tokens"]));
    };
  };

  // The per-person voice session limit derived from the per-person request
  // limit: one voice session costs the same allowance as one request.
  public func voiceSessionLimit(settings : Engine.InferenceQuotaSettings) : Nat {
    settings.perPersonRequestLimit;
  };

  // The per-person voice minute limit derived from the per-person token
  // budget: one minute of speech is budgeted as one thousand tokens.
  public func voiceMinuteLimit(settings : Engine.InferenceQuotaSettings) : Nat {
    settings.perPersonTokenBudget / 1000;
  };

  // The remaining voice sessions, minutes and spending allowance for a
  // caller. Never negative.
  public func voiceAllowance(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    settings : Engine.InferenceQuotaSettings,
    voiceMetering : Map.Map<Principal, Intelligence.VoiceMeteringState>,
    owner : Principal,
  ) : { sessions : Nat; minutes : Nat; spendMicros : Nat } {
    let used = switch (voiceMetering.get(owner)) {
      case (?s) { { sessions = s.voiceSessions; minutes = s.voiceMinutes } };
      case null { { sessions = 0; minutes = 0 } };
    };
    let spent = globalSpentMicros(inferenceUsage);
    {
      sessions = remaining(voiceSessionLimit(settings), used.sessions);
      minutes = remaining(voiceMinuteLimit(settings), used.minutes);
      spendMicros = remaining(settings.globalSpendingCapMicros, spent);
    };
  };

  // Whether a caller may start one more realtime voice session, given the
  // emergency shutdown, the provider activation and the remaining allowance.
  // Returns the refusal reason, or null when the session is allowed.
  public func voiceRefusal(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    settings : Engine.InferenceQuotaSettings,
    voiceMetering : Map.Map<Principal, Intelligence.VoiceMeteringState>,
    owner : Principal,
    emergencyShutdown : Bool,
    providerActive : Bool,
  ) : ?Intelligence.RealtimeVoiceRefusal {
    if (emergencyShutdown) {
      return ?#emergencyShutdown;
    };
    if (not providerActive) {
      return ?#providerNotConfigured;
    };
    let allowance = voiceAllowance(inferenceUsage, settings, voiceMetering, owner);
    if (allowance.sessions == 0 or allowance.minutes == 0 or allowance.spendMicros == 0) {
      return ?#allowanceExhausted;
    };
    null;
  };

  // The refusal message for a refusal reason.
  func refusalMessage(reason : Intelligence.RealtimeVoiceRefusal) : Text {
    switch (reason) {
      case (#emergencyShutdown) { "Voice is unavailable: the administrator emergency shutdown is active." };
      case (#providerNotConfigured) { "Voice is unavailable: the realtime provider is not configured or not active." };
      case (#allowanceExhausted) { "Voice is unavailable: your session, minute or spending allowance is exhausted." };
      case (#externalAiConsentRequired) { "Voice is unavailable: acknowledge the external AI processing disclosure in Settings first." };
    };
  };

  // Mint one realtime voice session for the caller by creating a real
  // full-duplex session server-side from the administrator-configured
  // provider credential. The provider key is sent only to the provider; the
  // browser receives only the short-lived ephemeral client secret, its
  // expiry, the model and voice, and the provider session id. The session is
  // recorded against the existing voice metering. Returns `#refused` with the
  // exact reason when the provider call fails, so the caller never receives a
  // fabricated credential.
  public func mintVoiceSession(
    inferenceUsage : Map.Map<Engine.InferenceUsageId, Engine.InferenceUsageRecord>,
    settings : Engine.InferenceQuotaSettings,
    voiceMetering : Map.Map<Principal, Intelligence.VoiceMeteringState>,
    voiceSessions : Map.Map<Text, Intelligence.VoiceSessionRecord>,
    owner : Principal,
    provider : Intelligence.ProviderId,
    model : Text,
    voice : Text,
    secret : ?Text,
    transform : OutCall.Transform,
  ) : async Intelligence.RealtimeVoiceResult {
    // The administrator key is required; without it no session can be minted.
    let ?key = secret else {
      return #refused({ reason = #providerNotConfigured; message = refusalMessage(#providerNotConfigured) });
    };
    if (key.size() == 0) {
      return #refused({ reason = #providerNotConfigured; message = refusalMessage(#providerNotConfigured) });
    };

    let headers : [OutCall.Header] = [
      { name = "Content-Type"; value = "application/json" },
      { name = "Authorization"; value = "Bearer " # key },
    ];
    let config = realtimeSessionConfig("", voice, []);
    let maybeResponse = try {
      ?(await OutCall.httpRequest({
        url = openAIRealtimeSessionsUrl;
        method = #post;
        headers;
        body = ?(realtimeRequestBody(model, config).encodeUtf8());
        maxResponseBytes = realtimeMaxResponseBytes;
        transform;
      }));
    } catch (_) {
      null;
    };

    let ?response = maybeResponse else {
      return #refused({ reason = #providerNotConfigured; message = "Voice is unavailable: the realtime provider could not be reached." });
    };
    if (response.status < 200 or response.status >= 300) {
      let failure = realtimeFailure(response.status, response.body.decodeUtf8() ?? "");
      return #refused({ reason = #providerNotConfigured; message = realtimeFailureReason("session mint", failure) });
    };
    let ?body = response.body.decodeUtf8() else {
      return #refused({ reason = #providerNotConfigured; message = "Voice is unavailable: the realtime provider returned an unreadable response." });
    };

    let parsed = readClientSecretResponse(body);
    let ephemeralToken = parsed.clientSecret;
    if (ephemeralToken.size() == 0) {
      return #refused({ reason = #providerNotConfigured; message = "Voice is unavailable: the realtime session response was missing the client secret (top-level value)." });
    };
    let sessionId = parsed.sessionId;
    let expiresAt = parsed.expiresAt;

    // Record the session as active and advance the caller's voice metering.
    let now = Time.now();
    let record : Intelligence.VoiceSessionRecord = {
      sessionId;
      owner;
      model;
      voice;
      state = #active;
      terminationReason = null;
      startedAt = now;
      endedAt = null;
    };
    voiceSessions.add(sessionId, record);
    let metering = switch (voiceMetering.get(owner)) {
      case (?s) { s };
      case null {
        let s : Intelligence.VoiceMeteringState = { var voiceSessions = 0; var voiceMinutes = 0 };
        voiceMetering.add(owner, s);
        s;
      };
    };
    metering.voiceSessions := metering.voiceSessions + 1;

    let allowance = voiceAllowance(inferenceUsage, settings, voiceMetering, owner);
    #granted({
      ephemeralToken;
      expiresAt;
      model;
      voice;
      sessionId;
      provider;
      remainingSessions = allowance.sessions;
      remainingMinutes = allowance.minutes;
      remainingSpendMicros = allowance.spendMicros;
    });
  };

  // Record that the caller's tracked session ended normally. Returns the
  // result so the caller knows whether the session was found and owned.
  public func reportVoiceSessionEnded(
    voiceSessions : Map.Map<Text, Intelligence.VoiceSessionRecord>,
    owner : Principal,
    sessionId : Text,
  ) : Intelligence.VoiceSessionReportResult {
    switch (voiceSessions.get(sessionId)) {
      case (null) { #notFound({ message = "That voice session is not tracked." }) };
      case (?record) {
        if (not Principal.equal(record.owner, owner)) {
          return #permissionDenied({ message = "That voice session belongs to another person." });
        };
        switch (record.state) {
          case (#ended) { #success({ message = "The voice session was already ended." }) };
          case (#terminated) { #success({ message = "The voice session was already terminated." }) };
          case (#active) {
            voiceSessions.add(sessionId, {
              sessionId = record.sessionId;
              owner = record.owner;
              model = record.model;
              voice = record.voice;
              state = #ended;
              terminationReason = record.terminationReason;
              startedAt = record.startedAt;
              endedAt = ?Time.now();
            });
            #success({ message = "The voice session ended." });
          };
        };
      };
    };
  };

  // The backend's instruction to the browser about one tracked session: the
  // current state and, when the session must stop, the reason. Returns null
  // when the session is unknown or not owned by the caller.
  public func voiceSessionStatus(
    voiceSessions : Map.Map<Text, Intelligence.VoiceSessionRecord>,
    owner : Principal,
    sessionId : Text,
  ) : ?Intelligence.VoiceSessionStatus {
    switch (voiceSessions.get(sessionId)) {
      case (null) { null };
      case (?record) {
        if (not Principal.equal(record.owner, owner)) {
          return null;
        };
        ?{
          sessionId = record.sessionId;
          state = record.state;
          terminationReason = record.terminationReason;
          mustTerminate = record.state == #terminated;
        };
      };
    };
  };

  // The most recent tracked session for a caller, or null when none exists.
  public func lastVoiceSession(
    voiceSessions : Map.Map<Text, Intelligence.VoiceSessionRecord>,
    owner : Principal,
  ) : ?Intelligence.VoiceSessionRecord {
    var latest : ?Intelligence.VoiceSessionRecord = null;
    for (record in voiceSessions.values()) {
      if (Principal.equal(record.owner, owner)) {
        switch (latest) {
          case (null) { latest := ?record };
          case (?current) {
            if (record.startedAt >= current.startedAt) {
              latest := ?record;
            };
          };
        };
      };
    };
    latest;
  };

  // Mark every active session for a caller as terminated with the given
  // reason, so the browser stops streaming audio. Returns the number of
  // sessions terminated.
  public func terminateActiveSessions(
    voiceSessions : Map.Map<Text, Intelligence.VoiceSessionRecord>,
    owner : Principal,
    reason : Intelligence.VoiceTerminationReason,
  ) : Nat {
    var terminated = 0;
    let snapshot = voiceSessions.values().toArray();
    for (record in snapshot.values()) {
      if (Principal.equal(record.owner, owner) and record.state == #active) {
        voiceSessions.add(record.sessionId, {
          sessionId = record.sessionId;
          owner = record.owner;
          model = record.model;
          voice = record.voice;
          state = #terminated;
          terminationReason = ?reason;
          startedAt = record.startedAt;
          endedAt = ?Time.now();
        });
        terminated += 1;
      };
    };
    terminated;
  };

  // ---------------------------------------------------------------------
  // OpenAI Images API outcalls
  //
  // POST /v1/images/generations and GET /v1/models/{model} with the
  // administrator-stored OpenAI key over the non-replicated outcall path.
  // The key is sent only in the Authorization header and never returned.
  // Null when the provider could not be reached or the response exceeded
  // the byte ceiling.
  // ---------------------------------------------------------------------

  public type ImageHttpReply = { status : Nat; body : Text };

  public func openAIImageRequest(
    url : Text,
    body : ?Text,
    key : Text,
    maxResponseBytes : Nat64,
    transform : OutCall.Transform,
  ) : async ?ImageHttpReply {
    let headers : [OutCall.Header] = [
      { name = "Content-Type"; value = "application/json" },
      { name = "Authorization"; value = "Bearer " # key },
    ];
    let maybeResponse = try {
      ?(await OutCall.httpRequest({
        url;
        method = switch (body) { case (?_) { #post }; case null { #get } };
        headers;
        body = switch (body) { case (?b) { ?b.encodeUtf8() }; case null { null } };
        maxResponseBytes;
        transform;
      }));
    } catch (_) {
      null;
    };
    let ?response = maybeResponse else { return null };
    ?{ status = response.status; body = response.body.decodeUtf8() ?? "" };
  };

  // Estimated per-image charge in micro-units so spending limits account
  // for each generated image (high widescreen vs medium square).
  public func imageCostMicros(quality : Intelligence.ImageQuality) : Nat {
    switch (quality) {
      case (#high) { 250_000 };
      case (#medium) { 63_000 };
      case (#low) { 16_000 };
    };
  };
};
