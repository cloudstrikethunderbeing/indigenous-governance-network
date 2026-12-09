import {
  AlertTriangle,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Loader2,
  Mic,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";

import { ProviderActivationState } from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import {
  UsageLimitsEditor,
  describeWindow,
  formatWhen,
  limitReachedMessage,
} from "@/components/os/settings/InferenceUsagePanel";
import { Button } from "@/components/ui/button";
import { useCapabilityReport } from "@/hooks/useEngine";
import {
  useIntelligenceConfig,
  useIntelligenceConnectionStatus,
  useMyMeteringSummary,
  useMyUsageAllowance,
  useTestProviderConnection,
  useUsageOverview,
} from "@/hooks/useIntelligence";
import { useIsCallerAdmin } from "@/hooks/useQueries";
import { cn } from "@/lib/utils";
import { useState } from "react";

/**
 * Usage & Metering — the signed-in person's requests, tokens, estimated cost,
 * remaining quota and voice usage, plus the Nation-wide totals and the global
 * spending cap for administrators. It also shows a concise native connection
 * status with a retry action and a plain-language report of what is real,
 * unverified and unavailable. The prepared usage-based subscription tiers are
 * shown as clearly labelled descriptions only: there is no purchase, checkout
 * or payment action anywhere on this page.
 */

/** Format a micro-unit cost (1_000_000 micros = 1 unit) as a short currency string. */
function formatMicros(micros: bigint): string {
  const whole = Number(micros) / 1_000_000;
  if (whole === 0) return "$0.00";
  if (whole < 0.01) return "<$0.01";
  return `$${whole.toFixed(2)}`;
}

/** Format a bigint count with thousands separators. */
function formatCount(value: bigint): string {
  return Number(value).toLocaleString("en-US");
}

/** The percentage of a budget already used, clamped to 0–100. */
function usedPercent(used: bigint, remaining: bigint): number {
  const total = used + remaining;
  if (total <= 0n) return 0;
  const pct = (Number(used) / Number(total)) * 100;
  return Math.min(100, Math.max(0, Math.round(pct)));
}

/** A single labelled metric inside a stat card. */
function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-stamp text-[oklch(var(--living-muted))]">{label}</p>
      <p className="mt-1 truncate font-display text-2xl font-medium tracking-tight text-[oklch(var(--living-foreground))]">
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 text-xs text-[oklch(var(--living-faint))]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A thin usage meter with a label and remaining figure. */
function Meter({
  label,
  used,
  remaining,
  unit,
}: {
  label: string;
  used: bigint;
  remaining: bigint;
  unit: string;
}) {
  const pct = usedPercent(used, remaining);
  const tone =
    pct >= 90
      ? "oklch(var(--living-intel-meter-over))"
      : pct >= 70
        ? "oklch(var(--living-intel-meter-warn))"
        : "oklch(var(--living-intel-meter-fill))";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-[oklch(var(--living-foreground))]">
          {label}
        </span>
        <span className="text-tabular text-xs text-[oklch(var(--living-muted))]">
          {formatCount(remaining)} {unit} left
        </span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[oklch(var(--living-intel-meter-track))]">
        <div
          className="h-full rounded-full transition-[width] duration-500"
          style={{ width: `${pct}%`, backgroundColor: tone }}
          aria-hidden="true"
        />
      </div>
      <span className="sr-only">
        {label}: {pct}% used
      </span>
    </div>
  );
}

/** The prepared usage-based subscription tiers, described only. */
const preparedTiers = [
  {
    name: "Community",
    summary: "For a single Nation finding its footing.",
    detail:
      "A modest monthly request allowance and token budget per person, with the deterministic fallback always available at no cost.",
  },
  {
    name: "Nation",
    summary: "For an active Nation running daily conversations.",
    detail:
      "A larger shared request allowance and token budget across members, with voice minutes metered alongside text.",
  },
  {
    name: "Federation",
    summary: "For several Nations collaborating together.",
    detail:
      "The highest shared allowance, pooled across participating Nations, with the global spending cap still enforced.",
  },
];

