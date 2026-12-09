import { useNavigate } from "@tanstack/react-router";
import {
  Compass,
  Globe2,
  Handshake,
  MessagesSquare,
  Play,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { markIntroSeen, useIntroPrincipal } from "@/components/os/introState";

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
 * The first-visit welcome: a minimal, optional introduction that asks "What
 * would you like to contribute today?" with four paths — explore, participate,
 * collaborate, or ask the AI Copilot — each opening the matching app. A primary
 * "Explore SOVEREIGN OS" tour CTA and a skip remain available. It appears once
 * per person per device (see introState) and is replayable through Help.
 */
export default function OsIntroModal({
  open,
  onExploreTour,
  onExplore,
  onSkip,
}: {
  open: boolean;
  /** Start the guided tour — no sign-in required. */
  onExploreTour: () => void;
  /** Open the sample Nation directly. */
  onExplore: () => void;
  onSkip: () => void;
}) {
  const navigate = useNavigate();
  // Keeps the seen flag keyed to the person currently signed in.
  useIntroPrincipal();

  if (!open) return null;

  const benefits = [
    {
      icon: ShieldCheck,
      title: "Govern Independently",
      body: "Make and record your community's own decisions, on your own terms.",
    },
    {
      icon: Globe2,
      title: "Connect with Other Nations",
      body: "Choose to collaborate with other Nations — always voluntarily.",
    },
    {
      icon: Users,
      title: "Build Your Community's Future",
      body: "Keep governance, documents and knowledge in one private home.",
    },
  ];

  function choose(to: string) {
    markIntroSeen();
    onSkip();
    void navigate({ to });
  }

  return (
    <dialog
      open
      data-ocid="os.intro.modal"
      aria-labelledby="os-intro-title"
      className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center overflow-y-auto border-0 bg-transparent p-4"
    >
      <button
        type="button"
        aria-label="Skip the introduction"
        data-ocid="os.intro.scrim"
        onClick={onSkip}
        className="absolute inset-0 cursor-default bg-[oklch(var(--os-window-scrim))] backdrop-blur-sm"
      />
      <div className="welcome-popup relative z-10 my-auto w-full max-w-lg animate-os-window-in p-6 md:p-8">
        <p className="text-stamp text-accent">SOVEREIGN OS</p>
        <h2
          id="os-intro-title"
          className="mt-2 font-display text-2xl font-medium tracking-tight text-foreground md:text-3xl"
        >
          What would you like to contribute today?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Pick a path to begin. You can change your mind at any time.
        </p>
        <div className="rule-accent mt-3" />

        <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {paths.map((path) => (
            <li key={path.key}>
              <button
                type="button"
                data-ocid={`os.intro.path.${path.key}`}
                onClick={() => choose(path.to)}
                className="os2-path-card os2-focus h-full w-full"
              >
                <span
                  aria-hidden="true"
                  className="flex size-9 items-center justify-center rounded-lg border border-[oklch(var(--os2-cyan)/0.3)] bg-[oklch(var(--os2-cyan-soft))] text-[oklch(var(--os2-cyan))]"
                >
                  <path.icon className="size-4" />
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {path.label}
                </span>
                <span className="text-xs leading-snug text-muted-foreground">
                  {path.description}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <ul className="mt-5 space-y-3">
          {benefits.map((benefit) => (
            <li key={benefit.title} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-accent/40 bg-accent/15 text-accent-foreground"
              >
                <benefit.icon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">
                  {benefit.title}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  {benefit.body}
                </span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={onExploreTour}
            data-ocid="os.intro.explore_tour_button"
            className="os-focus-ring inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold uppercase tracking-wider text-primary-foreground transition-smooth hover:opacity-90"
          >
            <Play className="size-4" aria-hidden="true" />
            Explore SOVEREIGN OS
          </button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={onExplore}
              data-ocid="os.intro.explore_button"
              className="os-focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 text-sm font-medium text-foreground transition-smooth hover:border-primary/50"
            >
              <Compass className="size-4" aria-hidden="true" />
              Explore Sample Nation
            </button>
            <button
              type="button"
              onClick={onSkip}
              data-ocid="os.intro.skip_button"
              className="os-focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-border bg-card px-5 text-sm font-medium text-foreground transition-smooth hover:border-primary/50"
            >
              Skip Introduction
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
