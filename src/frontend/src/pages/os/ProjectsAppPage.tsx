import {
  ArrowLeft,
  FolderKanban,
  NotebookPen,
  Plus,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type {
  CollectiveError,
  NationMember,
  ProjectId,
  ProjectView,
} from "@/backend";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Principal } from "@icp-sdk/core/principal";

import OsAppPage from "@/components/os/OsAppPage";
import { useActiveNation } from "@/components/os/attachments/useActiveNation";
import ProjectTaskBoard from "@/components/os/collective/ProjectTaskBoard";
import { TOUR_TARGETS } from "@/components/os/tour/tourTargets";
import { reportTourAppMounted } from "@/components/os/tour/useSceneReadiness";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  formatGuardianAmount,
  guardianBudgetTotal,
  guardianDemoLabel,
  guardianMilestones,
  guardianObjectives,
  guardianTreasuryBudget,
  useGuardianDemoActive,
} from "@/data/guardianProgramDemo";
import {
  useCreateProject,
  useMyTasks,
  useNationProjects,
  useUpdateProjectContextNote,
} from "@/hooks/useCollective";
import { useNationMembers } from "@/hooks/useSovereign";

type View = "list" | "mine";

/** Plain-language message for a project-creation refusal. */
function createRefusalMessage(error: CollectiveError): string {
  const max = (limit: bigint) =>
    `${Number(limit).toLocaleString()} characters maximum`;
  switch (error.__kind__) {
    case "titleTooLong":
      return `Title is too long (${max(error.titleTooLong)}).`;
    case "descriptionTooLong":
      return `Description is too long (${max(error.descriptionTooLong)}).`;
    case "missingTitle":
      return "Give the project a title.";
    case "notAuthorized":
    case "permissionDenied":
      return "You are not allowed to create projects in this Nation.";
    default:
      return "Could not create the project. Please try again.";
  }
}

function memberName(members: NationMember[], principal: string): string {
  const match = members.find((entry) => entry.member.toString() === principal);
  return (
    match?.displayName ?? `${principal.slice(0, 5)}…${principal.slice(-4)}`
  );
}

/**
 * The Projects app: create and browse a Nation's projects, open one to manage
 * its tasks and keep an editable context note, and see the projects and tasks
 * the signed-in member belongs to.
 */
