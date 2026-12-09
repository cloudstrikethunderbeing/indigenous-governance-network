import {
  Building2,
  Check,
  Pencil,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";

import type { MatchKind, MatchResult } from "@/backend";
import WhyThisMatch from "@/components/os/collective/WhyThisMatch";
import { cn } from "@/lib/utils";

const KIND_META: Record<MatchKind, { label: string; Icon: typeof User }> = {
  member: { label: "Person", Icon: User },
  team: { label: "Team", Icon: Users },
  organization: { label: "Organization", Icon: Building2 },
};

/**
 * One discovery result: who or what matched, the plain-language reason it
 * matched, and — for assistant suggestions — the controls to confirm, correct
 * or dismiss it. AI suggestions are advisory only; a person always decides.
 */
export default function MatchResultCard({
  match,
  index,
  onConfirm,
  onCorrect,
  onDismiss,
  isBusy,
}: {
  match: MatchResult;
  index: number;
  onConfirm?: () => void;
  onCorrect?: (note: string) => void;
  onDismiss?: () => void;
  isBusy?: boolean;
}) {
  const [correcting, setCorrecting] = useState(false);
  const [note, setNote] = useState("");
  const meta = KIND_META[match.kind];
  const { Icon } = meta;

  return (
    <li
      data-ocid={`os.discovery.result.${index}`}
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-[oklch(var(--os2-surface))] p-4",
        match.aiSuggested
          ? "border-[oklch(var(--os2-violet)/0.5)]"
          : "border-[oklch(var(--os2-border))]",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--os2-cyan-soft))] text-[oklch(var(--os2-cyan))]"
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="min-w-0 truncate font-display text-base font-medium text-[oklch(var(--os2-foreground))]">
              {match.title}
            </h4>
            <span className="rounded-full border border-[oklch(var(--os2-border))] px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-wider text-[oklch(var(--os2-muted))]">
              {meta.label}
            </span>
            {match.aiSuggested ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[oklch(var(--os2-violet)/0.14)] px-2 py-0.5 text-[0.65rem] font-medium text-[oklch(var(--os2-violet))]">
                <Sparkles className="size-3" aria-hidden="true" />
                AI suggested
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <WhyThisMatch
        explanation={match.explanation}
        sharedTags={match.sharedTags}
        aiSuggested={match.aiSuggested}
      />

      {match.aiSuggested && (onConfirm || onCorrect || onDismiss) ? (
        <div className="flex flex-col gap-2">
          {correcting ? (
            <div className="flex flex-col gap-2">
              <label
                htmlFor={`discovery-correct-${index}`}
                className="text-xs font-medium text-[oklch(var(--os2-muted))]"
              >
                What should this match be instead?
              </label>
              <textarea
                id={`discovery-correct-${index}`}
                data-ocid={`os.discovery.correct_input.${index}`}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={2}
                placeholder="For example: this person works on water quality, not land rights."
                className="w-full resize-none rounded-lg border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface-raised))] px-3 py-2 text-sm text-[oklch(var(--os2-foreground))] placeholder:text-[oklch(var(--os2-faint))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(var(--os2-focus))]"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-ocid={`os.discovery.correct_save_button.${index}`}
                  disabled={isBusy || note.trim().length === 0}
                  onClick={() => {
                    onCorrect?.(note.trim());
                    setCorrecting(false);
                    setNote("");
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[oklch(var(--os2-cyan))] px-4 text-sm font-medium text-[oklch(var(--os2-surface))] transition-smooth hover:opacity-90 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(var(--os2-focus))]"
                >
                  <Check className="size-4" aria-hidden="true" />
                  Save correction
                </button>
                <button
                  type="button"
                  data-ocid={`os.discovery.correct_cancel_button.${index}`}
                  onClick={() => {
                    setCorrecting(false);
                    setNote("");
                  }}
                  className="inline-flex min-h-11 items-center rounded-full border border-[oklch(var(--os2-border))] px-4 text-sm font-medium text-[oklch(var(--os2-foreground))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(var(--os2-focus))]"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {onConfirm ? (
                <button
                  type="button"
                  data-ocid={`os.discovery.confirm_button.${index}`}
                  disabled={isBusy}
                  onClick={onConfirm}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[oklch(var(--os2-cyan))] px-4 text-sm font-medium text-[oklch(var(--os2-surface))] transition-smooth hover:opacity-90 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(var(--os2-focus))]"
                >
                  <Check className="size-4" aria-hidden="true" />
                  This is right
                </button>
              ) : null}
              {onCorrect ? (
                <button
                  type="button"
                  data-ocid={`os.discovery.correct_button.${index}`}
                  disabled={isBusy}
                  onClick={() => setCorrecting(true)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[oklch(var(--os2-border))] px-4 text-sm font-medium text-[oklch(var(--os2-foreground))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(var(--os2-focus))]"
                >
                  <Pencil className="size-4" aria-hidden="true" />
                  Correct
                </button>
              ) : null}
              {onDismiss ? (
                <button
                  type="button"
                  data-ocid={`os.discovery.dismiss_button.${index}`}
                  disabled={isBusy}
                  onClick={onDismiss}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[oklch(var(--os2-border))] px-4 text-sm font-medium text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(var(--os2-focus))]"
                >
                  <X className="size-4" aria-hidden="true" />
                  Dismiss
                </button>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </li>
  );
}
