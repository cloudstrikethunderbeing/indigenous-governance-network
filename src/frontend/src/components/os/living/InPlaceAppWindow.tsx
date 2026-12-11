import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import {
  BookOpen,
  Calendar,
  ClipboardList,
  FileText,
  FolderOpen,
  Gavel,
  Languages,
  LayoutDashboard,
  MessagesSquare,
  Minus,
  Pencil,
  Rocket,
  Scale,
  ScrollText,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";

import {
  type AppOpenDirective,
  AppOpenMode,
  type NationId,
  type OrganizationPrefill,
  SovereignError,
  VoteChoice,
} from "@/backend";
import { findApp } from "@/components/os/appRegistry";
import CalendarAgendaView from "@/components/os/calendar/CalendarAgendaView";
import CalendarEventDetail from "@/components/os/calendar/CalendarEventDetail";
import ProjectTaskBoard from "@/components/os/collective/ProjectTaskBoard";
import FilesBrowser from "@/components/os/files/FilesBrowser";
import { useSampleNationId } from "@/components/os/files/useSampleNationId";
import ProposalDetail from "@/components/os/governance/ProposalDetail";
import ProposalList from "@/components/os/governance/ProposalList";
import {
  CensusBody,
  FoundingCouncilBody,
  LauncherBody,
  UndripBody,
} from "@/components/os/living/InPlaceOrgApps";
import TreasuryMetricCard from "@/components/os/treasury/TreasuryMetricCard";
import TreasuryTransactionList from "@/components/os/treasury/TreasuryTransactionList";
import { useGuardianDemoActive } from "@/data/guardianProgramDemo";
import {
  type SampleEvent,
  sampleEvents,
  sampleNationNotice,
  sampleTransactions,
  sampleTreasurySummary,
} from "@/data/sampleNation";
import { useNationProjects } from "@/hooks/useCollective";
import { useWindowActions } from "@/hooks/useLivingMode";
import {
  useCastNationVote,
  useDiscussionThreads,
  useNationDocuments,
  useNationMembers,
  useNationProposals,
  useNationTreasurySummary,
  useNationWorkspaceView,
} from "@/hooks/useSovereign";
import { useWindowState } from "@/hooks/useWindowState";
import { GuardianCalendarDemo } from "@/pages/os/CalendarAppPage";
import { GuardianDiscussionsDemo } from "@/pages/os/DiscussionsAppPage";
import { GuardianGovernanceDemo } from "@/pages/os/GovernanceAppPage";
import { LivingLanguagesArchive } from "@/pages/os/LivingLanguagesAppPage";
import { GuardianMembersDemo } from "@/pages/os/MembersAppPage";
import { GuardianProjectsDemo } from "@/pages/os/ProjectsAppPage";
import { GuardianTreasuryDemo } from "@/pages/os/TreasuryAppPage";

/**
 * An application opened from conversation (voice or typing) or by hand,
 * rendered in place inside Focus Mode. The bodies are the existing Work Mode
 * components — FilesBrowser, ProjectTaskBoard, the Calendar, Governance and
 * Treasury components — reading and writing the same records Work Mode uses.
 *
 * Opening needs no confirmation. Editing follows the caller's existing
 * permissions (`canEdit`), and the backend still enforces every rule. A vote
 * is consequential, so it is cast only after an explicit Confirm.
 *
 * The host keeps a closed window mounted but hidden, so unfinished drafts
 * (a task being typed, an open proposal) survive closing and reopening.
 */

const RENDERABLE: Record<string, { icon: LucideIcon; label: string }> = {
  dashboard: { icon: LayoutDashboard, label: "Dashboard" },
  files: { icon: FolderOpen, label: "Files" },
  governance: { icon: Gavel, label: "Governance" },
  constitution: { icon: ScrollText, label: "DAO Constitution" },
  discussions: { icon: MessagesSquare, label: "Discussions" },
  members: { icon: Users, label: "Members" },
  documents: { icon: FileText, label: "Documents" },
  calendar: { icon: Calendar, label: "Calendar" },
  treasury: { icon: Wallet, label: "Treasury" },
  projects: { icon: BookOpen, label: "Projects" },
  launcher: { icon: Rocket, label: "Launcher" },
  foundingCouncil: { icon: UserCheck, label: "Founding council" },
  census: { icon: ClipboardList, label: "Participation Census" },
  undrip: { icon: ScrollText, label: "UNDRIP Knowledge" },
  languages: { icon: Languages, label: "Living Languages" },
};

/** Whether a capability key can be rendered in place. */
export function isRenderableCapability(capabilityKey: string): boolean {
  return capabilityKey in RENDERABLE;
}

const ICON_BUTTON =
  "living-focus flex size-11 shrink-0 items-center justify-center rounded-lg text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]";

export default function InPlaceAppWindow({
  capabilityKey,
  nation,
  directive,
  canEdit,
  hidden = false,
  onClose,
}: {
  capabilityKey: string;
  nation: NationId | null;
  /** The open directive from conversation, when this window was opened by Kin. */
  directive?: AppOpenDirective | null;
  /** Whether the caller may edit this Nation's records. */
  canEdit: boolean;
  /** Hidden windows stay mounted so their drafts survive closing. */
  hidden?: boolean;
  onClose: () => void;
}) {
  // Minimized state lives in the shared window store, and every control runs
  // through the one shared executor (the same one Kin's directives use).
  const { mode: windowMode } = useWindowState(capabilityKey);
  const minimized = windowMode === "minimized";
  const { execute } = useWindowActions();
  const closeInPlace = () =>
    execute({ kind: "close", app: capabilityKey, onClose });
  const [editing, setEditing] = useState(
    canEdit && directive?.mode === AppOpenMode.edit,
  );
  const app = findApp(capabilityKey);
  const meta = RENDERABLE[capabilityKey];
  const Icon = meta?.icon ?? app?.icon ?? LayoutDashboard;
  const label = meta?.label ?? app?.label ?? "Application";

  // A new directive from conversation may ask to edit; never beyond permission.
  const directiveMode = directive?.mode;
  useEffect(() => {
    if (directiveMode === AppOpenMode.edit) setEditing(canEdit);
    if (directiveMode === AppOpenMode.view) setEditing(false);
  }, [directiveMode, canEdit]);

  const directiveNation = directive?.nation;
  const targetNation = directiveNation ?? nation;
  const editable = canEdit && editing;

  return (
    <section
      hidden={hidden}
      data-ocid={`living.window.${capabilityKey}`}
      data-window-mode={minimized ? "minimized" : "open"}
      aria-label={`${label} window`}
      className="sov-panel living-window mx-auto w-full max-w-2xl"
    >
      <header className="sov-panel-bar">
        <Icon
          className="size-4 shrink-0 text-[oklch(var(--living-cyan))]"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-base text-[oklch(var(--living-foreground))]">
            {label}
          </h2>
          <p className="truncate text-xs text-[oklch(var(--living-muted))]">
            {minimized
              ? "Minimized — choose Restore to reopen"
              : canEdit
                ? editing
                  ? "Editing — changes save to your Nation"
                  : "Viewing"
                : "View only"}
          </p>
        </div>
        {canEdit && !minimized ? (
          <button
            type="button"
            aria-pressed={editing}
            onClick={() => setEditing((current) => !current)}
            data-ocid={`living.window.edit_button.${capabilityKey}`}
            className="sov-notice-action inline-flex items-center gap-1.5"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            {editing ? "Done" : "Edit"}
          </button>
        ) : null}
        <button
          type="button"
          data-ocid={`living.window.minimize_button.${capabilityKey}`}
          aria-label={minimized ? `Restore ${label}` : `Minimize ${label}`}
          onClick={() =>
            execute({
              kind: minimized ? "restore" : "minimize",
              app: capabilityKey,
            })
          }
          className={ICON_BUTTON}
        >
          {minimized ? (
            <Icon className="size-4" aria-hidden="true" />
          ) : (
            <Minus className="size-4" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          data-ocid={`living.window.close_button.${capabilityKey}`}
          aria-label={`Close ${label}`}
          onClick={closeInPlace}
          className={ICON_BUTTON}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>

      <div
        hidden={minimized}
        data-ocid={`living.window.content.${capabilityKey}`}
        className="p-3"
      >
        <AppBody
          capabilityKey={capabilityKey}
          nation={targetNation}
          editable={editable}
          recordId={directive?.recordId ?? null}
          prefill={directive?.prefill ?? null}
        />
      </div>
    </section>
  );
}

/** The functional body for one capability, from the existing Work Mode parts. */
function AppBody({
  capabilityKey,
  nation,
  editable,
  recordId,
  prefill,
}: {
  capabilityKey: string;
  nation: NationId | null;
  editable: boolean;
  recordId: bigint | null;
  prefill: OrganizationPrefill | null;
}) {
  const { isAuthenticated } = useInternetIdentity();
  const sampleNationId = useSampleNationId();
  const nationId = nation ?? sampleNationId;
  const demoActive = useGuardianDemoActive();

  // During the guided Discovery, the six story apps show the isolated,
  // read-only Guardian Program records instead of live ones.
  if (demoActive) {
    switch (capabilityKey) {
      case "governance":
      case "constitution":
        return <GuardianGovernanceDemo />;
      case "discussions":
        return <GuardianDiscussionsDemo />;
      case "members":
        return <GuardianMembersDemo />;
      case "calendar":
        return <GuardianCalendarDemo />;
      case "treasury":
        return <GuardianTreasuryDemo />;
      case "projects":
        return <GuardianProjectsDemo />;
    }
  }

  if (!isAuthenticated) {
    return (
      <Empty
        ocid="living.window.signed_out"
        label="Sign in to open this application inside your conversation."
      />
    );
  }

  switch (capabilityKey) {
    case "dashboard":
      return <DashboardBody nation={nationId} />;
    case "governance":
    case "constitution":
      return (
        <GovernanceBody
          nation={nationId}
          editable={editable}
          recordId={recordId}
        />
      );
    case "discussions":
      return <DiscussionsBody nation={nationId} />;
    case "members":
      return <MembersBody nation={nationId} />;
    case "documents":
      return <DocumentsBody nation={nationId} />;
    case "calendar":
      return (
        <CalendarBody
          nation={nationId}
          editable={editable}
          recordId={recordId}
        />
      );
    case "treasury":
      return <TreasuryBody />;
    case "launcher":
      return <LauncherBody prefill={prefill} />;
    case "foundingCouncil":
      return nation === null ? (
        <Empty label="Launch or choose an organization to see its founding council." />
      ) : (
        <FoundingCouncilBody nation={nation} />
      );
    case "census":
      return <CensusBody nation={nationId} />;
    case "undrip":
      return <UndripBody />;
    case "languages":
      return <LivingLanguagesArchive nationId={nation} />;
    case "files":
      return <FilesBrowser nationId={nationId} readOnly={!editable} />;
    case "projects":
      return (
        <ProjectsBody
          nation={nationId}
          editable={editable}
          recordId={recordId}
        />
      );
    default:
      return (
        <Empty label="This application is not available inside the conversation yet." />
      );
  }
}

const VOTE_LABEL: Record<VoteChoice, string> = {
  [VoteChoice.inFavor]: "in favour",
  [VoteChoice.against]: "against",
  [VoteChoice.abstain]: "abstain",
};

function voteErrorMessage(error: SovereignError): string {
  switch (error) {
    case SovereignError.notAuthorized:
      return "Not recorded: you are not eligible to vote on this proposal, or voting is closed.";
    case SovereignError.unknownProposal:
      return "Not recorded: this proposal could not be found.";
    default:
      return "Not recorded: your vote could not be saved. Please try again.";
  }
}

/** Governance: the existing proposal list and detail, with an approval step for votes. */
function GovernanceBody({
  nation,
  editable,
  recordId,
}: {
  nation: NationId;
  editable: boolean;
  recordId: bigint | null;
}) {
  const proposals = useNationProposals(nation);
  const castVote = useCastNationVote();
  const [selectedId, setSelectedId] = useState<bigint | null>(recordId);
  const [pendingVote, setPendingVote] = useState<VoteChoice | null>(null);
  const [recorded, setRecorded] = useState<VoteChoice | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);

  useEffect(() => {
    if (recordId !== null) setSelectedId(recordId);
  }, [recordId]);

  const list = proposals.data ?? [];
  const selected = list.find((p) => p.id === selectedId) ?? null;

  function confirmVote() {
    if (!selected || pendingVote === null) return;
    const choice = pendingVote;
    setVoteError(null);
    castVote.mutate(
      { proposal: selected.id, choice },
      {
        onSuccess: (result) => {
          setPendingVote(null);
          if (result.__kind__ === "ok") setRecorded(choice);
          else setVoteError(voteErrorMessage(result.err));
        },
        onError: () =>
          setVoteError("Not recorded: your vote could not be saved."),
      },
    );
  }

  if (proposals.isLoading) return <Loading label="Loading proposals…" />;
  if (list.length === 0) return <Empty label="No proposals yet." />;

  if (!selected) {
    return (
      <ProposalList
        proposals={list}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          setRecorded(null);
          setVoteError(null);
        }}
      />
    );
  }

  return (
    <div className="space-y-3" data-ocid="living.window.governance">
      <button
        type="button"
        onClick={() => {
          setSelectedId(null);
          setPendingVote(null);
        }}
        data-ocid="living.window.governance.back_button"
        className="sov-notice-action"
      >
        All proposals
      </button>
      <ProposalDetail
        proposal={selected}
        nation={nation}
        readOnly={!editable}
        onVote={(choice) => {
          setVoteError(null);
          setPendingVote(choice);
        }}
        isVoting={castVote.isPending}
        voteError={voteError}
        recordedChoice={recorded}
      />
      {pendingVote !== null ? (
        <section
          className="sov-notice"
          aria-label="Confirm your vote"
          data-ocid="living.window.governance.vote_dialog"
        >
          <p className="break-words text-sm leading-relaxed">
            Cast a vote {VOTE_LABEL[pendingVote]} of “{selected.title}”? Your
            Nation's governance rules decide whether it counts.
          </p>
          <div className="sov-notice-actions">
            <button
              type="button"
              disabled={castVote.isPending}
              onClick={() => setPendingVote(null)}
              data-ocid="living.window.governance.vote_cancel_button"
              className="sov-notice-action"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={castVote.isPending}
              onClick={confirmVote}
              data-ocid="living.window.governance.vote_confirm_button"
              className="sov-notice-action border-[oklch(var(--sov-notice-mark))] font-semibold"
            >
              {castVote.isPending ? "Recording…" : "Confirm vote"}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/** Calendar: the existing agenda and event detail, as in Work Mode. */
function CalendarBody({
  nation,
  editable,
  recordId,
}: {
  nation: NationId;
  editable: boolean;
  recordId: bigint | null;
}) {
  const findEvent = (id: bigint | null): SampleEvent | null =>
    id === null
      ? null
      : (sampleEvents.find((e) => e.id === Number(id)) ?? null);
  const [selected, setSelected] = useState<SampleEvent | null>(() =>
    findEvent(recordId),
  );

  useEffect(() => {
    if (recordId === null) return;
    const match = sampleEvents.find((e) => e.id === Number(recordId));
    if (match) setSelected(match);
  }, [recordId]);

  return (
    <div className="space-y-3" data-ocid="living.window.calendar">
      <SampleNotice />
      {selected ? (
        <CalendarEventDetail
          event={selected}
          nation={nation}
          readOnly={!editable}
          onBack={() => setSelected(null)}
        />
      ) : (
        <CalendarAgendaView events={sampleEvents} onSelectEvent={setSelected} />
      )}
    </div>
  );
}

/** Treasury: the existing metric cards and ledger, as in Work Mode. */
function TreasuryBody() {
  return (
    <div className="space-y-3" data-ocid="living.window.treasury">
      <SampleNotice />
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <TreasuryMetricCard
          id="income"
          label="Total income"
          value={sampleTreasurySummary.totalIncome}
          note="Grants and services received."
          icon={TrendingUp}
          tone="income"
        />
        <TreasuryMetricCard
          id="expense"
          label="Total expense"
          value={sampleTreasurySummary.totalExpense}
          note="Research and operations spending."
          icon={TrendingDown}
          tone="expense"
        />
        <TreasuryMetricCard
          id="balance"
          label="Balance"
          value={sampleTreasurySummary.balance}
          note="Income less expense."
          icon={Scale}
          tone="balance"
        />
      </dl>
      <TreasuryTransactionList transactions={sampleTransactions} />
    </div>
  );
}

/** Projects: pick a project, then its existing task board. */
function ProjectsBody({
  nation,
  editable,
  recordId,
}: {
  nation: NationId;
  editable: boolean;
  recordId: bigint | null;
}) {
  const projects = useNationProjects(nation);
  const members = useNationMembers(nation);
  const [openId, setOpenId] = useState<bigint | null>(recordId);

  useEffect(() => {
    if (recordId !== null) setOpenId(recordId);
  }, [recordId]);

  const list = projects.data ?? [];
  const open = list.find((view) => view.project.id === openId) ?? null;

  if (projects.isLoading) return <Loading label="Loading projects…" />;
  if (list.length === 0) return <Empty label="No projects yet." />;

  if (!open) {
    return (
      <ul data-ocid="living.window.projects" className="space-y-2">
        {list.map((view, index) => (
          <li key={view.project.id.toString()}>
            <button
              type="button"
              onClick={() => setOpenId(view.project.id)}
              data-ocid={`living.window.projects.item.${index + 1}`}
              className="living-focus flex min-h-[44px] w-full flex-col items-start rounded-xl border border-[oklch(var(--living-border)/0.7)] px-3 py-2 text-left transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)]"
            >
              <span className="text-sm font-medium text-[oklch(var(--living-foreground))]">
                {view.project.title}
              </span>
              <span className="text-xs text-[oklch(var(--living-muted))]">
                {view.tasks.length} tasks
              </span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-3" data-ocid="living.window.project">
      <button
        type="button"
        onClick={() => setOpenId(null)}
        data-ocid="living.window.projects.back_button"
        className="sov-notice-action"
      >
        All projects
      </button>
      <h3 className="font-display text-lg text-[oklch(var(--living-foreground))]">
        {open.project.title}
      </h3>
      <ProjectTaskBoard
        projectId={open.project.id}
        tasks={open.tasks}
        members={members.data ?? []}
        readOnly={!editable}
      />
    </div>
  );
}

function DashboardBody({ nation }: { nation: NationId }) {
  const view = useNationWorkspaceView(nation);
  const proposals = useNationProposals(nation);
  const members = useNationMembers(nation);
  const treasury = useNationTreasurySummary(nation);
  const openProposals = (proposals.data ?? []).filter(
    (proposal) => proposal.status === "open",
  ).length;

  return (
    <div data-ocid="living.window.dashboard" className="space-y-3">
      <p className="text-sm text-[oklch(var(--living-muted))]">
        {view.data?.nation.name ?? "Your Nation"} at a glance.
      </p>
      <dl className="grid grid-cols-3 gap-2">
        <Stat label="Members" value={(members.data ?? []).length} />
        <Stat label="Open proposals" value={openProposals} />
        <Stat
          label="Treasury"
          value={treasury.data ? treasury.data.balance.toLocaleString() : "—"}
        />
      </dl>
    </div>
  );
}

function DiscussionsBody({ nation }: { nation: NationId }) {
  const threads = useDiscussionThreads(nation);
  const list = threads.data ?? [];
  if (threads.isLoading) return <Loading label="Loading discussions…" />;
  if (list.length === 0) return <Empty label="No discussions yet." />;
  return (
    <ul data-ocid="living.window.discussions" className="space-y-2">
      {list.slice(0, 8).map((thread) => (
        <li key={thread.id.toString()} className={ROW}>
          {thread.title}
        </li>
      ))}
    </ul>
  );
}

function MembersBody({ nation }: { nation: NationId }) {
  const members = useNationMembers(nation);
  const list = members.data ?? [];
  if (members.isLoading) return <Loading label="Loading members…" />;
  if (list.length === 0) return <Empty label="No members yet." />;
  return (
    <ul data-ocid="living.window.members" className="space-y-2">
      {list.slice(0, 12).map((member) => (
        <li
          key={member.id.toString()}
          className={`${ROW} flex items-center justify-between gap-2`}
        >
          <span className="min-w-0 truncate">{member.displayName}</span>
          <span className="shrink-0 text-xs text-[oklch(var(--living-muted))]">
            {member.roleLabel}
          </span>
        </li>
      ))}
    </ul>
  );
}

function DocumentsBody({ nation }: { nation: NationId }) {
  const documents = useNationDocuments(nation);
  const list = documents.data ?? [];
  if (documents.isLoading) return <Loading label="Loading documents…" />;
  if (list.length === 0) return <Empty label="No documents yet." />;
  return (
    <ul data-ocid="living.window.documents" className="space-y-2">
      {list.slice(0, 8).map((document) => (
        <li key={document.id.toString()} className={ROW}>
          <p className="font-medium">{document.title}</p>
          <p className="mt-0.5 line-clamp-2 text-xs text-[oklch(var(--living-muted))]">
            {document.body}
          </p>
        </li>
      ))}
    </ul>
  );
}

const ROW =
  "rounded-xl border border-[oklch(var(--living-border)/0.7)] px-3 py-2 text-sm text-[oklch(var(--living-foreground))]";

function SampleNotice() {
  return (
    <p className="rounded-md border border-dashed border-[oklch(var(--living-border))] px-3 py-2 font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
      {sampleNationNotice}
    </p>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-[oklch(var(--living-border)/0.7)] px-3 py-2">
      <dt className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-faint))]">
        {label}
      </dt>
      <dd className="mt-0.5 truncate text-sm font-semibold text-[oklch(var(--living-foreground))]">
        {value}
      </dd>
    </div>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <p
      data-ocid="living.window.loading_state"
      aria-live="polite"
      className="py-6 text-center text-sm text-[oklch(var(--living-muted))]"
    >
      {label}
    </p>
  );
}

function Empty({
  label,
  ocid = "living.window.empty_state",
}: {
  label: string;
  ocid?: string;
}) {
  return (
    <p
      data-ocid={ocid}
      className="rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-6 text-center text-sm text-[oklch(var(--living-muted))]"
    >
      {label}
    </p>
  );
}
