import { useMemo, useState } from "react";

import { ActionKind, type ActionLogEntry, type NationId } from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import { useSampleNationId } from "@/components/os/files/useSampleNationId";
import { useActionKinds, useActionLog } from "@/hooks/useCollective";

/** Plain-language name for each recorded action kind. */
const KIND_LABEL: Record<ActionKind, string> = {
  [ActionKind.share]: "Share",
  [ActionKind.permissionCheck]: "Permission check",
  [ActionKind.crossNationApproval]: "Cross-Nation approval",
  [ActionKind.roleChange]: "Role change",
  [ActionKind.aiSuggestedAction]: "AI-suggested action",
};

/** A short, non-technical name for a person, e.g. "Member 4F2A". */
function personLabel(principal: ActionLogEntry["actorPrincipal"]): string {
  const text = principal.toText();
  if (text.length === 0) return "A member";
  const tail = text
    .replace(/[^a-z0-9]/gi, "")
    .slice(-4)
    .toUpperCase();
  return tail.length > 0 ? `Member ${tail}` : "A member";
}

/** A short date and time, e.g. "Apr 11, 2026, 10:42". */
function formatDateTime(timestamp: bigint): string {
  const date = new Date(Number(timestamp / 1_000_000n));
  if (Number.isNaN(date.getTime())) return "Time not recorded";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** The accent colour class for a kind's marker dot. */
function kindDotClass(kind: ActionKind): string {
  switch (kind) {
    case ActionKind.share:
      return "bg-[oklch(var(--os2-cyan))]";
    case ActionKind.permissionCheck:
      return "bg-[oklch(var(--os2-violet))]";
    case ActionKind.crossNationApproval:
      return "bg-[oklch(var(--os2-live))]";
    case ActionKind.roleChange:
      return "bg-[oklch(var(--os2-gold))]";
    case ActionKind.aiSuggestedAction:
      return "bg-[oklch(var(--os2-preview))]";
    default:
      return "bg-[oklch(var(--os2-faint))]";
  }
}

/**
 * The Action Log app: a read-only, Nation-scoped record of shares, permission
 * checks, cross-Nation approvals, role changes and AI-suggested actions. Each
 * entry shows who acted, when, what it targeted and the outcome. The log is
 * append-only in the backend, so this screen offers no edit or delete control.
 */
export default function ActionLogAppPage() {
  const sampleNationId = useSampleNationId();

  // Work Mode always reads the built-in sample Nation's log, which the backend
  // keeps read-only. Resolution never depends on sign-in state or on any Nation
  // the caller created through the launcher.
  const nationId: NationId = sampleNationId;

  const kindsQuery = useActionKinds();
  const logQuery = useActionLog(nationId);

  const [selectedKind, setSelectedKind] = useState<ActionKind | null>(null);

  const kinds = kindsQuery.data ?? [];
  const entries = logQuery.data ?? [];

  const visibleEntries = useMemo(() => {
    if (selectedKind === null) return entries;
    return entries.filter((entry) => entry.kind === selectedKind);
  }, [entries, selectedKind]);

  const countFor = (kind: ActionKind) =>
    entries.filter((entry) => entry.kind === kind).length;

  return (
    <OsAppPage appKey="action-log">
      <div className="space-y-5">
        <header className="space-y-2">
          <p className="text-stamp text-[oklch(var(--os2-cyan))]">Action Log</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-[oklch(var(--os2-foreground))]">
            Transparent activity
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[oklch(var(--os2-muted))]">
            A clear, permanent record of shares, permission checks, cross-Nation
            approvals, role changes and AI-suggested actions. Entries are kept
            as written and cannot be edited or removed.
          </p>
          <div className="rule-accent" />
        </header>

        {/* Filter by action kind */}
        <section
          aria-label="Filter by action kind"
          data-ocid="action_log.filter.section"
          className="space-y-2"
        >
          <p className="text-stamp text-[oklch(var(--os2-faint))]">
            Filter by kind
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid="action_log.filter.tab.all"
              aria-pressed={selectedKind === null}
              onClick={() => setSelectedKind(null)}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-medium transition-smooth ${
                selectedKind === null
                  ? "border-[oklch(var(--os2-cyan))] bg-[oklch(var(--os2-cyan-soft))] text-[oklch(var(--os2-cyan))]"
                  : "border-[oklch(var(--os2-border))] text-[oklch(var(--os2-muted))] hover:border-[oklch(var(--os2-border-strong))] hover:text-[oklch(var(--os2-foreground))]"
              }`}
            >
              All
              <span className="text-tabular text-xs opacity-70">
                {entries.length}
              </span>
            </button>
            {kinds.map((kind) => {
              const active = selectedKind === kind;
              return (
                <button
                  key={kind}
                  type="button"
                  data-ocid={`action_log.filter.tab.${kind}`}
                  aria-pressed={active}
                  onClick={() => setSelectedKind(kind)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-medium transition-smooth ${
                    active
                      ? "border-[oklch(var(--os2-cyan))] bg-[oklch(var(--os2-cyan-soft))] text-[oklch(var(--os2-cyan))]"
                      : "border-[oklch(var(--os2-border))] text-[oklch(var(--os2-muted))] hover:border-[oklch(var(--os2-border-strong))] hover:text-[oklch(var(--os2-foreground))]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${kindDotClass(kind)}`}
                  />
                  {KIND_LABEL[kind]}
                  <span className="text-tabular text-xs opacity-70">
                    {countFor(kind)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* The log itself */}
        {logQuery.isLoading ? (
          <div
            data-ocid="action_log.loading_state"
            className="space-y-2"
            aria-busy="true"
          >
            {Array.from({ length: 4 }, (_, i) => `skeleton-${i}`).map((id) => (
              <div
                key={id}
                className="h-24 animate-pulse rounded-lg border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface))]"
              />
            ))}
          </div>
        ) : logQuery.isError ? (
          <div
            data-ocid="action_log.error_state"
            className="rounded-lg border border-dashed border-[oklch(var(--os2-preview))] bg-[oklch(var(--os2-preview)/0.1)] p-4 text-sm text-[oklch(var(--os2-preview))]"
          >
            <p className="font-medium">The log could not be loaded.</p>
            <button
              type="button"
              data-ocid="action_log.retry_button"
              onClick={() => void logQuery.refetch()}
              className="mt-3 inline-flex min-h-[44px] items-center rounded-lg border border-[oklch(var(--os2-preview))] px-4 text-sm font-semibold transition-smooth hover:bg-[oklch(var(--os2-preview)/0.12)]"
            >
              Try again
            </button>
          </div>
        ) : visibleEntries.length === 0 ? (
          <div
            data-ocid="action_log.empty_state"
            className="rounded-lg border border-dashed border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface))] p-8 text-center"
          >
            <p className="font-display text-lg font-medium text-[oklch(var(--os2-foreground))]">
              {selectedKind === null
                ? "Nothing recorded yet"
                : `No ${KIND_LABEL[selectedKind].toLowerCase()} entries yet`}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-[oklch(var(--os2-muted))]">
              {selectedKind === null
                ? "Shares, permission checks and role changes will appear here as they happen."
                : "Choose another kind, or view all activity."}
            </p>
            {selectedKind !== null && (
              <button
                type="button"
                data-ocid="action_log.empty_state.show_all_button"
                onClick={() => setSelectedKind(null)}
                className="mt-4 inline-flex min-h-[44px] items-center rounded-lg border border-[oklch(var(--os2-border))] px-4 text-sm font-semibold text-[oklch(var(--os2-foreground))] transition-smooth hover:border-[oklch(var(--os2-border-strong))]"
              >
                View all activity
              </button>
            )}
          </div>
        ) : (
          <ol
            data-ocid="action_log.list"
            className="space-y-2"
            aria-label="Recorded actions"
          >
            {visibleEntries.map((entry, index) => (
              <li
                key={entry.id.toString()}
                data-ocid={`action_log.item.${index + 1}`}
                className="rounded-lg border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface))] p-4"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span
                    aria-hidden="true"
                    className={`size-2 shrink-0 rounded-full ${kindDotClass(entry.kind)}`}
                  />
                  <span className="text-stamp text-[oklch(var(--os2-cyan))]">
                    {KIND_LABEL[entry.kind]}
                  </span>
                  <span className="text-tabular text-xs text-[oklch(var(--os2-faint))]">
                    {formatDateTime(entry.timestamp)}
                  </span>
                </div>

                <p className="mt-2 break-words text-sm font-medium text-[oklch(var(--os2-foreground))]">
                  {entry.targetDescription}
                </p>

                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="text-stamp text-[oklch(var(--os2-faint))]">
                      Who
                    </dt>
                    <dd className="truncate text-[oklch(var(--os2-muted))]">
                      {personLabel(entry.actorPrincipal)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-stamp text-[oklch(var(--os2-faint))]">
                      Outcome
                    </dt>
                    <dd className="break-words text-[oklch(var(--os2-muted))]">
                      {entry.outcome}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
        )}

        <p className="text-xs leading-relaxed text-[oklch(var(--os2-faint))]">
          This log is read-only. Entries are added as actions happen and are
          never changed or deleted, so the record stays trustworthy.
        </p>
      </div>
    </OsAppPage>
  );
}
