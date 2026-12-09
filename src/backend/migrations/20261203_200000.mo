import Map "mo:core/Map";

module {
  // Kin settings and personal productivity. Subset migration: all existing
  // stable state carries through unchanged; only new fields are introduced.
  type Timestamp = Int;

  type KinVoice = {
    #alloy;
    #ash;
    #ballad;
    #coral;
    #echo;
    #sage;
    #shimmer;
    #verse;
    #marin;
    #cedar;
  };
  type KinPersonality = { #warm; #curious; #calm; #direct; #playful };
  type KinAvatarStyle = { #earth; #water; #fire; #air };
  type KinEnvironment = { #riverbank; #forest; #meadow; #mountain; #ocean; #desert; #night };
  type KinOnboardingStatus = { #notStarted; #skipped; #completed };
  type KinSettings = {
    name : Text;
    voice : KinVoice;
    personality : KinPersonality;
    avatar : KinAvatarStyle;
    environment : KinEnvironment;
    onboarding : KinOnboardingStatus;
    updatedAt : ?Timestamp;
  };

  type Note = {
    id : Nat;
    owner : Principal;
    title : Text;
    body : Text;
    clientRequestId : Text;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  type PersonalTask = {
    id : Nat;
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

  type ScheduledKind = { #reminder; #alarm; #appointment };
  type DeliveryStatus = {
    #scheduled;
    #deliveredInApp;
    #emailed;
    #snoozed;
    #dismissed;
    #cancelled;
    #heldForQuietHours;
    #failed : Text;
  };

  type ScheduledItem = {
    id : Nat;
    owner : Principal;
    kind : ScheduledKind;
    title : Text;
    details : Text;
    fireAt : Timestamp;
    endAt : ?Timestamp;
    emailOptIn : Bool;
    status : DeliveryStatus;
    firedAt : ?Timestamp;
    deliveredAt : ?Timestamp;
    snoozeCount : Nat;
    clientRequestId : Text;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  type Cadence = { #daily; #weekly; #monthly };
  type ObjectiveState = { #active; #cancelled };

  type RecurringObjective = {
    id : Nat;
    owner : Principal;
    title : Text;
    details : Text;
    cadence : Cadence;
    state : ObjectiveState;
    nextCheckInAt : Timestamp;
    lastFiredAt : ?Timestamp;
    checkInPending : Bool;
    emailOptIn : Bool;
    status : DeliveryStatus;
    deliveredAt : ?Timestamp;
    clientRequestId : Text;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  type ObjectiveCheckIn = {
    id : Nat;
    objectiveId : Nat;
    owner : Principal;
    note : Text;
    progress : ?Nat;
    clientRequestId : Text;
    at : Timestamp;
  };

  type QuietHours = {
    enabled : Bool;
    startMinute : Nat;
    endMinute : Nat;
    timezoneOffsetMinutes : Int;
    updatedAt : ?Timestamp;
  };

  type ActivityAction = {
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

  type ActivitySubject = {
    #note : Nat;
    #task : Nat;
    #scheduledItem : Nat;
    #objective : Nat;
    #quietHours;
  };

  type ActivityEntry = {
    id : Nat;
    owner : Principal;
    action : ActivityAction;
    subject : ActivitySubject;
    detail : Text;
    at : Timestamp;
  };

  type ProductivityRef = {
    #note : Nat;
    #task : Nat;
    #scheduledItem : Nat;
    #objective : Nat;
    #checkIn : Nat;
  };

  public type OldActor = {};
  public type NewActor = {
    kinSettings : Map.Map<Principal, KinSettings>;
    notes : Map.Map<Nat, Note>;
    personalTasks : Map.Map<Nat, PersonalTask>;
    scheduledItems : Map.Map<Nat, ScheduledItem>;
    recurringObjectives : Map.Map<Nat, RecurringObjective>;
    objectiveCheckIns : Map.Map<Nat, ObjectiveCheckIn>;
    quietHours : Map.Map<Principal, QuietHours>;
    productivityActivity : Map.Map<Nat, ActivityEntry>;
    productivityRequestKeys : Map.Map<Principal, Map.Map<Text, ProductivityRef>>;
    verifiedEmails : Map.Map<Principal, Text>;
    productivityCounters : {
      var nextNoteId : Nat;
      var nextPersonalTaskId : Nat;
      var nextScheduledItemId : Nat;
      var nextObjectiveId : Nat;
      var nextCheckInId : Nat;
      var nextActivityId : Nat;
    };
  };

  public func migration(old : OldActor) : NewActor {
    ignore old;
    {
      kinSettings = Map.empty();
      notes = Map.empty();
      personalTasks = Map.empty();
      scheduledItems = Map.empty();
      recurringObjectives = Map.empty();
      objectiveCheckIns = Map.empty();
      quietHours = Map.empty();
      productivityActivity = Map.empty();
      productivityRequestKeys = Map.empty();
      verifiedEmails = Map.empty();
      productivityCounters = {
        var nextNoteId = 0;
        var nextPersonalTaskId = 0;
        var nextScheduledItemId = 0;
        var nextObjectiveId = 0;
        var nextCheckInId = 0;
        var nextActivityId = 0;
      };
    };
  };
};
