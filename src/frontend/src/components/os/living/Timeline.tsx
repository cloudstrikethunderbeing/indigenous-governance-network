import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type FluidPayload,
  humanizeKey,
  payloadRows,
} from "@/components/os/living/payload";

/**
 * A timeline: an ordered list of events with a connecting rail. Reads the
 * `eventList` payload, whose rows are `[when, what]` pairs.
 */
export default function Timeline({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const rows = payloadRows(payload);

  return (
    <FluidFrame
      title="Timeline"
      tone="assembled"
      onSave={onSave}
      savedLabel="Saved to your work"
    >
      {rows.length === 0 ? (
        <p className="text-sm text-[oklch(var(--living-muted))]">
          There is nothing on the timeline yet.
        </p>
      ) : (
        <ol className="relative space-y-3 border-l border-[oklch(var(--living-border))] pl-4">
          {rows.map((row, index) => (
            <li key={`${row.key}-${index}`} className="relative">
              <span
                className="absolute -left-[1.32rem] top-1 size-2.5 rounded-full border-2 border-[oklch(var(--living-surface))] bg-[oklch(var(--living-cyan))]"
                aria-hidden="true"
              />
              <p className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
                {humanizeKey(row.key)}
              </p>
              <p className="text-sm text-[oklch(var(--living-foreground))]">
                {row.value}
              </p>
            </li>
          ))}
        </ol>
      )}
    </FluidFrame>
  );
}
