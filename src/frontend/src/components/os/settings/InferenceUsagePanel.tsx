import {
  AnswerSource,
  type InferenceQuotaSettings,
  type UsageAllowance,
  type UsageWindowKind,
} from "@/backend";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMyInferenceUsage } from "@/hooks/useEngine";
import {
  useMyUsageAllowance,
  useUpdateUsageLimits,
  useUsageOverview,
} from "@/hooks/useIntelligence";
import { useIsCallerAdmin } from "@/hooks/useQueries";
import {
  AlertTriangle,
  CheckCircle2,
  Gauge,
  Loader2,
  Save,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";

/** Format a whole-number count with thousands separators. */
export function formatCount(value: bigint): string {
  return value.toLocaleString("en-US");
}

/** Format a micro-dollar amount as a plain dollar figure. */
export function formatMicros(micros: bigint): string {
  const dollars = Number(micros) / 1_000_000;
  return `$${dollars.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Convert a backend nanosecond timestamp to a short local date and time. */
export function formatWhen(timestamp: bigint): string {
  const date = new Date(Number(timestamp / 1_000_000n));
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Plain-language description of the reset window. */
export function describeWindow(window: UsageWindowKind): string {
  if (window.__kind__ === "daily") return "Resets every day";
  if (window.__kind__ === "monthly") return "Resets every month";
  return `Resets every ${window.hours.toString()} hours`;
}

/** Which limit, if any, the caller has reached — as a short sentence. */
export function limitReachedMessage(allowance: UsageAllowance): string | null {
  if (allowance.globalCapReached)
    return "The overall spending cap has been reached. The AI is paused for everyone until it is raised or the period resets.";
  if (allowance.requestsRemaining === 0n)
    return "You have used all of your requests for this period.";
  if (allowance.tokensRemaining === 0n)
    return "You have used all of your words for this period.";
  return null;
}

function Stat({
  label,
  value,
  hint,
}: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-stamp text-muted-foreground">{label}</dt>
      <dd className="text-tabular truncate text-sm font-medium text-foreground">
        {value}
      </dd>
      {hint ? (
        <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

type WindowChoice = "daily" | "monthly" | "hours";

/** Editable admin fields, held as strings so typing stays smooth. */
interface LimitsDraft {
  perPersonRequestLimit: string;
  perPersonTokenBudget: string;
  globalCapDollars: string;
  window: WindowChoice;
  hours: string;
}

function toDraft(
  settings: InferenceQuotaSettings,
  window: UsageWindowKind,
): LimitsDraft {
  return {
    perPersonRequestLimit: settings.perPersonRequestLimit.toString(),
    perPersonTokenBudget: settings.perPersonTokenBudget.toString(),
    globalCapDollars: (
      Number(settings.globalSpendingCapMicros) / 1_000_000
    ).toFixed(2),
    window: window.__kind__,
    hours: window.__kind__ === "hours" ? window.hours.toString() : "24",
  };
}

function parseWhole(text: string): bigint | null {
  const trimmed = text.trim();
  return /^\d+$/.test(trimmed) ? BigInt(trimmed) : null;
}

function parseDollarsToMicros(text: string): bigint | null {
  const trimmed = text.trim().replace(/^\$/, "");
  if (!/^\d+(\.\d{0,6})?$/.test(trimmed)) return null;
  const [whole, frac = ""] = trimmed.split(".");
  return BigInt(whole) * 1_000_000n + BigInt(frac.padEnd(6, "0") || "0");
}

const WINDOW_OPTIONS: { value: WindowChoice; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "monthly", label: "Monthly" },
  { value: "hours", label: "Custom hours" },
];

/** Admin controls: per-person limits, global cap and reset window. */
export function UsageLimitsEditor() {
  const overview = useUsageOverview(true);
  const update = useUpdateUsageLimits();
  const [draft, setDraft] = useState<LimitsDraft | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Seed once; later refetches never overwrite an in-progress edit.
  useEffect(() => {
    if (draft === null && overview.data) {
      setDraft(toDraft(overview.data.settings, overview.data.window));
    }
  }, [overview.data, draft]);

  function setField<K extends keyof LimitsDraft>(
    key: K,
    value: LimitsDraft[K],
  ) {
    setSaved(false);
    setError(null);
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  }

  function handleSave() {
    if (!draft || !overview.data) return;
    setSaved(false);
    setError(null);
    const perPersonRequestLimit = parseWhole(draft.perPersonRequestLimit);
    const perPersonTokenBudget = parseWhole(draft.perPersonTokenBudget);
    const globalSpendingCapMicros = parseDollarsToMicros(
      draft.globalCapDollars,
    );
    const hours = parseWhole(draft.hours);
    if (perPersonRequestLimit === null || perPersonTokenBudget === null) {
      setError("Enter a whole number of zero or more for each person limit.");
      return;
    }
    if (globalSpendingCapMicros === null) {
      setError("Enter the spending cap as a dollar amount, for example 25.00.");
      return;
    }
    if (draft.window === "hours" && (hours === null || hours === 0n)) {
      setError("Enter a number of hours of 1 or more.");
      return;
    }
    const window: UsageWindowKind =
      draft.window === "daily"
        ? { __kind__: "daily", daily: null }
        : draft.window === "monthly"
          ? { __kind__: "monthly", monthly: null }
          : { __kind__: "hours", hours: hours ?? 24n };
    update.mutate(
      {
        window,
        settings: {
          ...overview.data.settings,
          perPersonRequestLimit,
          perPersonTokenBudget,
          globalSpendingCapMicros,
        },
      },
      {
        onSuccess: () => setSaved(true),
        onError: (e) =>
          setError(
            e instanceof Error ? e.message : "The limits could not be saved.",
          ),
      },
    );
  }

  if (overview.isError) {
    return (
      <p
        data-ocid="usage.limits.error_state"
        role="alert"
        className="text-sm text-destructive"
      >
        The current limits could not be loaded. Please try again later.
      </p>
    );
  }
  if (!draft) {
    return (
      <p
        data-ocid="usage.limits.loading_state"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading the current limits…
      </p>
    );
  }

  return (
    <div data-ocid="usage.limits.panel" className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="limit-person-requests">Requests per person</Label>
          <Input
            id="limit-person-requests"
            inputMode="numeric"
            value={draft.perPersonRequestLimit}
            onChange={(e) => setField("perPersonRequestLimit", e.target.value)}
            data-ocid="usage.limits.person_requests_input"
            className="min-h-[44px]"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="limit-person-tokens">Tokens per person</Label>
          <Input
            id="limit-person-tokens"
            inputMode="numeric"
            value={draft.perPersonTokenBudget}
            onChange={(e) => setField("perPersonTokenBudget", e.target.value)}
            data-ocid="usage.limits.person_tokens_input"
            className="min-h-[44px]"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="limit-global-cap">Global spending cap ($)</Label>
          <Input
            id="limit-global-cap"
            inputMode="decimal"
            value={draft.globalCapDollars}
            onChange={(e) => setField("globalCapDollars", e.target.value)}
            data-ocid="usage.limits.global_cap_input"
            className="min-h-[44px]"
          />
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">
          Reset window
        </legend>
        <div className="flex flex-wrap gap-2">
          {WINDOW_OPTIONS.map((option) => (
            <Button
              key={option.value}
              type="button"
              variant={draft.window === option.value ? "default" : "outline"}
              aria-pressed={draft.window === option.value}
              onClick={() => setField("window", option.value)}
              data-ocid={`usage.limits.window_${option.value}.toggle`}
              className="min-h-[44px]"
            >
              {option.label}
            </Button>
          ))}
        </div>
        {draft.window === "hours" ? (
          <div className="max-w-[12rem] space-y-1.5">
            <Label htmlFor="limit-window-hours">Hours per window</Label>
            <Input
              id="limit-window-hours"
              inputMode="numeric"
              value={draft.hours}
              onChange={(e) => setField("hours", e.target.value)}
              data-ocid="usage.limits.window_hours_input"
              className="min-h-[44px]"
            />
          </div>
        ) : null}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          onClick={handleSave}
          disabled={update.isPending}
          data-ocid="usage.limits.save_button"
          className="min-h-[44px]"
        >
          {update.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          Save limits
        </Button>
        {saved ? (
          <output
            data-ocid="usage.limits.success_state"
            className="flex items-center gap-1.5 text-sm font-medium text-success"
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            Limits saved
          </output>
        ) : null}
        {error ? (
          <span
            data-ocid="usage.limits.field_error"
            role="alert"
            className="text-sm text-destructive"
          >
            {error}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * The inference usage panel: the caller's own allowance, when it resets and a
 * clear notice when a limit is reached, plus recent records. Administrators
 * also get the limit controls.
 */
export default function InferenceUsagePanel() {
  const usageQuery = useMyInferenceUsage();
  const allowanceQuery = useMyUsageAllowance();
  const adminQuery = useIsCallerAdmin();
  const isAdmin = adminQuery.data === true;
  const usage = usageQuery.data ?? [];
  const allowance = allowanceQuery.data ?? null;
  const reached = allowance ? limitReachedMessage(allowance) : null;

  return (
    <section
      data-ocid="os.settings.inference_usage_section"
      aria-label="AI usage and limits"
      className="shell-panel space-y-4 p-4"
    >
      <div className="space-y-1">
        <h3 className="font-display text-lg font-medium text-foreground">
          AI usage and limits
        </h3>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Your own use of the AI against your allowance, and when it resets.
        </p>
      </div>

      {allowanceQuery.isLoading ? (
        <p
          data-ocid="os.settings.inference_quota_loading"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Loading your usage and limits…
        </p>
      ) : allowanceQuery.isError || !allowance ? (
        <p
          data-ocid="os.settings.inference_quota_error"
          role="alert"
          className="text-sm text-destructive"
        >
          Your usage and limits could not be loaded right now. Please try again
          later.
        </p>
      ) : (
        <div className="space-y-3">
          <div
            data-ocid="os.settings.inference_cap_status"
            role={reached ? "alert" : undefined}
            className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm leading-relaxed ${
              reached
                ? "border-warning/40 bg-warning/10 text-warning"
                : "border-success/40 bg-success/10 text-success"
            }`}
          >
            {reached ? (
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
            )}
            <span>
              {reached
                ? `${reached} It resets ${formatWhen(allowance.resetsAt)}.`
                : `You are within your allowance. ${describeWindow(allowance.window)}.`}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-4 rounded-md border border-border bg-muted/30 p-3 sm:grid-cols-4">
            <Stat
              label="Requests"
              value={`${formatCount(allowance.requestsUsed)} of ${formatCount(allowance.requestLimit)}`}
              hint={`${formatCount(allowance.requestsRemaining)} left`}
            />
            <Stat
              label="Tokens"
              value={`${formatCount(allowance.tokensUsed)} of ${formatCount(allowance.tokenBudget)}`}
              hint={`${formatCount(allowance.tokensRemaining)} left`}
            />
            <Stat
              label="Estimated spend"
              value={formatMicros(allowance.estimatedSpendMicros)}
            />
            <Stat
              label="Resets"
              value={formatWhen(allowance.resetsAt)}
              hint={describeWindow(allowance.window)}
            />
          </dl>
        </div>
      )}

      <div className="space-y-2">
        <h4 className="text-stamp text-muted-foreground">Your recent use</h4>
        {usageQuery.isLoading ? (
          <p
            data-ocid="os.settings.inference_usage_loading"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading your recent use…
          </p>
        ) : usageQuery.isError ? (
          <p
            data-ocid="os.settings.inference_usage_error"
            role="alert"
            className="text-sm text-destructive"
          >
            Your recent use could not be loaded right now.
          </p>
        ) : usage.length === 0 ? (
          <p
            data-ocid="os.settings.inference_usage_empty"
            className="text-sm text-muted-foreground"
          >
            You have not used the AI yet. Each use will appear here with its
            cost.
          </p>
        ) : (
          <ul
            data-ocid="os.settings.inference_usage_list"
            className="divide-y divide-border/60"
          >
            {usage.map((record, index) => {
              const byModel = record.metering.source === AnswerSource.inference;
              return (
                <li
                  key={record.id.toString()}
                  data-ocid={`os.settings.inference_usage_item.${index + 1}`}
                  className="ledger-row space-y-1 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-sm font-medium text-foreground">
                      {record.capabilityKey}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-stamp ${
                        byModel
                          ? "border-success/40 bg-success/10 text-success"
                          : "border-warning/40 bg-warning/10 text-warning"
                      }`}
                    >
                      {byModel ? "AI answered" : "Not answered by AI"}
                    </span>
                  </div>
                  <p className="text-tabular text-xs text-muted-foreground">
                    {formatWhen(record.timestamp)} ·{" "}
                    {formatCount(record.metering.promptTokens)} in ·{" "}
                    {formatCount(record.metering.completionTokens)} out ·{" "}
                    {formatMicros(record.metering.estimatedCostMicros)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {isAdmin ? (
        <div className="space-y-3 border-t border-border pt-4">
          <div className="space-y-1">
            <h4 className="flex items-center gap-2 font-display text-base font-medium text-foreground">
              <Gauge className="size-4 text-accent" aria-hidden="true" />
              Change the limits
            </h4>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Only administrators can change these. They apply to everyone.
            </p>
          </div>
          <UsageLimitsEditor />
        </div>
      ) : null}
    </section>
  );
}
