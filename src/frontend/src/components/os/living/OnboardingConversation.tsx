import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleDashed,
  Clock,
  Info,
  Pause,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { type FormEvent, useState } from "react";

import {
  ControlWord,
  type Explanation,
  OnboardingKind,
  OnboardingPath,
  type OnboardingResult,
  type OnboardingSession,
  type OnboardingStep,
  OnboardingStepStatus,
  type ProfileFact,
  ProfileFactKind,
  type SuggestedDefaults,
} from "@/backend";
import {
  HANDOFF_ROUTES,
  LOCAL_KINDS,
  LOCAL_PATHS,
} from "@/components/os/living/onboardingLocal";
import {
  useAnswerOnboardingStep,
  useApplyOnboardingControl,
  useMyProfileFacts,
  useOnboardingExplanations,
  useOnboardingKinds,
  useOnboardingPaths,
  useOnboardingProgress,
  useOnboardingSession,
  useOnboardingSuggestions,
  useReturningGreeting,
  useStartOnboarding,
} from "@/hooks/useEngine";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useQueryClient } from "@tanstack/react-query";

/* ------------------------------------------------------------------ */
/* Copy and small helpers                                              */
/* ------------------------------------------------------------------ */

/** The plain-language promise shown at the top of every state. */
const FREEDOM_NOTE =
  "Onboarding is never required. You can leave at any point and still use everything your permissions allow.";

/** The control words offered as one-tap actions, in reading order. */
const CONTROL_ACTIONS: Array<{
  control: ControlWord;
  label: string;
  icon: typeof ArrowRight;
}> = [
  { control: ControlWord.next, label: "Next", icon: ArrowRight },
  { control: ControlWord.goBack, label: "Go back", icon: ArrowLeft },
  { control: ControlWord.skip, label: "Skip", icon: ArrowRight },
  { control: ControlWord.notNow, label: "Not now", icon: X },
  { control: ControlWord.decideLater, label: "Decide later", icon: Clock },
  {
    control: ControlWord.saveForLater,
    label: "Save for later",
    icon: Pause,
  },
  { control: ControlWord.stop, label: "Stop", icon: Pause },
  {
    control: ControlWord.whereWereWe,
    label: "Where were we?",
    icon: RotateCcw,
  },
  {
    control: ControlWord.letsDoSomethingElse,
    label: "Let's do something else",
    icon: Sparkles,
  },
];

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

/** A short status label for one step. */
function stepStatusLabel(status: OnboardingStepStatus): string {
  switch (status) {
    case OnboardingStepStatus.completed:
      return "Done";
    case OnboardingStepStatus.skipped:
      return "Skipped";
    case OnboardingStepStatus.deferred:
      return "Outstanding";
    default:
      return "To do";
  }
}

/** The step statuses that still need the person's attention. */
function isOutstanding(status: OnboardingStepStatus): boolean {
  return (
    status === OnboardingStepStatus.pending ||
    status === OnboardingStepStatus.deferred
  );
}

/** A readable label for a suggestion field key such as `approvalThresholdPercent`. */
function humanizeKey(key: string): string {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  if (spaced.length === 0) return key;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** A plain-language label for a profile-fact kind. */
function factKindLabel(kind: ProfileFactKind): string {
  switch (kind) {
    case ProfileFactKind.profession:
      return "Profession";
    case ProfileFactKind.interest:
      return "Interest";
    case ProfileFactKind.goal:
      return "Goal";
    case ProfileFactKind.challenge:
      return "Challenge";
    case ProfileFactKind.expertise:
      return "Expertise";
    case ProfileFactKind.preference:
      return "Preference";
    default:
      return "Detail";
  }
}

/** The editable suggestion rows derived from the backend's suggested defaults. */
function suggestionRows(defaults: SuggestedDefaults): Array<{
  key: string;
  value: string;
}> {
  const rows: Array<{ key: string; value: string }> = [
    { key: "governanceModelKey", value: defaults.governanceModelKey },
    { key: "templateKey", value: defaults.templateKey },
    {
      key: "membershipModel",
      value: defaults.membershipVoting.membershipModel,
    },
    {
      key: "votingModel",
      value: defaults.membershipVoting.votingModel,
    },
    {
      key: "approvalThresholdPercent",
      value: `${defaults.membershipVoting.approvalThresholdPercent.toString()}%`,
    },
    {
      key: "quorumPercent",
      value: `${defaults.membershipVoting.quorumPercent.toString()}%`,
    },
    {
      key: "approvalThresholdPercent (rules)",
      value: `${defaults.rules.approvalThresholdPercent.toString()}%`,
    },
    { key: "votingWeight", value: defaults.rules.votingWeight },
    { key: "themeKey", value: defaults.theme.themeKey },
    {
      key: "selectedApps",
      value: defaults.selectedApps.map((app) => app.displayName).join(", "),
    },
  ];
  return rows.filter((row) => row.value.trim().length > 0);
}

/* ------------------------------------------------------------------ */
/* Shared small pieces                                                 */
/* ------------------------------------------------------------------ */

/** A calm, always-visible note that onboarding is optional. */
function FreedomNote() {
  return (
    <p
      data-ocid="onboarding.freedom_note"
      className="flex items-start gap-2 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.7)] px-3 py-2.5 text-xs leading-relaxed text-[oklch(var(--living-muted))]"
    >
      <ShieldCheck
        className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-live))]"
        aria-hidden="true"
      />
      <span>{FREEDOM_NOTE}</span>
    </p>
  );
}

