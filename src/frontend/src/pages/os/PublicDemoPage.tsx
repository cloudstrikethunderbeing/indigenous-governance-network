import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUp,
  Brain,
  Camera,
  History,
  Keyboard,
  MonitorPlay,
  Play,
  ShieldCheck,
  X,
} from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { CompanionState, RealtimeFailureKind } from "@/backend";
import { useReducedMotion } from "@/components/dao-preview/usePreviewMotion";
import { useSampleNationId } from "@/components/os/files/useSampleNationId";
import Companion, {
  type CompanionVisualState,
} from "@/components/os/living/Companion";
import ConnectionStatus from "@/components/os/living/ConnectionStatus";
import ConversationHistory from "@/components/os/living/ConversationHistory";
import ConversationalSignIn from "@/components/os/living/ConversationalSignIn";
import EmbeddedPreviewNotice from "@/components/os/living/EmbeddedPreviewNotice";
import ExternalAiDisclosureNotice from "@/components/os/living/ExternalAiDisclosureNotice";
import MemoryControls from "@/components/os/living/MemoryControls";
import SidekickThread, {
  SidekickNotice,
} from "@/components/os/living/SidekickThread";
import GuidedDiscoveryPlayer from "@/components/os/tour/GuidedDiscoveryPlayer";
import {
  discovery,
  getDiscoveryState,
  useDiscoveryState,
} from "@/components/os/tour/discoveryStore";
import { TOUR_START_EVENT, requestTour } from "@/components/os/tour/tourState";
import ProjectionMode from "@/components/os/welcome/ProjectionMode";
import { guardianProgramAmount } from "@/data/guardianProgramDemo";
import { useOpenLivingWindow } from "@/hooks/useEngine";
import { useCompanionExpression } from "@/hooks/useLiving";
import { useActiveNationSelection } from "@/hooks/useLivingMode";
import { useHasExhibitionAccess } from "@/hooks/useQueries";
import {
  useConversationSurface,
  useSharedConversation,
} from "@/hooks/useSharedConversation";
import { useVision } from "@/hooks/useVision";
import { holdToTalkProps, sanitizeVoiceText } from "@/hooks/useVoice";
import { SceneAppWindows, useSceneAppWindows } from "@/pages/os/OsDesktopPage";

/** The live spoken turn, shown in place of the previous answer. */
function LiveVoiceTurn({
  user,
  assistant,
}: { user: string; assistant: string }) {
  return (
    <div
      data-ocid="public_demo.live_transcript.panel"
      className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-3 py-4"
    >
      {user ? (
        <p
          data-ocid="public_demo.live_user_transcript"
          className="max-w-[85%] self-end break-words text-sm italic leading-relaxed text-[oklch(var(--living-muted))]"
        >
          <span className="sr-only">You said: </span>
          {user}
        </p>
      ) : null}
      {assistant ? (
        <p
          data-ocid="public_demo.live_assistant_transcript"
          className="whitespace-pre-wrap break-words text-base leading-relaxed text-[oklch(var(--living-foreground))]"
        >
          <span className="sr-only">Kin: </span>
          {assistant}
        </p>
      ) : null}
    </div>
  );
}

/**
 * SOVEREIGN OS — the public demo.
 *
 * A visitor with no account meets the companion on the same single contextual
 * viewport as the signed-in Living Canvas: one Companion, one microphone, one
 * persistent answer surface. The conversation is driven by the one shared
 * conversation controller — the same engine as Living Mode and projection — so
 * a spoken or typed turn is saved exactly once through the shared transcript
 * path, and the external-AI disclosure gate is enforced before any session.
 *
 * The model is the only conversational responder, so a visitor is told plainly
 * that the companion needs a signed-in account and is offered sign-in in place
 * — nothing is answered by a local script. A new answer replaces the active
 * visual with a smooth fade instead of stacking, one answer per turn, and
 * nothing scrolls itself. The Guardian Program tour and full-screen projection
 * mode stay reachable, and the demo banner keeps every figure clearly labelled
 * a demonstration.
 */

/** The demo's opening requests, each sent to the model. */
const DEMO_PROMPTS: string[] = [
  "What is pending?",
  "Show our treasury",
  "What are we voting on?",
  "Start a conservation project",
];

