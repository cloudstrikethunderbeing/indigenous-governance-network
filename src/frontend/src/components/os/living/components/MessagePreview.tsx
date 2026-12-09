import { MessageSquare } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import { useWorkflowBridge } from "@/components/os/living/components/WorkflowContext";
import {
  type FluidPayload,
  humanizeKey,
  payloadValue,
} from "@/components/os/living/payload";

/**
 * A message preview: the prepared message, its recipient and its body, with
 * the body editable in place. The edit is written through the shared workflow
 * state so the conversation and the card always agree. Sending is a
 * consequential action and is never performed here — it waits for the
 * confirmation gate.
 */
export default function MessagePreview({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const bridge = useWorkflowBridge();
  const recipient =
    payloadValue(payload, "project") ||
    payloadValue(payload, "recipient") ||
    payloadValue(payload, "to") ||
    "Your team";
  const body =
    payloadValue(payload, "body") ||
    payloadValue(payload, "message") ||
    payloadValue(payload, "text");
  const currentBody =
    bridge?.fields.find(([key]) => key === "body")?.[1] ?? body;

  return (
    <FluidFrame
      title="Message"
      tone="preview"
      onSave={onSave}
      savedLabel="Draft saved"
    >
      <div className="flex items-center gap-2">
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
          aria-hidden="true"
        >
          <MessageSquare className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
            To
          </p>
          <p className="truncate text-sm font-medium text-[oklch(var(--living-foreground))]">
            {recipient}
          </p>
        </div>
      </div>

      <label className="mt-3 block">
        <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
          {humanizeKey("body")}
        </span>
        <textarea
          data-ocid="living.message.body_input"
          value={currentBody}
          onChange={(event) => bridge?.updateField("body", event.target.value)}
          rows={3}
          className="living-focus mt-1 w-full resize-none rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] px-3 py-2 text-sm leading-relaxed text-[oklch(var(--living-foreground))]"
        />
      </label>

      <p className="mt-2 text-xs text-[oklch(var(--living-muted))]">
        Nothing is sent until you confirm.
      </p>
    </FluidFrame>
  );
}
