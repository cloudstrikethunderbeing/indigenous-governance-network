import { Circle, CircleCheck } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import { useWorkflowBridge } from "@/components/os/living/components/WorkflowContext";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A task list: the caller's tasks as checkable rows. Reads the `pendingList`
 * payload, whose rows are `[kind, title]` pairs. Ticking a task is written to
 * the shared workflow state so progress made here is reflected in the
 * conversation and a conversational change updates the same rows.
 */
export default function TaskList({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const bridge = useWorkflowBridge();
  const rows = payloadRows(payload);

  function toggle(index: number) {
    const key = `task.${index}`;
    const current = bridge?.fields.find(([fieldKey]) => fieldKey === key)?.[1];
    bridge?.updateField(key, current === "done" ? "open" : "done");
  }

  return (
    <FluidFrame
      title="Tasks"
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      {rows.length === 0 ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          Nothing is pending right now.
        </p>
      ) : (
        <ul className="space-y-1">
          {rows.map((row, index) => {
            const isDone =
              bridge?.fields.find(([key]) => key === `task.${index}`)?.[1] ===
              "done";
            return (
              <li key={`${row.key}-${index}`}>
                <button
                  type="button"
                  data-ocid={`living.task.item.${index + 1}`}
                  aria-pressed={isDone}
                  onClick={() => toggle(index)}
                  className="living-focus flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-1 text-left transition-smooth hover:bg-[oklch(var(--living-surface-raised))]"
                >
                  {isDone ? (
                    <CircleCheck
                      className="size-5 shrink-0 text-[oklch(var(--living-live))]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="size-5 shrink-0 text-[oklch(var(--living-faint))]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-sm ${
                        isDone
                          ? "text-[oklch(var(--living-faint))] line-through"
                          : "text-[oklch(var(--living-foreground))]"
                      }`}
                    >
                      {row.value}
                    </span>
                    <span className="block font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
                      {humanizeKey(row.key)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </FluidFrame>
  );
}
