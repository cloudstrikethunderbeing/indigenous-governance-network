import { CheckCircle2, XCircle } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A share check: the outcome of verifying recipients and permissions before a
 * share. Reads the `shareCheck` payload, whose rows are `[key, value]` pairs.
 * It is read-only — the actual share waits for the confirmation gate.
 */
export default function ShareCheck({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const rows = payloadRows(payload);
  const allowed = rows.some(
    (row) => row.key === "outcome" && row.value === "allowed",
  );

  return (
    <FluidFrame
      title="Sharing check"
      tone="preview"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      <div className="flex items-center gap-2">
        {allowed ? (
          <CheckCircle2
            className="size-5 text-[oklch(var(--living-live))]"
            aria-hidden="true"
          />
        ) : (
          <XCircle
            className="size-5 text-[oklch(var(--living-gold))]"
            aria-hidden="true"
          />
        )}
        <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
          {allowed
            ? "Recipients and permissions check out."
            : "This cannot be shared yet."}
        </p>
      </div>
      {rows.length > 0 ? (
        <dl className="mt-2 space-y-1 text-xs">
          {rows.map((row) => (
            <div key={row.key} className="flex justify-between gap-3">
              <dt className="min-w-0 truncate text-[oklch(var(--living-muted))]">
                {humanizeKey(row.key)}
              </dt>
              <dd className="shrink-0 font-mono text-[oklch(var(--living-foreground))]">
                {humanizeKey(row.value)}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </FluidFrame>
  );
}
