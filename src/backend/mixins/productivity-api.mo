import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Iter "mo:core/Iter";
import Array "mo:core/Array";
import Types "../types/productivity";

// Personal productivity — notes, tasks, scheduled items, recurring
// objectives, quiet hours, due notices and the activity record. Every record
// is private to the caller's identity and independent of Nation membership.
// Anonymous callers receive #err(#anonymous); no endpoint traps for an
// uninitialized principal. Every create takes a client request id: a repeat
// with the same id returns the record it already created.
mixin (
  notes : Map.Map<Types.NoteId, Types.Note>,
  personalTasks : Map.Map<Types.PersonalTaskId, Types.PersonalTask>,
  scheduledItems : Map.Map<Types.ScheduledItemId, Types.ScheduledItem>,
  recurringObjectives : Map.Map<Types.ObjectiveId, Types.RecurringObjective>,
  objectiveCheckIns : Map.Map<Types.CheckInId, Types.ObjectiveCheckIn>,
  quietHours : Map.Map<Principal, Types.QuietHours>,
  productivityActivity : Map.Map<Types.ActivityId, Types.ActivityEntry>,
  productivityRequestKeys : Map.Map<Principal, Map.Map<Text, Types.ProductivityRef>>,
  verifiedEmails : Map.Map<Principal, Text>,
  productivityCounters : Types.ProductivityCounters,
  userTimeZones : Map.Map<Principal, Types.TimeZoneSetting>,
) {

  // ----- Time zone -----

  // The caller's saved IANA time zone, or null when none is saved.
  public shared query ({ caller }) func getMyTimeZone() : async Types.Result<?Types.TimeZoneSetting> {
    if (caller.isAnonymous()) return #err(#anonymous);
    #ok(userTimeZones.get(caller));
  };

  // Save the caller's IANA time zone, e.g. "America/Vancouver". Rejects a
  // name outside the built-in supported zone table with #invalidInput.
  public shared ({ caller }) func setMyTimeZone(ianaName : Text) : async Types.Result<Types.TimeZoneSetting> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?zone = Types.canonicalTimeZone(ianaName) else return #err(unsupportedZone(ianaName));
    let setting : Types.TimeZoneSetting = { ianaName = zone; manualOverride = true; updatedAt = Time.now() };
    userTimeZones.add(caller, setting);
    #ok(setting);
  };

  // Save the caller's zone with its source. A `#deviceDetected` zone is
  // applied only when no manual override exists; `#manual` always applies and
  // sets the override.
  public shared ({ caller }) func setMyTimeZoneFromSource(ianaName : Text, source : Types.TimeZoneSource) : async Types.Result<Types.TimeZoneUpdate> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?zone = Types.canonicalTimeZone(ianaName) else return #err(unsupportedZone(ianaName));
    let manualOverride = switch (source) {
      case (#manual) { true };
      case (#deviceDetected) {
        switch (userTimeZones.get(caller)) {
          case (?existing) {
            if (existing.manualOverride) return #ok({ setting = existing; applied = false });
          };
          case null {};
        };
        false;
      };
    };
    let setting : Types.TimeZoneSetting = { ianaName = zone; manualOverride; updatedAt = Time.now() };
    userTimeZones.add(caller, setting);
    #ok({ setting; applied = true });
  };

  // The IANA zones the backend supports, exactly as accepted by the setters.
  public query func listSupportedTimeZones() : async [Text] {
    Types.supportedTimeZones();
  };

  // Resolve a natural time expression in the caller's saved zone (UTC when
  // none) relative to the current time; ambiguous readings are returned as
  // candidates that must be confirmed.
  public shared query ({ caller }) func resolveMyRelativeTime(expression : Text) : async Types.Result<Types.RelativeTimeResolution> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let zone = switch (userTimeZones.get(caller)) {
      case (?setting) { setting.ianaName };
      case null { "UTC" };
    };
    #ok(Types.resolveRelativeTime(expression, zone, Time.now()));
  };

  func unsupportedZone(name : Text) : Types.ProductivityError {
    #invalidInput("Unsupported time zone \"" # name # "\"; use a supported IANA name such as America/Vancouver");
  };

  // The time zone recorded on a new item: the input's, else the caller's
  // saved one, else "UTC".
  func itemTimeZone(caller : Principal, requested : ?Text) : Text {
    switch (requested) {
      case (?name) { Types.canonicalTimeZone(name) ?? "UTC" };
      case null {
        switch (userTimeZones.get(caller)) {
          case (?setting) { setting.ianaName };
          case null { "UTC" };
        };
      };
    };
  };

  // ----- Shared helpers -----

  func log(owner : Principal, action : Types.ActivityAction, subject : Types.ActivitySubject, detail : Text, at : Types.Timestamp) {
    Types.logActivity(productivityActivity, productivityCounters, owner, action, subject, detail, at);
  };

  func trimmed(t : Text) : Text {
    t.trim(#char ' ');
  };

  func priorRef(caller : Principal, clientRequestId : Text) : ?Types.ProductivityRef {
    switch (productivityRequestKeys.get(caller)) {
      case (?keys) { keys.get(clientRequestId) };
      case null { null };
    };
  };

  func rememberRef(caller : Principal, clientRequestId : Text, ref : Types.ProductivityRef) {
    let keys = switch (productivityRequestKeys.get(caller)) {
      case (?keys) { keys };
      case null {
        let keys = Map.empty<Text, Types.ProductivityRef>();
        productivityRequestKeys.add(caller, keys);
        keys;
      };
    };
    keys.add(clientRequestId, ref);
  };

  func reusedKey() : Types.ProductivityError {
    #invalidInput("This client request id was already used for a different record");
  };

  func hasVerifiedEmail(owner : Principal) : Bool {
    verifiedEmails.get(owner) != null;
  };

  func noVerifiedEmail() : Types.ProductivityError {
    #invalidInput("Email delivery needs a verified email address from your Internet Identity sign-in");
  };

  func ownedItem(caller : Principal, id : Types.ScheduledItemId) : ?Types.ScheduledItem {
    switch (scheduledItems.get(id)) {
      case (?item) { if (item.owner == caller) ?item else null };
      case null { null };
    };
  };

  func ownedObjective(caller : Principal, id : Types.ObjectiveId) : ?Types.RecurringObjective {
    switch (recurringObjectives.get(id)) {
      case (?o) { if (o.owner == caller) ?o else null };
      case null { null };
    };
  };

  // A notice held for quiet hours stays hidden until the scheduler releases it.
  func itemIsDue(item : Types.ScheduledItem) : Bool {
    if (item.firedAt == null) return false;
    switch (item.status) {
      case (#scheduled or #emailed or #failed(_)) { true };
      case _ { false };
    };
  };

  func objectiveIsDue(o : Types.RecurringObjective) : Bool {
    o.state == #active and o.checkInPending;
  };

  // ----- Notes -----

  public shared ({ caller }) func createNote(clientRequestId : Text, input : Types.NoteInput) : async Types.Result<Types.Note> {
    if (caller.isAnonymous()) return #err(#anonymous);
    if (clientRequestId == "") return #err(#invalidInput("A client request id is required"));
    switch (priorRef(caller, clientRequestId)) {
      case (?#note(id)) {
        return switch (notes.get(id)) {
          case (?note) { #ok(note) };
          case null { #err(#notAllowed("This request already created a note that was since deleted")) };
        };
      };
      case (?_) { return #err(reusedKey()) };
      case null {};
    };
    let title = trimmed(input.title);
    if (title == "" and trimmed(input.body) == "") return #err(#invalidInput("A note needs a title or body"));
    let now = Time.now();
    let id = productivityCounters.nextNoteId;
    productivityCounters.nextNoteId += 1;
    let note : Types.Note = { id; owner = caller; title; body = input.body; clientRequestId; createdAt = now; updatedAt = now };
    notes.add(id, note);
    rememberRef(caller, clientRequestId, #note(id));
    log(caller, #created, #note(id), title, now);
    #ok(note);
  };

  public shared query ({ caller }) func listMyNotes() : async Types.Result<[Types.Note]> {
    if (caller.isAnonymous()) return #err(#anonymous);
    #ok(notes.values().filter(func n = n.owner == caller).toArray());
  };

  public shared ({ caller }) func updateNote(id : Types.NoteId, update : Types.NoteUpdate) : async Types.Result<Types.Note> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?note = notes.get(id) else return #err(#notFound);
    if (note.owner != caller) return #err(#notFound);
    let title = switch (update.title) { case (?t) { trimmed(t) }; case null { note.title } };
    let body = update.body ?? note.body;
    if (title == "" and trimmed(body) == "") return #err(#invalidInput("A note needs a title or body"));
    let now = Time.now();
    let updated = { note with title; body; updatedAt = now };
    notes.add(id, updated);
    log(caller, #edited, #note(id), title, now);
    #ok(updated);
  };

  public shared ({ caller }) func deleteNote(id : Types.NoteId) : async Types.Result<()> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?note = notes.get(id) else return #err(#notFound);
    if (note.owner != caller) return #err(#notFound);
    notes.remove(id);
    log(caller, #deleted, #note(id), note.title, Time.now());
    #ok(());
  };

  // ----- Tasks -----

  public shared ({ caller }) func createPersonalTask(clientRequestId : Text, input : Types.PersonalTaskInput) : async Types.Result<Types.PersonalTask> {
    if (caller.isAnonymous()) return #err(#anonymous);
    if (clientRequestId == "") return #err(#invalidInput("A client request id is required"));
    switch (priorRef(caller, clientRequestId)) {
      case (?#task(id)) {
        return switch (personalTasks.get(id)) {
          case (?task) { #ok(task) };
          case null { #err(#notAllowed("This request already created a task that was since deleted")) };
        };
      };
      case (?_) { return #err(reusedKey()) };
      case null {};
    };
    let title = trimmed(input.title);
    if (title == "") return #err(#invalidInput("A task needs a title"));
    let now = Time.now();
    let id = productivityCounters.nextPersonalTaskId;
    productivityCounters.nextPersonalTaskId += 1;
    let task : Types.PersonalTask = {
      id;
      owner = caller;
      title;
      notes = input.notes;
      dueAt = input.dueAt;
      done = false;
      completedAt = null;
      clientRequestId;
      createdAt = now;
      updatedAt = now;
    };
    personalTasks.add(id, task);
    rememberRef(caller, clientRequestId, #task(id));
    log(caller, #created, #task(id), title, now);
    #ok(task);
  };

  public shared query ({ caller }) func listMyPersonalTasks() : async Types.Result<[Types.PersonalTask]> {
    if (caller.isAnonymous()) return #err(#anonymous);
    #ok(personalTasks.values().filter(func t = t.owner == caller).toArray());
  };

  public shared ({ caller }) func updatePersonalTask(id : Types.PersonalTaskId, update : Types.PersonalTaskUpdate) : async Types.Result<Types.PersonalTask> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?task = personalTasks.get(id) else return #err(#notFound);
    if (task.owner != caller) return #err(#notFound);
    let title = switch (update.title) { case (?t) { trimmed(t) }; case null { task.title } };
    if (title == "") return #err(#invalidInput("A task needs a title"));
    let dueAt = if (update.clearDueAt) null else switch (update.dueAt) {
      case (?d) { ?d };
      case null { task.dueAt };
    };
    let now = Time.now();
    let updated = { task with title; notes = update.notes ?? task.notes; dueAt; updatedAt = now };
    personalTasks.add(id, updated);
    log(caller, #edited, #task(id), title, now);
    #ok(updated);
  };

  public shared ({ caller }) func completePersonalTask(id : Types.PersonalTaskId) : async Types.Result<Types.PersonalTask> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?task = personalTasks.get(id) else return #err(#notFound);
    if (task.owner != caller) return #err(#notFound);
    if (task.done) return #ok(task);
    let now = Time.now();
    let updated = { task with done = true; completedAt = ?now; updatedAt = now };
    personalTasks.add(id, updated);
    log(caller, #completed, #task(id), task.title, now);
    #ok(updated);
  };

  public shared ({ caller }) func deletePersonalTask(id : Types.PersonalTaskId) : async Types.Result<()> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?task = personalTasks.get(id) else return #err(#notFound);
    if (task.owner != caller) return #err(#notFound);
    personalTasks.remove(id);
    log(caller, #deleted, #task(id), task.title, Time.now());
    #ok(());
  };

  // ----- Scheduled items (reminders, alarms, appointments) -----

  public shared ({ caller }) func createScheduledItem(clientRequestId : Text, input : Types.ScheduledItemInput) : async Types.Result<Types.ScheduledItem> {
    if (caller.isAnonymous()) return #err(#anonymous);
    if (clientRequestId == "") return #err(#invalidInput("A client request id is required"));
    switch (priorRef(caller, clientRequestId)) {
      case (?#scheduledItem(id)) {
        return switch (scheduledItems.get(id)) {
          case (?item) { #ok(item) };
          case null { #err(#notFound) };
        };
      };
      case (?_) { return #err(reusedKey()) };
      case null {};
    };
    let title = trimmed(input.title);
    if (title == "") return #err(#invalidInput("A title is required"));
    switch (input.endAt) {
      case (?endAt) { if (endAt < input.fireAt) return #err(#invalidInput("The end time must not be before the start time")) };
      case null {};
    };
    if (input.emailOptIn and not hasVerifiedEmail(caller)) return #err(noVerifiedEmail());
    switch (input.timeZone) {
      case (?name) { if (Types.canonicalTimeZone(name) == null) return #err(unsupportedZone(name)) };
      case null {};
    };
    let now = Time.now();
    let id = productivityCounters.nextScheduledItemId;
    productivityCounters.nextScheduledItemId += 1;
    let item : Types.ScheduledItem = {
      id;
      owner = caller;
      kind = input.kind;
      title;
      details = input.details;
      fireAt = input.fireAt;
      endAt = input.endAt;
      emailOptIn = input.emailOptIn;
      status = #scheduled;
      firedAt = null;
      deliveredAt = null;
      snoozeCount = 0;
      clientRequestId;
      createdAt = now;
      updatedAt = now;
      timeZone = itemTimeZone(caller, input.timeZone);
    };
    scheduledItems.add(id, item);
    rememberRef(caller, clientRequestId, #scheduledItem(id));
    log(caller, #created, #scheduledItem(id), title, now);
    #ok(item);
  };

  public shared query ({ caller }) func listMyScheduledItems() : async Types.Result<[Types.ScheduledItem]> {
    if (caller.isAnonymous()) return #err(#anonymous);
    #ok(scheduledItems.values().filter(func i = i.owner == caller).toArray());
  };

  public shared ({ caller }) func updateScheduledItem(id : Types.ScheduledItemId, update : Types.ScheduledItemUpdate) : async Types.Result<Types.ScheduledItem> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?item = ownedItem(caller, id) else return #err(#notFound);
    if (item.status == #cancelled) return #err(#notAllowed("This item was cancelled"));
    let title = switch (update.title) { case (?t) { trimmed(t) }; case null { item.title } };
    if (title == "") return #err(#invalidInput("A title is required"));
    let endAt = switch (update.endAt) { case (?e) { ?e }; case null { item.endAt } };
    switch (endAt) {
      case (?e) { if (e < item.fireAt) return #err(#invalidInput("The end time must not be before the start time")) };
      case null {};
    };
    let emailOptIn = update.emailOptIn ?? item.emailOptIn;
    if (emailOptIn and not hasVerifiedEmail(caller)) return #err(noVerifiedEmail());
    let now = Time.now();
    let updated = { item with title; details = update.details ?? item.details; endAt; emailOptIn; updatedAt = now };
    scheduledItems.add(id, updated);
    log(caller, #edited, #scheduledItem(id), title, now);
    #ok(updated);
  };

  public shared ({ caller }) func rescheduleScheduledItem(id : Types.ScheduledItemId, fireAt : Types.Timestamp) : async Types.Result<Types.ScheduledItem> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?item = ownedItem(caller, id) else return #err(#notFound);
    if (item.status == #cancelled) return #err(#notAllowed("This item was cancelled"));
    let now = Time.now();
    if (fireAt <= now) return #err(#invalidInput("The new time must be in the future"));
    // Keep an appointment's duration when it moves.
    let endAt = switch (item.endAt) {
      case (?e) { ?(e + (fireAt - item.fireAt)) };
      case null { null };
    };
    let updated = { item with fireAt; endAt; status = #scheduled; firedAt = null; deliveredAt = null; updatedAt = now };
    scheduledItems.add(id, updated);
    log(caller, #rescheduled, #scheduledItem(id), item.title, now);
    #ok(updated);
  };

  public shared ({ caller }) func snoozeScheduledItem(id : Types.ScheduledItemId, minutes : Nat) : async Types.Result<Types.ScheduledItem> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?item = ownedItem(caller, id) else return #err(#notFound);
    if (minutes == 0) return #err(#invalidInput("Snooze needs at least one minute"));
    switch (item.status) {
      case (#dismissed or #cancelled) { return #err(#notAllowed("This item is no longer active")) };
      case _ {};
    };
    let now = Time.now();
    let base = if (item.fireAt > now) item.fireAt else now;
    let updated = {
      item with
      fireAt = base + Types.minutesToNanos(minutes);
      status = #snoozed;
      firedAt = null;
      deliveredAt = null;
      snoozeCount = item.snoozeCount + 1;
      updatedAt = now;
    };
    scheduledItems.add(id, updated);
    log(caller, #snoozed, #scheduledItem(id), item.title # " (" # minutes.toText() # " min)", now);
    #ok(updated);
  };

  public shared ({ caller }) func dismissScheduledItem(id : Types.ScheduledItemId) : async Types.Result<Types.ScheduledItem> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?item = ownedItem(caller, id) else return #err(#notFound);
    if (item.status == #cancelled) return #err(#notAllowed("This item was cancelled"));
    if (item.status == #dismissed) return #ok(item);
    let now = Time.now();
    let updated = { item with status = #dismissed; updatedAt = now };
    scheduledItems.add(id, updated);
    log(caller, #dismissed, #scheduledItem(id), item.title, now);
    #ok(updated);
  };

  public shared ({ caller }) func cancelScheduledItem(id : Types.ScheduledItemId) : async Types.Result<Types.ScheduledItem> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?item = ownedItem(caller, id) else return #err(#notFound);
    if (item.status == #cancelled) return #ok(item);
    let now = Time.now();
    let updated = { item with status = #cancelled; updatedAt = now };
    scheduledItems.add(id, updated);
    log(caller, #cancelled, #scheduledItem(id), item.title, now);
    #ok(updated);
  };

  // ----- Recurring objectives -----

  public shared ({ caller }) func createRecurringObjective(clientRequestId : Text, input : Types.RecurringObjectiveInput) : async Types.Result<Types.RecurringObjective> {
    if (caller.isAnonymous()) return #err(#anonymous);
    if (clientRequestId == "") return #err(#invalidInput("A client request id is required"));
    switch (priorRef(caller, clientRequestId)) {
      case (?#objective(id)) {
        return switch (recurringObjectives.get(id)) {
          case (?o) { #ok(o) };
          case null { #err(#notFound) };
        };
      };
      case (?_) { return #err(reusedKey()) };
      case null {};
    };
    let title = trimmed(input.title);
    if (title == "") return #err(#invalidInput("An objective needs a title"));
    if (input.emailOptIn and not hasVerifiedEmail(caller)) return #err(noVerifiedEmail());
    let now = Time.now();
    let id = productivityCounters.nextObjectiveId;
    productivityCounters.nextObjectiveId += 1;
    let objective : Types.RecurringObjective = {
      id;
      owner = caller;
      title;
      details = input.details;
      cadence = input.cadence;
      state = #active;
      nextCheckInAt = input.firstCheckInAt;
      lastFiredAt = null;
      checkInPending = false;
      emailOptIn = input.emailOptIn;
      status = #scheduled;
      deliveredAt = null;
      clientRequestId;
      createdAt = now;
      updatedAt = now;
    };
    recurringObjectives.add(id, objective);
    rememberRef(caller, clientRequestId, #objective(id));
    log(caller, #created, #objective(id), title, now);
    #ok(objective);
  };

  public shared query ({ caller }) func listMyRecurringObjectives() : async Types.Result<[Types.RecurringObjective]> {
    if (caller.isAnonymous()) return #err(#anonymous);
    #ok(recurringObjectives.values().filter(func o = o.owner == caller).toArray());
  };

  public shared ({ caller }) func updateRecurringObjective(id : Types.ObjectiveId, update : Types.RecurringObjectiveUpdate) : async Types.Result<Types.RecurringObjective> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?objective = ownedObjective(caller, id) else return #err(#notFound);
    if (objective.state == #cancelled) return #err(#notAllowed("This objective was cancelled"));
    let title = switch (update.title) { case (?t) { trimmed(t) }; case null { objective.title } };
    if (title == "") return #err(#invalidInput("An objective needs a title"));
    let emailOptIn = update.emailOptIn ?? objective.emailOptIn;
    if (emailOptIn and not hasVerifiedEmail(caller)) return #err(noVerifiedEmail());
    let now = Time.now();
    let updated = {
      objective with
      title;
      details = update.details ?? objective.details;
      cadence = update.cadence ?? objective.cadence;
      nextCheckInAt = update.nextCheckInAt ?? objective.nextCheckInAt;
      emailOptIn;
      updatedAt = now;
    };
    recurringObjectives.add(id, updated);
    log(caller, #edited, #objective(id), title, now);
    #ok(updated);
  };

  public shared ({ caller }) func checkInRecurringObjective(id : Types.ObjectiveId, clientRequestId : Text, input : Types.CheckInInput) : async Types.Result<Types.ObjectiveCheckIn> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?objective = ownedObjective(caller, id) else return #err(#notFound);
    if (clientRequestId == "") return #err(#invalidInput("A client request id is required"));
    switch (priorRef(caller, clientRequestId)) {
      case (?#checkIn(checkInId)) {
        return switch (objectiveCheckIns.get(checkInId)) {
          case (?c) { #ok(c) };
          case null { #err(#notFound) };
        };
      };
      case (?_) { return #err(reusedKey()) };
      case null {};
    };
    if (objective.state == #cancelled) return #err(#notAllowed("This objective was cancelled"));
    switch (input.progress) {
      case (?p) { if (p > 100) return #err(#invalidInput("Progress must be between 0 and 100")) };
      case null {};
    };
    let now = Time.now();
    let checkInId = productivityCounters.nextCheckInId;
    productivityCounters.nextCheckInId += 1;
    let checkIn : Types.ObjectiveCheckIn = {
      id = checkInId;
      objectiveId = id;
      owner = caller;
      note = input.note;
      progress = input.progress;
      clientRequestId;
      at = now;
    };
    objectiveCheckIns.add(checkInId, checkIn);
    recurringObjectives.add(id, { objective with checkInPending = false; updatedAt = now });
    rememberRef(caller, clientRequestId, #checkIn(checkInId));
    log(caller, #checkedIn, #objective(id), objective.title, now);
    #ok(checkIn);
  };

  public shared query ({ caller }) func listMyObjectiveCheckIns(id : Types.ObjectiveId) : async Types.Result<[Types.ObjectiveCheckIn]> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?_ = ownedObjective(caller, id) else return #err(#notFound);
    #ok(objectiveCheckIns.reverseEntries().filter(func e = e.1.objectiveId == id).map(func e = e.1).toArray());
  };

  public shared ({ caller }) func cancelRecurringObjective(id : Types.ObjectiveId) : async Types.Result<Types.RecurringObjective> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let ?objective = ownedObjective(caller, id) else return #err(#notFound);
    if (objective.state == #cancelled) return #ok(objective);
    let now = Time.now();
    let updated = { objective with state = #cancelled; status = #cancelled; checkInPending = false; updatedAt = now };
    recurringObjectives.add(id, updated);
    log(caller, #cancelled, #objective(id), objective.title, now);
    #ok(updated);
  };

  // ----- Due notices and delivery -----

  // Fired occurrences not yet dismissed, so the frontend shows them on the
  // next visit.
  public shared query ({ caller }) func listMyDueNotices() : async Types.Result<[Types.DueNotice]> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let items = scheduledItems.values().filter(func i = i.owner == caller and itemIsDue(i)).map<Types.ScheduledItem, Types.DueNotice>(func i = #scheduledItem(i)).toArray();
    let objectives = recurringObjectives.values().filter(func o = o.owner == caller and objectiveIsDue(o)).map<Types.RecurringObjective, Types.DueNotice>(func o = #objectiveCheckIn(o)).toArray();
    #ok(items.concat(objectives));
  };

  public shared ({ caller }) func acknowledgeInAppDelivery(notice : Types.DueNoticeRef) : async Types.Result<Types.DueNotice> {
    if (caller.isAnonymous()) return #err(#anonymous);
    let now = Time.now();
    switch (notice) {
      case (#scheduledItem(id)) {
        let ?item = ownedItem(caller, id) else return #err(#notFound);
        if (item.status == #deliveredInApp) return #ok(#scheduledItem(item));
        if (not itemIsDue(item)) return #err(#notAllowed("This item is not currently due"));
        let deliveredAt = if (item.status == #emailed) item.deliveredAt else ?now;
        let updated = { item with status = #deliveredInApp; deliveredAt; updatedAt = now };
        scheduledItems.add(id, updated);
        log(caller, #delivered, #scheduledItem(id), item.title, now);
        #ok(#scheduledItem(updated));
      };
      case (#objectiveCheckIn(id)) {
        let ?objective = ownedObjective(caller, id) else return #err(#notFound);
        if (not objectiveIsDue(objective)) return #err(#notAllowed("This check-in is not currently due"));
        let deliveredAt = if (objective.status == #emailed) objective.deliveredAt else ?now;
        let updated = { objective with status = #deliveredInApp; deliveredAt; checkInPending = false; updatedAt = now };
        recurringObjectives.add(id, updated);
        log(caller, #delivered, #objective(id), objective.title, now);
        #ok(#objectiveCheckIn(updated));
      };
    };
  };

  // ----- Quiet hours -----

  // The caller's quiet hours, or disabled defaults when none were saved.
  public shared query ({ caller }) func getMyQuietHours() : async Types.Result<Types.QuietHours> {
    if (caller.isAnonymous()) return #err(#anonymous);
    #ok(quietHours.get(caller) ?? ({ enabled = false; startMinute = 1320; endMinute = 420; timezoneOffsetMinutes = 0; updatedAt = null }));
  };

  public shared ({ caller }) func setMyQuietHours(input : Types.QuietHoursInput) : async Types.Result<Types.QuietHours> {
    if (caller.isAnonymous()) return #err(#anonymous);
    if (input.startMinute >= 1440 or input.endMinute >= 1440) return #err(#invalidInput("Minutes must be between 0 and 1439"));
    if (input.timezoneOffsetMinutes < -840 or input.timezoneOffsetMinutes > 840) return #err(#invalidInput("Timezone offset must be within 14 hours of UTC"));
    let now = Time.now();
    let saved : Types.QuietHours = { input with updatedAt = ?now };
    quietHours.add(caller, saved);
    log(caller, #edited, #quietHours, if (input.enabled) "Quiet hours on" else "Quiet hours off", now);
    #ok(saved);
  };

  // ----- Activity and email availability -----

  // Newest first, at most `limit` entries.
  public shared query ({ caller }) func listMyActivity(limit : Nat) : async Types.Result<[Types.ActivityEntry]> {
    if (caller.isAnonymous()) return #err(#anonymous);
    #ok(productivityActivity.reverseEntries().filter(func e = e.1.owner == caller).map(func e = e.1).take(limit).toArray());
  };

  // True only when the caller has a signed verified Internet Identity email.
  public shared query ({ caller }) func getMyEmailDeliveryAvailability() : async Bool {
    if (caller.isAnonymous()) return false;
    hasVerifiedEmail(caller);
  };
};
