import Map "mo:core/Map";

module {
  // Time zones, recurring usage windows and public-form sending limits.
  // Subset migration: existing scheduled items gain timeZone = "UTC" (the
  // zone their absolute fire times were already interpreted in); three new
  // stable fields are initialized. All other state carries through unchanged.
  type Timestamp = Int;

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

  type OldScheduledItem = {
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

  type NewScheduledItem = {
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
    timeZone : Text;
  };

  type TimeZoneSetting = { ianaName : Text; updatedAt : Timestamp };

  type UsageWindowKind = { #daily; #monthly; #hours : Nat };
  type UsageWindowSettings = { window : UsageWindowKind; updatedAt : ?Timestamp };

  type PublicFormLimitSettings = {
    perSenderLimit : Nat;
    overallLimit : Nat;
    windowNanos : Int;
  };
  type PublicFormWindow = { windowStart : Timestamp; count : Nat };

  public type OldActor = {
    scheduledItems : Map.Map<Nat, OldScheduledItem>;
  };

  public type NewActor = {
    scheduledItems : Map.Map<Nat, NewScheduledItem>;
    userTimeZones : Map.Map<Principal, TimeZoneSetting>;
    inferenceUsageWindow : { var settings : UsageWindowSettings };
    publicFormLimiter : {
      var settings : PublicFormLimitSettings;
      var overall : PublicFormWindow;
      senders : Map.Map<Text, PublicFormWindow>;
    };
  };

  public func migration(old : OldActor) : NewActor {
    {
      scheduledItems = old.scheduledItems.map(
        func(_, item) = { item with timeZone = "UTC" }
      );
      userTimeZones = Map.empty();
      inferenceUsageWindow = { var settings = { window = #daily; updatedAt = null } };
      publicFormLimiter = {
        // 3 submissions per sender email and 50 overall per hour.
        var settings = { perSenderLimit = 3; overallLimit = 50; windowNanos = 3_600_000_000_000 };
        var overall = { windowStart = 0; count = 0 };
        senders = Map.empty();
      };
    };
  };
};