export default function ProjectsAppPage() {
  const { nationId, readOnly } = useActiveNation();
  const { identity } = useInternetIdentity();
  const caller = identity?.getPrincipal().toString() ?? "";
  const demoActive = useGuardianDemoActive();

  const projectsQuery = useNationProjects(nationId);
  const membersQuery = useNationMembers(nationId);
  const myTasksQuery = useMyTasks();
  const createProject = useCreateProject();

  const members = membersQuery.data ?? [];
  const projects = projectsQuery.data ?? [];

  const [view, setView] = useState<View>("list");
  const [openProjectId, setOpenProjectId] = useState<ProjectId | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [owner, setOwner] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const myProjects = useMemo(
    () =>
      projects.filter(
        (view) =>
          view.project.owner.toString() === caller ||
          view.project.members.some((member) => member.toString() === caller),
      ),
    [projects, caller],
  );

  const myTasks = myTasksQuery.data ?? [];

  const openProject = projects.find(
    (view) => view.project.id === openProjectId,
  );

  function toggleMember(principal: string) {
    setSelectedMembers((current) =>
      current.includes(principal)
        ? current.filter((entry) => entry !== principal)
        : [...current, principal],
    );
  }

  function resetForm() {
    setTitle("");
    setDescription("");
    setOwner("");
    setSelectedMembers([]);
    setError(null);
  }

  function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly) return;
    if (title.trim().length === 0) {
      setError("Give the project a title.");
      return;
    }
    setError(null);
    const captured = {
      nation: nationId,
      title: title.trim(),
      description: description.trim(),
      owner: owner ? Principal.fromText(owner) : null,
      members: selectedMembers.map((entry) => Principal.fromText(entry)),
    };
    createProject.mutate(captured, {
      onSuccess: (result) => {
        if (result.__kind__ === "ok") {
          resetForm();
          setShowCreate(false);
          setOpenProjectId(result.ok);
        } else {
          setError(createRefusalMessage(result.err));
        }
      },
      onError: (err) => {
        setError(
          err instanceof Error ? err.message : "Could not create the project.",
        );
      },
    });
  }

  return (
    <OsAppPage appKey="projects">
      {demoActive ? (
        <GuardianProjectsDemo />
      ) : openProject ? (
        <ProjectDetail
          project={openProject}
          members={members}
          readOnly={readOnly}
          onBack={() => setOpenProjectId(null)}
        />
      ) : (
        <div className="space-y-5">
          <header className="space-y-2">
            <p className="text-stamp text-accent">Projects</p>
            <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
              Research and initiatives
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              The Nation's projects, who is involved, and where each one stands.
              Open a project to manage its tasks and keep a running note.
            </p>
            <div className="rule-accent" />
          </header>

          <div
            role="tablist"
            aria-label="Project view"
            className="inline-flex rounded-lg border border-border bg-muted p-1"
          >
            <button
              type="button"
              role="tab"
              data-ocid="os.projects.all_tab"
              aria-selected={view === "list"}
              onClick={() => setView("list")}
              className={[
                "os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-md px-4 text-sm font-medium transition-smooth",
                view === "list"
                  ? "bg-card text-foreground shadow-subtle"
                  : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
              All projects
            </button>
            <button
              type="button"
              role="tab"
              data-ocid="os.projects.mine_tab"
              aria-selected={view === "mine"}
              onClick={() => setView("mine")}
              className={[
                "os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-md px-4 text-sm font-medium transition-smooth",
                view === "mine"
                  ? "bg-card text-foreground shadow-subtle"
                  : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              My work
            </button>
          </div>

          {view === "list" ? (
            <div className="space-y-4">
              {!readOnly && (
                <div>
                  <Button
                    type="button"
                    data-ocid="os.projects.open_create_button"
                    onClick={() => setShowCreate((current) => !current)}
                    className="min-h-[44px]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    New project
                  </Button>
                </div>
              )}

              {showCreate && !readOnly && (
                <form
                  onSubmit={handleCreate}
                  data-ocid="os.projects.create_form"
                  className="space-y-3 rounded-lg border border-border bg-card p-4"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="project-title">Title</Label>
                    <Input
                      id="project-title"
                      data-ocid="os.projects.title_input"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="Name the project"
                      className="min-h-[44px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="project-description">Description</Label>
                    <Textarea
                      id="project-description"
                      data-ocid="os.projects.description_input"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="What is this project about?"
                      rows={3}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="project-owner">Owner</Label>
                    <select
                      id="project-owner"
                      data-ocid="os.projects.owner_select"
                      value={owner}
                      onChange={(event) => setOwner(event.target.value)}
                      className="min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                    >
                      <option value="">No owner yet</option>
                      {members.map((member) => (
                        <option
                          key={member.member.toString()}
                          value={member.member.toString()}
                        >
                          {member.displayName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <fieldset className="space-y-1.5">
                    <legend className="text-sm font-medium text-foreground">
                      Members
                    </legend>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {members.map((member) => {
                        const principal = member.member.toString();
                        const checked = selectedMembers.includes(principal);
                        return (
                          <label
                            key={principal}
                            className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm text-foreground"
                          >
                            <input
                              type="checkbox"
                              data-ocid={`os.projects.member_checkbox.${principal}`}
                              checked={checked}
                              onChange={() => toggleMember(principal)}
                              className="h-4 w-4"
                            />
                            <span className="truncate">
                              {member.displayName}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                  {error && (
                    <p
                      data-ocid="os.projects.create_error_state"
                      className="text-sm text-destructive"
                    >
                      {error}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="submit"
                      data-ocid="os.projects.create_button"
                      disabled={createProject.isPending}
                      className="min-h-[44px]"
                    >
                      {createProject.isPending ? "Creating…" : "Create project"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      data-ocid="os.projects.cancel_button"
                      onClick={() => {
                        setShowCreate(false);
                        resetForm();
                      }}
                      className="min-h-[44px]"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}

              {projectsQuery.isLoading ? (
                <p
                  data-ocid="os.projects.loading_state"
                  className="text-sm text-muted-foreground"
                >
                  Loading projects…
                </p>
              ) : projects.length === 0 ? (
                <div
                  data-ocid="os.projects.empty_state"
                  className="rounded-lg border border-dashed border-border bg-card p-8 text-center"
                >
                  <FolderKanban
                    className="mx-auto h-8 w-8 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <p className="mt-3 font-display text-lg text-foreground">
                    No projects yet
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {readOnly
                      ? "Projects created by the Nation will appear here."
                      : "Create the first project to get started."}
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {projects.map((project, index) => (
                    <ProjectCard
                      key={project.project.id.toString()}
                      project={project}
                      members={members}
                      index={index + 1}
                      onOpen={() => setOpenProjectId(project.project.id)}
                    />
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              <section className="space-y-3">
                <h3 className="font-display text-lg font-medium text-foreground">
                  Projects you are part of
                </h3>
                {myProjects.length === 0 ? (
                  <p
                    data-ocid="os.projects.my_projects_empty_state"
                    className="rounded-lg border border-dashed border-border bg-card p-6 text-sm text-muted-foreground"
                  >
                    You are not part of any project yet.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {myProjects.map((project, index) => (
                      <ProjectCard
                        key={project.project.id.toString()}
                        project={project}
                        members={members}
                        index={index + 1}
                        onOpen={() => setOpenProjectId(project.project.id)}
                      />
                    ))}
                  </ul>
                )}
              </section>

              <section className="space-y-3">
                <h3 className="font-display text-lg font-medium text-foreground">
                  Tasks assigned to you
                </h3>
                {myTasks.length === 0 ? (
                  <p
                    data-ocid="os.projects.my_tasks_empty_state"
                    className="rounded-lg border border-dashed border-border bg-card p-6 text-sm text-muted-foreground"
                  >
                    No tasks are assigned to you right now.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {myTasks.map((task) => (
                      <li
                        key={task.id.toString()}
                        data-ocid={`os.projects.my_task.${task.id}`}
                        className="flex items-center justify-between gap-3 rounded-md border border-border bg-card p-3"
                      >
                        <span className="min-w-0 truncate text-sm text-foreground">
                          {task.title}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {task.status === "done"
                            ? "Done"
                            : task.status === "inProgress"
                              ? "In progress"
                              : "Open"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </OsAppPage>
  );
}

/**
 * The isolated Guardian Program demonstration project, shown only while the
 * guided Discovery is active. Read-only and fictional: nothing is saved.
 */
export function GuardianProjectsDemo() {
  useEffect(() => {
    reportTourAppMounted("projects");
    return () => reportTourAppMounted("projects", false);
  }, []);

  return (
    <div className="space-y-5" data-ocid="os.projects.guardian_demo">
      <p
        role="note"
        data-ocid="os.projects.guardian_demo_label"
        className="rounded-md border border-dashed border-accent bg-accent/10 px-3 py-2 text-xs font-medium text-accent-foreground"
      >
        {guardianDemoLabel}
      </p>

      <header className="space-y-2">
        <p className="text-stamp text-accent">Project · Illustrative</p>
        <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
          Guardian Program
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          A community plan to protect the old-growth forest, restore the
          watershed and create local work —{" "}
          {formatGuardianAmount(guardianBudgetTotal)} in total.
        </p>
        <div className="rule-accent" />
      </header>

      <section
        data-tour-target={TOUR_TARGETS.projectsObjectives}
        aria-label="Objectives"
        className="shell-panel space-y-3 p-4"
      >
        <h3 className="font-display text-lg font-medium text-foreground">
          Objectives
        </h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {guardianObjectives.map((objective) => (
            <li
              key={objective.id}
              className="rounded-md border border-border bg-card p-3"
            >
              <p className="text-sm font-medium text-foreground">
                {objective.title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {objective.detail}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section
        data-tour-target={TOUR_TARGETS.projectsBudget}
        aria-label="Budget"
        className="shell-panel space-y-3 p-4"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-lg font-medium text-foreground">
            Budget
          </h3>
          <span className="text-tabular shrink-0 text-sm font-semibold text-foreground">
            {formatGuardianAmount(guardianBudgetTotal)}
          </span>
        </div>
        <ul className="divide-y divide-border">
          {guardianTreasuryBudget.map((line) => (
            <li
              key={line.id}
              className="flex items-baseline justify-between gap-3 py-2 text-sm"
            >
              <span className="min-w-0 truncate text-foreground">
                {line.label}
              </span>
              <span className="text-tabular shrink-0 text-muted-foreground">
                {formatGuardianAmount(line.amount)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section
        data-tour-target={TOUR_TARGETS.projectsMilestones}
        aria-label="Milestones"
        className="shell-panel space-y-3 p-4"
      >
        <h3 className="font-display text-lg font-medium text-foreground">
          Milestones
        </h3>
        <ol className="space-y-2">
          {guardianMilestones.map((milestone, index) => (
            <li
              key={milestone.id}
              className="flex items-start gap-3 rounded-md border border-border bg-card p-3"
            >
              <span className="avatar-chip shrink-0" aria-hidden="true">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">
                  {milestone.title}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {milestone.due}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section
        data-tour-target={TOUR_TARGETS.projectsResponsibilities}
        aria-label="Responsibilities and reporting"
        className="shell-panel space-y-3 p-4"
      >
        <h3 className="font-display text-lg font-medium text-foreground">
          Responsibilities and reporting
        </h3>
        <ul className="space-y-2">
          {guardianMilestones.map((milestone) => (
            <li
              key={milestone.id}
              className="grid gap-1 rounded-md border border-border bg-card p-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
            >
              <span className="min-w-0 text-foreground">
                <span className="text-stamp block text-muted-foreground">
                  Responsible
                </span>
                {milestone.responsible}
              </span>
              <span className="min-w-0 text-foreground">
                <span className="text-stamp block text-muted-foreground">
                  Reports
                </span>
                {milestone.reporting}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ProjectCard({
  project: view,
  members,
  index,
  onOpen,
}: {
  project: ProjectView;
  members: NationMember[];
  index: number;
  onOpen: () => void;
}) {
  const project = view.project;
  return (
    <li data-ocid={`os.projects.item.${index}`}>
      <button
        type="button"
        onClick={onOpen}
        className="os-focus-ring w-full rounded-lg border border-border bg-card p-4 text-left transition-smooth hover:border-[oklch(var(--os2-border-strong))]"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 font-display text-base font-medium text-foreground">
            {project.title}
          </h3>
          <span className="shrink-0 text-xs text-muted-foreground">
            {view.tasks.length} task{view.tasks.length === 1 ? "" : "s"}
          </span>
        </div>
        {project.description && (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {project.description}
          </p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Owner · {memberName(members, project.owner.toString())} ·{" "}
          {project.members.length} member
          {project.members.length === 1 ? "" : "s"}
        </p>
      </button>
    </li>
  );
}

function ProjectDetail({
  project: view,
  members,
  readOnly,
  onBack,
}: {
  project: ProjectView;
  members: NationMember[];
  readOnly: boolean;
  onBack: () => void;
}) {
  const project = view.project;
  const updateNote = useUpdateProjectContextNote();
  const [note, setNote] = useState(project.contextNote);
  const [noteError, setNoteError] = useState<string | null>(null);

  function handleSaveNote() {
    setNoteError(null);
    updateNote.mutate(
      { project: project.id, contextNote: note },
      {
        onError: (err) => {
          setNoteError(
            err instanceof Error ? err.message : "Could not save the note.",
          );
        },
      },
    );
  }

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        data-ocid="os.projects.back_button"
        className="os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-md text-sm font-medium text-muted-foreground transition-smooth hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All projects
      </button>

      <header className="space-y-2">
        <p className="text-stamp text-accent">Project</p>
        <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
          {project.title}
        </h2>
        {project.description && (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {project.description}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Owner · {memberName(members, project.owner.toString())}
          {project.members.length > 0 &&
            ` · ${project.members
              .map((member) => memberName(members, member.toString()))
              .join(", ")}`}
        </p>
        <div className="rule-accent" />
      </header>

      <section className="space-y-3">
        <h3 className="font-display text-lg font-medium text-foreground">
          Tasks
        </h3>
        <ProjectTaskBoard
          projectId={project.id}
          tasks={view.tasks}
          members={members}
          readOnly={readOnly}
        />
      </section>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 font-display text-lg font-medium text-foreground">
          <NotebookPen className="h-4 w-4" aria-hidden="true" />
          Context note
        </h3>
        <p className="text-sm text-muted-foreground">
          Where things stand, decisions made and next steps. This note is saved
          with the project and restored when you return.
        </p>
        <Textarea
          data-ocid="os.projects.context_note_input"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          readOnly={readOnly}
          rows={5}
          placeholder="Record the current state, key decisions and next steps…"
        />
        {noteError && (
          <p
            data-ocid="os.projects.note_error_state"
            className="text-sm text-destructive"
          >
            {noteError}
          </p>
        )}
        {!readOnly && (
          <Button
            type="button"
            data-ocid="os.projects.save_note_button"
            onClick={handleSaveNote}
            disabled={updateNote.isPending || note === project.contextNote}
            className="min-h-[44px]"
          >
            {updateNote.isPending ? "Saving…" : "Save note"}
          </Button>
        )}
      </section>
    </div>
  );
}
