import { ChevronRight, Sparkles } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A capability list: the real capabilities that match a request, so the member
 * can pick one. Reads the `capabilityList` payload, whose rows are
 * `[capabilityKey, displayName]` pairs. It shows only the human name — never
 * the raw capability key — and never invents a capability.
 *
 * When an open handler is supplied, each row is a real control that opens the
 * relevant application inside Living Mode, so a displayed capability is always
 * clickable rather than a dead label.
 */
export default function CapabilityList({
  payload,
  onSave,
  onOpenCapability,
}: {
  payload: FluidPayload;
  onSave?: () => void;
  onOpenCapability?: (capabilityKey: string) => void;
}) {
  const rows = payloadRows(payload);

  return (
    <FluidFrame
      title="Capabilities"
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      {rows.length === 0 ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          No capability matches that request.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((row) => {
            const label = row.value || humanizeKey(row.key);
            const content = (
              <>
                <span
                  className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[oklch(var(--living-violet-soft))] text-[oklch(var(--living-violet))]"
                  aria-hidden="true"
                >
                  <Sparkles className="size-3.5" />
                </span>
                <p className="min-w-0 flex-1 truncate text-sm font-medium text-[oklch(var(--living-foreground))]">
                  {label}
                </p>
                {onOpenCapability ? (
                  <ChevronRight
                    className="size-4 shrink-0 text-[oklch(var(--living-muted))]"
                    aria-hidden="true"
                  />
                ) : null}
              </>
            );

            return (
              <li key={row.key}>
                {onOpenCapability ? (
                  <button
                    type="button"
                    data-ocid="living.capability.open_button"
                    onClick={() => onOpenCapability(row.key)}
                    className="living-focus flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-[oklch(var(--living-border))] px-3 py-2 text-left transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)]"
                  >
                    {content}
                  </button>
                ) : (
                  <div className="flex items-center gap-2.5 rounded-lg border border-[oklch(var(--living-border))] px-3 py-2">
                    {content}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </FluidFrame>
  );
}
