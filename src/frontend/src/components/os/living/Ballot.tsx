import { Check } from "lucide-react";

import FluidFrame from "@/components/os/living/FluidFrame";
import { useWorkflowBridge } from "@/components/os/living/components/WorkflowContext";
import {
  type FluidPayload,
  formatCount,
  formatPercent,
  payloadValue,
  toNumber,
} from "@/components/os/living/payload";

/**
 * A ballot: the live tally of a vote with a support / amend split bar and the
 * total votes and quorum. Reads the `voteOptions` payload (`proposal`,
 * `inFavor`, `against`). Selecting a choice is local to the card — the ballot
 * never casts a vote itself; it records the member's intent for the thread.
 */
export default function Ballot({
  payload,
  onSave,
}: {
  payload: FluidPayload;
  onSave?: () => void;
}) {
  const proposal = payloadValue(payload, "proposal") || "Community ballot";
  const inFavor = toNumber(payloadValue(payload, "inFavor")) ?? 0;
  const against = toNumber(payloadValue(payload, "against")) ?? 0;
  const total = inFavor + against;
  const supportPercent = total > 0 ? (inFavor / total) * 100 : 0;
  // The member's intent lives in the shared workflow state, so a choice made
  // here is reflected in the conversation and a conversational correction
  // updates this ballot. Casting the vote still waits for the confirmation gate.
  const bridge = useWorkflowBridge();
  const storedChoice = bridge?.fields.find(([key]) => key === "choice")?.[1];
  const choice =
    storedChoice === "support" || storedChoice === "amend"
      ? storedChoice
      : null;

  function choose(next: "support" | "amend") {
    bridge?.updateField("choice", next);
  }

  return (
    <FluidFrame
      title="Community Ballot"
      tone="live"
      onSave={onSave}
      savedLabel="Your intent is saved"
    >
      <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
        {proposal}
      </p>

      <div
        className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-[oklch(var(--living-surface-raised))]"
        aria-hidden="true"
      >
        <span
          className="h-full bg-[oklch(var(--living-cyan))]"
          style={{ width: `${supportPercent}%` }}
        />
        <span
          className="h-full bg-[oklch(var(--living-violet))]"
          style={{ width: `${100 - supportPercent}%` }}
        />
      </div>

      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[oklch(var(--living-muted))]">
        <div className="flex items-center gap-1.5">
          <span
            className="size-2 rounded-full bg-[oklch(var(--living-cyan))]"
            aria-hidden="true"
          />
          <dt>Support</dt>
          <dd className="font-mono text-[oklch(var(--living-foreground))]">
            {formatPercent(supportPercent)}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className="size-2 rounded-full bg-[oklch(var(--living-violet))]"
            aria-hidden="true"
          />
          <dt>Amend / Deferred</dt>
          <dd className="font-mono text-[oklch(var(--living-foreground))]">
            {formatPercent(100 - supportPercent)}
          </dd>
        </div>
      </dl>

      <p className="mt-2 font-mono text-[0.68rem] uppercase tracking-[0.1em] text-[oklch(var(--living-gold))]">
        Total votes: {formatCount(total)}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          data-ocid="living.ballot.support_button"
          aria-pressed={choice === "support"}
          onClick={() => choose("support")}
          className={`living-focus flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-smooth ${
            choice === "support"
              ? "border-[oklch(var(--living-cyan))] bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
              : "border-[oklch(var(--living-border))] text-[oklch(var(--living-muted))] hover:text-[oklch(var(--living-foreground))]"
          }`}
        >
          {choice === "support" ? (
            <Check className="size-4" aria-hidden="true" />
          ) : null}
          Support
        </button>
        <button
          type="button"
          data-ocid="living.ballot.amend_button"
          aria-pressed={choice === "amend"}
          onClick={() => choose("amend")}
          className={`living-focus flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-smooth ${
            choice === "amend"
              ? "border-[oklch(var(--living-violet))] bg-[oklch(var(--living-violet-soft))] text-[oklch(var(--living-violet))]"
              : "border-[oklch(var(--living-border))] text-[oklch(var(--living-muted))] hover:text-[oklch(var(--living-foreground))]"
          }`}
        >
          {choice === "amend" ? (
            <Check className="size-4" aria-hidden="true" />
          ) : null}
          Amend
        </button>
      </div>
    </FluidFrame>
  );
}
