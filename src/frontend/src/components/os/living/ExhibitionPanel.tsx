import { useActor, useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  Compass,
  Handshake,
  Loader2,
  Lock,
  Maximize,
  MonitorPlay,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Square,
  UserRound,
  Users,
} from "lucide-react";
import { useState } from "react";

import {
  type ExhibitionResult,
  type ExhibitionSession,
  type ExhibitionSessionId,
  ExhibitionSessionState,
  VisitorConsentState,
  type VisitorProfile,
  type VisitorTransition,
  type VisitorTransitionId,
  createActor,
} from "@/backend";
import { formatDateTime } from "@/components/os/living/ExecutionLogPanel";
import {
  SpokenIdleSwitch,
  getExhibitionSpokenIdle,
  setExhibitionSpokenIdle,
} from "@/components/os/living/ExhibitionModeControl";
import {
  exhibitionActionOf,
  useSetExhibitionMode,
} from "@/hooks/useFutureConcepts";
import {
  exhibitionResultMessage,
  useMyExhibitionSessions,
} from "@/hooks/useLivingIntelligence";
import { useHasExhibitionAccess } from "@/hooks/useQueries";
import { useSharedConversation } from "@/hooks/useSharedConversation";

/**
 * The Exhibition Panel — the administrator's working surface for a public
 * Exhibition Mode session. Exhibition Mode is a contextual state of the Living
 * Intelligence, not a separate application: opening it activates the UNDRIP
 * framework and opens a real backend session, and ending it deactivates the
 * framework and closes the session.
 *
 * Visitors converse temporarily without accounts. Their profiles develop
 * progressively: suggested facts stay visibly distinct from confirmed facts,
 * and a profile is only saved after the visitor grants informed consent. Each
 * visitor transition is separate, so one visitor's information never mixes with
 * another's. The administrator's private records, memory and permissions stay
 * protected, and visitor capabilities are restricted by the backend.
 */
