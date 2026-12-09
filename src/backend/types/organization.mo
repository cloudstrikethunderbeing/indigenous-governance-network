import Array "mo:core/Array";
import Text "mo:core/Text";

// SOV — shared organization vocabulary for Kin's conversational organization
// creation and the launcher wizard prefill. Creating an organization still
// runs through the existing launcher, constitution, founding council and
// governance infrastructure, and AI never bypasses it.
module {
  // The kind of organization a person wants to form.
  public type OrgType = {
    #business;
    #nonprofit;
    #cooperative;
    #team;
    #community;
    #nation;
    // A custom structure with its own plain-language label.
    #custom : Text;
  };

  // Optional values Kin discovered in conversation, carried into the
  // launcher wizard so a person only confirms or edits them. Every field
  // except the type is optional; nothing is created until the person
  // completes the launcher.
  public type OrganizationPrefill = {
    orgType : OrgType;
    name : ?Text;
    mission : ?Text;
    governance : ?Text;
    membership : ?Text;
    voting : ?Text;
  };

  // ---------------------------------------------------------------------
  // Shared organization field schema
  //
  // One schema covering every launcher field. kin_start_organization,
  // kin_launch_organization and the frontend launcher prefill parse all use
  // it, so Kin and the launcher share one source.
  // ---------------------------------------------------------------------

  public type OrgFieldKey = {
    #orgType;
    #name;
    #mission;
    #region;
    #governanceModelKey;
    #membership;
    #voting;
    #applications;
    #theme;
  };

  // The review status of one field value, shown on the review step.
  public type OrgFieldReviewStatus = {
    // The person stated or confirmed it.
    #confirmed;
    // Kin recommended it; the person has not confirmed it.
    #recommended;
    // The launcher default; nobody chose it.
    #default;
    // No value yet.
    #undecided;
  };

  // One field definition: its key, the tool/query argument name, the
  // plain-language title and description, and whether launch requires it.
  public type OrgFieldDefinition = {
    key : OrgFieldKey;
    argName : Text;
    title : Text;
    description : Text;
    requiredForLaunch : Bool;
  };

  // One field value with its review status.
  public type OrgFieldValue = {
    key : OrgFieldKey;
    value : ?Text;
    status : OrgFieldReviewStatus;
  };

  // Every launcher field definition, in launcher order.
  public func fieldSchema() : [OrgFieldDefinition] {
    [
      { key = #orgType; argName = "type"; title = "Type"; description = "business, nonprofit, cooperative, team, community, nation or a custom label"; requiredForLaunch = true },
      { key = #name; argName = "name"; title = "Name"; description = "The organization's name"; requiredForLaunch = true },
      { key = #mission; argName = "mission"; title = "Mission"; description = "What the organization is for, in one or two sentences"; requiredForLaunch = false },
      { key = #region; argName = "region"; title = "Region"; description = "Where the organization is based or serves"; requiredForLaunch = false },
      { key = #governanceModelKey; argName = "governance"; title = "Governance"; description = "How decisions are made, e.g. directVote, council or consensus"; requiredForLaunch = false },
      { key = #membership; argName = "membership"; title = "Membership"; description = "Who may join and how members are approved"; requiredForLaunch = false },
      { key = #voting; argName = "voting"; title = "Voting"; description = "Voting rules such as thresholds and who votes"; requiredForLaunch = false },
      { key = #applications; argName = "applications"; title = "Applications"; description = "Which apps the workspace starts with"; requiredForLaunch = false },
      { key = #theme; argName = "theme"; title = "Theme"; description = "The workspace's visual theme"; requiredForLaunch = false },
    ];
  };

  // True when the launcher has a template default for the field.
  func hasLauncherDefault(key : OrgFieldKey) : Bool {
    switch (key) {
      case (#governanceModelKey or #membership or #voting or #applications or #theme) true;
      case _ false;
    };
  };

  func lookup(args : [(Text, Text)], name : Text) : ?Text {
    for ((k, v) in args.values()) {
      if (k == name) {
        let t = v.trim(#char ' ');
        if (t != "") return ?t;
      };
    };
    null;
  };

  // Parse tool or prefill arguments (argName -> value, plus optional
  // "<argName>Status" entries: confirmed, recommended, default, undecided)
  // into one value per schema field. A value without a status is labelled
  // #recommended, so nothing is shown as confirmed unless the person stated
  // it. A missing value is #default when the launcher has a template default
  // for the field, otherwise #undecided. "governanceModelKey" is accepted as
  // an alias for "governance".
  public func parseFields(args : [(Text, Text)]) : [OrgFieldValue] {
    fieldSchema().map(func(d : OrgFieldDefinition) : OrgFieldValue {
      let value = switch (lookup(args, d.argName)) {
        case (?v) ?v;
        case null { if (d.key == #governanceModelKey) lookup(args, "governanceModelKey") else null };
      };
      let stated : ?OrgFieldReviewStatus = switch (lookup(args, d.argName # "Status")) {
        case (?"confirmed") ?#confirmed;
        case (?"recommended") ?#recommended;
        case (?"default") ?#default;
        case (?"undecided") ?#undecided;
        case _ null;
      };
      let status : OrgFieldReviewStatus = switch (value, stated) {
        case (null, ?#default) #default;
        case (null, _) { if (hasLauncherDefault(d.key)) #default else #undecided };
        case (?_, ?#undecided) #recommended;
        case (?_, ?s) s;
        case (?_, null) #recommended;
      };
      { key = d.key; value; status };
    });
  };

  public func statusLabel(s : OrgFieldReviewStatus) : Text {
    switch (s) {
      case (#confirmed) "Confirmed";
      case (#recommended) "Recommended";
      case (#default) "Default";
      case (#undecided) "Undecided";
    };
  };

  // The labelled review shown with an organization proposal, one line per
  // launcher field.
  public func reviewText(values : [OrgFieldValue]) : Text {
    let schema = fieldSchema();
    var out = "Review:";
    for (v in values.values()) {
      var title = "";
      for (d in schema.values()) { if (d.key == v.key) title := d.title };
      let shown = switch (v.value, v.status) {
        case (?t, _) t;
        case (null, #default) "launcher default";
        case (null, _) "not decided";
      };
      out #= "\n- " # title # ": " # shown # " (" # statusLabel(v.status) # ")";
    };
    out;
  };

  // The value of one field, if any.
  public func fieldValue(values : [OrgFieldValue], key : OrgFieldKey) : ?Text {
    for (v in values.values()) { if (v.key == key) return v.value };
    null;
  };
};
