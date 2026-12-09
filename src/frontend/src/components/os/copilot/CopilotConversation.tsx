import { AlertCircle, RotateCcw, Sparkles, User, Users } from "lucide-react";

import type { CopilotHelper, CopilotTurn } from "@/components/os/copilot/types";
import { Button } from "@/components/ui/button";

/** The advisory label shown on every Copilot answer. */
function AdvisoryBadge() {
  return (
    <span
      data-ocid="os.copilot.advisory_badge"
      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-accent"
    >
      Advisory only
    </span>
  );
}

/** Human-readable labels for the backend's source kinds. */
const SOURCE_KIND_LABEL: Record<string, string> = {
  proposal: "Proposal",
  thread: "Discussion",
  member: "Member",
  document: "Document",
  event: "Event",
  treasury: "Treasury",
  project: "Project",
  expertise: "Expertise",
};

/** The workspace sources an answer drew on, labelled by kind. */
function SourceChips({ turn }: { turn: CopilotTurn }) {
  if (!turn.sources || turn.sources.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-stamp text-muted-foreground">Sources</p>
      <ul className="flex flex-wrap gap-1.5">
        {turn.sources.map((source) => (
          <li
            key={`${source.sourceKind}-${source.referenceId.toString()}`}
            className="network-chip inline-flex items-center gap-1.5"
          >
            <span className="text-[0.6rem] font-semibold uppercase tracking-wider text-muted-foreground">
              {SOURCE_KIND_LABEL[source.sourceKind] ?? source.sourceKind}
            </span>
            <span className="text-foreground">{source.title}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The members, projects and expertise that can help with the question. */
function HelperList({ helpers }: { helpers: CopilotHelper[] }) {
  if (helpers.length === 0) return null;
  return (
    <div
      data-ocid="os.copilot.helpers"
      className="space-y-2 rounded-md border border-border bg-muted/40 p-3"
    >
      <div className="flex items-center gap-1.5">
        <Users className="size-3.5 text-accent" aria-hidden="true" />
        <p className="text-stamp text-muted-foreground">Who can help</p>
      </div>
      <ul className="space-y-2">
        {helpers.map((helper) => (
          <li key={helper.id} className="space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-medium text-foreground">
                {helper.name}
              </span>
              <span className="text-xs text-muted-foreground">
                {helper.roleLabel}
              </span>
            </div>
            {helper.expertise.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5">
                {helper.expertise.map((entry) => (
                  <li
                    key={`${helper.id}-${entry.label}`}
                    className="network-chip inline-flex items-center gap-1.5"
                  >
                    <span className="text-foreground">{entry.label}</span>
                    <span className="text-[0.6rem] font-semibold uppercase tracking-wider text-muted-foreground">
                      {entry.provenance}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            {helper.projects.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                Projects: {helper.projects.join(", ")}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="text-[0.7rem] leading-relaxed text-muted-foreground">
        These are suggestions from stored records. Reaching out is your choice —
        Kin grants no access or authority.
      </p>
    </div>
  );
}

/** A single question-and-answer turn. */
function Turn({
  turn,
  index,
  onRetry,
}: {
  turn: CopilotTurn;
  index: number;
  onRetry: (turn: CopilotTurn) => void;
}) {
  return (
    <li
      data-ocid={`os.copilot.turn.${index + 1}`}
      className="space-y-3"
      aria-live="polite"
    >
      <div className="flex items-start justify-end gap-2">
        <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground">
          {turn.question}
        </p>
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
        >
          <User className="size-3.5" />
        </span>
      </div>

      <div className="flex items-start gap-2">
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent"
        >
          <Sparkles className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          {turn.pending ? (
            <div
              data-ocid={`os.copilot.pending.${index + 1}`}
              className="shell-panel flex items-center gap-2 p-3"
            >
              <span className="flex gap-1" aria-hidden="true">
                <span className="size-1.5 animate-os-preview-pulse rounded-full bg-accent" />
                <span className="size-1.5 animate-os-preview-pulse rounded-full bg-accent [animation-delay:0.2s]" />
                <span className="size-1.5 animate-os-preview-pulse rounded-full bg-accent [animation-delay:0.4s]" />
              </span>
              <p className="text-sm text-muted-foreground">
                Preparing an answer from the workspace…
              </p>
            </div>
          ) : turn.error ? (
            <div
              data-ocid={`os.copilot.error.${index + 1}`}
              role="alert"
              className="shell-panel space-y-2 border-destructive/40 p-3"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 size-4 shrink-0 text-destructive"
                  aria-hidden="true"
                />
                <p className="text-sm text-foreground">{turn.error}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                data-ocid={`os.copilot.retry_button.${index + 1}`}
                onClick={() => onRetry(turn)}
                className="min-h-[44px] rounded-lg"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Retry
              </Button>
            </div>
          ) : (
            <div className="shell-panel space-y-3 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <AdvisoryBadge />
              </div>
              <p className="text-sm leading-relaxed text-foreground">
                {turn.answer}
              </p>
              <SourceChips turn={turn} />
              {turn.helpers ? <HelperList helpers={turn.helpers} /> : null}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * The Copilot conversation: the ordered question-and-answer turns, each with
 * its advisory label, workspace sources, who-can-help suggestions, pending
 * state and retry.
 */
export default function CopilotConversation({
  turns,
  onRetry,
}: {
  turns: CopilotTurn[];
  onRetry: (turn: CopilotTurn) => void;
}) {
  return (
    <ul
      data-ocid="os.copilot.conversation"
      className="space-y-5"
      aria-label="Kin conversation"
    >
      {turns.map((turn, index) => (
        <Turn key={turn.id} turn={turn} index={index} onRetry={onRetry} />
      ))}
    </ul>
  );
}
