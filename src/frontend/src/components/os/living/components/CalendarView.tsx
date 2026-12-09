import { CalendarDays } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import { useWorkflowBridge } from "@/components/os/living/components/WorkflowContext";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A calendar: the upcoming events as dated rows. Reads the `calendar` payload,
 * whose rows are `[when, what]` pairs. When the payload carries an editable
 * `date` or `title` field, it is editable in place through the shared workflow
 * state so a correction made here reaches the conversation.
 */
export default function CalendarView({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const bridge = useWorkflowBridge();
  const rows = payloadRows(payload);
  const editableKeys = ["date", "title", "time"];

  return (
    <FluidFrame
      title="Calendar"
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      {rows.length === 0 ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          There are no events to show yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => {
            const isEditable = editableKeys.includes(row.key);
            const current =
              bridge?.fields.find(([key]) => key === row.key)?.[1] ?? row.value;
            return (
              <li
                key={row.key}
                className="flex items-start gap-2.5 rounded-lg border border-[oklch(var(--living-border))] p-2.5"
              >
                <span
                  className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-[oklch(var(--living-gold-soft))] text-[oklch(var(--living-gold))]"
                  aria-hidden="true"
                >
                  <CalendarDays className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
                    {humanizeKey(row.key)}
                  </p>
                  {isEditable ? (
                    <input
                      type="text"
                      data-ocid={`living.calendar.field.${row.key}`}
                      aria-label={humanizeKey(row.key)}
                      value={current}
                      onChange={(event) =>
                        bridge?.updateField(row.key, event.target.value)
                      }
                      className="living-focus mt-1 min-h-[44px] w-full rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] px-2.5 text-sm text-[oklch(var(--living-foreground))]"
                    />
                  ) : (
                    <p className="text-sm text-[oklch(var(--living-foreground))]">
                      {row.value}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </FluidFrame>
  );
}
