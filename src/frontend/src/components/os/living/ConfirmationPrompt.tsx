import { ShieldCheck } from "lucide-react";
import { useState } from "react";

import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
  payloadValue,
} from "@/components/os/living/payload";

/**
 * A confirmation prompt: a consequential action pauses here for a human. It
 * shows the plain-language description and the resolved arguments, and offers
 * Confirm and Cancel. It never runs anything itself — it reports the member's
 * decision to the thread, which owns the actual capability call.
 */
export default function ConfirmationPrompt({
  payload,
  onConfirm,
  onCancel,
}: {
  payload: FluidPayload;
  onConfirm?: () => void;
  onCancel?: () => void;
}) {
  const description =
    payloadValue(payload, "description") ||
    payloadValue(payload, "summary") ||
    "This action needs your confirmation.";
  const rows = payloadRows(payload).filter(
    (row) => row.key !== "description" && row.key !== "summary",
  );
  const [decision, setDecision] = useState<"confirmed" | "cancelled" | null>(
    null,
  );

  return (
    <section
      data-ocid="living.confirmation"
      aria-label="Confirmation required"
      className="living-confirm p-3.5"
    >
      <p className="living-confirm-label flex items-center gap-1.5">
        <ShieldCheck className="size-3.5" aria-hidden="true" />
        Confirmation required
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
        {description}
      </p>

      {rows.length > 0 ? (
        <dl className="mt-2 space-y-1 text-xs">
          {rows.map((row) => (
            <div key={row.key} className="flex justify-between gap-3">
              <dt className="min-w-0 truncate text-[oklch(var(--living-muted))]">
                {humanizeKey(row.key)}
              </dt>
              <dd className="shrink-0 font-mono text-[oklch(var(--living-foreground))]">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {decision === null ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            data-ocid="living.confirmation.cancel_button"
            onClick={() => {
              setDecision("cancelled");
              onCancel?.();
            }}
            className="living-focus flex min-h-[44px] items-center justify-center rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-semibold text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
          >
            Cancel
          </button>
          <button
            type="button"
            data-ocid="living.confirmation.confirm_button"
            onClick={() => {
              setDecision("confirmed");
              onConfirm?.();
            }}
            className="living-focus flex min-h-[44px] items-center justify-center rounded-xl bg-[oklch(var(--living-gold))] px-3 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105"
          >
            Confirm
          </button>
        </div>
      ) : (
        <p
          data-ocid="living.confirmation.state"
          aria-live="polite"
          className="mt-3 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]"
        >
          {decision === "confirmed" ? "Confirmed" : "Cancelled"}
        </p>
      )}
    </section>
  );
}
