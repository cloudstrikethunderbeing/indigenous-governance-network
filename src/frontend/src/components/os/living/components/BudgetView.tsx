import { Wallet } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  formatCount,
  humanizeKey,
  payloadRows,
  payloadValue,
  toNumber,
} from "@/components/os/living/payload";

/**
 * A budget: the planned allocation as proportional bars with the total. Reads
 * the `budget` payload, whose rows are `[category, amount]` pairs. It is a
 * read-only view of the plan; moving funds is a consequential action handled
 * by the confirmation gate, never by this card.
 */
export default function BudgetView({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const rows = payloadRows(payload)
    .map((row) => ({ key: row.key, value: toNumber(row.value) }))
    .filter((row): row is { key: string; value: number } => row.value !== null);
  const total = rows.reduce((sum, row) => sum + Math.abs(row.value), 0);
  const currency = payloadValue(payload, "currency") || "$";

  return (
    <FluidFrame
      title="Budget"
      tone="live"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      <div className="flex items-center gap-2">
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-gold-soft))] text-[oklch(var(--living-gold))]"
          aria-hidden="true"
        >
          <Wallet className="size-4" />
        </span>
        <div>
          <p className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
            Total planned
          </p>
          <p className="font-display text-xl font-medium tracking-tight text-[oklch(var(--living-foreground))]">
            {currency}
            {formatCount(total)}
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-[oklch(var(--living-muted))]">
          There is no allocation to show yet.
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((row) => (
            <li key={row.key}>
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="min-w-0 truncate text-[oklch(var(--living-muted))]">
                  {humanizeKey(row.key)}
                </span>
                <span className="shrink-0 font-mono text-[oklch(var(--living-foreground))]">
                  {currency}
                  {formatCount(Math.abs(row.value))}
                </span>
              </div>
              <div
                className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[oklch(var(--living-surface-raised))]"
                aria-hidden="true"
              >
                <span
                  className="block h-full rounded-full bg-[oklch(var(--living-gold))]"
                  style={{
                    width: `${total > 0 ? (Math.abs(row.value) / total) * 100 : 0}%`,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </FluidFrame>
  );
}
