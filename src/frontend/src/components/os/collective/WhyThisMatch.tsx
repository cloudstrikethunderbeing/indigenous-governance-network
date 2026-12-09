import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The "why this match" explanation block. It shows the plain-language reason a
 * person, team or organization was suggested, the shared tags behind it, and
 * whether the suggestion came from the assistant. AI suggestions are advisory
 * only and are always labelled as such.
 */
export default function WhyThisMatch({
  explanation,
  sharedTags,
  aiSuggested,
  className,
}: {
  explanation: string;
  sharedTags: string[];
  aiSuggested: boolean;
  className?: string;
}) {
  return (
    <div
      data-ocid="collective.why_match"
      className={cn(
        "rounded-lg border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface-raised))] p-3",
        className,
      )}
    >
      <p className="text-stamp text-[oklch(var(--os2-cyan))]">Why this match</p>
      <p className="mt-1.5 text-sm leading-relaxed text-[oklch(var(--os2-foreground))]">
        {explanation}
      </p>
      {sharedTags.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {sharedTags.map((tag) => (
            <li
              key={tag}
              className="rounded-full border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface))] px-2 py-0.5 text-[0.7rem] text-[oklch(var(--os2-muted))]"
            >
              {tag}
            </li>
          ))}
        </ul>
      ) : null}
      {aiSuggested ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-[oklch(var(--os2-violet))]">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Suggested by the assistant — a person decides whether to act on it.
        </p>
      ) : null}
    </div>
  );
}
