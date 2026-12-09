import { Link2, Link2Off } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A connection list: the caller's external accounts and their status. Reads
 * the `connectionList` payload, whose rows are `[displayName, status]` pairs.
 * Connecting or revoking is a consequential action handled by the confirmation
 * gate, never by this card.
 */
export default function ConnectionList({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const rows = payloadRows(payload);

  return (
    <FluidFrame
      title="Connections"
      tone="preview"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      {rows.length === 0 ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          You have no external accounts connected yet.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((row) => {
            const active = row.value !== "revoked";
            return (
              <li
                key={`${row.key}:${row.value}`}
                className="flex items-center gap-2.5 rounded-lg border border-[oklch(var(--living-border))] px-3 py-2"
              >
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${
                    active
                      ? "bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
                      : "bg-[oklch(var(--living-surface-raised))] text-[oklch(var(--living-faint))]"
                  }`}
                  aria-hidden="true"
                >
                  {active ? (
                    <Link2 className="size-3.5" />
                  ) : (
                    <Link2Off className="size-3.5" />
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-[oklch(var(--living-foreground))]">
                  {row.key}
                </span>
                <span className="shrink-0 font-mono text-[0.58rem] uppercase tracking-[0.08em] text-[oklch(var(--living-muted))]">
                  {humanizeKey(row.value)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </FluidFrame>
  );
}
