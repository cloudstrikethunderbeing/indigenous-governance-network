import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  formatCount,
  formatPercent,
  humanizeKey,
  payloadRows,
  payloadValue,
  toNumber,
} from "@/components/os/living/payload";

/**
 * A proposal card: a governance proposal with its title, summary and the
 * in-favour / against / abstain tally as a proportional bar. Reads the
 * `proposalList` and `proposalDraft` payloads.
 */
export default function ProposalCard({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const title = payloadValue(payload, "title") || "Proposal";
  const summary = payloadValue(payload, "summary");
  const inFavor = toNumber(payloadValue(payload, "inFavor")) ?? 0;
  const against = toNumber(payloadValue(payload, "against")) ?? 0;
  const abstain = toNumber(payloadValue(payload, "abstain")) ?? 0;
  const total = inFavor + against + abstain;
  const rows = payloadRows(payload).filter(
    (row) =>
      !["title", "summary", "inFavor", "against", "abstain"].includes(row.key),
  );

  return (
    <FluidFrame
      title="Proposal"
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      <p className="font-display text-base font-medium leading-snug text-[oklch(var(--living-foreground))]">
        {title}
      </p>
      {summary ? (
        <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
          {summary}
        </p>
      ) : null}

      {total > 0 ? (
        <div className="mt-3">
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-[oklch(var(--living-surface-raised))]"
            aria-hidden="true"
          >
            <span
              className="h-full bg-[oklch(var(--living-cyan))]"
              style={{ width: `${(inFavor / total) * 100}%` }}
            />
            <span
              className="h-full bg-[oklch(var(--living-violet))]"
              style={{ width: `${(against / total) * 100}%` }}
            />
            <span
              className="h-full bg-[oklch(var(--living-faint))]"
              style={{ width: `${(abstain / total) * 100}%` }}
            />
          </div>
          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[oklch(var(--living-muted))]">
            <div className="flex items-center gap-1.5">
              <span
                className="size-2 rounded-full bg-[oklch(var(--living-cyan))]"
                aria-hidden="true"
              />
              <dt>In favour</dt>
              <dd className="font-mono text-[oklch(var(--living-foreground))]">
                {formatCount(inFavor)} ({formatPercent((inFavor / total) * 100)}
                )
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className="size-2 rounded-full bg-[oklch(var(--living-violet))]"
                aria-hidden="true"
              />
              <dt>Against</dt>
              <dd className="font-mono text-[oklch(var(--living-foreground))]">
                {formatCount(against)} ({formatPercent((against / total) * 100)}
                )
              </dd>
            </div>
            {abstain > 0 ? (
              <div className="flex items-center gap-1.5">
                <span
                  className="size-2 rounded-full bg-[oklch(var(--living-faint))]"
                  aria-hidden="true"
                />
                <dt>Abstain</dt>
                <dd className="font-mono text-[oklch(var(--living-foreground))]">
                  {formatCount(abstain)}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}

      {rows.length > 0 ? (
        <ul className="mt-3 space-y-1 text-sm text-[oklch(var(--living-muted))]">
          {rows.map((row) => (
            <li key={row.key} className="flex justify-between gap-3">
              <span className="min-w-0 truncate">{humanizeKey(row.key)}</span>
              <span className="shrink-0 font-mono text-[oklch(var(--living-foreground))]">
                {row.value}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </FluidFrame>
  );
}
