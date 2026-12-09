import { Link } from "@tanstack/react-router";
import { ArrowRight, Sparkles } from "lucide-react";

import { useCommunityPulse } from "@/components/os/pulse/useCommunityPulse";

/** The ways a visitor can contribute, each leading to a working app. */
const contributePaths = [
  {
    key: "participate",
    label: "Participate",
    description: "Vote on open proposals and answer the community challenge.",
    to: "/os/governance",
  },
  {
    key: "collaborate",
    label: "Collaborate",
    description: "Join a discussion and share what you know.",
    to: "/os/discussions",
  },
] as const;

/**
 * The Community Pulse widget body: current governance activity drawn from the
 * workspace, the open community challenge, and two ways to contribute. It is
 * rendered inside the desktop's Community Pulse widget, so it inherits the
 * widget's collapse, move and hide controls. Every row links into a working
 * app; nothing is fabricated.
 */
export default function CommunityPulse() {
  const { isLoading, activity, challengeQuestion, openProposalCount } =
    useCommunityPulse();

  return (
    <div data-ocid="os.pulse" className="space-y-4">
      <p className="text-sm leading-relaxed text-[oklch(var(--os2-muted))]">
        What the Nation is working on right now, and how you can take part.
      </p>

      <section aria-label="Current activity" className="space-y-1">
        <p className="text-stamp text-[oklch(var(--os2-faint))]">Activity</p>
        {isLoading ? (
          <ul
            data-ocid="os.pulse.loading_state"
            aria-live="polite"
            className="space-y-1"
          >
            {["pulse-skeleton-1", "pulse-skeleton-2", "pulse-skeleton-3"].map(
              (id) => (
                <li key={id} className="os2-pulse-row">
                  <span className="os2-pulse-dot" aria-hidden="true" />
                  <span className="h-4 w-2/3 animate-pulse rounded bg-[oklch(var(--os2-surface-raised))]" />
                </li>
              ),
            )}
          </ul>
        ) : activity.length === 0 ? (
          <p
            data-ocid="os.pulse.empty_state"
            className="px-3 py-2 text-sm text-[oklch(var(--os2-muted))]"
          >
            Nothing has been recorded in this workspace yet. Open an app to
            begin.
          </p>
        ) : (
          <ul data-ocid="os.pulse.activity_list" className="space-y-0.5">
            {activity.map((row) => (
              <li key={row.id}>
                <Link
                  to={row.to}
                  data-ocid={`os.pulse.activity.${row.id}`}
                  className="os2-pulse-row os2-focus group"
                >
                  <span className="os2-pulse-dot" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.65rem] font-semibold uppercase tracking-wider text-[oklch(var(--os2-cyan))]">
                      {row.kind}
                    </span>
                    <span className="block truncate text-sm font-medium text-[oklch(var(--os2-foreground))]">
                      {row.title}
                    </span>
                    <span className="block truncate text-xs text-[oklch(var(--os2-muted))]">
                      {row.detail}
                    </span>
                  </span>
                  <ArrowRight
                    className="mt-1 size-4 shrink-0 text-[oklch(var(--os2-faint))] transition-smooth group-hover:text-[oklch(var(--os2-cyan))]"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {challengeQuestion ? (
        <section
          data-ocid="os.pulse.challenge"
          aria-label="Community challenge"
          className="rounded-xl border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface-raised)/0.5)] p-3"
        >
          <p className="flex items-center gap-1.5 text-stamp text-[oklch(var(--os2-preview))]">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Community challenge
          </p>
          <p className="mt-1 text-sm font-medium text-[oklch(var(--os2-foreground))]">
            {challengeQuestion}
          </p>
          <Link
            to="/os/governance"
            data-ocid="os.pulse.challenge_link"
            className="os2-focus mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[oklch(var(--os2-cyan))]"
          >
            Take part
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </section>
      ) : null}

      <section aria-label="Ways to contribute" className="space-y-2">
        <p className="text-stamp text-[oklch(var(--os2-faint))]">
          Ways to contribute
        </p>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {contributePaths.map((path) => (
            <li key={path.key}>
              <Link
                to={path.to}
                data-ocid={`os.pulse.contribute.${path.key}`}
                className="os2-focus flex h-full flex-col gap-1 rounded-xl border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface-raised)/0.4)] p-3 transition-smooth hover:border-[oklch(var(--os2-cyan)/0.5)]"
              >
                <span className="text-sm font-semibold text-[oklch(var(--os2-foreground))]">
                  {path.label}
                </span>
                <span className="text-xs leading-snug text-[oklch(var(--os2-muted))]">
                  {path.key === "participate" && openProposalCount > 0
                    ? `${openProposalCount} ${openProposalCount === 1 ? "proposal is" : "proposals are"} open for a vote.`
                    : path.description}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
