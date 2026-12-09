import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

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
 * A treasury summary: the balance, income and expense totals plus the recent
 * transactions. Reads the `treasurySummary` payload, whose rows are
 * `[direction, "amount category"]` pairs.
 */
export default function TreasurySummary({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const balance = toNumber(payloadValue(payload, "balance"));
  const income = toNumber(payloadValue(payload, "totalIncome"));
  const expense = toNumber(payloadValue(payload, "totalExpense"));
  const rows = payloadRows(payload).filter(
    (row) => row.key === "income" || row.key === "expense",
  );

  return (
    <FluidFrame
      title="Treasury"
      tone="live"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      {balance !== null ? (
        <p className="font-display text-2xl font-medium tracking-tight text-[oklch(var(--living-foreground))]">
          {formatCount(balance)}
        </p>
      ) : null}
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[oklch(var(--living-muted))]">
        {income !== null ? (
          <span>
            Income{" "}
            <span className="font-mono text-[oklch(var(--living-live))]">
              {formatCount(income)}
            </span>
          </span>
        ) : null}
        {expense !== null ? (
          <span>
            Expense{" "}
            <span className="font-mono text-[oklch(var(--living-gold))]">
              {formatCount(expense)}
            </span>
          </span>
        ) : null}
      </div>

      {rows.length > 0 ? (
        <ul className="mt-3 divide-y divide-[oklch(var(--living-border))]">
          {rows.map((row, index) => {
            const isIncome = row.key === "income";
            return (
              <li
                key={`${row.key}-${index}`}
                className="flex items-center gap-2 py-2 text-sm"
              >
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full ${
                    isIncome
                      ? "bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
                      : "bg-[oklch(var(--living-gold-soft))] text-[oklch(var(--living-gold))]"
                  }`}
                  aria-hidden="true"
                >
                  {isIncome ? (
                    <ArrowDownLeft className="size-3.5" />
                  ) : (
                    <ArrowUpRight className="size-3.5" />
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate text-[oklch(var(--living-foreground))]">
                  {row.value}
                </span>
                <span className="shrink-0 font-mono text-xs uppercase tracking-wide text-[oklch(var(--living-muted))]">
                  {humanizeKey(row.key)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-[oklch(var(--living-muted))]">
          No recorded transactions yet.
        </p>
      )}
    </FluidFrame>
  );
}