/** A plain note that a visitor's progress is not being saved. */
function LocalOnlyNote() {
  return (
    <p
      data-ocid="onboarding.local_only_note"
      className="flex items-start gap-2 rounded-xl border border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] px-3 py-2.5 text-xs leading-relaxed text-[oklch(var(--living-foreground))]"
    >
      <Info
        className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-gold))]"
        aria-hidden="true"
      />
      <span>
        You are not signed in, so this conversation runs on this device only.
        Your progress is not being saved to an account — sign in whenever you
        like to keep it.
      </span>
    </p>
  );
}

/** A dismissible plain-language notice for the latest message. */
function Notice({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div
      data-ocid="onboarding.notice"
      aria-live="polite"
      className="flex items-start gap-2 rounded-xl border border-[oklch(var(--living-cyan)/0.4)] bg-[oklch(var(--living-cyan-soft))] px-3 py-2.5 text-sm text-[oklch(var(--living-foreground))]"
    >
      <Info
        className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-cyan))]"
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">{message}</span>
      <button
        type="button"
        data-ocid="onboarding.notice.close_button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className="living-focus -m-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 1 — choose kind and path                                       */
/* ------------------------------------------------------------------ */

function ChoiceStep({
  kinds,
  paths,
  isLoading,
  onStart,
  onControl,
  isPending,
}: {
  kinds: Array<{ kindKey: string; labelText: string }>;
  paths: Array<{ pathKey: string; labelText: string }>;
  isLoading: boolean;
  onStart: (kind: OnboardingKind, path: OnboardingPath) => void;
  onControl: (control: ControlWord) => void;
  isPending: boolean;
}) {
  const [kind, setKind] = useState<OnboardingKind | null>(null);
  const [path, setPath] = useState<OnboardingPath | null>(null);

  const ready = kind !== null && path !== null && !isPending;

  return (
    <div className="flex flex-col gap-5">
      <FreedomNote />

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-1 font-display text-lg font-medium tracking-tight text-[oklch(var(--living-foreground))]">
          What are you setting up?
        </legend>
        <p className="mb-1 text-sm text-[oklch(var(--living-muted))]">
          Pick the one that fits best. You can change this later.
        </p>
        {isLoading ? (
          <p
            data-ocid="onboarding.kinds.loading_state"
            aria-live="polite"
            className="text-sm text-[oklch(var(--living-muted))]"
          >
            Loading the choices…
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {kinds.map((entry) => {
              const selected = kind === entry.kindKey;
              return (
                <button
                  key={entry.kindKey}
                  type="button"
                  data-ocid={`onboarding.kind.${entry.kindKey}`}
                  aria-pressed={selected}
                  onClick={() => setKind(entry.kindKey as OnboardingKind)}
                  className={`living-focus flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition-smooth ${
                    selected
                      ? "border-[oklch(var(--living-cyan))] bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-foreground))]"
                      : "border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] text-[oklch(var(--living-foreground))] hover:border-[oklch(var(--living-border-strong))]"
                  }`}
                >
                  <span className="min-w-0">{entry.labelText}</span>
                  {selected ? (
                    <Check
                      className="size-4 shrink-0 text-[oklch(var(--living-cyan))]"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-1 font-display text-lg font-medium tracking-tight text-[oklch(var(--living-foreground))]">
          How would you like to begin?
        </legend>
        {isLoading ? (
          <p
            data-ocid="onboarding.paths.loading_state"
            aria-live="polite"
            className="text-sm text-[oklch(var(--living-muted))]"
          >
            Loading the choices…
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {paths.map((entry) => {
              const selected = path === entry.pathKey;
              return (
                <button
                  key={entry.pathKey}
                  type="button"
                  data-ocid={`onboarding.path.${entry.pathKey}`}
                  aria-pressed={selected}
                  onClick={() => setPath(entry.pathKey as OnboardingPath)}
                  className={`living-focus flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition-smooth ${
                    selected
                      ? "border-[oklch(var(--living-violet))] bg-[oklch(var(--living-violet-soft))] text-[oklch(var(--living-foreground))]"
                      : "border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] text-[oklch(var(--living-foreground))] hover:border-[oklch(var(--living-border-strong))]"
                  }`}
                >
                  <span className="min-w-0">{entry.labelText}</span>
                  {selected ? (
                    <Check
                      className="size-4 shrink-0 text-[oklch(var(--living-violet))]"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </fieldset>

      <button
        type="button"
        data-ocid="onboarding.start_button"
        disabled={!ready}
        onClick={() => {
          if (kind !== null && path !== null) onStart(kind, path);
        }}
        className="living-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {isPending ? "Starting…" : "Begin"}
        <ArrowRight className="size-4" aria-hidden="true" />
      </button>

      <ControlBar onControl={onControl} isPending={isPending} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 2 — walk the steps                                             */
/* ------------------------------------------------------------------ */

function ProgressBar({
  steps,
  currentStep,
}: {
  steps: OnboardingStep[];
  currentStep: number;
}) {
  const total = steps.length;
  const done = steps.filter(
    (step) => step.status === OnboardingStepStatus.completed,
  ).length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <div data-ocid="onboarding.progress" className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-stamp text-[oklch(var(--living-muted))]">
          Step {Math.min(currentStep + 1, total)} of {total}
        </span>
        <span className="text-stamp text-[oklch(var(--living-muted))]">
          {done} done
        </span>
      </div>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-[oklch(var(--living-border))]"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-[oklch(var(--living-cyan))] transition-smooth"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function StepList({
  steps,
  currentStep,
}: {
  steps: OnboardingStep[];
  currentStep: number;
}) {
  return (
    <ol
      data-ocid="onboarding.step_list"
      className="flex flex-col gap-1.5"
      aria-label="Onboarding steps"
    >
      {steps.map((step, index) => {
        const isCurrent = index === currentStep;
        const outstanding = isOutstanding(step.status);
        return (
          <li
            key={step.stepKey}
            data-ocid={`onboarding.step.${index + 1}`}
            aria-current={isCurrent ? "step" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm ${
              isCurrent
                ? "bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-foreground))]"
                : "text-[oklch(var(--living-muted))]"
            }`}
          >
            <span
              className="flex size-5 shrink-0 items-center justify-center"
              aria-hidden="true"
            >
              {step.status === OnboardingStepStatus.completed ? (
                <Check className="size-4 text-[oklch(var(--living-live))]" />
              ) : outstanding ? (
                <CircleDashed className="size-4 text-[oklch(var(--living-gold))]" />
              ) : (
                <X className="size-4 text-[oklch(var(--living-faint))]" />
              )}
            </span>
            <span className="min-w-0 flex-1 truncate">{step.title}</span>
            <span className="shrink-0 text-stamp text-[oklch(var(--living-faint))]">
              {stepStatusLabel(step.status)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function OutstandingPanel({
  outstandingMandatory,
  steps,
}: {
  outstandingMandatory: string[];
  steps: OnboardingStep[];
}) {
  if (outstandingMandatory.length === 0) return null;
  const titles = outstandingMandatory.map((key) => {
    const match = steps.find((step) => step.stepKey === key);
    return match ? match.title : humanizeKey(key);
  });
  return (
    <section
      data-ocid="onboarding.outstanding"
      aria-label="Outstanding required steps"
      className="rounded-xl border border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] px-3 py-2.5"
    >
      <p className="flex items-center gap-1.5 text-stamp text-[oklch(var(--living-gold))]">
        <Clock className="size-3.5" aria-hidden="true" />
        Still outstanding
      </p>
      <p className="mt-1 text-xs leading-relaxed text-[oklch(var(--living-foreground))]">
        These steps are required before the action they protect. They stay
        outstanding until you complete them — they are never marked done for
        you.
      </p>
      <ul className="mt-1.5 flex flex-col gap-1">
        {titles.map((title) => (
          <li
            key={title}
            className="flex items-center gap-1.5 text-xs font-medium text-[oklch(var(--living-foreground))]"
          >
            <CircleDashed
              className="size-3.5 shrink-0 text-[oklch(var(--living-gold))]"
              aria-hidden="true"
            />
            {title}
          </li>
        ))}
      </ul>
    </section>
  );
}

function SuggestionsPanel({ kind }: { kind: OnboardingKind }) {
  const suggestionsQuery = useOnboardingSuggestions(kind);
  const [accepted, setAccepted] = useState(false);
  const defaults = suggestionsQuery.data;

  if (suggestionsQuery.isLoading || !defaults) return null;
  const rows = suggestionRows(defaults);

  return (
    <section
      data-ocid="onboarding.suggestions"
      aria-label="Suggested defaults"
      className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 py-2.5"
    >
      <p className="flex items-center gap-1.5 text-stamp text-[oklch(var(--living-violet))]">
        <Sparkles className="size-3.5" aria-hidden="true" />
        Suggested starting points
      </p>
      <p className="mt-1 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
        These are suggestions only. Nothing here is an active rule, and nothing
        takes effect until you accept it.
      </p>
      <dl className="mt-2 flex flex-col gap-1">
        {rows.map((row) => (
          <div
            key={row.key}
            className="flex items-baseline justify-between gap-3 text-xs"
          >
            <dt className="min-w-0 truncate text-[oklch(var(--living-muted))]">
              {humanizeKey(row.key)}
            </dt>
            <dd className="shrink-0 font-mono text-[oklch(var(--living-foreground))]">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-ocid="onboarding.suggestions.accept_button"
          aria-pressed={accepted}
          onClick={() => setAccepted((current) => !current)}
          className={`living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-smooth ${
            accepted
              ? "border-[oklch(var(--living-live))] bg-[oklch(var(--living-live)/0.14)] text-[oklch(var(--living-live))]"
              : "border-[oklch(var(--living-border))] text-[oklch(var(--living-foreground))] hover:border-[oklch(var(--living-border-strong))]"
          }`}
        >
          {accepted ? <Check className="size-3.5" aria-hidden="true" /> : null}
          {accepted
            ? "Accepted as a starting point"
            : "Accept these suggestions"}
        </button>
        <span className="text-xs text-[oklch(var(--living-faint))]">
          {accepted
            ? "Still editable — accepting is not a governance rule."
            : "You can edit every value later."}
        </span>
      </div>
    </section>
  );
}

function ExplanationsPanel({ explanations }: { explanations: Explanation[] }) {
  if (explanations.length === 0) return null;
  return (
    <section
      data-ocid="onboarding.explanations"
      aria-label="What identity, membership, roles and permissions mean"
      className="flex flex-col gap-2"
    >
      <h3 className="font-display text-sm font-medium tracking-tight text-[oklch(var(--living-foreground))]">
        In plain language
      </h3>
      {explanations.map((entry) => (
        <div
          key={entry.topicKey}
          data-ocid={`onboarding.explanation.${entry.topicKey}`}
          className={`rounded-xl border px-3 py-2.5 ${
            entry.topicKey === "identity"
              ? "border-[oklch(var(--living-cyan)/0.45)] bg-[oklch(var(--living-cyan-soft))]"
              : entry.topicKey === "authority"
                ? "border-[oklch(var(--living-gold)/0.45)] bg-[oklch(var(--living-gold-soft))]"
                : "border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))]"
          }`}
        >
          <p className="text-sm font-semibold text-[oklch(var(--living-foreground))]">
            {entry.title}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
            {entry.body}
          </p>
        </div>
      ))}
    </section>
  );
}

function ControlBar({
  onControl,
  isPending,
}: {
  onControl: (control: ControlWord) => void;
  isPending: boolean;
}) {
  return (
    <div
      data-ocid="onboarding.controls"
      aria-label="Onboarding controls"
      className="flex flex-wrap gap-2"
    >
      {CONTROL_ACTIONS.map(({ control, label, icon: Icon }) => (
        <button
          key={control}
          type="button"
          data-ocid={`onboarding.control.${control}`}
          onClick={() => onControl(control)}
          disabled={isPending}
          className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3.5 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] hover:text-[oklch(var(--living-cyan))] disabled:opacity-50"
        >
          <Icon className="size-3.5" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

function AnswerForm({
  stepKey,
  isPending,
  onAnswer,
}: {
  stepKey: string;
  isPending: boolean;
  onAnswer: (stepKey: string, value: string) => void;
}) {
  const [draft, setDraft] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = draft.trim();
    if (value.length === 0 || isPending) return;
    setDraft("");
    onAnswer(stepKey, value);
  }

  return (
    <form
      onSubmit={submit}
      data-ocid="onboarding.answer_form"
      className="living-composer"
    >
      <label htmlFor="onboarding-answer" className="sr-only">
        Your answer
      </label>
      <input
        id="onboarding-answer"
        data-ocid="onboarding.answer_input"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Type your answer…"
        className="living-input"
      />
      <button
        type="submit"
        data-ocid="onboarding.answer_submit_button"
        aria-label="Save answer and continue"
        disabled={draft.trim().length === 0 || isPending}
        className="living-send living-focus"
      >
        <ArrowRight className="size-5" aria-hidden="true" />
      </button>
    </form>
  );
}

/** The handoff to the existing launcher / Constitution Builder or invitation. */
function HandoffCard({ path }: { path: OnboardingPath }) {
  const handoff = HANDOFF_ROUTES[path];
  if (!handoff) return null;
  return (
    <div
      data-ocid="onboarding.handoff"
      className="living-component living-component-live"
    >
      <div className="living-component-header">
        <Sparkles
          className="size-4 shrink-0 text-[oklch(var(--living-cyan))]"
          aria-hidden="true"
        />
        <span className="living-component-title">
          Continue in the real flow
        </span>
      </div>
      <div className="living-component-body flex flex-col gap-2.5">
        <p className="text-xs leading-relaxed text-[oklch(var(--living-muted))]">
          {path === OnboardingPath.establishOwn
            ? "The launcher and Constitution Builder do the real work — naming, rules, founding authorities and activation. This conversation only prepares you for them."
            : "Membership requests are reviewed and approved by the organization. The invitation flow handles the secure request."}
        </p>
        <Link
          to={handoff.to}
          data-ocid="onboarding.handoff_link"
          className="living-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105"
        >
          {handoff.label}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

function WalkStep({
  steps,
  currentStepKey,
  question,
  outstandingMandatory,
  explanations,
  kind,
  path,
  onControl,
  onAnswer,
  isPending,
}: {
  steps: OnboardingStep[];
  currentStepKey: string;
  question: string;
  outstandingMandatory: string[];
  explanations: Explanation[];
  kind: OnboardingKind;
  path: OnboardingPath;
  onControl: (control: ControlWord) => void;
  onAnswer: (stepKey: string, value: string) => void;
  isPending: boolean;
}) {
  const currentStep = steps.findIndex(
    (step) => step.stepKey === currentStepKey,
  );
  const atEnd = currentStepKey === "" || currentStep < 0;

  return (
    <div className="flex flex-col gap-4">
      <FreedomNote />
      <ProgressBar
        steps={steps}
        currentStep={currentStep < 0 ? steps.length : currentStep}
      />

      <div className="living-bubble living-bubble-sidekick living-bubble-prose w-full max-w-none">
        <p className="text-stamp text-[oklch(var(--living-muted))]">
          {atEnd ? "You have reached the end" : "Your next question"}
        </p>
        <p className="mt-1 font-display text-lg font-medium leading-snug tracking-tight text-[oklch(var(--living-foreground))]">
          {question}
        </p>
      </div>

      {!atEnd ? (
        <AnswerForm
          stepKey={currentStepKey}
          isPending={isPending}
          onAnswer={onAnswer}
        />
      ) : null}

      <ControlBar onControl={onControl} isPending={isPending} />

      <OutstandingPanel
        outstandingMandatory={outstandingMandatory}
        steps={steps}
      />

      <StepList steps={steps} currentStep={currentStep} />

      <HandoffCard path={path} />

      <SuggestionsPanel kind={kind} />

      <ExplanationsPanel explanations={explanations} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The returning-person intel panel                                    */
/* ------------------------------------------------------------------ */

/** A calm side panel that shows what the backend already knows about you. */
function ReturningPanel({
  greeting,
  facts,
  isLoading,
}: {
  greeting: string | null;
  facts: ProfileFact[];
  isLoading: boolean;
}) {
  const shown = facts
    .filter((fact) => fact.value.trim().length > 0)
    .slice(0, 6);
  if (!greeting && shown.length === 0 && !isLoading) return null;

  return (
    <aside
      data-ocid="onboarding.returning_panel"
      aria-label="What we already know about you"
      className="living-intel-panel flex flex-col gap-3 p-3.5"
    >
      <div className="flex items-center gap-2">
        <RotateCcw
          className="size-4 shrink-0 text-[oklch(var(--living-cyan))]"
          aria-hidden="true"
        />
        <h3 className="font-display text-sm font-medium tracking-tight text-[oklch(var(--living-foreground))]">
          Welcome back
        </h3>
      </div>

      {greeting ? (
        <p
          data-ocid="onboarding.returning_greeting"
          className="text-sm leading-relaxed text-[oklch(var(--living-foreground))]"
        >
          {greeting}
        </p>
      ) : null}

      {isLoading ? (
        <p
          data-ocid="onboarding.returning_loading_state"
          aria-live="polite"
          className="text-xs text-[oklch(var(--living-muted))]"
        >
          Checking what we already know…
        </p>
      ) : shown.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <p className="living-intel-label">Already known</p>
          <ul className="flex flex-col gap-1">
            {shown.map((fact) => (
              <li
                key={fact.id.toString()}
                data-ocid="onboarding.returning_fact"
                className="flex items-baseline justify-between gap-2 text-xs"
              >
                <span className="shrink-0 text-[oklch(var(--living-muted))]">
                  {factKindLabel(fact.kind)}
                </span>
                <span className="min-w-0 truncate text-right text-[oklch(var(--living-foreground))]">
                  {fact.value}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-[0.7rem] leading-relaxed text-[oklch(var(--living-faint))]">
            We will not ask these again. You can correct or clear them any time
            in Memory.
          </p>
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-[oklch(var(--living-muted))]">
          Nothing saved yet. Answer only what is useful — everything is optional
          except the security and governance steps.
        </p>
      )}
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* The conversation                                                    */
/* ------------------------------------------------------------------ */

/**
 * The conversational onboarding surface. It asks one meaningful question at a
 * time and never blocks the screen: a signed-in person's session, answers and
 * control words go through the backend hooks. The model is the only
 * conversational responder, so a visitor with no identity is asked to sign in
 * rather than being walked through a local script — nothing is simulated.
 *
 * A returning person is never asked the same question twice: the backend's
 * returning greeting and saved profile facts are shown in a calm side panel.
 */
export default function OnboardingConversation() {
  const { isAuthenticated } = useInternetIdentity();
  const sessionQuery = useOnboardingSession();
  const progressQuery = useOnboardingProgress();
  const explanationsQuery = useOnboardingExplanations();
  const kindsQuery = useOnboardingKinds();
  const pathsQuery = useOnboardingPaths();
  const greetingQuery = useReturningGreeting();
  const factsQuery = useMyProfileFacts();
  const start = useStartOnboarding();
  const answer = useAnswerOnboardingStep();
  const control = useApplyOnboardingControl();
  const queryClient = useQueryClient();

  const [notice, setNotice] = useState<string | null>(null);

  // The onboarding hooks invalidate a key that does not match the session and
  // progress queries, so a started or answered session would never refresh.
  // Refetch the real keys after every mutation so the conversation advances.
  function refreshOnboarding() {
    void queryClient.invalidateQueries({ queryKey: ["engine"] });
  }

  const session = sessionQuery.data ?? null;
  const progress = progressQuery.data ?? null;
  const explanations = explanationsQuery.data ?? [];
  const isPending = start.isPending || answer.isPending || control.isPending;

  const kinds =
    kindsQuery.data ??
    LOCAL_KINDS.map((entry) => ({
      kindKey: entry.kind,
      labelText: entry.label,
    }));
  const paths =
    pathsQuery.data ??
    LOCAL_PATHS.map((entry) => ({
      pathKey: entry.path,
      labelText: entry.label,
    }));

  const stepKey = progress?.currentStepKey ?? "";

  function handleResult(result: OnboardingResult) {
    const message = resultMessage(result);
    if (message) setNotice(message);
  }

  function handleStart(kind: OnboardingKind, path: OnboardingPath) {
    setNotice(null);
    if (!isAuthenticated) {
      setNotice(
        "Sign in with your Internet Identity to begin. The conversation is answered by the model, which needs an account.",
      );
      return;
    }
    start.mutate(
      { kind, path },
      {
        onSuccess: (result) => {
          handleResult(result);
          refreshOnboarding();
        },
        onError: () =>
          setNotice(
            "We could not start just now. Nothing was lost — try again when you are ready.",
          ),
      },
    );
  }

  function handleControl(word: ControlWord) {
    setNotice(null);
    if (!session) {
      setNotice(
        "Choose what you are setting up and how you would like to begin, then press Begin.",
      );
      return;
    }
    control.mutate(
      { sessionId: session.id, control: word },
      {
        onSuccess: (result) => {
          handleResult(result);
          refreshOnboarding();
        },
        onError: () =>
          setNotice(
            "That did not go through. Your progress is saved — try again.",
          ),
      },
    );
  }

  function handleAnswer(key: string, value: string) {
    setNotice(null);
    if (!session) return;
    answer.mutate(
      { sessionId: session.id, stepKey: key, answerValue: value },
      {
        onSuccess: (result) => {
          handleResult(result);
          refreshOnboarding();
        },
        onError: () =>
          setNotice("Your answer was not saved. It is still here — try again."),
      },
    );
  }

  const isLoading =
    isAuthenticated && (sessionQuery.isLoading || progressQuery.isLoading);
  const showWalk = session !== null && progress !== null;
  const showReturning =
    isAuthenticated &&
    (greetingQuery.data != null ||
      (factsQuery.data ?? []).length > 0 ||
      greetingQuery.isLoading ||
      factsQuery.isLoading);

  return (
    <div
      id="onboarding-conversation"
      data-ocid="onboarding.conversation"
      className="living-shell flex min-h-[60vh] flex-col rounded-2xl border border-[oklch(var(--living-border))] p-3 sm:p-4"
    >
      <header className="flex items-center gap-2.5 px-1 pb-3">
        <span
          className="living-orb living-orb-idle flex size-9 shrink-0 items-center justify-center"
          aria-hidden="true"
        >
          <Sparkles className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 className="truncate font-display text-base font-medium tracking-tight text-[oklch(var(--living-foreground))]">
            Getting set up
          </h2>
          <p className="truncate text-xs text-[oklch(var(--living-muted))]">
            One question at a time — leave whenever you like.
          </p>
        </div>
      </header>

      {!isAuthenticated ? (
        <div className="px-1 pb-3">
          <LocalOnlyNote />
        </div>
      ) : null}

      {notice ? (
        <div className="px-1 pb-3">
          <Notice message={notice} onDismiss={() => setNotice(null)} />
        </div>
      ) : null}

      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="living-thread min-w-0 overflow-y-auto py-1">
          {isLoading ? (
            <p
              data-ocid="onboarding.loading_state"
              aria-live="polite"
              className="py-10 text-center text-sm text-[oklch(var(--living-muted))]"
            >
              Opening your setup…
            </p>
          ) : showWalk ? (
            <WalkStep
              steps={session?.steps ?? []}
              currentStepKey={stepKey}
              question={progress?.currentQuestion ?? ""}
              outstandingMandatory={progress?.outstandingMandatory ?? []}
              explanations={explanations}
              kind={session?.kind ?? OnboardingKind.individual}
              path={session?.path ?? OnboardingPath.personalWorkspace}
              onControl={handleControl}
              onAnswer={handleAnswer}
              isPending={isPending}
            />
          ) : (
            <ChoiceStep
              kinds={kinds}
              paths={paths}
              isLoading={kindsQuery.isLoading || pathsQuery.isLoading}
              onStart={handleStart}
              onControl={handleControl}
              isPending={isPending}
            />
          )}
        </div>

        {showReturning ? (
          <div className="min-w-0">
            <ReturningPanel
              greeting={greetingQuery.data ?? null}
              facts={factsQuery.data ?? []}
              isLoading={greetingQuery.isLoading || factsQuery.isLoading}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
