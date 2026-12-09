import { FileText } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A document list: the Nation's documents as titled rows. Reads the
 * `documentList` payload, whose rows are `[title, detail]` pairs.
 */
export default function DocumentList({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const rows = payloadRows(payload);

  return (
    <FluidFrame
      title="Documents"
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      {rows.length === 0 ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          There are no documents to show yet.
        </p>
      ) : (
        <ul className="divide-y divide-[oklch(var(--living-border))]">
          {rows.map((row, index) => (
            <li
              key={`${row.key}-${index}`}
              className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0"
            >
              <span
                className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-[oklch(var(--living-violet-soft))] text-[oklch(var(--living-violet))]"
                aria-hidden="true"
              >
                <FileText className="size-3.5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[oklch(var(--living-foreground))]">
                  {humanizeKey(row.key)}
                </p>
                {row.value ? (
                  <p className="truncate text-xs text-[oklch(var(--living-muted))]">
                    {row.value}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </FluidFrame>
  );
}