/** A concise native connection status with a retry action. */
function ConnectionStatus() {
  const connection = useIntelligenceConnectionStatus();
  const test = useTestProviderConnection();
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [testOk, setTestOk] = useState<boolean | null>(null);

  const status = connection.data;
  const connected =
    status?.connected === true &&
    status.activation === ProviderActivationState.active;

  function retry() {
    setTestMessage(null);
    setTestOk(null);
    if (!status) {
      void connection.refetch();
      return;
    }
    test.mutate(status.provider, {
      onSuccess: (result) => {
        const ok = result.__kind__ === "succeeded";
        setTestOk(ok);
        setTestMessage(
          ok
            ? "Connection succeeded."
            : result.__kind__ === "failed"
              ? result.failed.message
              : "The connection could not be verified.",
        );
        void connection.refetch();
      },
      onError: () => {
        setTestOk(false);
        setTestMessage("The test could not run. Please try again.");
      },
    });
  }

  const busy = connection.isFetching || test.isPending;

  return (
    <div
      data-ocid="usage.connection.panel"
      className={cn(
        "flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between",
        connected
          ? "border-[oklch(var(--living-intel-source-active)/0.45)] bg-[oklch(var(--living-intel-source-active-soft))]"
          : "border-[oklch(var(--living-intel-source-blocked)/0.45)] bg-[oklch(var(--living-intel-source-blocked-soft))]",
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {connected ? (
          <CircleCheck
            className="mt-0.5 size-5 shrink-0 text-[oklch(var(--living-intel-health-ok))]"
            aria-hidden="true"
          />
        ) : (
          <CircleAlert
            className="mt-0.5 size-5 shrink-0 text-[oklch(var(--living-intel-health-error))]"
            aria-hidden="true"
          />
        )}
        <div className="min-w-0">
          <p
            data-ocid="usage.connection.state"
            className="text-sm font-medium text-[oklch(var(--living-foreground))]"
          >
            {connection.isLoading
              ? "Checking the connection…"
              : connected
                ? "Native intelligence is connected"
                : "Native intelligence is unavailable"}
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            {status
              ? `${status.providerLabel} · ${status.model || "no model selected"}`
              : "No provider is configured yet."}
          </p>
          {!connected && status?.reason ? (
            <p
              data-ocid="usage.connection.reason"
              className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-intel-health-warn))]"
            >
              {status.reason}
            </p>
          ) : null}
          {testMessage ? (
            <p
              data-ocid="usage.connection.test_result"
              className={cn(
                "mt-1 text-sm leading-relaxed",
                testOk
                  ? "text-[oklch(var(--living-intel-health-ok))]"
                  : "text-[oklch(var(--living-intel-health-error))]",
              )}
            >
              {testMessage}
            </p>
          ) : null}
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        data-ocid="usage.connection.retry_button"
        onClick={retry}
        disabled={busy}
        className="h-11 shrink-0 rounded-md"
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <RotateCcw className="size-4" aria-hidden="true" />
        )}
        Retry
      </Button>
    </div>
  );
}

