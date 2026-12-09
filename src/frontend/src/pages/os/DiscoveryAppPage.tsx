import {
  Building2,
  Loader2,
  Search,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { useState } from "react";

import {
  DirectoryEntryKind,
  ExpertiseCorrectionKind,
  type MatchCriteria,
  type MatchResult,
  type NeedTarget,
} from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import { useActiveNation } from "@/components/os/attachments/useActiveNation";
import MatchResultCard from "@/components/os/collective/MatchResultCard";
import {
  useAiSuggestedMatches,
  useCorrectAiSuggestedMatch,
  useMatchPeopleToNeed,
  useNationProjects,
  useProjectTasks,
  useSearchDirectory,
  useSearchMatches,
} from "@/hooks/useCollective";

const KIND_LABEL: Record<DirectoryEntryKind, string> = {
  community: "Community",
  opportunity: "Opportunity",
};

const CRITERIA_FIELDS: {
  key: keyof MatchCriteria;
  label: string;
  placeholder: string;
}[] = [
  { key: "skill", label: "Skill", placeholder: "e.g. water quality" },
  { key: "interest", label: "Interest", placeholder: "e.g. land rights" },
  { key: "region", label: "Region", placeholder: "e.g. Pacific Northwest" },
  { key: "availability", label: "Availability", placeholder: "e.g. part-time" },
  { key: "role", label: "Role", placeholder: "e.g. researcher" },
];

type NeedMode = "research" | "project" | "task";

const NEED_MODES: { key: NeedMode; label: string; Icon: typeof Target }[] = [
  { key: "research", label: "Research need", Icon: Target },
  { key: "project", label: "Project", Icon: Users },
  { key: "task", label: "Task", Icon: Building2 },
];

/**
 * The Discovery app: search members, teams and organizations by skill,
 * interest, region, availability and role; match people to a project, task or
 * research need; and review assistant-suggested matches. Every result carries a
 * plain-language why-this-match explanation, and AI suggestions are labelled
 * and can be confirmed, corrected or dismissed.
 */
export default function DiscoveryAppPage() {
  const { nationId } = useActiveNation();

  // Free-text directory search.
  const [term, setTerm] = useState("");
  const [kind, setKind] = useState<DirectoryEntryKind | null>(null);
  const directory = useSearchDirectory(term, kind);

  // Structured criteria search.
  const [criteria, setCriteria] = useState<MatchCriteria>({});
  const searchMatches = useSearchMatches();
  const [criteriaResults, setCriteriaResults] = useState<MatchResult[] | null>(
    null,
  );

  // Match people to a need.
  const [needMode, setNeedMode] = useState<NeedMode>("research");
  const [researchNeed, setResearchNeed] = useState("");
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [selectedTask, setSelectedTask] = useState<string>("");
  const projects = useNationProjects(nationId);
  const tasks = useProjectTasks(
    selectedProject ? BigInt(selectedProject) : BigInt(0),
  );
  const matchNeed = useMatchPeopleToNeed();
  const [needResults, setNeedResults] = useState<MatchResult[] | null>(null);

  // Assistant suggestions.
  const aiMatches = useAiSuggestedMatches();
  const correctMatch = useCorrectAiSuggestedMatch();
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  const runCriteriaSearch = () => {
    const cleaned: MatchCriteria = {};
    for (const field of CRITERIA_FIELDS) {
      const value = criteria[field.key]?.trim();
      if (value) cleaned[field.key] = value;
    }
    searchMatches.mutate(cleaned, {
      onSuccess: (results) => setCriteriaResults(results),
    });
  };

  const runNeedMatch = () => {
    let target: NeedTarget | null = null;
    if (needMode === "research" && researchNeed.trim()) {
      target = { __kind__: "research", research: researchNeed.trim() };
    } else if (needMode === "project" && selectedProject) {
      target = { __kind__: "project", project: BigInt(selectedProject) };
    } else if (needMode === "task" && selectedTask) {
      target = { __kind__: "task", task: BigInt(selectedTask) };
    }
    if (!target) return;
    matchNeed.mutate(target, {
      onSuccess: (results) => setNeedResults(results),
    });
  };

  const needReady =
    (needMode === "research" && researchNeed.trim().length > 0) ||
    (needMode === "project" && selectedProject !== "") ||
    (needMode === "task" && selectedTask !== "");

  const visibleAiMatches = (aiMatches.data ?? []).filter(
    (match) => !dismissed.has(`${match.kind}-${match.referenceId.toString()}`),
  );

  return (
    <OsAppPage appKey="discovery">
      <div className="flex flex-col gap-8">
        <header className="space-y-2">
          <p className="text-stamp text-accent">Discovery</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
            Find the right collaborators
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Search members, teams and Nations, and see why each one is relevant.
            You only ever see what you are permitted to see.
          </p>
          <div className="rule-accent" />
        </header>

        {/* Directory search */}
        <section
          data-ocid="os.discovery.search_section"
          aria-label="Search the directory"
          className="flex flex-col gap-3"
        >
          <h3 className="font-display text-lg font-medium tracking-tight text-foreground">
            Search the directory
          </h3>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                data-ocid="os.discovery.search_input"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Search skills, interests or needs…"
                aria-label="Search the collaborator directory"
                className="min-h-11 w-full rounded-full border border-input bg-card py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                data-ocid="os.discovery.filter.all_tab"
                aria-pressed={kind === null}
                onClick={() => setKind(null)}
                className={`min-h-11 rounded-full border px-3 text-xs font-medium transition-smooth focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  kind === null
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-foreground hover:bg-muted"
                }`}
              >
                All
              </button>
              {Object.values(DirectoryEntryKind).map((value) => (
                <button
                  key={value}
                  type="button"
                  data-ocid={`os.discovery.filter.${value}_tab`}
                  aria-pressed={kind === value}
                  onClick={() => setKind(value)}
                  className={`min-h-11 rounded-full border px-3 text-xs font-medium transition-smooth focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    kind === value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-foreground hover:bg-muted"
                  }`}
                >
                  {KIND_LABEL[value]}
                </button>
              ))}
            </div>
          </div>

          {directory.isLoading ? (
            <p
              data-ocid="os.discovery.directory.loading_state"
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Searching the directory…
            </p>
          ) : directory.data && directory.data.length > 0 ? (
            <ul
              data-ocid="os.discovery.directory.list"
              className="network-panel divide-y divide-border"
            >
              {directory.data.map((entry, index) => (
                <li
                  key={`${entry.kind}-${entry.referenceId.toString()}`}
                  data-ocid={`os.discovery.directory_row.${index}`}
                  className="flex flex-col gap-1 px-4 py-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="network-chip">
                      {KIND_LABEL[entry.kind]}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                      {entry.title}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {entry.description}
                  </p>
                  {entry.tags.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {entry.tags.map((tag) => (
                        <li key={tag} className="network-chip">
                          {tag}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p
              data-ocid="os.discovery.directory.empty_state"
              className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
            >
              No published profiles match yet. Try a different skill, interest
              or region.
            </p>
          )}
        </section>

        {/* Structured criteria search */}
        <section
          data-ocid="os.discovery.criteria_section"
          aria-label="Search by criteria"
          className="flex flex-col gap-3"
        >
          <h3 className="font-display text-lg font-medium tracking-tight text-foreground">
            Search by skill, interest, region, availability or role
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CRITERIA_FIELDS.map((field) => (
              <label key={field.key} className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  {field.label}
                </span>
                <input
                  type="text"
                  data-ocid={`os.discovery.criteria.${field.key}_input`}
                  value={criteria[field.key] ?? ""}
                  onChange={(event) =>
                    setCriteria((prev) => ({
                      ...prev,
                      [field.key]: event.target.value,
                    }))
                  }
                  placeholder={field.placeholder}
                  className="min-h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
              </label>
            ))}
          </div>
          <div>
            <button
              type="button"
              data-ocid="os.discovery.criteria_search_button"
              disabled={searchMatches.isPending}
              onClick={runCriteriaSearch}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-smooth hover:opacity-90 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {searchMatches.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="size-4" aria-hidden="true" />
              )}
              Find matches
            </button>
          </div>

          {searchMatches.isError ? (
            <p
              data-ocid="os.discovery.criteria.error_state"
              role="alert"
              className="text-sm text-destructive"
            >
              The search could not be completed. Please try again.
            </p>
          ) : criteriaResults ? (
            criteriaResults.length > 0 ? (
              <ul
                data-ocid="os.discovery.criteria.list"
                className="flex flex-col gap-3"
              >
                {criteriaResults.map((match, index) => (
                  <MatchResultCard
                    key={`${match.kind}-${match.referenceId.toString()}`}
                    match={match}
                    index={index}
                  />
                ))}
              </ul>
            ) : (
              <p
                data-ocid="os.discovery.criteria.empty_state"
                className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
              >
                No one matches those criteria yet. Try fewer or broader terms.
              </p>
            )
          ) : null}
        </section>

        {/* Match people to a need */}
        <section
          data-ocid="os.discovery.need_section"
          aria-label="Match people to a need"
          className="flex flex-col gap-3"
        >
          <h3 className="font-display text-lg font-medium tracking-tight text-foreground">
            Match people to a need
          </h3>
          <p className="text-sm text-muted-foreground">
            Describe a research need, or pick a project or task, and see who is
            most relevant — ranked, with the reason for each.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {NEED_MODES.map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                data-ocid={`os.discovery.need.${key}_tab`}
                aria-pressed={needMode === key}
                onClick={() => {
                  setNeedMode(key);
                  setNeedResults(null);
                }}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-smooth focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                  needMode === key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-foreground hover:bg-muted"
                }`}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          {needMode === "research" ? (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                What do you need help with?
              </span>
              <textarea
                data-ocid="os.discovery.need.research_input"
                value={researchNeed}
                onChange={(event) => setResearchNeed(event.target.value)}
                rows={2}
                placeholder="e.g. Mapping traditional water sources for a conservation report."
                className="w-full resize-none rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
            </label>
          ) : needMode === "project" ? (
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Project
              </span>
              <select
                data-ocid="os.discovery.need.project_select"
                value={selectedProject}
                onChange={(event) => {
                  setSelectedProject(event.target.value);
                  setSelectedTask("");
                }}
                className="min-h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <option value="">Choose a project…</option>
                {(projects.data ?? []).map((view) => (
                  <option
                    key={view.project.id.toString()}
                    value={view.project.id.toString()}
                  >
                    {view.project.title}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Project
                </span>
                <select
                  data-ocid="os.discovery.need.task_project_select"
                  value={selectedProject}
                  onChange={(event) => {
                    setSelectedProject(event.target.value);
                    setSelectedTask("");
                  }}
                  className="min-h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <option value="">Choose a project…</option>
                  {(projects.data ?? []).map((view) => (
                    <option
                      key={view.project.id.toString()}
                      value={view.project.id.toString()}
                    >
                      {view.project.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Task
                </span>
                <select
                  data-ocid="os.discovery.need.task_select"
                  value={selectedTask}
                  onChange={(event) => setSelectedTask(event.target.value)}
                  disabled={!selectedProject}
                  className="min-h-11 rounded-lg border border-input bg-card px-3 text-sm text-foreground disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <option value="">Choose a task…</option>
                  {(tasks.data ?? []).map((task) => (
                    <option key={task.id.toString()} value={task.id.toString()}>
                      {task.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <div>
            <button
              type="button"
              data-ocid="os.discovery.need_match_button"
              disabled={!needReady || matchNeed.isPending}
              onClick={runNeedMatch}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-smooth hover:opacity-90 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {matchNeed.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Target className="size-4" aria-hidden="true" />
              )}
              Find people for this need
            </button>
          </div>

          {matchNeed.isError ? (
            <p
              data-ocid="os.discovery.need.error_state"
              role="alert"
              className="text-sm text-destructive"
            >
              The match could not be completed. Please try again.
            </p>
          ) : needResults ? (
            needResults.length > 0 ? (
              <ul
                data-ocid="os.discovery.need.list"
                className="flex flex-col gap-3"
              >
                {needResults.map((match, index) => (
                  <MatchResultCard
                    key={`${match.kind}-${match.referenceId.toString()}`}
                    match={match}
                    index={index}
                  />
                ))}
              </ul>
            ) : (
              <p
                data-ocid="os.discovery.need.empty_state"
                className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
              >
                No one matches this need yet. Try describing it differently.
              </p>
            )
          ) : null}
        </section>

        {/* Assistant suggestions */}
        <section
          data-ocid="os.discovery.ai_section"
          aria-label="Assistant-suggested matches"
          className="flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-lg font-medium tracking-tight text-foreground">
              <Sparkles
                className="size-4 text-[oklch(var(--os2-violet))]"
                aria-hidden="true"
              />
              Suggested for you
            </h3>
            <span className="text-stamp text-muted-foreground">
              AI advisory only
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            The assistant suggests possible collaborators from shared skills,
            interests and needs. It never grants access or authority — you
            decide what is right.
          </p>

          {aiMatches.isLoading ? (
            <p
              data-ocid="os.discovery.ai.loading_state"
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Looking for suggestions…
            </p>
          ) : visibleAiMatches.length > 0 ? (
            <ul
              data-ocid="os.discovery.ai.list"
              className="flex flex-col gap-3"
            >
              {visibleAiMatches.map((match, index) => {
                const key = `${match.kind}-${match.referenceId.toString()}`;
                return (
                  <MatchResultCard
                    key={key}
                    match={match}
                    index={index}
                    isBusy={correctMatch.isPending}
                    onConfirm={() =>
                      correctMatch.mutate({
                        labelText: match.title,
                        kind: ExpertiseCorrectionKind.corrected,
                        note: "Confirmed as a relevant match.",
                      })
                    }
                    onCorrect={(note) =>
                      correctMatch.mutate({
                        labelText: match.title,
                        kind: ExpertiseCorrectionKind.corrected,
                        note,
                      })
                    }
                    onDismiss={() =>
                      setDismissed((prev) => new Set(prev).add(key))
                    }
                  />
                );
              })}
            </ul>
          ) : (
            <p
              data-ocid="os.discovery.ai.empty_state"
              className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground"
            >
              No suggestions right now. As you add skills and needs, the
              assistant will offer possible collaborators here.
            </p>
          )}
        </section>
      </div>
    </OsAppPage>
  );
}
