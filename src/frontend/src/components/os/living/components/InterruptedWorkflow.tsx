import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  payloadValue,
} from "@/components/os/living/payload";

/**
 * Unfinished work, shown only when a real incomplete task exists.
 *
 * There is no automatic "Continue where I left off" prompt: the product rule is
 * that no Restore or interrupted-workflow prompt appears on its own. This card
 * renders only when the backend supplies a real, non-empty summary of an
 * incomplete task, and it names that task plainly without offering an automatic
 * resume control. When there is no real summary it renders nothing — never a
 * placeholder message.
 */
export default function InterruptedWorkflow({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const summary = payloadValue(payload, "summary").trim();
  if (summary.length === 0) return null;

  return (
    <FluidFrame
      title="Unfinished work"
      tone="preview"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      <p className="text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
        {summary}
      </p>
    </FluidFrame>
  );
}
