import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Collective "../types/collective";
import Sovereign "../types/sovereign";
import ProjectsLib "../domains/projects";

// Projects & tasks — public API.
//
// The mixin receives the project, task and project-history stable state plus
// the shared id counters by reference. Every record is scoped to one Nation
// and to the principals it names.
//
// Privacy: a member sees only the projects they own or belong to, and the
// tasks they are assigned or that belong to a project they can see. A project
// is editable by its owner and its team members. AI is advisory only — nothing
// here grants authority.
mixin (
  accessControlState : AccessControl.AccessControlState,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  projects : Map.Map<Collective.ProjectId, Collective.Project>,
  tasks : Map.Map<Collective.TaskId, Collective.Task>,
  projectHistory : Map.Map<Collective.ProjectHistoryId, Collective.ProjectHistory>,
  counters : {
    var nextProjectId : Nat;
    var nextTaskId : Nat;
    var nextProjectHistoryId : Nat;
  },
) {
  // ---------------------------------------------------------------------
  // Authorization helpers
  // ---------------------------------------------------------------------

  // Whether the caller is the Nation's recorded creator/owner.
  func isNationOwnerProjects(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };

  // Whether the caller is a member of one specific Nation: recorded in that
  // Nation's own member roster or its recorded owner. Platform administration
  // grants no Nation access. Per-Nation isolation — a member of another Nation
  // is not a member of this one.
  func isMemberOfNationProjects(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (isNationOwnerProjects(caller, nation)) { return true };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // Whether the caller may create a project in the Nation: a member of that
  // Nation.
  func canCreateInNation(caller : Principal, nation : Sovereign.NationId) : Bool {
    isMemberOfNationProjects(caller, nation);
  };

  // Whether the caller may edit a project: its owner or one of its team
  // members.
  func canEditProject(caller : Principal, p : Collective.Project) : Bool {
    ProjectsLib.isProjectMember(p, caller);
  };

  // ---------------------------------------------------------------------
  // Projects
  // ---------------------------------------------------------------------

  // Create a project in a Nation. The owner and every member must be on the
  // Nation's roster. The creator becomes the owner when no owner is supplied.
  public shared ({ caller }) func createProject(
    nation : Sovereign.NationId,
    title : Text,
    description : Text,
    owner : ?Principal,
    members : [Principal],
  ) : async Collective.SaveProjectResult {
    if (not canCreateInNation(caller, nation)) {
      return #err(#notAuthorized);
    };
    switch (ProjectsLib.validateProject(title, description)) {
      case (?e) { return #err(e) };
      case null {};
    };
    let resolvedOwner = owner ?? caller;
    // The owner and every member must be on the Nation's roster.
    if (not isMemberOfNationProjects(resolvedOwner, nation)) {
      return #err(#notNationMember);
    };
    for (m in members.values()) {
      if (not isMemberOfNationProjects(m, nation)) {
        return #err(#notNationMember);
      };
    };
    let id = counters.nextProjectId;
    counters.nextProjectId += 1;
    projects.add(id, {
      id;
      nation;
      title;
      description;
      owner = resolvedOwner;
      members;
      contextNote = "";
      timestamp = Time.now();
    });
    #ok(id);
  };

  // Edit a project's title, description, owner and members. Only the project's
  // owner or a team member may edit it.
  public shared ({ caller }) func updateProject(
    project : Collective.ProjectId,
    title : Text,
    description : Text,
    owner : ?Principal,
    members : [Principal],
  ) : async Collective.SaveProjectResult {
    let p = switch (projects.get(project)) {
      case (?p) { p };
      case null { return #err(#unknownProject) };
    };
    if (not canEditProject(caller, p)) {
      return #err(#notAuthorized);
    };
    switch (ProjectsLib.validateProject(title, description)) {
      case (?e) { return #err(e) };
      case null {};
    };
    let resolvedOwner = owner ?? p.owner;
    if (not isMemberOfNationProjects(resolvedOwner, p.nation)) {
      return #err(#notNationMember);
    };
    for (m in members.values()) {
      if (not isMemberOfNationProjects(m, p.nation)) {
        return #err(#notNationMember);
      };
    };
    projects.add(project, {
      p with
      title;
      description;
      owner = resolvedOwner;
      members;
      timestamp = Time.now();
    });
    #ok(project);
  };

  // Edit a project's context note — where things stand, decisions and next
  // steps. Only the project's owner or a team member may edit it.
  public shared ({ caller }) func updateProjectContextNote(
    project : Collective.ProjectId,
    contextNote : Text,
  ) : async Collective.SaveProjectResult {
    let p = switch (projects.get(project)) {
      case (?p) { p };
      case null { return #err(#unknownProject) };
    };
    if (not canEditProject(caller, p)) {
      return #err(#notAuthorized);
    };
    switch (ProjectsLib.validateContextNote(contextNote)) {
      case (?e) { return #err(e) };
      case null {};
    };
    projects.add(project, { p with contextNote; timestamp = Time.now() });
    #ok(project);
  };

  // Read one project with its tasks. Only the project's owner or a team
  // member may read it.
  public query ({ caller }) func getProject(project : Collective.ProjectId) : async ?ProjectsLib.ProjectView {
    let p = switch (projects.get(project)) {
      case (?p) { p };
      case null { return null };
    };
    if (not canEditProject(caller, p)) { return null };
    ?ProjectsLib.toView(p, tasks.values().toArray());
  };

  // List the projects the caller belongs to or is assigned a task in, across
  // every Nation.
  public query ({ caller }) func listMyProjects() : async [ProjectsLib.ProjectView] {
    let allTasks = tasks.values().toArray();
    let visible = projects.values().toArray().filter(func(p) =
      ProjectsLib.isProjectMember(p, caller) or
      allTasks.any(func(t) = t.project == p.id and Principal.equal(t.assignee, caller))
    );
    visible.map(func(p) = ProjectsLib.toView(p, allTasks));
  };

  // List a Nation's projects. Only a member of the Nation (its owner or a
  // rostered member) may list them; any other caller receives an empty list.
  public query ({ caller }) func listNationProjects(nation : Sovereign.NationId) : async [ProjectsLib.ProjectView] {
    if (not isMemberOfNationProjects(caller, nation)) { return [] };
    let allTasks = tasks.values().toArray();
    projects.values().toArray()
      .filter(func(p) = p.nation == nation)
      .map(func(p) = ProjectsLib.toView(p, allTasks));
  };

  // ---------------------------------------------------------------------
  // Tasks
  // ---------------------------------------------------------------------

  // Add a task to a project. The assignee must be on the Nation's roster.
  // Only the project's owner or a team member may add it.
  public shared ({ caller }) func addTask(
    project : Collective.ProjectId,
    title : Text,
    assignee : Principal,
    dueDate : Collective.Timestamp,
    status : Collective.TaskStatus,
  ) : async Collective.SaveTaskResult {
    let p = switch (projects.get(project)) {
      case (?p) { p };
      case null { return #err(#unknownProject) };
    };
    if (not canEditProject(caller, p)) {
      return #err(#notAuthorized);
    };
    switch (ProjectsLib.validateTask(title)) {
      case (?e) { return #err(e) };
      case null {};
    };
    if (not isMemberOfNationProjects(assignee, p.nation)) {
      return #err(#notNationMember);
    };
    let id = counters.nextTaskId;
    counters.nextTaskId += 1;
    tasks.add(id, {
      id;
      nation = p.nation;
      project;
      title;
      assignee;
      dueDate;
      status;
      timestamp = Time.now();
    });
    #ok(id);
  };

  // Edit a task's title, assignee, due date and status. Only the project's
  // owner or a team member may edit it.
  public shared ({ caller }) func updateTask(
    task : Collective.TaskId,
    title : Text,
    assignee : Principal,
    dueDate : Collective.Timestamp,
    status : Collective.TaskStatus,
  ) : async Collective.SaveTaskResult {
    let t = switch (tasks.get(task)) {
      case (?t) { t };
      case null { return #err(#unknownTask) };
    };
    let p = switch (projects.get(t.project)) {
      case (?p) { p };
      case null { return #err(#unknownProject) };
    };
    if (not canEditProject(caller, p)) {
      return #err(#notAuthorized);
    };
    switch (ProjectsLib.validateTask(title)) {
      case (?e) { return #err(e) };
      case null {};
    };
    if (not isMemberOfNationProjects(assignee, p.nation)) {
      return #err(#notNationMember);
    };
    tasks.add(task, {
      t with
      title;
      assignee;
      dueDate;
      status;
      timestamp = Time.now();
    });
    #ok(task);
  };

  // List the tasks assigned to the caller across every Nation.
  public query ({ caller }) func listMyTasks() : async [Collective.Task] {
    tasks.values().toArray().filter(func(t) = Principal.equal(t.assignee, caller));
  };

  // List a project's tasks. Only the project's owner or a team member may
  // read them.
  public query ({ caller }) func listProjectTasks(project : Collective.ProjectId) : async [Collective.Task] {
    let p = switch (projects.get(project)) {
      case (?p) { p };
      case null { return [] };
    };
    if (not canEditProject(caller, p)) { return [] };
    tasks.values().toArray().filter(func(t) = t.project == project);
  };

  // ---------------------------------------------------------------------
  // Project history
  // ---------------------------------------------------------------------

  // Record a completed project as history. Only the project's owner or a team
  // member may record it.
  public shared ({ caller }) func recordProjectCompletion(
    project : Collective.ProjectId,
    summary : Text,
  ) : async Collective.SaveProjectHistoryResult {
    let p = switch (projects.get(project)) {
      case (?p) { p };
      case null { return #err(#unknownProject) };
    };
    if (not canEditProject(caller, p)) {
      return #err(#notAuthorized);
    };
    if (summary.size() == 0) {
      return #err(#missingBody);
    };
    if (summary.size() > ProjectsLib.maxTextLength) {
      return #err(#bodyTooLong(ProjectsLib.maxTextLength));
    };
    let now = Time.now();
    let id = counters.nextProjectHistoryId;
    counters.nextProjectHistoryId += 1;
    projectHistory.add(id, {
      id;
      nation = p.nation;
      project;
      title = p.title;
      participants = p.members;
      summary;
      completedAt = now;
      timestamp = now;
    });
    #ok(id);
  };

  // List a Nation's completed-project history. Only a member of the Nation
  // (its owner or a rostered member) may read it.
  public query ({ caller }) func listProjectHistory(nation : Sovereign.NationId) : async [Collective.ProjectHistory] {
    if (not isMemberOfNationProjects(caller, nation)) { return [] };
    projectHistory.values().toArray().filter(func(h) = h.nation == nation);
  };
};
