import { FileText } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import { useWorkflowBridge } from "@/components/os/living/components/WorkflowContext";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A document preview: the document's title and body with its visible fields
 * editable in place. Every edit is written through the shared workflow state,
 * so a manual correction here is reflected in the conversation and a
 * conversational correction updates the same fields. Nothing is saved to the
 * Nation's documents until the member confirms.
 */
export default function DocumentPreview({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const bridge = useWorkflowBridge();
  const rows = payloadRows(payload);
  const title =
    rows.find((row) => row.key === "title")?.value || "Untitled document";
  const body =
    rows.find((row) => row.key === "body" || row.key === "summary")?.value ??
    "";
  const editable = rows.filter(
    (row) => row.key !== "title" && row.key !== "body" && row.key !== "summary",
  );

  return (
    <FluidFrame
      title="Document"
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      <div className="flex items-start gap-2.5">
        <span
          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[oklch(var(--living-violet-soft))] text-[oklch(var(--living-violet))]"
          aria-hidden="true"
        >
          <FileText className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-base font-medium leading-snug text-[oklch(var(--living-foreground))]">
            {title}
          </p>
          {body ? (
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[oklch(var(--living-muted))]">
              {body}
            </p>
          ) : null}
        </div>
      </div>

      {editable.length > 0 ? (
        <dl className="mt-3 space-y-2">
          {editable.map((row) => {
            const current =
              bridge?.fields.find(([key]) => key === row.key)?.[1] ?? row.value;
            return (
              <div key={row.key} className="flex flex-col gap-1">
                <dt className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
                  {humanizeKey(row.key)}
                </dt>
                <dd>
                  <input
                    type="text"
                    data-ocid={`living.document.field.${row.key}`}
                    aria-label={humanizeKey(row.key)}
                    value={current}
                    onChange={(event) =>
                      bridge?.updateField(row.key, event.target.value)
                    }
                    className="living-focus min-h-[44px] w-full rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] px-3 text-sm text-[oklch(var(--living-foreground))]"
                  />
                </dd>
              </div>
            );
          })}
        </dl>
      ) : null}
    </FluidFrame>
  );
}