/** The three plain facts a visitor should understand before they begin. */
const DEMO_FACTS: { id: string; title: string; body: string }[] = [
  {
    id: "isolated",
    title: "Isolated demo data",
    body: "Every figure and answer here is illustrative. Nothing touches a real Nation, treasury or vote.",
  },
  {
    id: "no-account",
    title: "No account needed",
    body: "Talk to Kin straight away. Sign in later to use your own Nation.",
  },
  {
    id: "no-retention",
    title: "Nothing is kept",
    body: "The conversation is cleared when you leave. No recording, no retention.",
  },
];

/** Whether the visitor prefers reduced motion on this device. */
function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function PublicDemoPage() {
  const navigate = useNavigate();
  const sampleNationId = useSampleNationId();
  const { identity, isAuthenticated } = useInternetIdentity();
  const signedIn = isAuthenticated;
  const principalText = identity?.getPrincipal().toText() ?? null;
  const { activeNation } = useActiveNationSelection(principalText);
  const nationId = signedIn ? (activeNation?.id ?? null) : sampleNationId;

  const [draft, setDraft] = useState("");
  const [typingOpen, setTypingOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [projectionOpen, setProjectionOpen] = useState(false);
  const [projectionDenied, setProjectionDenied] = useState(false);
  const hasExhibitionAccess = useHasExhibitionAccess();
  const exhibitionAllowed = hasExhibitionAccess.data === true;
  const projectionVisible = projectionOpen && exhibitionAllowed;
  // Tour visibility is the shared Discovery store, so every exit path (the
  // overlay, Kin, the desktop) restores the page controls.
  const tourOpen = useDiscoveryState().active;
  const [reducedMotion] = useState(prefersReducedMotion);
  const [lowBandwidth] = useState(
    () =>
      typeof navigator !== "undefined" &&
      "connection" in navigator &&
      (navigator as unknown as { connection?: { saveData?: boolean } })
        .connection?.saveData === true,
  );

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const vision = useVision();

  // The one shared conversation (owned above the router), so a visitor who
  // signs in or moves on keeps the same conversation. The public demo is an
  // isolated, clearly labelled surface: it may converse, use voice and persist
  // a turn through the shared transcript path, but it never touches a real
  // Nation. Projection switches this same conversation (and its one audio
  // element) into the isolated Exhibition visit while it is open.
  const { controller: conversation } = useSharedConversation();
  useConversationSurface({
    access: "public",
    nation: nationId,
    onRequireSignIn: () => setSignInOpen(true),
  });
  const { voice } = conversation;
  const openWindow = useOpenLivingWindow();
  // The real demo app windows each Discovery scene opens through `openApp`.
  const sceneWindows = useSceneAppWindows();
  /** Whether the tour's start tap opened the current voice session. */
  const tourVoiceRef = useRef(false);

  /**
   * Start the Guardian Program tour. For a signed-in person the same tap
   * starts the narration voice session; a visitor (who must consent first)
   * follows captions and caption reading time.
   */
  function startTourWithNarration() {
    requestTour();
    if (signedIn && !voice.active && voice.realtimeSupported) {
      tourVoiceRef.current = true;
      // Output-only presentation voice: the microphone stays closed.
      conversation.startPresentation();
    }
  }

  // A voice session the tour started ends when Discovery leaves the screen;
  // a conversation the visitor started from the companion stays.
  useEffect(() => {
    if (tourOpen || !tourVoiceRef.current) return;
    tourVoiceRef.current = false;
    if (voice.active) voice.stop();
  }, [tourOpen, voice]);

  // "Start the tour" asks this page to open the Guardian Program tour. The
  // overlay mounts on demand and plays from the first step immediately.
  useEffect(() => {
    const onStart = () => {
      if (!getDiscoveryState().active) discovery.start(0);
    };
    window.addEventListener(TOUR_START_EVENT, onStart);
    return () => window.removeEventListener(TOUR_START_EVENT, onStart);
  }, []);

  // Once the visitor is authenticated the sign-in panel closes and the Canvas
  // resumes with the member's real thread.
  useEffect(() => {
    if (signedIn) setSignInOpen(false);
  }, [signedIn]);

  const isPending = conversation.isPending;
  const hasConversation = conversation.hasConversation;

  const companionState: CompanionVisualState = (() => {
    if (voice.listening) return "listening";
    if (voice.speaking) return "speaking";
    if (conversation.isConfirming) return "working";
    if (isPending) return "thinking";
    if (vision.active) return "exploring";
    if (conversation.turns.length === 0) return "idle";
    return "resting";
  })();

  const expression = useCompanionExpression(
    companionState === "working"
      ? CompanionState.thinking
      : (CompanionState[companionState] ?? CompanionState.resting),
    null,
    reducedMotion,
    voice.muted,
  );

  function openCapability(capabilityKey: string) {
    conversation.setNotice(null);
    openWindow.mutate(
      { capabilityKey, nation: nationId },
      {
        onSuccess: (result) => {
          if (result.__kind__ === "success") {
            void navigate({ to: result.success.route });
            return;
          }
          if (result.__kind__ === "failure")
            conversation.setNotice(result.failure.message);
          else if (result.__kind__ === "permissionDenied")
            conversation.setNotice(result.permissionDenied.message);
          else if (result.__kind__ === "needsClarification")
            conversation.setNotice(result.needsClarification.message);
        },
        onError: () =>
          conversation.setNotice(
            "That application could not be opened just now.",
          ),
      },
    );
  }

  function sendMessage(message: string) {
    conversation.sendMessage(message);
  }

  function submitDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (message.length === 0) return;
    setDraft("");
    setTypingOpen(false);
    sendMessage(message);
  }

  /**
   * Tap the companion: one tap starts continuous two-way conversation, a second
   * tap ends it. An unsigned visitor is offered sign-in in place rather than
   * opening a microphone that would fail.
   */
  function activateCompanion() {
    if (!voice.realtimeSupported) {
      setTypingOpen(true);
      window.setTimeout(() => inputRef.current?.focus(), 0);
      return;
    }
    // The controller's one microphone path: it ends an open conversation and
    // pauses a running presentation for Ask Kin.
    conversation.activateCompanion();
  }

  const caption = expression.data?.caption ?? null;
  const listeningNow = voice.listening;
  const voiceNotice = voice.realtimeNotice ?? voice.error ?? null;
  // The live spoken turn replaces the previous answer in the same surface
  // until the completed turn is stored, which then takes its place.
  // Keyed by the provider's item/response id, never compared by text.
  const liveTurn =
    voice.liveTurn &&
    !voice.liveTurn.stored &&
    (voice.liveTurn.user || voice.liveTurn.assistant)
      ? voice.liveTurn
      : null;

  /** Open projection on the same controller; leave it cleared. */
  function openProjection() {
    if (!exhibitionAllowed) {
      setProjectionDenied(true);
      return;
    }
    if (voice.active) voice.stop();
    setProjectionDenied(false);
    setProjectionOpen(true);
  }

  /**
   * Projection has left full screen. Its single, idempotent exit already
   * cleared the visit, ended Discovery and closed the scene windows, so the
   * page only restores its controls; the tour can restart immediately.
   */
  function exitProjection() {
    setProjectionOpen(false);
  }

  // Revoked or missing Exhibition access closes an open projection.
  useEffect(() => {
    if (projectionOpen && !exhibitionAllowed) setProjectionOpen(false);
  }, [projectionOpen, exhibitionAllowed]);

  return (
    <div
      data-ocid="page.public_demo"
      className="living-nature relative flex min-h-dvh flex-col overflow-x-hidden"
    >
      {/* Anchored top cluster — the companion, the floating controls and the
          header stay pinned at the top of the viewport, with the latest answer
          and any contextual visual directly beneath. */}
      <div
        data-ocid="public_demo.top_cluster"
        className="sticky top-0 z-30 flex flex-col gap-2 border-b border-[oklch(var(--living-border)/0.5)] bg-[oklch(var(--living-ground)/0.82)] px-4 pb-3 pt-3 backdrop-blur-xl sm:px-6"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-stamp text-[oklch(var(--living-cyan))]">
              SOVEREIGN OS
            </p>
            <h1 className="truncate font-display text-lg font-medium tracking-tight text-[oklch(var(--living-foreground))]">
              Public demo
            </h1>
          </div>
          <Link
            to="/os"
            data-ocid="public_demo.living_link"
            className="living-focus inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.7)] px-4 text-sm font-medium text-[oklch(var(--living-foreground))] backdrop-blur transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)]"
          >
            Open Living Mode
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Demonstration banner — always visible */}
        <p
          data-ocid="public_demo.demo_banner"
          role="note"
          className="flex items-center gap-2 rounded-xl border border-dashed border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] px-3 py-2 text-xs font-medium text-[oklch(var(--living-gold))]"
        >
          <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
          DEMONSTRATION — isolated demo data. Nothing here is live, and no
          conversation is recorded or kept.
        </p>

        {/* The companion and the floating controls, anchored together. The
            companion is the single microphone control. */}
        <div className="flex flex-col items-center gap-2">
          <Companion
            state={companionState}
            size="md"
            reducedMotion={reducedMotion}
            lowBandwidth={lowBandwidth}
            caption={caption}
            onActivate={activateCompanion}
            activateLabel={
              listeningNow
                ? "End conversation"
                : voice.realtimeSupported
                  ? "Tap to start talking"
                  : "Tap to type instead"
            }
          />

          <div
            className="living-controls max-w-full flex-wrap justify-center"
            data-ocid="public_demo.controls"
          >
            <button
              type="button"
              data-ocid="public_demo.typing_button"
              aria-label="Type a message"
              aria-pressed={typingOpen}
              onClick={() => {
                setTypingOpen((open) => !open);
                window.setTimeout(() => inputRef.current?.focus(), 0);
              }}
              className={`living-control living-focus ${
                typingOpen ? "living-control-active" : ""
              }`}
            >
              <Keyboard className="size-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-ocid="public_demo.camera_button"
              aria-label="Open camera"
              aria-pressed={cameraOpen}
              disabled={!vision.cameraSupported}
              onClick={() => setCameraOpen((open) => !open)}
              className={`living-control living-focus ${
                cameraOpen ? "living-control-active" : ""
              }`}
            >
              <Camera className="size-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-ocid="public_demo.memory_button"
              aria-label="Memory and privacy"
              aria-pressed={memoryOpen}
              onClick={() => setMemoryOpen((open) => !open)}
              className={`living-control living-focus ${
                memoryOpen ? "living-control-active" : ""
              }`}
            >
              <Brain className="size-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-ocid="public_demo.history_button"
              aria-label="Previous conversations"
              aria-pressed={historyOpen}
              onClick={() => setHistoryOpen((open) => !open)}
              className={`living-control living-focus ${
                historyOpen ? "living-control-active" : ""
              }`}
            >
              <History className="size-5" aria-hidden="true" />
            </button>
          </div>

          {signedIn ? (
            <ConnectionStatus
              onRetry={conversation.retryLast}
              retrying={false}
              liveModel={voice.model}
              voiceStatus={voice.status}
            />
          ) : null}

          <EmbeddedPreviewNotice ocid="public_demo.embedded_preview_notice" />

          {voice.active && voice.pushToTalk ? (
            <button
              type="button"
              data-ocid="public_demo.hold_to_talk_button"
              aria-pressed={voice.talking}
              {...holdToTalkProps(voice)}
              className="living-focus inline-flex min-h-[44px] touch-none select-none items-center rounded-full border border-[oklch(var(--living-border))] px-4 text-sm font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)]"
            >
              {voice.talking ? "Release to send" : "Hold to talk"}
            </button>
          ) : null}

          {voice.audioBlocked ? (
            <button
              type="button"
              data-ocid="public_demo.play_audio_button"
              onClick={voice.resumeAudio}
              className="living-focus inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-gold)/0.6)] px-4 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:bg-[oklch(var(--living-gold)/0.12)]"
            >
              Play Kin's voice
            </button>
          ) : null}

          {conversation.visitorConsentRequested ? (
            <div
              data-ocid="public_demo.visitor_consent"
              className="flex max-w-sm flex-col items-center gap-2 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.9)] px-3 py-2"
            >
              <p className="text-center text-xs leading-relaxed text-[oklch(var(--living-foreground))]">
                Talk as a visitor: your voice is sent to an external AI provider
                for this short conversation only. Nothing is kept.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  data-ocid="public_demo.visitor_consent_accept_button"
                  onClick={conversation.acceptVisitorConsent}
                  className="living-focus inline-flex min-h-[44px] items-center rounded-full bg-[oklch(var(--living-cyan))] px-4 text-xs font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:opacity-90"
                >
                  Agree and talk
                </button>
                <button
                  type="button"
                  data-ocid="public_demo.visitor_sign_in_button"
                  onClick={() => {
                    conversation.dismissVisitorConsent();
                    setSignInOpen(true);
                  }}
                  className="living-focus inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-border))] px-4 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth"
                >
                  Sign in instead
                </button>
              </div>
            </div>
          ) : null}

          {!voice.realtimeSupported ? (
            <p
              data-ocid="public_demo.voice_fallback_notice"
              className="text-center text-[0.65rem] leading-tight text-[oklch(var(--living-gold))]"
            >
              Voice is unavailable in this browser — type instead.
            </p>
          ) : null}
          {voice.failure ? (
            <div
              data-ocid="public_demo.voice_failure"
              aria-live="polite"
              className="flex max-w-sm flex-col items-center gap-1.5 rounded-xl border border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] px-3 py-2"
            >
              <p className="text-center text-xs font-semibold leading-tight text-[oklch(var(--living-foreground))]">
                {sanitizeVoiceText(voice.failure.summary)}
              </p>
              {voice.failure.guidance ? (
                <ul className="list-disc space-y-0.5 pl-5 text-left text-[0.65rem] leading-tight text-[oklch(var(--living-muted))]">
                  {voice.failure.guidance.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : null}
              {voice.failure.kind ===
              RealtimeFailureKind.geographicRestriction ? (
                <a
                  href="https://platform.openai.com/docs/supported-countries"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-ocid="public_demo.supported_regions_link"
                  className="living-focus inline-flex min-h-[44px] items-center text-xs font-semibold text-[oklch(var(--living-cyan))] underline-offset-4 hover:underline"
                >
                  See supported regions
                </a>
              ) : null}
              {voice.failure.stage ? (
                <p
                  data-ocid="public_demo.voice_failure_stage"
                  className="text-center text-[0.65rem] font-semibold uppercase leading-tight tracking-wider text-[oklch(var(--living-gold))]"
                >
                  Failed at: {voice.failure.stage}
                </p>
              ) : null}
              <p className="text-center font-mono text-[0.62rem] leading-tight text-[oklch(var(--living-muted))]">
                Status {voice.failure.httpStatus} ·{" "}
                {sanitizeVoiceText(voice.failure.providerErrorCode)}
              </p>
              <p className="break-words text-center text-[0.65rem] leading-tight text-[oklch(var(--living-muted))]">
                {sanitizeVoiceText(voice.failure.providerErrorMessage)}
              </p>
              <button
                type="button"
                data-ocid="public_demo.voice_retry_button"
                onClick={activateCompanion}
                className="living-focus inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-gold)/0.6)] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:bg-[oklch(var(--living-gold)/0.12)]"
              >
                Try again
              </button>
            </div>
          ) : voiceNotice ? (
            <div
              data-ocid="public_demo.voice_realtime_notice"
              aria-live="polite"
              className="flex max-w-sm flex-col items-center gap-1.5"
            >
              <p className="text-center text-[0.65rem] leading-tight text-[oklch(var(--living-gold))]">
                {voiceNotice}
              </p>
              {voice.visitorUnavailable?.message &&
              voice.visitorUnavailable.message !== voiceNotice ? (
                <p className="text-center text-[0.62rem] leading-tight text-[oklch(var(--living-muted))]">
                  {voice.visitorUnavailable.message}
                </p>
              ) : null}
              {voice.visitorUnavailable && !signedIn ? (
                <button
                  type="button"
                  data-ocid="public_demo.visitor_unavailable_sign_in_button"
                  onClick={() => setSignInOpen(true)}
                  className="living-focus inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-border))] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth"
                >
                  Sign in
                </button>
              ) : null}
              <button
                type="button"
                data-ocid="public_demo.voice_retry_button"
                onClick={activateCompanion}
                className="living-focus inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-gold)/0.6)] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:bg-[oklch(var(--living-gold)/0.12)]"
              >
                Try again
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* The latest answer and any contextual visual, directly beneath. The
          surface is one continuous column: a new response replaces the active
          visual in place, and nothing scrolls itself or scrolls into view. */}
      <div className="flex min-h-0 flex-1 flex-col px-2 pb-2">
        {!hasConversation && !liveTurn ? (
          <div className="mt-6 flex w-full max-w-md flex-col items-center gap-4 self-center text-center">
            <h2 className="font-display text-2xl font-medium tracking-tight text-[oklch(var(--living-foreground))] sm:text-3xl">
              Meet {conversation.kinName}
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-[oklch(var(--living-muted))]">
              Ask anything in plain language. It answers here, shows what is
              useful, and never acts without you.
            </p>
            <div className="flex w-full flex-wrap justify-center gap-2">
              {DEMO_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  data-ocid="public_demo.starter_button"
                  onClick={() => sendMessage(prompt)}
                  className="living-focus inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.8)] px-4 text-sm font-medium text-[oklch(var(--living-foreground))] backdrop-blur transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] hover:text-[oklch(var(--living-cyan))]"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* The conversational sign-in, shown inside the Canvas when an unsigned
            visitor activates the Companion. */}
        {!signedIn && signInOpen ? (
          <div className="px-2">
            <ConversationalSignIn onDismiss={() => setSignInOpen(false)} />
          </div>
        ) : null}

        {conversation.notice ? (
          <div className="mx-auto w-full max-w-2xl px-2 pb-2">
            <SidekickNotice
              message={conversation.notice}
              onDismiss={() => conversation.setNotice(null)}
            />
          </div>
        ) : null}

        {/* The shared external AI processing disclosure, shown before any
            authorized context is sent to the provider. */}
        <div className="px-2">
          <ExternalAiDisclosureNotice
            signedIn={signedIn}
            refusalReason={voice.realtimeNotice}
          />
        </div>

        {liveTurn ? (
          <LiveVoiceTurn user={liveTurn.user} assistant={liveTurn.assistant} />
        ) : hasConversation ? (
          <SidekickThread
            turns={conversation.turnViews}
            isPending={isPending}
            greeting=""
            onConfirm={conversation.confirmAction}
            onCancel={conversation.declineAction}
            onRestore={() => undefined}
            confirmingKey={conversation.confirmingKey}
            onEditDraft={(draftId, fields) =>
              conversation.editDraft(draftId, fields)
            }
            onOpenHistory={() => setHistoryOpen(true)}
            onOpenCapability={openCapability}
            visuals={conversation.visuals}
          />
        ) : null}
      </div>

      {/* Previous conversations, reachable from the history control. */}
      <ConversationHistory
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
      />

      {/* Memory controls — inspect, correct, export, clear and disable inline */}
      {memoryOpen ? (
        <div className="mx-auto mb-2 w-[calc(100%-1rem)] max-w-2xl">
          <MemoryControls signedIn={signedIn} />
        </div>
      ) : null}

      {/* Typing composer — appears only when requested. */}
      {typingOpen ? (
        <form
          onSubmit={submitDraft}
          data-ocid="public_demo.composer"
          className="living-composer mx-auto mb-2 w-[calc(100%-1rem)] max-w-2xl"
        >
          <label htmlFor="public-demo-message" className="sr-only">
            Message {conversation.kinName}
          </label>
          <textarea
            id="public-demo-message"
            ref={inputRef}
            data-ocid="public_demo.input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            rows={1}
            placeholder="Ask anything — pending work, treasury, proposals…"
            className="living-input"
          />
          <button
            type="submit"
            data-ocid="public_demo.send_button"
            aria-label="Send message"
            disabled={draft.trim().length === 0}
            className="living-send living-focus"
          >
            <ArrowUp className="size-5" aria-hidden="true" />
          </button>
        </form>
      ) : null}

      {/* Live caption while a realtime session is active */}
      {voice.active ? (
        <p
          data-ocid="public_demo.listening_caption"
          aria-live="polite"
          className="mx-auto mb-2 max-w-2xl px-4 text-center text-sm text-[oklch(var(--living-cyan))]"
        >
          {voice.speaking
            ? "Speaking…"
            : voice.talking
              ? "Listening while you hold…"
              : voice.pushToTalk
                ? "Hold to talk"
                : "Listening…"}
        </p>
      ) : null}

      {/* Camera sheet — explicit consent, visible recording indicator */}
      {cameraOpen ? (
        <div
          data-ocid="public_demo.camera_sheet"
          className="mx-auto mb-2 w-[calc(100%-1rem)] max-w-2xl rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.96)] p-3 backdrop-blur"
        >
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
              Camera
            </p>
            <button
              type="button"
              data-ocid="public_demo.camera_close_button"
              aria-label="Close camera"
              onClick={() => {
                vision.closeCamera();
                setCameraOpen(false);
              }}
              className="living-focus flex size-11 items-center justify-center rounded-full text-[oklch(var(--living-muted))]"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          {!vision.consentGranted ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm leading-relaxed text-[oklch(var(--living-muted))]">
                The camera opens only with your consent. Nothing is recorded or
                kept until you choose to capture.
              </p>
              <button
                type="button"
                data-ocid="public_demo.camera_consent_button"
                onClick={() => {
                  vision.grantConsent();
                  void vision.openCamera();
                }}
                className="living-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))]"
              >
                <ShieldCheck className="size-4" aria-hidden="true" />
                Allow camera
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="relative overflow-hidden rounded-xl bg-black/40">
                <video
                  ref={vision.videoRef}
                  muted
                  playsInline
                  className="aspect-video w-full object-cover"
                />
                {vision.active ? (
                  <span
                    data-ocid="public_demo.recording_indicator"
                    className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-[oklch(var(--living-element-fire)/0.9)] px-2 py-1 text-[0.62rem] font-semibold uppercase tracking-wider text-[oklch(var(--living-ground-deep))]"
                  >
                    <span className="size-2 rounded-full bg-current" />
                    Camera on
                  </span>
                ) : null}
              </div>
              {vision.error ? (
                <p className="text-sm text-[oklch(var(--living-element-fire))]">
                  {vision.error}
                </p>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {/* The Guardian Program tour and projection mode */}
      <section
        data-ocid="public_demo.tour_section"
        aria-label="The Guardian Program tour"
        className="mx-auto mt-2 w-[calc(100%-1rem)] max-w-2xl rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.7)] p-4 backdrop-blur sm:p-5"
      >
        <p className="text-stamp text-[oklch(var(--living-gold))]">
          Guardian Program
        </p>
        <h2 className="mt-1 font-display text-lg font-medium tracking-tight text-[oklch(var(--living-foreground))]">
          One idea, decided together
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
          Follow a simulated {guardianProgramAmount} project from a neighbour's
          idea to a restored river. Pause, skip, replay or exit at any step.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            data-ocid="public_demo.start_tour_button"
            onClick={startTourWithNarration}
            className="living-focus inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:opacity-90"
          >
            <Play className="size-4" aria-hidden="true" />
            Start the tour
          </button>
          <button
            type="button"
            data-ocid="public_demo.projection_button"
            onClick={openProjection}
            className="living-focus inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.6)] px-4 text-sm font-medium text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)]"
          >
            <MonitorPlay className="size-4" aria-hidden="true" />
            Open projection mode
          </button>
        </div>
        {projectionDenied ? (
          <output
            data-ocid="public_demo.projection_denied_state"
            className="mt-2 block text-xs text-[oklch(var(--living-muted))]"
          >
            Exhibition Mode is not available for this account.
          </output>
        ) : null}
      </section>

      {/* The three plain facts */}
      <ul className="mx-auto mt-2 grid w-[calc(100%-1rem)] max-w-2xl grid-cols-1 gap-2 pb-4 sm:grid-cols-3">
        {DEMO_FACTS.map((fact) => (
          <li
            key={fact.id}
            data-ocid={`public_demo.fact.${fact.id}`}
            className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface)/0.6)] p-3"
          >
            <p className="text-sm font-semibold text-[oklch(var(--living-foreground))]">
              {fact.title}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
              {fact.body}
            </p>
          </li>
        ))}
      </ul>

      <SceneAppWindows
        apps={sceneWindows.apps}
        onClose={sceneWindows.closeApp}
        elevated={projectionVisible}
      />

      {projectionVisible ? (
        <ProjectionMode
          onExit={exitProjection}
          openApp={sceneWindows.openApp}
          closeApps={sceneWindows.closeApps}
        />
      ) : null}

      {tourOpen && !projectionVisible ? (
        <GuidedDiscoveryPlayer
          surface="demo"
          voice={voice}
          quietWork={conversation.quietWork}
          openApp={sceneWindows.openApp}
          closeApps={sceneWindows.closeApps}
          onAskCompanion={() => {
            setTypingOpen(true);
            window.setTimeout(() => inputRef.current?.focus(), 0);
          }}
        />
      ) : null}
    </div>
  );
}
