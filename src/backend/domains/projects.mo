import Principal "mo:core/Principal";
import Collective "../types/collective";

// Projects & tasks — pure domain helpers.
//
// Deterministic, side-effect free helpers for the project-team layer: input
// validation, membership checks and the project/task view projections. The
// mixin in `mixins/projects-api.mo` owns the endpoints and the stable state.
//
// Privacy: a project is scoped to one Nation and to the principals it names.
// A member sees only the projects they own or belong to, and the tasks they
// are assigned or that belong to a project they can see. AI is advisory only —
// nothing here grants authority.
module {
  // Maximum length of a project or task title / description / context note.
  public let maxTextLength : Nat = 4000;

  // Whether `p` is the project's owner or one of its team members.
  public func isProjectMember(p : Collective.Project, who : Principal) : Bool {
    if (Principal.equal(p.owner, who)) { return true };
    p.members.any(func(m) = Principal.equal(m, who));
  };

  // Validate a project's title and description. Returns the first error, or
  // null when the input is acceptable.
  public func validateProject(title : Text, description : Text) : ?Collective.CollectiveError {
    if (title.size() == 0) { return ?#missingTitle };
    if (title.size() > maxTextLength) { return ?#titleTooLong(maxTextLength) };
    if (description.size() > maxTextLength) { return ?#descriptionTooLong(maxTextLength) };
    null;
  };

  // Validate a task's title. Returns the first error, or null when acceptable.
  public func validateTask(title : Text) : ?Collective.CollectiveError {
    if (title.size() == 0) { return ?#missingTitle };
    if (title.size() > maxTextLength) { return ?#titleTooLong(maxTextLength) };
    null;
  };

  // Validate a context note. An empty note is allowed (it clears the note).
  public func validateContextNote(note : Text) : ?Collective.CollectiveError {
    if (note.size() > maxTextLength) { return ?#noteTooLong(maxTextLength) };
    null;
  };

  // A project as returned to a caller, with its tasks attached.
  public type ProjectView = {
    project : Collective.Project;
    tasks : [Collective.Task];
  };

  // Build a project view from a project and the tasks that belong to it.
  public func toView(p : Collective.Project, allTasks : [Collective.Task]) : ProjectView {
    {
      project = p;
      tasks = allTasks.filter(func(t) = t.project == p.id);
    };
  };
};
