import { History } from "lucide-react";

import { type RealtimeContinuity, SidekickSpeaker } from "@/backend";

/**
 * A calm, one-line restoration of the member's prior context, shown on the
 * conversation surfaces before a session starts so a returning member can see
 * that their memory and conversation were carried over.
 *
 * It reads the real realtime continuity the backend seeds a session with —
 * recent turns, memory facts, summaries and memory entries — and states the
 * counts plainly. It never invents context: when there is nothing stored yet it
 * renders nothing, and while the read is in flight it shows a quiet loading
 * line. It is not a card and never stacks: it is a single inline line.
 */
export default function ContinuitySummary({
  continuity,
  loading,
}: {
  continuity: RealtimeContinuity | null;
  loading: boolean;
}) {
  if (loading) {
    return (
      <p
        data-ocid="living.continuity.loading"
        className="flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[oklch(var(--living-faint))]"
      >
        <History className="size-3 animate-pulse" aria-hidden="true" />
        Restoring your context
      </p>
    );
  }

  if (!continuity) return null;

  const turns = continuity.recentTurns.filter(
    (turn) => turn.text.trim().length > 0,
  );
  const facts = continuity.memoryFacts.filter((fact) => fact.consent);
  const summaries = continuity.summaries.filter(
    (summary) => summary.trim().length > 0,
  );
  const memories = continuity.memoryEntries.filter((entry) => entry.active);

  const parts: string[] = [];
  if (turns.length > 0) {
    const last = turns[turns.length - 1];
    const who = last.speaker === SidekickSpeaker.user ? "You" : "Kin";
    const preview =
      last.text.length > 48
        ? `${last.text.slice(0, 48).trimEnd()}…`
        : last.text;
    parts.push(`${turns.length} earlier · last: ${who} “${preview}”`);
  }
  if (facts.length > 0) {
    parts.push(`${facts.length} ${facts.length === 1 ? "fact" : "facts"}`);
  }
  if (summaries.length > 0) {
    parts.push(
      `${summaries.length} ${summaries.length === 1 ? "summary" : "summaries"}`,
    );
  }
  if (memories.length > 0) {
    parts.push(
      `${memories.length} ${memories.length === 1 ? "memory" : "memories"}`,
    );
  }

  if (parts.length === 0) return null;

  return (
    <p
      data-ocid="living.continuity.restored"
      className="flex min-w-0 items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[oklch(var(--living-faint))]"
    >
      <History className="size-3 shrink-0" aria-hidden="true" />
      <span className="min-w-0 truncate">
        Context restored · {parts.join(" · ")}
      </span>
    </p>
  );
}
