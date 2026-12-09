import { FolderKanban } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A project view: the project's tasks and their status. Reads the
 * `projectView` payload, whose rows are `[taskTitle, status]` pairs. It is a
 * read-only view; creating or changing a project is a consequential action
 * handled by the confirmation gate.
 */
export default function ProjectView({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const rows = payloadRows(payload);

  return (
    <FluidFrame
      title="Project"
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      {rows.length === 0 ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          This project has no tasks yet.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((row) => {
            const done = row.value === "done";
            return (
              <li
                key={`${row.key}:${row.value}`}
                className="flex items-center gap-2.5 rounded-lg border border-[oklch(var(--living-border))] px-3 py-2"
              >
                <span
                  className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[oklch(var(--living-violet-soft))] text-[oklch(var(--living-violet))]"
                  aria-hidden="true"
                >
                  <FolderKanban className="size-3.5" />
                </span>
                <span
                  className={`min-w-0 flex-1 truncate text-sm ${
                    done
                      ? "text-[oklch(var(--living-faint))] line-through"
                      : "text-[oklch(var(--living-foreground))]"
                  }`}
                >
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
