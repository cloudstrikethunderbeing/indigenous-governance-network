import { Circle, CircleCheck } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import { useWorkflowBridge } from "@/components/os/living/components/WorkflowContext";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A form: the fields the companion has gathered, each editable in place. Every
 * edit is written through the shared workflow state, so a manual change is
 * reflected in the conversation and a conversational correction updates the
 * same field. The form never submits anything itself.
 */
export default function FormView({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const bridge = useWorkflowBridge();
  const rows = payloadRows(payload).filter(
    (row) => row.key !== "currentStep" && row.key !== "fields",
  );

  return (
    <FluidFrame
      title="Form"
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      {rows.length === 0 ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          There are no fields to fill in yet.
        </p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row) => {
            const current =
              bridge?.fields.find(([key]) => key === row.key)?.[1] ?? row.value;
            const filled = current.trim().length > 0;
            return (
              <label key={row.key} className="block">
                <span className="flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
                  {filled ? (
                    <CircleCheck
                      className="size-3 text-[oklch(var(--living-live))]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle className="size-3" aria-hidden="true" />
                  )}
                  {humanizeKey(row.key)}
                </span>
                <input
                  type="text"
                  data-ocid={`living.form.field.${row.key}`}
                  aria-label={humanizeKey(row.key)}
                  value={current}
                  onChange={(event) =>
                    bridge?.updateField(row.key, event.target.value)
                  }
                  className="living-focus mt-1 min-h-[44px] w-full rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] px-3 text-sm text-[oklch(var(--living-foreground))]"
                />
              </label>
            );
          })}
        </div>
      )}
    </FluidFrame>
  );
}