/** A plain-language report of what is real, unverified and unavailable. */
function RealityReport() {
  const report = useCapabilityReport();

  if (report.isLoading) {
    return (
      <p
        data-ocid="usage.reality.loading_state"
        className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Reading the capability report…
      </p>
    );
  }

  if (report.isError || !report.data) {
    return (
      <p
        data-ocid="usage.reality.error_state"
        className="text-sm text-[oklch(var(--living-muted))]"
      >
        The capability report is not available right now.
      </p>
    );
  }

  const data = report.data;
  const real = data.entries.filter((e) => e.status === "real");
  const unverified = data.entries.filter(
    (e) => e.status === "modelAssisted" || e.status === "deterministicFallback",
  );
  const unavailable = data.entries.filter((e) => e.status === "simulated");

  const groups: {
    key: string;
    title: string;
    icon: React.ReactNode;
    tone: string;
    items: typeof data.entries;
    empty: string;
  }[] = [
    {
      key: "real",
      title: "Real and working",
      icon: <CircleCheck className="size-4" aria-hidden="true" />,
      tone: "text-[oklch(var(--living-intel-health-ok))]",
      items: real,
      empty: "No capability is fully verified yet.",
    },
    {
      key: "unverified",
      title: "Unverified or model-assisted",
      icon: <CircleHelp className="size-4" aria-hidden="true" />,
      tone: "text-[oklch(var(--living-intel-health-warn))]",
      items: unverified,
      empty: "Nothing is currently model-assisted or on the fallback.",
    },
    {
      key: "unavailable",
      title: "Not available",
      icon: <CircleAlert className="size-4" aria-hidden="true" />,
      tone: "text-[oklch(var(--living-intel-health-error))]",
      items: unavailable,
      empty: "Every listed capability is available.",
    },
  ];

  return (
    <div className="space-y-4">
      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-3">
          <dt className="text-xs text-[oklch(var(--living-faint))]">Model</dt>
          <dd className="mt-0.5 break-words font-mono text-sm text-[oklch(var(--living-foreground))]">
            {data.inferenceModel || "None selected"}
          </dd>
        </div>
        <div className="rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-3">
          <dt className="text-xs text-[oklch(var(--living-faint))]">
            Estimated cost
          </dt>
          <dd className="mt-0.5 font-mono text-sm text-[oklch(var(--living-foreground))]">
            {formatMicros(data.estimatedCostMicros)}
          </dd>
        </div>
        <div className="rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-3">
          <dt className="text-xs text-[oklch(var(--living-faint))]">
            Answer source
          </dt>
          <dd className="mt-0.5 text-sm text-[oklch(var(--living-foreground))]">
            {data.inferenceSource === "inference"
              ? "Live model"
              : "Deterministic fallback"}
          </dd>
        </div>
      </dl>

      <div className="grid gap-3 lg:grid-cols-3">
        {groups.map((group) => (
          <div
            key={group.key}
            data-ocid={`usage.reality.${group.key}`}
            className="rounded-md border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel-alt))] p-3"
          >
            <p
              className={cn(
                "flex items-center gap-1.5 text-sm font-medium",
                group.tone,
              )}
            >
              {group.icon}
              {group.title}
            </p>
            {group.items.length === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
                {group.empty}
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {group.items.map((entry) => (
                  <li
                    key={entry.capabilityKey}
                    className="text-xs leading-relaxed text-[oklch(var(--living-foreground))]"
                  >
                    <span className="font-medium">{entry.displayName}</span>
                    {entry.limitations ? (
                      <span className="block text-[oklch(var(--living-muted))]">
                        {entry.limitations}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-md border border-dashed border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] px-3 py-2">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
          Known limitations
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
          {data.limitations || "No limitations are recorded."}
        </p>
      </div>
    </div>
  );
}

export default function UsageMeteringAppPage() {
  const { data: summary, isLoading } = useMyMeteringSummary();
  const { data: config } = useIntelligenceConfig();
  const { data: isAdmin } = useIsCallerAdmin();
  const { data: allowance, isLoading: allowanceLoading } =
    useMyUsageAllowance();
  const overviewQuery = useUsageOverview(isAdmin === true);
  const overview = overviewQuery.data;
  const reached = allowance ? limitReachedMessage(allowance) : null;

  const blocked =
    summary?.globalCapReached === true || summary?.emergencyShutdown === true;

  return (
    <OsAppPage appKey="usage-metering">
      <div className="space-y-6">
        <header className="space-y-2">
          <p className="text-stamp text-[oklch(var(--living-cyan))]">Usage</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-[oklch(var(--living-foreground))]">
            Usage &amp; Metering
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            Requests, tokens, estimated cost and voice minutes, with the
            remaining quota and the global spending cap.
          </p>
          <div className="rule-accent" />
        </header>

        <ConnectionStatus />

        {blocked ? (
          <div
            data-ocid="usage.blocked_notice"
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-[oklch(var(--living-intel-source-blocked)/0.45)] bg-[oklch(var(--living-intel-source-blocked-soft))] p-4"
          >
            <ShieldAlert
              className="mt-0.5 size-5 shrink-0 text-[oklch(var(--living-intel-source-blocked))]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
                {summary?.emergencyShutdown
                  ? "Emergency shutdown is on"
                  : "The global spending cap has been reached"}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
                External provider calls have stopped. The deterministic fallback
                is answering instead, at no cost, so the Sidekick and Discovery
                keep working.
              </p>
            </div>
          </div>
        ) : null}

        {isLoading || allowanceLoading || !summary || !allowance ? (
          <div
            data-ocid="usage.loading_state"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {Array.from({ length: 4 }, (_, i) => `usage-skeleton-${i}`).map(
              (id) => (
                <div
                  key={id}
                  className="h-24 animate-pulse rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel-alt))]"
                />
              ),
            )}
          </div>
        ) : (
          <>
            {/* Your usage */}
            <section
              data-ocid="usage.person_section"
              aria-labelledby="usage-person-heading"
              className="space-y-4"
            >
              <h3
                id="usage-person-heading"
                className="text-stamp text-[oklch(var(--living-muted))]"
              >
                Your usage
              </h3>
              {reached ? (
                <div
                  data-ocid="usage.limit_reached.error_state"
                  role="alert"
                  className="flex items-start gap-3 rounded-lg border border-[oklch(var(--living-intel-source-blocked)/0.45)] bg-[oklch(var(--living-intel-source-blocked-soft))] p-4"
                >
                  <ShieldAlert
                    className="mt-0.5 size-5 shrink-0 text-[oklch(var(--living-intel-source-blocked))]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
                      You have reached a limit
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
                      {reached} It resets {formatWhen(allowance.resetsAt)}.
                    </p>
                  </div>
                </div>
              ) : null}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-4">
                  <Stat
                    label="Requests"
                    value={formatCount(allowance.requestsUsed)}
                    hint={`of ${formatCount(allowance.requestLimit)}`}
                  />
                </div>
                <div className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-4">
                  <Stat
                    label="Tokens"
                    value={formatCount(allowance.tokensUsed)}
                    hint={`of ${formatCount(allowance.tokenBudget)}`}
                  />
                </div>
                <div className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-4">
                  <Stat
                    label="Estimated spend"
                    value={formatMicros(allowance.estimatedSpendMicros)}
                    hint="This period"
                  />
                </div>
                <div className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-4">
                  <Stat
                    label="Resets"
                    value={formatWhen(allowance.resetsAt)}
                    hint={describeWindow(allowance.window)}
                  />
                </div>
              </div>
              <div className="grid gap-4 rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-4 sm:grid-cols-2">
                <Meter
                  label="Request allowance"
                  used={allowance.requestsUsed}
                  remaining={allowance.requestsRemaining}
                  unit="requests"
                />
                <Meter
                  label="Token budget"
                  used={allowance.tokensUsed}
                  remaining={allowance.tokensRemaining}
                  unit="tokens"
                />
              </div>
              <p className="flex items-center gap-2 text-xs text-[oklch(var(--living-faint))]">
                <Mic className="size-3.5" aria-hidden="true" />
                Voice: {formatCount(summary.voice.voiceMinutes)} min across{" "}
                {formatCount(summary.voice.voiceSessions)} sessions
              </p>
            </section>

            {/* Nation-wide usage — administrators only */}
            {isAdmin ? (
              <section
                data-ocid="usage.organization_section"
                aria-labelledby="usage-org-heading"
                className="space-y-4"
              >
                <h3
                  id="usage-org-heading"
                  className="text-stamp text-[oklch(var(--living-muted))]"
                >
                  Everyone's usage
                </h3>
                {overviewQuery.isError ? (
                  <p
                    data-ocid="usage.overview.error_state"
                    className="text-sm text-[oklch(var(--living-muted))]"
                  >
                    The usage overview could not be loaded right now.
                  </p>
                ) : !overview ? (
                  <p
                    data-ocid="usage.overview.loading_state"
                    className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
                  >
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    Loading everyone's usage…
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                      <div className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-4">
                        <Stat
                          label="Requests"
                          value={formatCount(overview.globalRequests)}
                          hint={`${overview.people.length} people`}
                        />
                      </div>
                      <div className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-4">
                        <Stat
                          label="Tokens"
                          value={formatCount(overview.globalTokens)}
                          hint="All people"
                        />
                      </div>
                      <div className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-4">
                        <Stat
                          label="Estimated spend"
                          value={formatMicros(overview.globalSpentMicros)}
                          hint={`of ${formatMicros(overview.globalCapMicros)} cap`}
                        />
                      </div>
                      <div className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-4">
                        <Stat
                          label="Period"
                          value={`${formatWhen(overview.windowStart)}`}
                          hint={`to ${formatWhen(overview.windowEnd)} · ${describeWindow(overview.window)}`}
                        />
                      </div>
                    </div>
                    {overview.people.length === 0 ? (
                      <p
                        data-ocid="usage.people.empty_state"
                        className="rounded-lg border border-dashed border-[oklch(var(--living-border))] p-4 text-sm text-[oklch(var(--living-muted))]"
                      >
                        No one has used the AI in this period yet.
                      </p>
                    ) : (
                      <ul
                        data-ocid="usage.people.list"
                        className="divide-y divide-[oklch(var(--living-border))] rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))]"
                      >
                        {overview.people.map((person, index) => {
                          const atLimit =
                            person.requests >= person.requestLimit ||
                            person.tokens >= person.tokenBudget;
                          return (
                            <li
                              key={person.person.toText()}
                              data-ocid={`usage.people.item.${index + 1}`}
                              className="space-y-1 p-3"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <span className="min-w-0 truncate font-mono text-xs text-[oklch(var(--living-foreground))]">
                                  {person.person.toText()}
                                </span>
                                <span
                                  className={`status-chip shrink-0 ${atLimit ? "status-closed" : "status-won"}`}
                                >
                                  {atLimit ? "At limit" : "Within limit"}
                                </span>
                              </div>
                              <p className="text-tabular text-xs text-[oklch(var(--living-muted))]">
                                {formatCount(person.requests)} /{" "}
                                {formatCount(person.requestLimit)} requests ·{" "}
                                {formatCount(person.tokens)} /{" "}
                                {formatCount(person.tokenBudget)} tokens ·{" "}
                                {formatMicros(person.estimatedSpendMicros)}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </>
                )}
                <div className="rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel))] p-4">
                  <p className="mb-3 text-sm font-medium text-[oklch(var(--living-foreground))]">
                    Adjust limits
                  </p>
                  <UsageLimitsEditor />
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-intel-panel-alt))] p-4 text-sm">
                  <span className="flex items-center gap-2 text-[oklch(var(--living-foreground))]">
                    <AlertTriangle
                      className="size-4 text-[oklch(var(--living-intel-health-warn))]"
                      aria-hidden="true"
                    />
                    Global spending cap
                  </span>
                  <span className="text-tabular text-[oklch(var(--living-muted))]">
                    {formatMicros(summary.globalSpentMicros)} spent of{" "}
                    {formatMicros(summary.globalCapMicros)}
                  </span>
                  <span
                    className={`status-chip ${
                      summary.globalCapReached ? "status-closed" : "status-won"
                    }`}
                  >
                    {summary.globalCapReached ? "Reached" : "Within cap"}
                  </span>
                  <span
                    className={`status-chip ${
                      summary.emergencyShutdown ? "status-closed" : "status-won"
                    }`}
                  >
                    {summary.emergencyShutdown ? "Shutdown on" : "Operating"}
                  </span>
                </div>
              </section>
            ) : null}
          </>
        )}

        {/* Reality report — what is real, unverified and unavailable */}
        <section
          data-ocid="usage.reality_section"
          aria-labelledby="usage-reality-heading"
          className="space-y-4"
        >
          <div className="space-y-1">
            <h3
              id="usage-reality-heading"
              className="text-stamp text-[oklch(var(--living-muted))]"
            >
              What is real, unverified and unavailable
            </h3>
            <p className="max-w-2xl text-sm leading-relaxed text-[oklch(var(--living-muted))]">
              A plain-language account of what the intelligence actually does,
              the model behind it, the costs, and the known limitations.
            </p>
          </div>
          <RealityReport />
        </section>

        {/* Prepared subscription tiers — descriptions only */}
        <section
          data-ocid="usage.tiers_section"
          aria-labelledby="usage-tiers-heading"
          className="space-y-4"
        >
          <div className="space-y-1">
            <h3
              id="usage-tiers-heading"
              className="text-stamp text-[oklch(var(--living-muted))]"
            >
              Prepared subscription tiers
            </h3>
            <p className="max-w-2xl text-sm leading-relaxed text-[oklch(var(--living-muted))]">
              These tiers are prepared descriptions only. Nothing here can be
              purchased, and no payment is taken.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {preparedTiers.map((tier) => (
              <div
                key={tier.name}
                className="flex flex-col gap-2 rounded-lg border border-dashed border-[oklch(var(--living-border-strong))] bg-[oklch(var(--living-intel-panel))] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-lg font-medium text-[oklch(var(--living-foreground))]">
                    {tier.name}
                  </p>
                  <span className="badge-stage-proposed">Prepared</span>
                </div>
                <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
                  {tier.summary}
                </p>
                <p className="text-sm leading-relaxed text-[oklch(var(--living-muted))]">
                  {tier.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {config?.emergencyShutdown && !blocked ? (
          <p className="flex items-center gap-2 text-xs text-[oklch(var(--living-muted))]">
            <Mic className="size-3.5" aria-hidden="true" />
            Voice sessions are metered in minutes and count toward your quota.
          </p>
        ) : null}
      </div>
    </OsAppPage>
  );
}
