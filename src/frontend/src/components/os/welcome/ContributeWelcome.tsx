import { useNavigate } from "@tanstack/react-router";
import { Compass, Handshake, MessagesSquare, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";

import { markIntroSeen } from "@/components/os/introState";

/** The four ways a visitor can contribute, each leading to a working app. */
interface ContributePath {
  key: string;
  label: string;
  description: string;
  icon: LucideIcon;
  to: string;
}

const paths: ContributePath[] = [
  {
    key: "explore",
    label: "Explore",
    description: "Look around a fully populated example Nation.",
    icon: Compass,
    to: "/os/sample",
  },
  {
    key: "participate",
    label: "Participate",
    description: "Vote on open proposals and answer the community challenge.",
    icon: Handshake,
    to: "/os/governance",
  },
  {
    key: "collaborate",
    label: "Collaborate",
    description: "Join a discussion and share what you know.",
    icon: MessagesSquare,
    to: "/os/discussions",
  },
  {
    key: "copilot",
    label: "Ask Kin",
    description: "Ask a question about the workspace in plain language.",
    icon: Sparkles,
    to: "/os/copilot",
  },
];

/**
 * The first-visit experience: a calm, dismissible card that asks "What would
 * you like to contribute today?" and offers four paths — explore, participate,
 * collaborate, or ask the AI Copilot. Each path opens the matching app. It is
 * shown once per session and can be replayed from Help.
 */
export default function ContributeWelcome({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  const navigate = useNavigate();
  const cardRef = useRef<HTMLDivElement>(null);

  // Move focus into the card when it opens, and close on Escape.
  useEffect(() => {
    if (!open) return;
    cardRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onDismiss]);

  if (!open) return null;

  function choose(to: string) {
    markIntroSeen();
    onDismiss();
    void navigate({ to });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <button
        type="button"
        aria-label="Dismiss the welcome"
        data-ocid="os.contribute.scrim"
        onClick={onDismiss}
        className="absolute inset-0 cursor-default bg-[oklch(var(--os2-scrim))] backdrop-blur-sm"
      />
      <div
        ref={cardRef}
        tabIndex={-1}
        data-ocid="os.contribute.welcome"
        aria-labelledby="os-contribute-title"
        className="os2-welcome relative z-10 max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-xl overflow-y-auto overscroll-contain p-6 outline-none md:p-8"
      >
        <p className="text-stamp text-[oklch(var(--os2-cyan))]">SOVEREIGN OS</p>
        <h2
          id="os-contribute-title"
          className="mt-2 font-display text-2xl font-medium tracking-tight text-[oklch(var(--os2-foreground))] md:text-3xl"
        >
          What would you like to contribute today?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[oklch(var(--os2-muted))]">
          Pick a path to begin. You can change your mind at any time.
        </p>

        <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {paths.map((path) => (
            <li key={path.key}>
              <button
                type="button"
                data-ocid={`os.contribute.path.${path.key}`}
                onClick={() => choose(path.to)}
                className="os2-path-card os2-focus h-full w-full"
              >
                <span
                  aria-hidden="true"
                  className="flex size-9 items-center justify-center rounded-lg border border-[oklch(var(--os2-cyan)/0.3)] bg-[oklch(var(--os2-cyan-soft))] text-[oklch(var(--os2-cyan))]"
                >
                  <path.icon className="size-4" />
                </span>
                <span className="text-sm font-semibold text-[oklch(var(--os2-foreground))]">
                  {path.label}
                </span>
                <span className="text-xs leading-snug text-[oklch(var(--os2-muted))]">
                  {path.description}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            data-ocid="os.contribute.dismiss_button"
            onClick={onDismiss}
            className="os2-focus inline-flex min-h-[44px] items-center justify-center rounded-full border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface)/0.6)] px-5 text-sm font-medium text-[oklch(var(--os2-foreground))] transition-smooth hover:border-[oklch(var(--os2-cyan)/0.5)]"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