export default function ExhibitionPanel({
  onPresent,
}: {
  /** Open the full-screen exhibition for the running session. */
  onPresent?: (options: { spokenIdle: boolean }) => void;
}) {
  const { isAuthenticated } = useInternetIdentity();
  const accessQuery = useHasExhibitionAccess();
  const hasAccess = accessQuery.data === true;
  const queryClient = useQueryClient();

  const sessions = useMyExhibitionSessions();
  const setExhibitionMode = useSetExhibitionMode();
  const { exitExhibition } = useSharedConversation();

  const [notice, setNotice] = useState<string | null>(null);
  const [spokenIdle, setSpokenIdle] = useState(getExhibitionSpokenIdle);

  function toggleSpokenIdle(on: boolean) {
    setSpokenIdle(on);
    setExhibitionSpokenIdle(on);
  }

  const activeSession =
    (sessions.data ?? []).find(
      (session) => session.state !== ExhibitionSessionState.closed,
    ) ?? null;

  const busy = setExhibitionMode.isPending;

  if (!isAuthenticated) {
    return (
      <p
        data-ocid="exhibition.sign_in_required"
        className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
      >
        Sign in as an administrator to run Exhibition Mode.
      </p>
    );
  }

  if (!hasAccess) {
    return (
      <p
        data-ocid="exhibition.not_authorised"
        className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
      >
        Exhibition Mode is not available for this account.
      </p>
    );
  }

  /**
   * Every session action goes through the one administrator-checked
   * setExhibitionMode endpoint; a server refusal is shown verbatim.
   */
  function runAction(action: "start" | "pause" | "resume" | "stop") {
    setNotice(null);
    setExhibitionMode.mutate(exhibitionActionOf(action, "Exhibition Mode"), {
      onSuccess: (message) => {
        setNotice(message);
        // Ending the session restores the administrator's conversation and
        // clears Reveal/Hide (idempotent when no visit is active).
        if (action === "stop") void exitExhibition();
        void queryClient.invalidateQueries({
          queryKey: ["livingIntelligence", "exhibitionSessions"],
        });
      },
      onError: (error) =>
        setNotice(
          error instanceof Error && error.message
            ? error.message
            : "The exhibition could not be updated.",
        ),
    });
  }

  const startExhibition = () => runAction("start");
  const togglePause = () =>
    runAction(
      activeSession?.state === ExhibitionSessionState.paused
        ? "resume"
        : "pause",
    );
  const endExhibition = () => runAction("stop");

  return (
    <div className="flex flex-col gap-4">
      <section
        data-ocid="exhibition.session_panel"
        className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
            >
              <MonitorPlay className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-medium tracking-tight text-[oklch(var(--living-foreground))]">
                {activeSession ? "Session in progress" : "No open session"}
              </h2>
              <p className="mt-0.5 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
                {activeSession
                  ? `Opened ${formatDateTime(activeSession.startedAt)} · ${activeSession.context}`
                  : "Open a public session so visitors can converse with the Living Intelligence."}
              </p>
            </div>
          </div>
          {activeSession ? (
            <span
              data-ocid="exhibition.session_state"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[oklch(var(--living-cyan)/0.4)] bg-[oklch(var(--living-cyan-soft))] px-3 py-1 text-xs font-semibold capitalize text-[oklch(var(--living-cyan))]"
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-[oklch(var(--living-cyan))]"
              />
              {activeSession.state}
            </span>
          ) : null}
        </div>

        {notice ? (
          <p
            data-ocid="exhibition.notice"
            aria-live="polite"
            className="mt-3 rounded-xl border border-[oklch(var(--living-gold)/0.4)] bg-[oklch(var(--living-gold-soft))] px-3 py-2 text-xs leading-relaxed text-[oklch(var(--living-foreground))]"
          >
            {notice}
          </p>
        ) : null}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {activeSession ? (
            <>
              <button
                type="button"
                data-ocid="exhibition.pause_button"
                disabled={busy}
                onClick={togglePause}
                className="living-focus inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[oklch(var(--living-border))] px-4 text-sm font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : activeSession.state === ExhibitionSessionState.paused ? (
                  <Play className="size-4" aria-hidden="true" />
                ) : (
                  <Pause className="size-4" aria-hidden="true" />
                )}
                {activeSession.state === ExhibitionSessionState.paused
                  ? "Resume session"
                  : "Pause session"}
              </button>
              {onPresent ? (
                <button
                  type="button"
                  data-ocid="exhibition.present_button"
                  onClick={() => onPresent({ spokenIdle })}
                  className="living-focus inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105"
                >
                  <Maximize className="size-4" aria-hidden="true" />
                  Present full screen
                </button>
              ) : null}
              <button
                type="button"
                data-ocid="exhibition.end_button"
                disabled={busy}
                onClick={endExhibition}
                className="living-focus inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[oklch(var(--living-gold)/0.6)] px-4 text-sm font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:bg-[oklch(var(--living-gold)/0.12)] disabled:opacity-50"
              >
                <Square className="size-4" aria-hidden="true" />
                End session
              </button>
            </>
          ) : (
            <button
              type="button"
              data-ocid="exhibition.start_button"
              disabled={busy}
              onClick={startExhibition}
              className="living-focus inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105 disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <MonitorPlay className="size-4" aria-hidden="true" />
              )}
              Start Exhibition Mode
            </button>
          )}
        </div>

        {activeSession && onPresent ? (
          <div className="mt-3">
            <SpokenIdleSwitch
              checked={spokenIdle}
              onChange={toggleSpokenIdle}
              id="exhibition-panel-spoken-idle"
            />
          </div>
        ) : null}

        {activeSession && onPresent ? (
          <p className="mt-3 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
            Full screen, I welcome each visitor, present the story with real
            apps, pause for questions and reset after a quiet moment. Pause,
            Resume, Restart, Next visitor, Full screen and Exit stay at the top
            right.
          </p>
        ) : null}
      </section>

      {activeSession ? (
        <SessionWorkspace session={activeSession} />
      ) : (
        <p className="rounded-2xl border border-dashed border-[oklch(var(--living-border))] px-4 py-6 text-center text-sm leading-relaxed text-[oklch(var(--living-muted))]">
          Visitor transitions, profiles and opportunities appear here once a
          session is open.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Session workspace — transitions, profiles, opportunities, boundary  */
/* ------------------------------------------------------------------ */

function SessionWorkspace({ session }: { session: ExhibitionSession }) {
  const transitions = useSessionTransitions(session.id);
  const profiles = useSessionVisitorProfiles(session.id);
  const startTransition = useStartVisitorTransition(session.id);
  const [notice, setNotice] = useState<string | null>(null);

  const ordered = [...(transitions.data ?? [])].sort((a, b) =>
    a.sequence < b.sequence ? 1 : a.sequence > b.sequence ? -1 : 0,
  );
  const activeTransition =
    ordered.find((transition) => transition.endedAt === undefined) ?? null;
  const activeProfile =
    (profiles.data ?? []).find(
      (profile) => profile.transitionId === activeTransition?.id,
    ) ?? null;

  function beginTransition() {
    setNotice(null);
    startTransition.mutate(undefined, {
      onSuccess: (result) => setNotice(exhibitionResultMessage(result)),
      onError: () =>
        setNotice("A new visitor transition could not be started."),
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <section
        data-ocid="exhibition.transitions_panel"
        className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users
              className="size-4 text-[oklch(var(--living-cyan))]"
              aria-hidden="true"
            />
            <h3 className="text-sm font-semibold text-[oklch(var(--living-foreground))]">
              Visitor transitions
            </h3>
          </div>
          <button
            type="button"
            data-ocid="exhibition.new_transition_button"
            disabled={startTransition.isPending}
            onClick={beginTransition}
            className="living-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[oklch(var(--living-cyan)/0.5)] bg-[oklch(var(--living-cyan-soft))] px-4 text-xs font-semibold text-[oklch(var(--living-cyan))] transition-smooth hover:opacity-90 disabled:opacity-50"
          >
            {startTransition.isPending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="size-3.5" aria-hidden="true" />
            )}
            New visitor
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
          Start a new transition before the next visitor so one person's
          information never mixes with another's.
        </p>

        {notice ? (
          <p
            data-ocid="exhibition.transition_notice"
            aria-live="polite"
            className="mt-3 text-xs leading-relaxed text-[oklch(var(--living-gold))]"
          >
            {notice}
          </p>
        ) : null}

        {ordered.length === 0 ? (
          <p
            data-ocid="exhibition.transitions_empty"
            className="mt-3 rounded-xl border border-dashed border-[oklch(var(--living-border))] px-3 py-4 text-center text-xs text-[oklch(var(--living-muted))]"
          >
            No visitors yet. Start a transition when the first visitor arrives.
          </p>
        ) : (
          <ol className="mt-3 flex flex-col gap-2">
            {ordered.map((transition, index) => (
              <TransitionRow
                key={transition.id.toString()}
                transition={transition}
                index={index}
                isActive={transition.id === activeTransition?.id}
              />
            ))}
          </ol>
        )}
      </section>

      {activeTransition ? (
        <VisitorProfileCard
          sessionId={session.id}
          transition={activeTransition}
          profile={activeProfile}
        />
      ) : null}

      <OpportunitiesPanel
        transitions={ordered}
        profiles={profiles.data ?? []}
      />

      <ProtectionPanel />
    </div>
  );
}

function TransitionRow({
  transition,
  index,
  isActive,
}: {
  transition: VisitorTransition;
  index: number;
  isActive: boolean;
}) {
  return (
    <li
      data-ocid={`exhibition.transition.item.${index + 1}`}
      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${
        isActive
          ? "border-[oklch(var(--living-cyan)/0.5)] bg-[oklch(var(--living-cyan-soft))]"
          : "border-[oklch(var(--living-border))]"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-surface-raised))] font-mono text-xs font-semibold text-[oklch(var(--living-foreground))]"
        >
          {transition.sequence.toString()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-[oklch(var(--living-foreground))]">
            Visitor {transition.sequence.toString()}
          </p>
          <p className="truncate text-xs text-[oklch(var(--living-muted))]">
            {formatDateTime(transition.startedAt)}
          </p>
        </div>
      </div>
      <span
        className={`shrink-0 rounded-full px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-wide ${
          isActive
            ? "bg-[oklch(var(--living-cyan))] text-[oklch(var(--living-ground-deep))]"
            : "bg-[oklch(var(--living-surface-raised))] text-[oklch(var(--living-muted))]"
        }`}
      >
        {isActive ? "Current" : "Ended"}
      </span>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Visitor profile — suggested vs confirmed, consent-gated save        */
/* ------------------------------------------------------------------ */

function VisitorProfileCard({
  sessionId,
  transition,
  profile,
}: {
  sessionId: ExhibitionSessionId;
  transition: VisitorTransition;
  profile: VisitorProfile | null;
}) {
  const suggestFacts = useSuggestVisitorFacts(sessionId);
  const confirmFacts = useConfirmVisitorFacts(sessionId);
  const setConsent = useSetVisitorConsent(sessionId);
  const [factKey, setFactKey] = useState("");
  const [factValue, setFactValue] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const suggested = profile?.suggestedFacts ?? [];
  const confirmed = profile?.confirmedFacts ?? [];
  const consent = profile?.consent ?? VisitorConsentState.notAsked;
  const busy =
    suggestFacts.isPending || confirmFacts.isPending || setConsent.isPending;

  function addSuggestion() {
    const key = factKey.trim();
    const value = factValue.trim();
    if (key.length === 0 || value.length === 0) return;
    setNotice(null);
    suggestFacts.mutate(
      { transitionId: transition.id, facts: [[key, value]] },
      {
        onSuccess: (result) => {
          setNotice(exhibitionResultMessage(result));
          if (result.__kind__ === "success") {
            setFactKey("");
            setFactValue("");
          }
        },
        onError: () => setNotice("The suggestion could not be saved."),
      },
    );
  }

  function confirmSuggestion(fact: [string, string]) {
    setNotice(null);
    confirmFacts.mutate(
      { transitionId: transition.id, facts: [fact] },
      {
        onSuccess: (result) => setNotice(exhibitionResultMessage(result)),
        onError: () => setNotice("The fact could not be confirmed."),
      },
    );
  }

  function grantConsent() {
    setNotice(null);
    setConsent.mutate(
      { transitionId: transition.id, consent: VisitorConsentState.granted },
      {
        onSuccess: (result) => setNotice(exhibitionResultMessage(result)),
        onError: () => setNotice("Consent could not be recorded."),
      },
    );
  }

  return (
    <section
      data-ocid="exhibition.profile_panel"
      className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <UserRound
          className="size-4 text-[oklch(var(--living-cyan))]"
          aria-hidden="true"
        />
        <h3 className="text-sm font-semibold text-[oklch(var(--living-foreground))]">
          Visitor {transition.sequence.toString()} profile
        </h3>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
        Understanding develops progressively. Suggested facts stay separate from
        confirmed facts, and the profile is only saved after the visitor grants
        informed consent.
      </p>

      {notice ? (
        <p
          data-ocid="exhibition.profile_notice"
          aria-live="polite"
          className="mt-3 text-xs leading-relaxed text-[oklch(var(--living-gold))]"
        >
          {notice}
        </p>
      ) : null}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[oklch(var(--living-muted))]">
            <Sparkles className="size-3.5" aria-hidden="true" />
            Suggested
          </p>
          {suggested.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[oklch(var(--living-border))] px-3 py-3 text-xs text-[oklch(var(--living-muted))]">
              Nothing suggested yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {suggested.map((fact) => (
                <li
                  key={`${fact[0]}-${fact[1]}`}
                  className="flex items-start justify-between gap-2 rounded-xl border border-dashed border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-[oklch(var(--living-gold))]">
                      {fact[0]}
                    </p>
                    <p className="break-words text-sm text-[oklch(var(--living-foreground))]">
                      {fact[1]}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Confirm ${fact[0]}`}
                    disabled={busy}
                    onClick={() => confirmSuggestion(fact)}
                    className="living-focus flex size-9 shrink-0 items-center justify-center rounded-full border border-[oklch(var(--living-border))] text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] disabled:opacity-50"
                  >
                    <Check className="size-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[oklch(var(--living-muted))]">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Confirmed
          </p>
          {confirmed.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[oklch(var(--living-border))] px-3 py-3 text-xs text-[oklch(var(--living-muted))]">
              No confirmed facts yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {confirmed.map((fact) => (
                <li
                  key={`${fact[0]}-${fact[1]}`}
                  className="rounded-xl border border-[oklch(var(--living-cyan)/0.4)] bg-[oklch(var(--living-cyan-soft))] px-3 py-2"
                >
                  <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-[oklch(var(--living-cyan))]">
                    {fact[0]}
                  </p>
                  <p className="break-words text-sm text-[oklch(var(--living-foreground))]">
                    {fact[1]}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-[oklch(var(--living-border))] p-3">
        <p className="mb-2 text-xs font-semibold text-[oklch(var(--living-foreground))]">
          Add a suggested fact
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            data-ocid="exhibition.fact_key_input"
            aria-label="Fact label"
            value={factKey}
            onChange={(event) => setFactKey(event.target.value)}
            placeholder="e.g. Interest"
            className="living-focus min-h-[44px] min-w-0 flex-1 rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] px-3 text-sm text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-muted))]"
          />
          <input
            data-ocid="exhibition.fact_value_input"
            aria-label="Fact value"
            value={factValue}
            onChange={(event) => setFactValue(event.target.value)}
            placeholder="e.g. Community-led conservation"
            className="living-focus min-h-[44px] min-w-0 flex-[2] rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] px-3 text-sm text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-muted))]"
          />
          <button
            type="button"
            data-ocid="exhibition.suggest_fact_button"
            disabled={busy || factKey.trim() === "" || factValue.trim() === ""}
            onClick={addSuggestion}
            className="living-focus inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[oklch(var(--living-border))] px-4 text-sm font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] disabled:opacity-50"
          >
            {suggestFacts.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="size-4" aria-hidden="true" />
            )}
            Suggest
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[oklch(var(--living-border))] px-3 py-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[oklch(var(--living-foreground))]">
            Informed consent
          </p>
          <p className="text-xs text-[oklch(var(--living-muted))]">
            {consent === VisitorConsentState.granted
              ? "The visitor granted consent. This profile is saved separately from your personal profile."
              : consent === VisitorConsentState.declined
                ? "The visitor declined. Nothing is saved beyond this session."
                : "Not asked yet. The profile stays unsaved until the visitor agrees."}
          </p>
        </div>
        {consent === VisitorConsentState.granted ? (
          <span
            data-ocid="exhibition.consent_granted"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[oklch(var(--living-cyan-soft))] px-3 py-1 text-xs font-semibold text-[oklch(var(--living-cyan))]"
          >
            <Check className="size-3.5" aria-hidden="true" />
            Consent granted
          </span>
        ) : (
          <button
            type="button"
            data-ocid="exhibition.grant_consent_button"
            disabled={busy}
            onClick={grantConsent}
            className="living-focus inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[oklch(var(--living-cyan))] px-4 text-xs font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105 disabled:opacity-50"
          >
            {setConsent.isPending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="size-3.5" aria-hidden="true" />
            )}
            Record consent
          </button>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Opportunities — meaningful pathways identified during the session   */
/* ------------------------------------------------------------------ */

function OpportunitiesPanel({
  transitions,
  profiles,
}: {
  transitions: VisitorTransition[];
  profiles: VisitorProfile[];
}) {
  const confirmed = profiles.flatMap((profile) =>
    profile.confirmedFacts.map((fact) => ({
      transitionId: profile.transitionId,
      key: fact[0],
      value: fact[1],
    })),
  );

  const opportunities = confirmed.map((fact) => ({
    id: `${fact.transitionId.toString()}-${fact.key}-${fact.value}`,
    label: fact.value,
    kind: fact.key,
  }));

  return (
    <section
      data-ocid="exhibition.opportunities_panel"
      className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <Compass
          className="size-4 text-[oklch(var(--living-cyan))]"
          aria-hidden="true"
        />
        <h3 className="text-sm font-semibold text-[oklch(var(--living-foreground))]">
          Opportunities and pathways
        </h3>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
        Meaningful opportunities, potential collaborations and actionable
        pathways identified during this session, drawn from confirmed visitor
        facts.
      </p>

      {opportunities.length === 0 ? (
        <p
          data-ocid="exhibition.opportunities_empty"
          className="mt-3 rounded-xl border border-dashed border-[oklch(var(--living-border))] px-3 py-4 text-center text-xs text-[oklch(var(--living-muted))]"
        >
          {transitions.length === 0
            ? "Opportunities appear as visitors confirm what matters to them."
            : "No confirmed facts yet. Confirm a visitor fact to surface a pathway."}
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {opportunities.map((opportunity, index) => (
            <li
              key={opportunity.id}
              data-ocid={`exhibition.opportunity.item.${index + 1}`}
              className="flex items-center gap-3 rounded-xl border border-[oklch(var(--living-border))] px-3 py-2.5"
            >
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
              >
                <Handshake className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium text-[oklch(var(--living-foreground))]">
                  {opportunity.label}
                </p>
                <p className="text-xs capitalize text-[oklch(var(--living-muted))]">
                  {opportunity.kind}
                </p>
              </div>
              <ArrowRight
                className="size-4 shrink-0 text-[oklch(var(--living-muted))]"
                aria-hidden="true"
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Protection — private records, memory and backend-enforced boundary  */
/* ------------------------------------------------------------------ */

function ProtectionPanel() {
  const { actor, isFetching } = useActor(createActor);
  const allowed = useQuery({
    queryKey: ["livingIntelligence", "allowedVisitorCapabilities"],
    queryFn: async (): Promise<string[]> => {
      if (!actor) return [];
      return actor.listAllowedVisitorCapabilities();
    },
    enabled: !!actor && !isFetching,
  });
  const boundary = useQuery({
    queryKey: ["livingIntelligence", "visitorCapabilityBoundary"],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getVisitorCapabilityBoundary();
    },
    enabled: !!actor && !isFetching,
  });

  const allowedKeys = allowed.data ?? [];
  const enforced = boundary.data?.enforced ?? false;

  return (
    <section
      data-ocid="exhibition.protection_panel"
      className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <Lock
          className="size-4 text-[oklch(var(--living-gold))]"
          aria-hidden="true"
        />
        <h3 className="text-sm font-semibold text-[oklch(var(--living-foreground))]">
          What stays protected
        </h3>
      </div>
      <ul className="mt-3 flex flex-col gap-2 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
        <li className="flex gap-2">
          <ShieldCheck
            className="mt-0.5 size-3.5 shrink-0 text-[oklch(var(--living-cyan))]"
            aria-hidden="true"
          />
          Your private records, personal memory and administrator permissions
          stay protected throughout the session.
        </li>
        <li className="flex gap-2">
          <ShieldCheck
            className="mt-0.5 size-3.5 shrink-0 text-[oklch(var(--living-cyan))]"
            aria-hidden="true"
          />
          Visitor capabilities are restricted by the backend, not only by the
          interface.
        </li>
      </ul>

      <div className="mt-3 rounded-xl border border-[oklch(var(--living-border))] px-3 py-2.5">
        <p className="text-xs font-semibold text-[oklch(var(--living-foreground))]">
          {enforced
            ? "Visitor boundary enforced"
            : "Visitor boundary not yet enforced"}
        </p>
        {allowedKeys.length === 0 ? (
          <p className="mt-1 text-xs text-[oklch(var(--living-muted))]">
            No visitor capabilities are currently allowed.
          </p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {allowedKeys.map((key) => (
              <span
                key={key}
                className="rounded-full bg-[oklch(var(--living-surface-raised))] px-2.5 py-1 font-mono text-[0.65rem] text-[oklch(var(--living-muted))]"
              >
                {key}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Session-scoped hooks — transitions, profiles, visitor facts         */
/* ------------------------------------------------------------------ */

function useSessionTransitions(sessionId: ExhibitionSessionId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: [
      "livingIntelligence",
      "sessionTransitions",
      sessionId.toString(),
    ],
    queryFn: async (): Promise<VisitorTransition[]> => {
      if (!actor) return [];
      return actor.listSessionTransitions(sessionId);
    },
    enabled: !!actor && !isFetching,
  });
}

function useSessionVisitorProfiles(sessionId: ExhibitionSessionId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "sessionProfiles", sessionId.toString()],
    queryFn: async (): Promise<VisitorProfile[]> => {
      if (!actor) return [];
      return actor.listSessionVisitorProfiles(sessionId);
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * Begin a new visitor transition in a running session. Shared by the panel and
 * the full-screen exhibition, which calls it between visitors; it never writes
 * to the operator's conversation history.
 */
export function useStartVisitorTransition(
  sessionId: ExhibitionSessionId | null,
) {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<ExhibitionResult> => {
      if (!actor) throw new Error("Backend is not ready");
      if (sessionId === null) throw new Error("No exhibition session is open.");
      return actor.startVisitorTransition(sessionId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "sessionTransitions"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "sessionProfiles"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "exhibitionSessions"],
      });
    },
  });
}

function useSuggestVisitorFacts(sessionId: ExhibitionSessionId) {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      transitionId,
      facts,
    }: {
      transitionId: VisitorTransitionId;
      facts: Array<[string, string]>;
    }): Promise<ExhibitionResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.suggestVisitorFacts(sessionId, transitionId, facts);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "sessionProfiles"],
      });
    },
  });
}

function useConfirmVisitorFacts(sessionId: ExhibitionSessionId) {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      transitionId,
      facts,
    }: {
      transitionId: VisitorTransitionId;
      facts: Array<[string, string]>;
    }): Promise<ExhibitionResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.confirmVisitorFacts(sessionId, transitionId, facts);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "sessionProfiles"],
      });
    },
  });
}

function useSetVisitorConsent(sessionId: ExhibitionSessionId) {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      transitionId,
      consent,
    }: {
      transitionId: VisitorTransitionId;
      consent: VisitorConsentState;
    }): Promise<ExhibitionResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.setVisitorConsent(sessionId, transitionId, consent);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "sessionProfiles"],
      });
    },
  });
}
