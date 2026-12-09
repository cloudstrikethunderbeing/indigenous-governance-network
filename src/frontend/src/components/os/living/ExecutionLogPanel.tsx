import { type CapabilityInvocation, CapabilityOutcome } from "@/backend";
import {
  Ban,
  CheckCircle2,
  CircleHelp,
  Clock3,
  CopyX,
  ShieldAlert,
} from "lucide-react";
import type { ComponentType } from "react";

/** A short, non-technical name for a person, e.g. "Member 4F2A". */
export function personLabel(principal: CapabilityInvocation["caller"]): string {
  const text = principal.toText();
  if (text.length === 0) return "A member";
  const tail = text
    .replace(/[^a-z0-9]/gi, "")
    .slice(-4)
    .toUpperCase();
  return tail.length > 0 ? `Member ${tail}` : "A member";
}

/** A short date and time, e.g. "Apr 11, 2026, 10:42". */
export function formatDateTime(timestamp: bigint): string {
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

/** A plain-language name for a capability key, e.g. "share_resource". */
export function capabilityLabel(capabilityKey: string): string {
  const words = capabilityKey.replace(/[._-]+/g, " ").trim();
  if (words.length === 0) return "An action";
  return words.charAt(0).toUpperCase() + words.slice(1);
}

type OutcomeStyle = {
  label: string;
  Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** Tailwind classes for the badge surface and text. */
  badge: string;
  /** Tailwind class for the marker dot. */
  dot: string;
};

/** The distinct visual treatment for each recorded outcome. */
export const OUTCOME_STYLE: Record<CapabilityOutcome, OutcomeStyle> = {
  [CapabilityOutcome.succeeded]: {
    label: "Succeeded",
    Icon: CheckCircle2,
    badge:
      "border-[oklch(var(--living-live)/0.45)] bg-[oklch(var(--living-live)/0.12)] text-[oklch(var(--living-live))]",
    dot: "bg-[oklch(var(--living-live))]",
  },
  [CapabilityOutcome.permissionDenied]: {
    label: "Refused — permissions",
    Icon: ShieldAlert,
    badge:
      "border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] text-[oklch(var(--living-gold))]",
    dot: "bg-[oklch(var(--living-gold))]",
  },
  [CapabilityOutcome.needsConfirmation]: {
    label: "Awaiting confirmation",
    Icon: Clock3,
    badge:
      "border-[oklch(var(--living-violet)/0.45)] bg-[oklch(var(--living-violet-soft))] text-[oklch(var(--living-violet))]",
    dot: "bg-[oklch(var(--living-violet))]",
  },
  [CapabilityOutcome.duplicateSuppressed]: {
    label: "Duplicate suppressed",
    Icon: CopyX,
    badge:
      "border-[oklch(var(--living-border-strong))] bg-[oklch(var(--living-surface-raised))] text-[oklch(var(--living-muted))]",
    dot: "bg-[oklch(var(--living-faint))]",
  },
  [CapabilityOutcome.failed]: {
    label: "Failed",
    Icon: Ban,
    badge:
      "border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] text-[oklch(var(--living-gold))]",
    dot: "bg-[oklch(var(--living-gold))]",
  },
  [CapabilityOutcome.needsClarification]: {
    label: "Needs clarification",
    Icon: CircleHelp,
    badge:
      "border-[oklch(var(--living-cyan)/0.45)] bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]",
    dot: "bg-[oklch(var(--living-cyan))]",
  },
};

/** The outcome badge shared by the entry list and the summary strip. */
export function OutcomeBadge({ outcome }: { outcome: CapabilityOutcome }) {
  const style = OUTCOME_STYLE[outcome];
  const { Icon } = style;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[0.62rem] font-semibold uppercase tracking-[0.1em] ${style.badge}`}
    >
      <Icon className="size-3.5" aria-hidden={true} />
      {style.label}
    </span>
  );
}

/** One read-only entry in the execution log. */
export default function ExecutionLogPanel({
  entry,
  index,
}: {
  entry: CapabilityInvocation;
  index: number;
}) {
  const style = OUTCOME_STYLE[entry.outcome];
  return (
    <li
      data-ocid={`execution_log.item.${index + 1}`}
      className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          aria-hidden="true"
          className={`size-2 shrink-0 rounded-full ${style.dot}`}
        />
        <span className="min-w-0 flex-1 break-words font-display text-sm font-medium text-[oklch(var(--living-foreground))]">
          {capabilityLabel(entry.capabilityKey)}
        </span>
        <OutcomeBadge outcome={entry.outcome} />
      </div>

      <p className="mt-2 break-words text-sm leading-relaxed text-[oklch(var(--living-muted))]">
        {entry.explanation}
      </p>

      {entry.arguments.length > 0 ? (
        <dl className="mt-3 space-y-1.5 rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] p-3">
          <div className="flex items-baseline justify-between gap-2">
            <dt className="font-mono text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-faint))]">
              Arguments
            </dt>
          </div>
          {entry.arguments.map(([key, value]) => (
            <div
              key={key}
              className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2"
            >
              <dt className="shrink-0 font-mono text-xs text-[oklch(var(--living-faint))]">
                {key}
              </dt>
              <dd className="min-w-0 break-words text-sm text-[oklch(var(--living-foreground))]">
                {value.length > 0 ? value : "—"}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[oklch(var(--living-faint))]">
        <span className="min-w-0 truncate">
          <span className="sr-only">Who: </span>
          {personLabel(entry.caller)}
        </span>
        <span aria-hidden="true">·</span>
        <time className="text-tabular">
          <span className="sr-only">When: </span>
          {formatDateTime(entry.timestamp)}
        </time>
      </div>
    </li>
  );
}
