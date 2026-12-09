import { Link } from "@tanstack/react-router";
import { ArrowRight, Compass, RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";

import {
  ControlWord,
  OnboardingKind,
  OnboardingPath,
  type OnboardingResult,
  OnboardingStepStatus,
} from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import OnboardingConversation from "@/components/os/living/OnboardingConversation";
import {
  LOCAL_KINDS,
  LOCAL_PATHS,
} from "@/components/os/living/onboardingLocal";
import {
  useApplyOnboardingControl,
  useOnboardingProgress,
  useOnboardingSession,
  useReturningGreeting,
  useStartOnboarding,
} from "@/hooks/useEngine";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";

/**
 * Bring the conversation into view once a session starts or resumes, so the
 * person lands on the next question instead of the entry cards. It scrolls the
 * conversation container into view without hijacking focus.
 */
function scrollToConversation() {
  if (typeof document === "undefined") return;
  document
    .getElementById("onboarding-conversation")
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** The plain-language message carried by a non-success onboarding result. */
function resultMessage(result: OnboardingResult): string | null {
  switch (result.__kind__) {
    case "failure":
      return result.failure.message;
    case "needsClarification":
      return result.needsClarification.message;
    case "permissionDenied":
      return result.permissionDenied.message;
    case "success":
      return result.success.message;
    default:
      return null;
  }
}

/** The kind and path labels for a stored session, in plain language. */
function kindLabel(kind: OnboardingKind): string {
  return LOCAL_KINDS.find((entry) => entry.kind === kind)?.label ?? "Workspace";
}

function pathLabel(path: OnboardingPath): string {
  return (
    LOCAL_PATHS.find((entry) => entry.path === path)?.label ??
    "Set up a workspace"
  );
}

/**
 * The resumable "Where were we?" card. It reads the caller's stored session and
 * progress and offers a single, explicit way back to the exact step they left,
 * plus the same leave-anytime controls. It renders nothing when there is no
 * session to resume, so a first-time visitor is never pushed into onboarding.
 */
function ResumeCard() {
  const { isAuthenticated } = useInternetIdentity();
  const sessionQuery = useOnboardingSession();
  const progressQuery = useOnboardingProgress();
  const greetingQuery = useReturningGreeting();
  const control = useApplyOnboardingControl();
  const [notice, setNotice] = useState<string | null>(null);

  const session = sessionQuery.data ?? null;
  const progress = progressQuery.data ?? null;

  if (!isAuthenticated || !session || !progress) return null;

  const done = session.steps.filter(
    (step) => step.status === OnboardingStepStatus.completed,
  ).length;
  const total = session.steps.length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const greeting = greetingQuery.data ?? null;

  function resume() {
    if (!session) return;
    setNotice(null);
    control.mutate(
      { sessionId: session.id, control: ControlWord.whereWereWe },
      {
        onSuccess: (result) => {
          setNotice(resultMessage(result));
          scrollToConversation();
        },
        onError: () =>
          setNotice(
            "We could not reopen your setup just now. Your progress is saved — try again.",
          ),
      },
    );
  }

  return (
    <section
      data-ocid="onboarding.resume_card"
      aria-label="Resume your setup"
      className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4"
    >
      <div className="flex items-start gap-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
          aria-hidden="true"
        >
          <Compass className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-stamp text-[oklch(var(--living-muted))]">
            {greeting ? "Welcome back" : "Where were we?"}
          </p>
          <h3 className="mt-0.5 font-display text-lg font-medium tracking-tight text-[oklch(var(--living-foreground))]">
            {kindLabel(session.kind)} · {pathLabel(session.path)}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            {greeting
              ? greeting
              : progress.complete
                ? "You have finished every step. You can review anything at any time."
                : `You left off at “${progress.currentQuestion}”`}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-[oklch(var(--living-border))]"
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full bg-[oklch(var(--living-cyan))] transition-smooth"
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="text-tabular shrink-0 text-xs font-semibold text-[oklch(var(--living-foreground))]">
          {done}/{total}
        </span>
      </div>

      {notice ? (
        <p
          data-ocid="onboarding.resume_notice"
          aria-live="polite"
          className="mt-3 rounded-lg border border-[oklch(var(--living-cyan)/0.4)] bg-[oklch(var(--living-cyan-soft))] px-3 py-2 text-xs leading-relaxed text-[oklch(var(--living-foreground))]"
        >
          {notice}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          data-ocid="onboarding.resume_button"
          onClick={resume}
          disabled={control.isPending}
          className="living-focus inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105 disabled:opacity-50"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          {control.isPending ? "Opening…" : "Pick up where I left off"}
        </button>
        <Link
          to="/os"
          data-ocid="onboarding.resume_leave_link"
          className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-4 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
        >
          Leave for now
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

/**
 * The "Get me set up" entry. It starts personalized discovery — a personal
 * workspace by default — rather than forcing Nation creation. A signed-in
 * person starts a real backend session; a visitor runs the same conversation
 * locally. Either way the person can leave at any point.
 */
function GetMeSetUpCard() {
  const { isAuthenticated } = useInternetIdentity();
  const sessionQuery = useOnboardingSession();
  const start = useStartOnboarding();
  const [notice, setNotice] = useState<string | null>(null);

  // Only offer the shortcut when there is no session already in progress.
  if (sessionQuery.data) return null;

  function begin() {
    setNotice(null);
    if (!isAuthenticated) {
      // A visitor's local session is started by the conversation itself; this
      // card only nudges them toward the choice step below.
      setNotice(
        "Choose what you are setting up below — it takes one question at a time.",
      );
      return;
    }
    start.mutate(
      {
        kind: OnboardingKind.individual,
        path: OnboardingPath.personalWorkspace,
      },
      {
        onSuccess: (result) => {
          setNotice(resultMessage(result));
          scrollToConversation();
        },
        onError: () =>
          setNotice(
            "We could not start just now. Nothing was lost — try again when you are ready.",
          ),
      },
    );
  }

  return (
    <section
      data-ocid="onboarding.get_set_up_card"
      aria-label="Get me set up"
      className="rounded-2xl border border-[oklch(var(--living-cyan)/0.4)] bg-[oklch(var(--living-cyan-soft))] p-4"
    >
      <div className="flex items-start gap-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[oklch(var(--living-surface))] text-[oklch(var(--living-cyan))]"
          aria-hidden="true"
        >
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-medium tracking-tight text-[oklch(var(--living-foreground))]">
            Get me set up
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
            A few simple questions to make this yours — for you personally, or
            for a Nation, business, school, nonprofit, cooperative, team or
            community. Nothing is required.
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          data-ocid="onboarding.get_set_up_button"
          onClick={begin}
          disabled={start.isPending}
          className="living-focus inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105 disabled:opacity-50"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          {start.isPending ? "Starting…" : "Start with me"}
        </button>
        <Link
          to="/os"
          data-ocid="onboarding.get_set_up_leave_link"
          className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-4 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
        >
          Not now
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      {notice ? (
        <p
          data-ocid="onboarding.get_set_up_notice"
          aria-live="polite"
          className="mt-3 text-xs leading-relaxed text-[oklch(var(--living-muted))]"
        >
          {notice}
        </p>
      ) : null}
    </section>
  );
}

/**
 * The conversational onboarding screen at /os/onboarding. It replaces setup
 * navigation with a step-by-step conversation that asks one meaningful question
 * at a time, and it never forces onboarding: the person can leave at any point
 * and still use everything their permissions allow. A signed-in person who
 * already started sees a "Where were we?" card that returns them to the exact
 * step they left.
 */
export default function OnboardingAppPage() {
  return (
    <OsAppPage appKey="onboarding">
      <div className="flex flex-col gap-4">
        <ResumeCard />
        <GetMeSetUpCard />
        <OnboardingConversation />
      </div>
    </OsAppPage>
  );
}
