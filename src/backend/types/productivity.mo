import Map "mo:core/Map";
import List "mo:core/List";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Iter "mo:core/Iter";
import Int "mo:core/Int";
import EmailClient "mo:caffeineai-email/emailClient";

module {
  // Signed nanoseconds since the Unix epoch, as returned by Time.now().
  public type Timestamp = Int;

  public type NoteId = Nat;
  public type PersonalTaskId = Nat;
  public type ScheduledItemId = Nat;
  public type ObjectiveId = Nat;
  public type CheckInId = Nat;
  public type ActivityId = Nat;

  // ---------------------------------------------------------------------
  // Notes and tasks — private per owner.
  // ---------------------------------------------------------------------

  public type Note = {
    id : NoteId;
    owner : Principal;
    title : Text;
    body : Text;
    clientRequestId : Text;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  public type NoteInput = {
    title : Text;
    body : Text;
  };

  public type NoteUpdate = {
    title : ?Text;
    body : ?Text;
  };

  public type PersonalTask = {
    id : PersonalTaskId;
    owner : Principal;
    title : Text;
    notes : Text;
    dueAt : ?Timestamp;
    done : Bool;
    completedAt : ?Timestamp;
    clientRequestId : Text;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  public type PersonalTaskInput = {
    title : Text;
    notes : Text;
    dueAt : ?Timestamp;
  };

  // Partial update: null keeps the value; clearDueAt removes the due time.
  public type PersonalTaskUpdate = {
    title : ?Text;
    notes : ?Text;
    dueAt : ?Timestamp;
    clearDueAt : Bool;
  };

  // ---------------------------------------------------------------------
  // Scheduled items — reminders, alarms and appointments with a fire time.
  // ---------------------------------------------------------------------

  public type ScheduledKind = {
    #reminder;
    #alarm;
    #appointment;
  };

  public type DeliveryStatus = {
    #scheduled;
    #deliveredInApp;
    #emailed;
    #snoozed;
    #dismissed;
    #cancelled;
    #heldForQuietHours;
    #failed : Text;
  };

  public type ScheduledItem = {
    id : ScheduledItemId;
    owner : Principal;
    kind : ScheduledKind;
    title : Text;
    details : Text;
    fireAt : Timestamp; // the next occurrence the scheduler fires
    endAt : ?Timestamp; // appointments only
    emailOptIn : Bool;
    status : DeliveryStatus;
    firedAt : ?Timestamp; // set once when the current occurrence fires
    deliveredAt : ?Timestamp;
    snoozeCount : Nat;
    clientRequestId : Text;
    createdAt : Timestamp;
    updatedAt : Timestamp;
    // The IANA time zone used when the item was scheduled, e.g.
    // "America/Vancouver"; "UTC" for items created before time zones.
    timeZone : Text;
  };

  public type ScheduledItemInput = {
    kind : ScheduledKind;
    title : Text;
    details : Text;
    fireAt : Timestamp;
    endAt : ?Timestamp;
    emailOptIn : Bool;
    // Null uses the caller's saved time zone, else "UTC".
    timeZone : ?Text;
  };

  // A person's IANA time zone. `manualOverride` is true when the person chose
  // the zone explicitly; a device-detected zone never replaces a manual one.
  public type TimeZoneSetting = {
    ianaName : Text;
    manualOverride : Bool;
    updatedAt : Timestamp;
  };

  // Where a saved time zone came from.
  public type TimeZoneSource = {
    #deviceDetected;
    #manual;
  };

  // The outcome of saving a time zone: the setting now in effect and whether
  // the requested zone was applied (false when a device-detected zone was
  // ignored because a manual override exists).
  public type TimeZoneUpdate = {
    setting : TimeZoneSetting;
    applied : Bool;
  };

  // One concrete interpretation of a natural time expression.
  public type ResolvedTime = {
    // The resolved instant, UTC nanoseconds since the epoch.
    utcNanos : Timestamp;
    // The IANA zone used to interpret the expression.
    timeZone : Text;
    // Local display text in that zone, e.g. "Fri 2026-12-04 09:00 America/Vancouver".
    localDisplay : Text;
    // Plain-language description of the interpretation.
    interpretation : Text;
  };

  // The deterministic resolution of a natural time expression.
  public type RelativeTimeResolution = {
    #resolved : ResolvedTime;
    // More than one plausible reading: the candidates must be confirmed.
    #ambiguous : { expression : Text; candidates : [ResolvedTime]; prompt : Text };
    // The expression could not be read as a time.
    #unrecognized : { expression : Text; message : Text };
  };

  public type ScheduledItemUpdate = {
    title : ?Text;
    details : ?Text;
    endAt : ?Timestamp;
    emailOptIn : ?Bool;
  };

  // ---------------------------------------------------------------------
  // Recurring objectives with check-ins.
  // ---------------------------------------------------------------------

  public type Cadence = {
    #daily;
    #weekly;
    #monthly;
  };

  public type ObjectiveState = {
    #active;
    #cancelled;
  };

  public type RecurringObjective = {
    id : ObjectiveId;
    owner : Principal;
    title : Text;
    details : Text;
    cadence : Cadence;
    state : ObjectiveState;
    nextCheckInAt : Timestamp; // the next occurrence the scheduler fires
    lastFiredAt : ?Timestamp;
    checkInPending : Bool; // fired and not yet checked in or acknowledged
    emailOptIn : Bool;
    status : DeliveryStatus;
    deliveredAt : ?Timestamp;
    clientRequestId : Text;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  public type RecurringObjectiveInput = {
    title : Text;
    details : Text;
    cadence : Cadence;
    firstCheckInAt : Timestamp;
    emailOptIn : Bool;
  };

  public type RecurringObjectiveUpdate = {
    title : ?Text;
    details : ?Text;
    cadence : ?Cadence;
    nextCheckInAt : ?Timestamp;
    emailOptIn : ?Bool;
  };

  public type ObjectiveCheckIn = {
    id : CheckInId;
    objectiveId : ObjectiveId;
    owner : Principal;
    note : Text;
    progress : ?Nat; // optional percentage 0..100
    clientRequestId : Text;
    at : Timestamp;
  };

  public type CheckInInput = {
    note : Text;
    progress : ?Nat;
  };

  // ---------------------------------------------------------------------
  // Quiet hours, due notices, activity and idempotency.
  // ---------------------------------------------------------------------

  // Minutes after local midnight (0..1439); timezoneOffsetMinutes is local
  // time minus UTC. A window with startMinute > endMinute crosses midnight.
  public type QuietHours = {
    enabled : Bool;
    startMinute : Nat;
    endMinute : Nat;
    timezoneOffsetMinutes : Int;
    updatedAt : ?Timestamp;
  };

  public type QuietHoursInput = {
    enabled : Bool;
    startMinute : Nat;
    endMinute : Nat;
    timezoneOffsetMinutes : Int;
  };

  public type DueNotice = {
    #scheduledItem : ScheduledItem;
    #objectiveCheckIn : RecurringObjective;
  };

  public type DueNoticeRef = {
    #scheduledItem : ScheduledItemId;
    #objectiveCheckIn : ObjectiveId;
  };

  public type ActivityAction = {
    #created;
    #fired;
    #delivered;
    #emailed;
    #snoozed;
    #dismissed;
    #rescheduled;
    #cancelled;
    #edited;
    #completed;
    #deleted;
    #checkedIn;
  };

  public type ActivitySubject = {
    #note : NoteId;
    #task : PersonalTaskId;
    #scheduledItem : ScheduledItemId;
    #objective : ObjectiveId;
    #quietHours;
  };

  public type ActivityEntry = {
    id : ActivityId;
    owner : Principal;
    action : ActivityAction;
    subject : ActivitySubject;
    detail : Text;
    at : Timestamp;
  };

  // What a client request id already created, for duplicate prevention.
  public type ProductivityRef = {
    #note : NoteId;
    #task : PersonalTaskId;
    #scheduledItem : ScheduledItemId;
    #objective : ObjectiveId;
    #checkIn : CheckInId;
  };

  public type ProductivityCounters = {
    var nextNoteId : Nat;
    var nextPersonalTaskId : Nat;
    var nextScheduledItemId : Nat;
    var nextObjectiveId : Nat;
    var nextCheckInId : Nat;
    var nextActivityId : Nat;
  };

  public type ProductivityError = {
    #anonymous;
    #notFound;
    #invalidInput : Text;
    #notAllowed : Text;
  };

  public type Result<T> = {
    #ok : T;
    #err : ProductivityError;
  };

  // ---------------------------------------------------------------------
  // Backend scheduler — driven by a recurring canister timer armed in the
  // actor body of main.mo, so it re-arms after every upgrade. Due times live
  // in stable state; each occurrence is marked fired before any await so it
  // fires exactly once. Email goes only to the owner's signed verified
  // address, only when the item opted in, and is held during quiet hours.
  // ---------------------------------------------------------------------

  public type SchedulerState = {
    scheduledItems : Map.Map<ScheduledItemId, ScheduledItem>;
    recurringObjectives : Map.Map<ObjectiveId, RecurringObjective>;
    quietHours : Map.Map<Principal, QuietHours>;
    activity : Map.Map<ActivityId, ActivityEntry>;
    verifiedEmails : Map.Map<Principal, Text>;
    counters : ProductivityCounters;
  };

  let minuteNanos : Int = 60_000_000_000;
  let dayNanos : Int = 86_400_000_000_000;

  // Appends one activity entry for the owner.
  public func logActivity(
    activity : Map.Map<ActivityId, ActivityEntry>,
    counters : ProductivityCounters,
    owner : Principal,
    action : ActivityAction,
    subject : ActivitySubject,
    detail : Text,
    at : Timestamp,
  ) {
    let id = counters.nextActivityId;
    counters.nextActivityId += 1;
    activity.add(id, { id; owner; action; subject; detail; at });
  };

  public func minutesToNanos(minutes : Nat) : Int {
    minutes * minuteNanos;
  };

  // Approximate cadence lengths for display only; scheduling advances by
  // calendar day, week and month through advanceCadence.
  public func cadenceNanos(cadence : Cadence) : Int {
    switch (cadence) {
      case (#daily) { dayNanos };
      case (#weekly) { 7 * dayNanos };
      case (#monthly) { 30 * dayNanos };
    };
  };

  // ---------------------------------------------------------------------
  // IANA time zones — a small built-in table of common zones with their
  // standard offset (minutes east of UTC) and daylight-saving rule.
  // America/Vancouver follows BC's year-round Pacific time (UTC-7).
  // ---------------------------------------------------------------------

  type DstRule = {
    #none;
    #us; // 2nd Sunday March 02:00 local -> 1st Sunday November 02:00 local
    #eu; // last Sunday March 01:00 UTC -> last Sunday October 01:00 UTC
    #au; // 1st Sunday October 02:00 standard -> 1st Sunday April 03:00 daylight
    #nz; // last Sunday September 02:00 standard -> 1st Sunday April 03:00 daylight
  };

  func zoneTable() : [(Text, Int, DstRule)] {
    [
      ("UTC", 0, #none),
      ("America/Vancouver", -420, #none),
      ("America/Whitehorse", -420, #none),
      ("America/Dawson_Creek", -420, #none),
      ("America/Yellowknife", -420, #us),
      ("America/Los_Angeles", -480, #us),
      ("America/Anchorage", -540, #us),
      ("Pacific/Honolulu", -600, #none),
      ("America/Edmonton", -420, #us),
      ("America/Denver", -420, #us),
      ("America/Phoenix", -420, #none),
      ("America/Regina", -360, #none),
      ("America/Winnipeg", -360, #us),
      ("America/Chicago", -360, #us),
      ("America/Mexico_City", -360, #none),
      ("America/Toronto", -300, #us),
      ("America/New_York", -300, #us),
      ("America/Iqaluit", -300, #us),
      ("America/Bogota", -300, #none),
      ("America/Lima", -300, #none),
      ("America/Halifax", -240, #us),
      ("America/Moncton", -240, #us),
      ("America/St_Johns", -210, #us),
      ("America/Sao_Paulo", -180, #none),
      ("America/Argentina/Buenos_Aires", -180, #none),
      ("Europe/London", 0, #eu),
      ("Europe/Dublin", 0, #eu),
      ("Europe/Lisbon", 0, #eu),
      ("Europe/Paris", 60, #eu),
      ("Europe/Berlin", 60, #eu),
      ("Europe/Madrid", 60, #eu),
      ("Europe/Rome", 60, #eu),
      ("Europe/Amsterdam", 60, #eu),
      ("Europe/Stockholm", 60, #eu),
      ("Europe/Athens", 120, #eu),
      ("Europe/Helsinki", 120, #eu),
      ("Europe/Istanbul", 180, #none),
      ("Europe/Moscow", 180, #none),
      ("Africa/Lagos", 60, #none),
      ("Africa/Johannesburg", 120, #none),
      ("Africa/Nairobi", 180, #none),
      ("Asia/Dubai", 240, #none),
      ("Asia/Karachi", 300, #none),
      ("Asia/Kolkata", 330, #none),
      ("Asia/Dhaka", 360, #none),
      ("Asia/Bangkok", 420, #none),
      ("Asia/Jakarta", 420, #none),
      ("Asia/Manila", 480, #none),
      ("Asia/Shanghai", 480, #none),
      ("Asia/Hong_Kong", 480, #none),
      ("Asia/Singapore", 480, #none),
      ("Asia/Tokyo", 540, #none),
      ("Asia/Seoul", 540, #none),
      ("Australia/Perth", 480, #none),
      ("Australia/Brisbane", 600, #none),
      ("Australia/Sydney", 600, #au),
      ("Australia/Melbourne", 600, #au),
      ("Pacific/Auckland", 720, #nz),
    ];
  };

  // Every supported IANA zone name, in table order.
  public func supportedTimeZones() : [Text] {
    zoneTable().map(func z = z.0);
  };

  let weekdayNames : [Text] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  func pad2(n : Int) : Text {
    if (n < 10) "0" # n.toText() else n.toText();
  };

  func offsetText(minutes : Int) : Text {
    let sign = if (minutes < 0) "-" else "+";
    let a = Int.abs(minutes);
    "UTC" # sign # pad2(a / 60) # ":" # pad2(a % 60);
  };

  func clock12(minuteOfDay : Int) : Text {
    let h = (minuteOfDay / 60) % 24;
    let h12 = if (h % 12 == 0) 12 else h % 12;
    h12.toText() # ":" # pad2(minuteOfDay % 60) # (if (h < 12) " am" else " pm");
  };

  // Local date, weekday, time and zone for a UTC instant, e.g.
  // "Friday 2026-12-04 09:00 (9:00 am) America/Vancouver (UTC-07:00)".
  // Unsupported zones are shown in UTC.
  public func localDateTimeText(zone : Text, at : Timestamp) : Text {
    let z = canonicalTimeZone(zone) ?? "UTC";
    let local = utcToLocal(z, at);
    let day = floorDiv(local, dayNanos);
    let minuteOfDay = floorDiv(local - day * dayNanos, minuteNanos);
    let (y, m, d) = civilFromDays(day);
    weekdayNames[Int.abs(weekday(day))] # " " # y.toText() # "-" # pad2(m) # "-" # pad2(d) # " " #
    pad2(minuteOfDay / 60) # ":" # pad2(minuteOfDay % 60) # " (" # clock12(minuteOfDay) # ") " #
    z # " (" # offsetText(zoneOffsetMinutes(z, at)) # ")";
  };

  func resolvedTime(zone : Text, utc : Timestamp, interpretation : Text) : ResolvedTime {
    { utcNanos = utc; timeZone = zone; localDisplay = localDateTimeText(zone, utc); interpretation };
  };

  type TimeHint = { #none; #am; #pm };
  type WeekdayModifier = { #bare; #this; #next };
  type ClockSpec = { hour : Nat; minute : Nat; hint : TimeHint; twentyFour : Bool };
  type UnitKind = { #minutes : Nat; #days : Nat };

  func numberWord(t : Text) : ?Nat {
    switch (t) {
      case ("a" or "an" or "one") { ?1 };
      case ("two") { ?2 };
      case ("three") { ?3 };
      case ("four") { ?4 };
      case ("five") { ?5 };
      case ("six") { ?6 };
      case ("seven") { ?7 };
      case ("eight") { ?8 };
      case ("nine") { ?9 };
      case ("ten") { ?10 };
      case ("eleven") { ?11 };
      case ("twelve") { ?12 };
      case ("fifteen") { ?15 };
      case ("twenty") { ?20 };
      case ("thirty") { ?30 };
      case ("forty") { ?40 };
      case ("fifty") { ?50 };
      case _ { t.toNat() };
    };
  };

  func unitKind(t : Text) : ?UnitKind {
    switch (t) {
      case ("minute" or "minutes" or "min" or "mins") { ?#minutes(1) };
      case ("hour" or "hours" or "hr" or "hrs") { ?#minutes(60) };
      case ("day" or "days") { ?#days(1) };
      case ("week" or "weeks") { ?#days(7) };
      case _ { null };
    };
  };

  func weekdayIndex(t : Text) : ?Int {
    switch (t) {
      case ("sun" or "sunday") { ?0 };
      case ("mon" or "monday") { ?1 };
      case ("tue" or "tues" or "tuesday") { ?2 };
      case ("wed" or "wednesday") { ?3 };
      case ("thu" or "thur" or "thurs" or "thursday") { ?4 };
      case ("fri" or "friday") { ?5 };
      case ("sat" or "saturday") { ?6 };
      case _ { null };
    };
  };

  func ordinalDay(t : Text) : ?Nat {
    for (suffix in ["st", "nd", "rd", "th"].values()) {
      switch (t.stripEnd(#text suffix)) {
        case (?rest) {
          switch (rest.toNat()) {
            case (?d) { if (d >= 1 and d <= 31) return ?d };
            case null {};
          };
        };
        case null {};
      };
    };
    null;
  };

  // "9", "9am", "9:30pm", "21:00", "09:00". Hours 0, 13..23 or a leading zero
  // are read as 24-hour time.
  func parseClock(token : Text) : ?ClockSpec {
    var t = token;
    var hint : TimeHint = #none;
    switch (t.stripEnd(#text "am")) {
      case (?rest) { t := rest; hint := #am };
      case null {
        switch (t.stripEnd(#text "pm")) {
          case (?rest) { t := rest; hint := #pm };
          case null {};
        };
      };
    };
    if (t == "") return null;
    let parts = t.split(#char ':').toArray();
    if (parts.size() == 0 or parts.size() > 2) return null;
    let ?hour = parts[0].toNat() else return null;
    var minute = 0;
    if (parts.size() == 2) {
      if (parts[1].size() != 2) return null;
      let ?mm = parts[1].toNat() else return null;
      minute := mm;
    };
    if (minute > 59 or hour > 23) return null;
    if (hint != #none and (hour == 0 or hour > 12)) return null;
    let twentyFour = hint == #none and (hour == 0 or hour > 12 or (parts[0].size() == 2 and parts[0].startsWith(#char '0')));
    ?{ hour; minute; hint; twentyFour };
  };

  func clockMinutes(c : ClockSpec, context : TimeHint) : [Int] {
    if (c.twentyFour) return [c.hour * 60 + c.minute];
    let base = (c.hour % 12) * 60 + c.minute;
    switch (if (c.hint != #none) c.hint else context) {
      case (#am) { [base] };
      case (#pm) { [base + 720] };
      case (#none) { [base, base + 720] };
    };
  };

  // Resolve a natural time expression ("tomorrow at 9am", "next Friday",
  // "in 2 hours") deterministically in `zone` relative to `now`.
  public func resolveRelativeTime(expression : Text, zone : Text, now : Timestamp) : RelativeTimeResolution {
    let z = canonicalTimeZone(zone) ?? "UTC";
    let notUnderstood : RelativeTimeResolution = #unrecognized({
      expression;
      message = "I could not read \"" # expression # "\" as a time. Try phrases like tomorrow at 9am, next Friday, on the 15th or in 2 hours.";
    });
    let cleaned = expression.toLower().replace(#text "a.m.", "am").replace(#text "p.m.", "pm").replace(#char ',', " ").replace(#char '.', " ").replace(#char '?', " ").replace(#char '!', " ");
    let tokens = cleaned.split(#char ' ').filter(func t = t != "").toArray();
    let n = tokens.size();

    var recognized = false;
    var durationMinutes : ?Int = null;
    var dayDelta : ?Int = null;
    var weekdaySpec : ?(Int, WeekdayModifier) = null;
    var monthDaySpec : ?Nat = null;
    var clock : ?ClockSpec = null;
    var context : TimeHint = #none;
    var defaultMinute : ?Int = null;
    var modifier : WeekdayModifier = #bare;

    var i = 0;
    while (i < n) {
      let t = tokens[i];
      var consumed = 1;
      let inUnit : ?(Nat, UnitKind) = if (t == "in" and i + 2 < n) {
        switch (numberWord(tokens[i + 1]), unitKind(tokens[i + 2])) {
          case (?amount, ?unit) { ?(amount, unit) };
          case _ { null };
        };
      } else null;
      switch (inUnit) {
        case (?(amount, #minutes(per))) {
          durationMinutes := ?((durationMinutes ?? 0) + amount * per);
          recognized := true;
          consumed := 3;
        };
        case (?(amount, #days(per))) {
          dayDelta := ?(amount * per);
          recognized := true;
          consumed := 3;
        };
        case null {
          switch (t) {
            case ("today") { dayDelta := ?0; recognized := true };
            case ("tomorrow") { dayDelta := ?1; recognized := true };
            case ("tonight") {
              dayDelta := ?0;
              context := #pm;
              defaultMinute := ?1200;
              recognized := true;
            };
            case ("morning") { context := #am; defaultMinute := ?540; recognized := true };
            case ("afternoon") { context := #pm; defaultMinute := ?900; recognized := true };
            case ("evening") { context := #pm; defaultMinute := ?1080; recognized := true };
            case ("night") { context := #pm; defaultMinute := ?1200; recognized := true };
            case ("noon" or "midday") {
              clock := ?{ hour = 12; minute = 0; hint = #none; twentyFour = true };
              recognized := true;
            };
            case ("midnight") {
              clock := ?{ hour = 24; minute = 0; hint = #none; twentyFour = true };
              recognized := true;
            };
            case ("this") { modifier := #this };
            case ("next") { modifier := #next };
            case ("week") {
              if (modifier == #next) {
                dayDelta := ?7;
                recognized := true;
                modifier := #bare;
              };
            };
            case _ {
              switch (weekdayIndex(t), ordinalDay(t)) {
                case (?wd, _) {
                  weekdaySpec := ?(wd, modifier);
                  modifier := #bare;
                  recognized := true;
                };
                case (null, ?md) { monthDaySpec := ?md; recognized := true };
                case (null, null) {
                  let nextTok = if (i + 1 < n) tokens[i + 1] else "";
                  let withSuffix = if (nextTok == "am" or nextTok == "pm") parseClock(t # nextTok) else null;
                  switch (withSuffix, parseClock(t)) {
                    case (?c, _) { clock := ?c; recognized := true; consumed := 2 };
                    case (null, ?c) {
                      let explicit = c.hint != #none or t.contains(#char ':');
                      let prevAt = i > 0 and tokens[i - 1] == "at";
                      if (explicit or prevAt or nextTok == "o'clock" or nextTok == "oclock") {
                        clock := ?c;
                        recognized := true;
                      };
                    };
                    case (null, null) {};
                  };
                };
              };
            };
          };
        };
      };
      i += consumed;
    };

    if (not recognized) return notUnderstood;

    switch (durationMinutes) {
      case (?mins) {
        if (clock != null or weekdaySpec != null or monthDaySpec != null or dayDelta != null) {
          return #unrecognized({
            expression;
            message = "Please give either a duration (in 2 hours) or a day and time (tomorrow at 9am), not both.";
          });
        };
        let at = now + mins * minuteNanos;
        return #resolved(resolvedTime(z, at, "In " # mins.toText() # " minutes from now, in " # z));
      };
      case null {};
    };

    let nowLocal = utcToLocal(z, now);
    let today = floorDiv(nowLocal, dayNanos);
    let nowMinute = today * 1440 + floorDiv(nowLocal - today * dayNanos, minuteNanos);
    let wdSpec = weekdaySpec;
    let mdSpec = monthDaySpec;
    let delta = dayDelta;

    func future(day : Int, minute : Int) : Bool {
      day * 1440 + minute > nowMinute;
    };

    func daysFor(minute : Int) : [Int] {
      switch (wdSpec) {
        case (?(target, mod)) {
          let todayWd = weekday(today);
          let d = (target - todayWd + 7) % 7;
          switch (mod) {
            case (#bare) {
              if (d == 0) {
                if (future(today, minute)) [today, today + 7] else [today + 7];
              } else [today + d];
            };
            case (#this) {
              if (d == 0 and not future(today, minute)) [today + 7] else [today + d];
            };
            case (#next) {
              if (d == 0) [today + 7] else if ((target + 6) % 7 > (todayWd + 6) % 7) {
                [today + d, today + d + 7];
              } else [today + d];
            };
          };
        };
        case null {
          switch (mdSpec) {
            case (?md) {
              let (y, m, _) = civilFromDays(today);
              var k = 0;
              while (k <= 12) {
                let total = m - 1 + k;
                let ny = y + total / 12;
                let nm = total % 12 + 1;
                if (md <= daysInMonth(ny, nm)) {
                  let day = daysFromCivil(ny, nm, md);
                  if (day > today or (day == today and future(today, minute))) return [day];
                };
                k += 1;
              };
              [];
            };
            case null {
              switch (delta) {
                case (?dd) { [today + dd] };
                case null { if (future(today, minute)) [today] else [today + 1] };
              };
            };
          };
        };
      };
    };

    let (minutes, assumed) : ([Int], Bool) = switch (clock) {
      case (?c) { (clockMinutes(c, context), false) };
      case null {
        switch (defaultMinute) {
          case (?m) { ([m], true) };
          case null {
            if (delta == ?0 and wdSpec == null and mdSpec == null) {
              let options : [Int] = [540, 720, 1020, 1200, 1380];
              ([options.find(func m = future(today, m)) ?? 1380], true);
            } else ([540], true);
          };
        };
      };
    };

    let candidates = List.empty<ResolvedTime>();
    for (minute in minutes.values()) {
      for (day in daysFor(minute).values()) {
        let utc = localToUtc(z, day * dayNanos + minute * minuteNanos);
        let note = if (assumed) ", assuming " # clock12(minute) # " because no time was given" else "";
        candidates.add(resolvedTime(z, utc, "Read \"" # expression # "\" in " # z # note));
      };
    };
    let all = candidates.toArray();
    if (all.size() == 0) return notUnderstood;
    if (all.size() == 1) return #resolved(all[0]);
    let options = all.map(func c = c.localDisplay).values().join(" or ");
    #ambiguous({ expression; candidates = all; prompt = "Did you mean " # options # "?" });
  };

  // The canonical supported zone name for `name` (case-insensitive), or null
  // when the zone is not in the built-in table.
  public func canonicalTimeZone(name : Text) : ?Text {
    let wanted = name.trim(#char ' ').toLower();
    switch (zoneTable().find(func z = z.0.toLower() == wanted)) {
      case (?z) { ?z.0 };
      case null { null };
    };
  };

  func floorDiv(a : Int, b : Int) : Int {
    let q = a / b;
    if (a % b < 0) q - 1 else q;
  };

  // Days since 1970-01-01 for a proleptic Gregorian date.
  func daysFromCivil(year : Int, month : Int, day : Int) : Int {
    let y = if (month <= 2) year - 1 else year;
    let era = (if (y >= 0) y else y - 399) / 400;
    let yoe = y - era * 400;
    let mp = (month + 9) % 12;
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468;
  };

  // 0 = Sunday.
  func weekday(days : Int) : Int {
    let r = (days + 4) % 7;
    if (r < 0) r + 7 else r;
  };

  func yearOfDay(days : Int) : Int {
    var y = 1970 + floorDiv(days * 400, 146097);
    if (daysFromCivil(y + 1, 1, 1) <= days) y += 1;
    if (daysFromCivil(y, 1, 1) > days) y -= 1;
    y;
  };

  func nthSunday(year : Int, month : Int, n : Int) : Int {
    let first = daysFromCivil(year, month, 1);
    first + (7 - weekday(first)) % 7 + 7 * (n - 1);
  };

  func lastSunday(year : Int, month : Int) : Int {
    let last = (if (month == 12) daysFromCivil(year + 1, 1, 1) else daysFromCivil(year, month + 1, 1)) - 1;
    last - weekday(last);
  };

  // Minutes east of UTC that `zone` observes at the UTC instant `at`.
  // Unsupported zones are treated as UTC.
  public func zoneOffsetMinutes(zone : Text, at : Timestamp) : Int {
    let ?(_, std, rule) = zoneTable().find(func z = z.0 == zone) else return 0;
    let t = floorDiv(at, minuteNanos); // UTC minutes since epoch
    let year = yearOfDay(floorDiv(at + std * minuteNanos, dayNanos));
    let daylight = switch (rule) {
      case (#none) { false };
      case (#us) {
        let start = nthSunday(year, 3, 2) * 1440 + 120 - std;
        let finish = nthSunday(year, 11, 1) * 1440 + 120 - std - 60;
        t >= start and t < finish;
      };
      case (#eu) {
        t >= lastSunday(year, 3) * 1440 + 60 and t < lastSunday(year, 10) * 1440 + 60;
      };
      case (#au) {
        t < nthSunday(year, 4, 1) * 1440 + 120 - std or t >= nthSunday(year, 10, 1) * 1440 + 120 - std;
      };
      case (#nz) {
        t < nthSunday(year, 4, 1) * 1440 + 120 - std or t >= lastSunday(year, 9) * 1440 + 120 - std;
      };
    };
    if (daylight) std + 60 else std;
  };

  // Wall-clock nanoseconds in `zone` for a UTC instant.
  public func utcToLocal(zone : Text, at : Timestamp) : Int {
    at + zoneOffsetMinutes(zone, at) * minuteNanos;
  };

  // The UTC instant for a wall-clock time in `zone`, given as nanoseconds
  // since 1970-01-01T00:00 local. A time skipped by a spring-forward gap
  // resolves to the instant one hour later on the wall clock.
  public func localToUtc(zone : Text, local : Int) : Timestamp {
    let guess = local - zoneOffsetMinutes(zone, local) * minuteNanos;
    let first = zoneOffsetMinutes(zone, guess);
    let candidate = local - first * minuteNanos;
    let second = zoneOffsetMinutes(zone, candidate);
    if (second == first) candidate else local - second * minuteNanos;
  };

  // Advances a UTC instant by whole local days, keeping its wall-clock time.
  public func addLocalDays(zone : ?Text, at : Timestamp, days : Nat) : Timestamp {
    switch (zone) {
      case (?z) { localToUtc(z, utcToLocal(z, at) + days * dayNanos) };
      case null { at + days * dayNanos };
    };
  };

  func civilFromDays(days : Int) : (Int, Int, Int) {
    let z = days + 719468;
    let era = floorDiv(z, 146097);
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if (mp < 10) mp + 3 else mp - 9;
    let y = yoe + era * 400 + (if (m <= 2) 1 else 0);
    (y, m, d);
  };

  func daysInMonth(year : Int, month : Int) : Int {
    let next = if (month == 12) daysFromCivil(year + 1, 1, 1) else daysFromCivil(year, month + 1, 1);
    next - daysFromCivil(year, month, 1);
  };

  // Advances a UTC instant by whole calendar months, keeping its local
  // wall-clock time and day of month (clamped to the target month's last day).
  public func addLocalMonths(zone : ?Text, at : Timestamp, months : Nat) : Timestamp {
    let local = switch (zone) { case (?z) { utcToLocal(z, at) }; case null { at } };
    let day = floorDiv(local, dayNanos);
    let timeOfDay = local - day * dayNanos;
    let (y, m, d) = civilFromDays(day);
    let total = m - 1 + months;
    let ny = y + total / 12;
    let nm = total % 12 + 1;
    let last = daysInMonth(ny, nm);
    let target = daysFromCivil(ny, nm, if (d > last) last else d) * dayNanos + timeOfDay;
    switch (zone) { case (?z) { localToUtc(z, target) }; case null { target } };
  };

  // Advances a UTC instant by whole calendar years (Feb 29 clamps to Feb 28).
  public func addLocalYears(zone : ?Text, at : Timestamp, years : Nat) : Timestamp {
    addLocalMonths(zone, at, 12 * years);
  };

  // The occurrence `steps` cadence periods after `anchor`, in local calendar
  // terms: days, weeks, or calendar months.
  public func advanceCadence(zone : ?Text, anchor : Timestamp, cadence : Cadence, steps : Nat) : Timestamp {
    switch (cadence) {
      case (#daily) { addLocalDays(zone, anchor, steps) };
      case (#weekly) { addLocalDays(zone, anchor, 7 * steps) };
      case (#monthly) { addLocalMonths(zone, anchor, steps) };
    };
  };

  // True when `now` falls inside the enabled quiet-hours window, evaluated in
  // `zone` when one is known, else with the saved fixed offset.
  public func inQuietHours(hours : ?QuietHours, zone : ?Text, now : Timestamp) : Bool {
    let ?qh = hours else return false;
    if (not qh.enabled or qh.startMinute == qh.endMinute) return false;
    let offset = switch (zone) {
      case (?z) { zoneOffsetMinutes(z, now) };
      case null { qh.timezoneOffsetMinutes };
    };
    var minute : Int = (floorDiv(now, minuteNanos) + offset) % 1440;
    if (minute < 0) minute += 1440;
    if (qh.startMinute < qh.endMinute) {
      minute >= qh.startMinute and minute < qh.endMinute;
    } else {
      minute >= qh.startMinute or minute < qh.endMinute;
    };
  };

  func escapeHtml(t : Text) : Text {
    t.replace(#char '&', "&amp;").replace(#char '<', "&lt;").replace(#char '>', "&gt;");
  };

  type EmailTarget = {
    #item : (ScheduledItemId, Timestamp);
    #objective : (ObjectiveId, Timestamp);
  };

  type PendingEmail = {
    owner : Principal;
    recipient : Text;
    subject : Text;
    body : Text;
    target : EmailTarget;
  };

  func itemEmail(item : ScheduledItem, recipient : Text, firedAt : Timestamp) : PendingEmail {
    let kindText = switch (item.kind) {
      case (#reminder) { "Reminder" };
      case (#alarm) { "Alarm" };
      case (#appointment) { "Appointment" };
    };
    {
      owner = item.owner;
      recipient;
      subject = "SOV " # kindText # ": " # item.title;
      body = "<p><strong>" # escapeHtml(item.title) # "</strong></p><p>" # escapeHtml(item.details) # "</p><p>Sent by your SOV Kin because you asked to be emailed for this " # kindText.toLower() # ".</p>";
      target = #item(item.id, firedAt);
    };
  };

  func objectiveEmail(objective : RecurringObjective, recipient : Text, firedAt : Timestamp) : PendingEmail {
    {
      owner = objective.owner;
      recipient;
      subject = "SOV check-in: " # objective.title;
      body = "<p>It's time to check in on <strong>" # escapeHtml(objective.title) # "</strong>.</p><p>" # escapeHtml(objective.details) # "</p><p>Sent by your SOV Kin because you asked to be emailed for this objective.</p>";
      target = #objective(objective.id, firedAt);
    };
  };

  // Without saved user zones: items use their own zone, objectives the saved
  // quiet-hours offset.
  public func runSchedulerTick(state : SchedulerState, now : Timestamp) : async* () {
    await* runSchedulerTickInZones(state, Map.empty(), now);
  };

  // The zone an owner's item is evaluated in: the item's own zone unless it
  // is the pre-time-zone "UTC" default, else the owner's saved zone.
  func itemZone(zones : Map.Map<Principal, TimeZoneSetting>, item : ScheduledItem) : ?Text {
    if (item.timeZone != "UTC" and canonicalTimeZone(item.timeZone) != null) return ?item.timeZone;
    switch (zones.get(item.owner)) {
      case (?setting) { ?setting.ianaName };
      case null { null };
    };
  };

  // Quiet hours hold an occurrence entirely — in app, browser and email —
  // until the window ends; it then fires as usual.
  public func runSchedulerTickInZones(state : SchedulerState, zones : Map.Map<Principal, TimeZoneSetting>, now : Timestamp) : async* () {
    // Phase 1 — synchronous: claim every due occurrence before any await, so
    // an overlapping tick sees it as already fired and never fires it again.
    let pending = List.empty<PendingEmail>();

    let items = state.scheduledItems.values().toArray();
    for (item in items.values()) {
      let fireable = switch (item.status) {
        case (#scheduled or #snoozed or #heldForQuietHours) { item.firedAt == null };
        case _ { false };
      };
      // Quiet hours are the owner's: evaluate them in the owner's saved zone,
      // else the item's own zone, else the saved fixed offset.
      let quietZone = switch (zones.get(item.owner)) {
        case (?setting) { ?setting.ianaName };
        case null { itemZone(zones, item) };
      };
      let quiet = inQuietHours(state.quietHours.get(item.owner), quietZone, now);
      if (fireable and item.fireAt <= now and quiet) {
        if (item.status != #heldForQuietHours) {
          state.scheduledItems.add(item.id, { item with status = #heldForQuietHours; updatedAt = now });
          logActivity(state.activity, state.counters, item.owner, #rescheduled, #scheduledItem(item.id), "Held for quiet hours; delivers when they end", now);
        };
      } else if (fireable and item.fireAt <= now) {
        var detail = "Fired in app";
        let status : DeliveryStatus = if (not item.emailOptIn) { #scheduled } else {
          switch (state.verifiedEmails.get(item.owner)) {
            case null {
              detail := "Email not sent: no verified email address";
              #failed("No verified email address on file");
            };
            case (?recipient) {
              pending.add(itemEmail(item, recipient, now));
              #scheduled;
            };
          };
        };
        state.scheduledItems.add(item.id, { item with status; firedAt = ?now; deliveredAt = null; updatedAt = now });
        logActivity(state.activity, state.counters, item.owner, #fired, #scheduledItem(item.id), detail, now);
      } else if (item.status == #heldForQuietHours and item.firedAt != null and not quiet) {
        // Quiet hours ended: release the held notice, emailing only on opt-in.
        if (not item.emailOptIn) {
          state.scheduledItems.add(item.id, { item with status = #scheduled; updatedAt = now });
        } else switch (item.firedAt, state.verifiedEmails.get(item.owner)) {
          case (?firedAt, ?recipient) {
            state.scheduledItems.add(item.id, { item with status = #scheduled; updatedAt = now });
            pending.add(itemEmail(item, recipient, firedAt));
          };
          case _ {
            state.scheduledItems.add(item.id, { item with status = #failed("No verified email address on file"); updatedAt = now });
            logActivity(state.activity, state.counters, item.owner, #emailed, #scheduledItem(item.id), "Email failed: no verified email address", now);
          };
        };
      };
    };

    let objectives = state.recurringObjectives.values().toArray();
    for (objective in objectives.values()) {
      if (objective.state == #active) {
        let zone = switch (zones.get(objective.owner)) {
          case (?setting) { ?setting.ianaName };
          case null { null };
        };
        let quiet = inQuietHours(state.quietHours.get(objective.owner), zone, now);
        if (objective.nextCheckInAt <= now and quiet) {
          if (objective.status != #heldForQuietHours) {
            state.recurringObjectives.add(objective.id, { objective with status = #heldForQuietHours; updatedAt = now });
            logActivity(state.activity, state.counters, objective.owner, #rescheduled, #objective(objective.id), "Check-in held for quiet hours; delivers when they end", now);
          };
        } else if (objective.nextCheckInAt <= now) {
          // Recurring check-ins keep their local wall-clock time across DST.
          // Monthly advances by calendar month from the same anchor, so the
          // day of month is kept (clamped) rather than drifting.
          var steps = 1;
          var next = advanceCadence(zone, objective.nextCheckInAt, objective.cadence, steps);
          while (next <= now) {
            steps += 1;
            next := advanceCadence(zone, objective.nextCheckInAt, objective.cadence, steps);
          };
          var detail = "Check-in fired in app";
          let status : DeliveryStatus = if (not objective.emailOptIn) { #scheduled } else {
            switch (state.verifiedEmails.get(objective.owner)) {
              case null {
                detail := "Email not sent: no verified email address";
                #failed("No verified email address on file");
              };
              case (?recipient) {
                pending.add(objectiveEmail(objective, recipient, now));
                #scheduled;
              };
            };
          };
          state.recurringObjectives.add(
            objective.id,
            {
              objective with
              status;
              nextCheckInAt = next;
              lastFiredAt = ?now;
              checkInPending = true;
              deliveredAt = null;
              updatedAt = now;
            },
          );
          logActivity(state.activity, state.counters, objective.owner, #fired, #objective(objective.id), detail, now);
        } else if (objective.status == #heldForQuietHours and objective.checkInPending and not quiet) {
          if (not objective.emailOptIn) {
            state.recurringObjectives.add(objective.id, { objective with status = #scheduled; updatedAt = now });
          } else switch (objective.lastFiredAt, state.verifiedEmails.get(objective.owner)) {
            case (?firedAt, ?recipient) {
              state.recurringObjectives.add(objective.id, { objective with status = #scheduled; updatedAt = now });
              pending.add(objectiveEmail(objective, recipient, firedAt));
            };
            case _ {
              state.recurringObjectives.add(objective.id, { objective with status = #failed("No verified email address on file"); updatedAt = now });
              logActivity(state.activity, state.counters, objective.owner, #emailed, #objective(objective.id), "Email failed: no verified email address", now);
            };
          };
        };
      };
    };

    // Phase 2 — send each claimed email once and record the real outcome.
    for (email in pending.values()) {
      let result = await EmailClient.sendServiceEmail("no-reply", [email.recipient], email.subject, email.body);
      let at = Time.now();
      let (status, detail) : (DeliveryStatus, Text) = switch (result) {
        case (#ok) { (#emailed, "Email sent") };
        case (#err(reason)) { (#failed(reason), "Email failed: " # reason) };
      };
      let delivered = switch (result) { case (#ok) { ?at }; case (#err(_)) { null } };
      switch (email.target) {
        case (#item(id, firedAt)) {
          switch (state.scheduledItems.get(id)) {
            case (?cur) {
              if (cur.firedAt == ?firedAt and cur.status == #scheduled) {
                state.scheduledItems.add(id, { cur with status; deliveredAt = delivered; updatedAt = at });
              };
            };
            case null {};
          };
          logActivity(state.activity, state.counters, email.owner, #emailed, #scheduledItem(id), detail, at);
        };
        case (#objective(id, firedAt)) {
          switch (state.recurringObjectives.get(id)) {
            case (?cur) {
              if (cur.lastFiredAt == ?firedAt and cur.status == #scheduled and cur.checkInPending) {
                state.recurringObjectives.add(id, { cur with status; deliveredAt = delivered; updatedAt = at });
              };
            };
            case null {};
          };
          logActivity(state.activity, state.counters, email.owner, #emailed, #objective(id), detail, at);
        };
      };
    };
  };
};
