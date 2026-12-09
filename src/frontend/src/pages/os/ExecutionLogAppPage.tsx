import { CapabilityOutcome } from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import ExecutionLogPanel, {
  OUTCOME_STYLE,
} from "@/components/os/living/ExecutionLogPanel";
import { useMyCapabilityInvocations } from "@/hooks/useEngine";

/** The outcomes shown in the summary strip, in a fixed, meaningful order. */
const SUMMARY_OUTCOMES: CapabilityOutcome[] = [
  CapabilityOutcome.succeeded,
  CapabilityOutcome.permissionDenied,
  CapabilityOutcome.needsConfirmation,
  CapabilityOutcome.duplicateSuppressed,
  CapabilityOutcome.failed,
];

/**
 * The Execution Log app: a transparent, read-only record of every action the
 * Sidekick carried out for the caller. Each entry shows the capability, the
 * arguments it used, the outcome, a plain-language explanation and the time.
 * The backend keeps this log append-only, so the screen offers no control that
 * changes or deletes an entry.
 */
export default function ExecutionLogAppPage() {
  const invocationsQuery = useMyCapabilityInvocations();
  const entries = invocationsQuery.data ?? [];

  const countFor = (outcome: CapabilityOutcome) =>
    entries.filter((entry) => entry.outcome === outcome).length;

  return (
    <OsAppPage appKey="execution-log">
      <div className="space-y-5">
        <header className="space-y-2">
          <p className="text-stamp text-[oklch(var(--living-cyan))]">
            Execution Log
          </p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-[oklch(var(--living-foreground))]">
            What the Sidekick did
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            Every action the Sidekick carried out for you, newest first — who
            asked, what it did, the arguments it used, the outcome and a plain
            explanation. Entries are kept as written and cannot be edited or
            removed.
          </p>
          <div className="rule-accent" />
        </header>

        {entries.length > 0 ? (
          <section
            aria-label="Outcome summary"
            data-ocid="execution_log.summary.section"
            className="flex flex-wrap gap-2"
          >
            {SUMMARY_OUTCOMES.map((outcome) => (
              <span
                key={outcome}
                data-ocid={`execution_log.summary.${outcome}`}
                className="inline-flex items-center gap-2 rounded-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 py-1.5 text-xs text-[oklch(var(--living-muted))]"
              >
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${OUTCOME_STYLE[outcome].dot}`}
                />
                {OUTCOME_STYLE[outcome].label}
                <span className="text-tabular font-semibold text-[oklch(var(--living-foreground))]">
                  {countFor(outcome)}
                </span>
              </span>
            ))}
          </section>
        ) : null}

        {invocationsQuery.isLoading ? (
          <div
            data-ocid="execution_log.loading_state"
            className="space-y-2"
            aria-busy="true"
          >
            {Array.from({ length: 4 }, (_, i) => `skeleton-${i}`).map((id) => (
              <div
                key={id}
                className="h-28 animate-pulse rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))]"
              />
            ))}
          </div>
        ) : invocationsQuery.isError ? (
          <div
            data-ocid="execution_log.error_state"
            className="rounded-xl border border-dashed border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] p-4 text-sm text-[oklch(var(--living-gold))]"
          >
            <p className="font-medium">
              The execution log could not be loaded.
            </p>
            <button
              type="button"
              data-ocid="execution_log.retry_button"
              onClick={() => void invocationsQuery.refetch()}
              className="living-focus mt-3 inline-flex min-h-[44px] items-center rounded-lg border border-[oklch(var(--living-gold)/0.5)] px-4 text-sm font-semibold transition-smooth hover:bg-[oklch(var(--living-gold-soft))]"
            >
              Try again
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div
            data-ocid="execution_log.empty_state"
            className="rounded-xl border border-dashed border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-8 text-center"
          >
            <span
              aria-hidden="true"
              className="mx-auto flex size-12 items-center justify-center rounded-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))]"
            >
              <span className="size-3 rounded-full bg-[oklch(var(--living-cyan))]" />
            </span>
            <p className="mt-4 font-display text-lg font-medium text-[oklch(var(--living-foreground))]">
              Nothing has run yet
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[oklch(var(--living-muted))]">
              When the Sidekick carries out an action for you, it will appear
              here with what it did, the outcome and a plain explanation.
            </p>
          </div>
        ) : (
          <ol
            data-ocid="execution_log.list"
            className="space-y-2"
            aria-label="Recorded actions, newest first"
          >
            {entries.map((entry, index) => (
              <ExecutionLogPanel
                key={entry.id.toString()}
                entry={entry}
                index={index}
              />
            ))}
          </ol>
        )}

        <p className="text-xs leading-relaxed text-[oklch(var(--living-faint))]">
          This log is read-only. Entries are added as actions happen and are
          never changed or deleted, so the record stays trustworthy.
        </p>
      </div>
    </OsAppPage>
  );
}
