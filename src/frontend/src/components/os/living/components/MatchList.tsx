import { Users } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A match list: the people who may be able to help, with the reason they
 * matched. Reads the `matchList` payload, whose rows are `[kind, name]` pairs.
 * Only people the caller is permitted to see are ever listed.
 */
export default function MatchList({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const rows = payloadRows(payload);

  return (
    <FluidFrame
      title="People who can help"
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      {rows.length === 0 ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          No one you are permitted to see matches that need yet.
        </p>
      ) : (
        <ul className="divide-y divide-[oklch(var(--living-border))]">
          {rows.map((row) => (
            <li
              key={`${row.key}:${row.value}`}
              className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0"
            >
              <span
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
                aria-hidden="true"
              >
                <Users className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[oklch(var(--living-foreground))]">
                  {row.value}
                </p>
                <p className="truncate font-mono text-[0.58rem] uppercase tracking-[0.08em] text-[oklch(var(--living-muted))]">
                  {humanizeKey(row.key)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </FluidFrame>
  );
}
