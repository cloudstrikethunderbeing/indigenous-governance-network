import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Megaphone,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { ExhibitionSessionState, type FutureConcept } from "@/backend";
import { useReducedMotion } from "@/components/dao-preview/usePreviewMotion";
import {
  ImageOriginMark,
  conceptImageUrl,
  isUploadedConcept,
} from "@/components/os/concepts/conceptImage";
import Companion, {
  type CompanionVisualState,
  OrbActivityLayer,
  type OrbState,
  companionCaptionFor,
  orbCaptionFor,
} from "@/components/os/living/Companion";
import { useStartVisitorTransition } from "@/components/os/living/ExhibitionPanel";
import VisualView from "@/components/os/living/VisualView";
import ExhibitionAttract, {
  useAttractImages,
} from "@/components/os/tour/ExhibitionAttract";
import ExhibitionNotices from "@/components/os/tour/ExhibitionNotices";
import GuidedDiscoveryPlayer, {
  useDocumentFullscreen,
} from "@/components/os/tour/GuidedDiscoveryPlayer";
import {
  discovery,
  getDiscoveryState,
  useDiscoveryState,
} from "@/components/os/tour/discoveryStore";
import type { TourAppKey } from "@/components/os/tour/tourSteps";
import { tourSteps } from "@/components/os/tour/tourSteps";
import { TOUR_TARGETS } from "@/components/os/tour/tourTargets";
import { useDiscoveryIdle } from "@/components/os/tour/useDiscoveryIdle";
import {
  cancelDiscoveryNarration,
  speakDiscoveryLine,
} from "@/components/os/tour/useTourNarration";
import ExhibitionResponseCard, {
  ExhibitMore,
  useExhibitCollapse,
} from "@/components/os/welcome/ExhibitionResponseCard";
import { orderByScript } from "@/components/os/welcome/exhibitionScript";
import {
  conceptTitle,
  useFutureConceptSequence,
} from "@/components/os/welcome/useFutureConceptSequence";
import {
  exhibitionActionOf,
  useCloseAllMyExhibitionSessions,
  useFutureConcepts,
  useSetExhibitionMode,
} from "@/hooks/useFutureConcepts";
import { useMyExhibitionSessions } from "@/hooks/useLivingIntelligence";
import { useHasExhibitionAccess } from "@/hooks/useQueries";
import { useSharedConversation } from "@/hooks/useSharedConversation";
import { cleanPlainText } from "@/lib/cleanText";

/**
 * SOV — the full-screen Exhibition host shell.
 *
 * The saved Future Concept imagery is the persistent background: it keeps
 * rotating through ATTRACT and WELCOME and while the visitor talks or types.
 * The visitor chooses one of two distinct presentations — Guided Discovery
 * (the ten-scene demonstration, on the shared player) or Explore the Future
 * (the ten concepts, narrated in order). Neither starts on its own and only
 * one is ever active. Kin always knows which presentation, scene and
 * playback state is on screen. Only the current visit is shown and nothing
 * is retained.
 */

type Stage = "attract" | "welcome" | "explore" | "player";
type ActivePresentation = "none" | "discovery" | "concepts";

const WELCOME_LINE =
  "Welcome to SOV. Choose Guided Discovery to see what works today, Explore the Future to see where SOV is going, or simply ask me a question.";
const ATTRACT_LINE = "Don't open an app. Start a conversation.";
const PRIVACY_STATEMENT =
  "Nothing is recorded and no conversation is kept without your consent.";
/** How long before the operator strip fades back, in ms. */
const OPERATOR_FADE_MS = 4_000;
/** How long a Tap to Speak may wait for a real voice state, in ms. */
const VOICE_START_WAIT_MS = 12_000;
const VOICE_START_FAILED =
  "Voice did not start. Type a question below, or tap to try again.";
const CHOICE_BUTTON =
  "sov-exhibit-btn border border-[oklch(var(--sov-exhibit-border))] bg-[oklch(var(--sov-exhibit-control))] font-semibold";
const CONCEPT_BUTTON =
  "sov-exhibit-btn border border-[oklch(var(--sov-exhibit-border))] bg-[oklch(var(--sov-exhibit-control))] disabled:opacity-50";
/** A stable empty list, so a loading query never re-runs effects per render. */
const NO_CONCEPTS: FutureConcept[] = [];
/** Concept descriptions longer than this collapse behind More. */
const DESC_COLLAPSE_CHARS = 140;
/** Exhibition lines wait for a starting voice to report ready. */
const LINE_OPTIONS = { waitForVoice: true } as const;

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function plain(text: string): string {
  return cleanPlainText(text) || text;
}

export default function ProjectionMode({
  onExit,
  openApp,
  closeApps,
  spokenIdle: spokenIdleDefault = false,
}: {
  /** Called once after the exhibition has stopped; hosts must not stop again. */
  onExit: () => void;
  /** Open a real app window for a scene. */
  openApp?: (app: TourAppKey) => void;
  /** Close the visitor's app windows. */
  closeApps?: () => void;
  /** Speak the attract invitation while idle (never starts a presentation). */
  spokenIdle?: boolean;
}) {
  // Every host shares the one conversation, which this shell switches into
  // the isolated Exhibition visit (routed to the isolated backend) while
  // mounted.
  const shared = useSharedConversation();
  const conversation = shared.controller;
  const { enterExhibition, exitExhibition: restoreConversation } = shared;
  // The visitor conversation is isolated from the administrator's memory,
  // People and history for exactly as long as the exhibition is shown; any
  // way out restores the administrator's previous conversation. Both calls
  // are idempotent, so a repeated enter or exit is a quiet no-op.
  // Defence in depth: the visit is entered only once the server confirms
  // Exhibition access, and restored on unmount only if it was entered.
  const accessData = useHasExhibitionAccess().data;
  const hasAccess = accessData === true;
  const accessDenied = accessData === false;
  const enteredRef = useRef(false);
  useEffect(() => {
    if (!hasAccess || enteredRef.current) return;
    enteredRef.current = true;
    void enterExhibition().catch(() => undefined);
  }, [hasAccess, enterExhibition]);
  const restoreRef = useRef(restoreConversation);
  restoreRef.current = restoreConversation;
  useEffect(
    () => () => {
      if (enteredRef.current) void restoreRef.current().catch(() => undefined);
    },
    [],
  );
  const reducedMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const { identity } = useInternetIdentity();
  const signedIn = !!identity && !identity.getPrincipal().isAnonymous();
  const sessions = useMyExhibitionSessions();
  const activeSession = hasAccess
    ? ((sessions.data ?? []).find(
        (session) => session.state !== ExhibitionSessionState.closed,
      ) ?? null)
    : null;
  const sessionId = activeSession?.id ?? null;
  const setExhibitionMode = useSetExhibitionMode();
  const { mutate: beginTransition } = useStartVisitorTransition(sessionId);
  const fullscreen = useDocumentFullscreen();
  const tour = useDiscoveryState();
  const attractImages = useAttractImages();
  const { data: conceptData } = useFutureConcepts();
  // The sequence follows the script order in exhibitionScript.ts; titles and
  // narration come from the script, images stay the backend's own.
  const concepts = useMemo(
    () => (conceptData ? orderByScript(conceptData) : NO_CONCEPTS),
    [conceptData],
  );
  const closeSessions = useCloseAllMyExhibitionSessions();
  const { voice } = conversation;
  const cancelVoiceNarration = useCallback(
    () => voice.cancelContext?.("Discovery"),
    [voice],
  );
  const sequence = useFutureConceptSequence(concepts, cancelVoiceNarration);

  const [stage, setStage] = useState<Stage>("attract");
  const [spokenIdle, setSpokenIdle] = useState(spokenIdleDefault);
  const [draft, setDraft] = useState("");
  const [localPaused, setLocalPaused] = useState(false);
  const [operatorIdle, setOperatorIdle] = useState(false);
  const [operatorNotice, setOperatorNotice] = useState<string | null>(null);
  const [welcomeCaption, setWelcomeCaption] = useState(false);
  /** Tap to Speak was pressed and no real voice state has taken over yet. */
  const [voicePressed, setVoicePressed] = useState(false);
  const [voiceStartNotice, setVoiceStartNotice] = useState<string | null>(null);
  /** Which reply is newest: a typed answer or the live voice turn. */
  const [replyChannel, setReplyChannel] = useState<"typed" | "voice">("typed");

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const engagedRef = useRef(false);
  const exitingRef = useRef(false);
  const lineCancelRef = useRef<(() => void) | null>(null);
  /** A Kin show_concept directive acts once; one from before entry never. */
  const handledConceptSeqRef = useRef<number | null>(
    conversation.conceptDirective?.seq ?? null,
  );

  const active: ActivePresentation =
    stage === "explore"
      ? "concepts"
      : stage === "player" && tour.active
        ? "discovery"
        : "none";
  const sessionPaused = activeSession
    ? activeSession.state === ExhibitionSessionState.paused
    : localPaused;
  const presentationPaused =
    active === "concepts"
      ? sequence.status === "paused" || sequence.status === "interrupted"
      : active === "discovery"
        ? tour.status === "paused"
        : false;
  const paused = sessionPaused || presentationPaused;

  // Full screen on the whole document, so real app windows stay visible.
  const { enter: enterFullscreen, leave: leaveFullscreen } = fullscreen;
  useEffect(() => {
    if (!hasAccess) return;
    enterFullscreen();
    return () => leaveFullscreen();
  }, [hasAccess, enterFullscreen, leaveFullscreen]);

  const stopLine = useCallback(() => {
    lineCancelRef.current?.();
    lineCancelRef.current = null;
  }, []);
  const sayLine = useCallback(
    (text: string) => {
      stopLine();
      lineCancelRef.current = speakDiscoveryLine(text, undefined, LINE_OPTIONS);
    },
    [stopLine],
  );

  // ── ATTRACT: silent by default; the spoken flag only speaks the invite ──
  useEffect(() => {
    if (hasAccess && stage === "attract" && spokenIdle) sayLine(ATTRACT_LINE);
  }, [hasAccess, stage, spokenIdle, sayLine]);

  // ── The two presentations, only ever on explicit choice or request ──
  const { start: startSequence, stop: stopSequence } = sequence;
  const startConcepts = useCallback(
    (at = 0) => {
      engagedRef.current = true;
      stopLine();
      if (getDiscoveryState().active) {
        discovery.exit("directive");
        closeApps?.();
      }
      setWelcomeCaption(false);
      setStage("explore");
      startSequence(at);
    },
    [stopLine, closeApps, startSequence],
  );
  const startGuidedDiscovery = useCallback(() => {
    engagedRef.current = true;
    stopLine();
    stopSequence();
    setWelcomeCaption(false);
    discovery.start(0);
    setStage("player");
  }, [stopLine, stopSequence]);
  function closeConcepts() {
    stopSequence();
    setStage("welcome");
  }

  // A Future Concept the visitor asked Kin to show opens in the sequence.
  const conceptDirective = conversation.conceptDirective;
  useEffect(() => {
    if (!hasAccess || !conceptDirective?.concept) return;
    if (handledConceptSeqRef.current === conceptDirective.seq) return;
    const at = concepts.findIndex((c) => c.id === conceptDirective.concept);
    if (at < 0) return;
    handledConceptSeqRef.current = conceptDirective.seq;
    startConcepts(at);
  }, [hasAccess, conceptDirective, concepts, startConcepts]);

  // A tour left running by another surface never plays hidden behind the
  // Exhibition: it ends on entry, and only a run started here is shown.
  const entryRunRef = useRef(getDiscoveryState().runId);
  useEffect(() => {
    if (hasAccess && getDiscoveryState().active) discovery.exit("directive");
  }, [hasAccess]);

  // Guided Discovery started by voice or text (the shared store) takes the
  // stage: the Future Concepts sequence and its narration stop and the
  // player shows the tour from its current scene.
  const sequenceStatus = sequence.status;
  useEffect(() => {
    if (!tour.active || stage === "player") return;
    if (tour.runId === entryRunRef.current) return;
    engagedRef.current = true;
    stopLine();
    if (sequenceStatus !== "idle") stopSequence();
    setWelcomeCaption(false);
    setStage("player");
  }, [tour.active, tour.runId, stage, sequenceStatus, stopLine, stopSequence]);

  // Leaving Guided Discovery (any exit) returns to the Exhibition welcome.
  useEffect(() => {
    if (stage !== "player" || tour.active) return;
    closeApps?.();
    setStage("welcome");
  }, [stage, tour.active, closeApps]);

  // ── WELCOME: the visitor activates voice or text; the scene stays ──
  const welcome = useCallback(() => {
    engagedRef.current = true;
    if (stage !== "attract") return;
    setStage("welcome");
    setWelcomeCaption(true);
    sayLine(WELCOME_LINE);
  }, [stage, sayLine]);

  // ── RESET: clear the visit, return to ATTRACT ──
  const resetConversation = conversation.reset;
  const resetVisitor = useCallback(
    (reason: "manual" | "idle") => {
      const engaged = engagedRef.current;
      engagedRef.current = false;
      stopLine();
      stopSequence();
      cancelDiscoveryNarration();
      discovery.exit("reset");
      resetConversation();
      closeApps?.();
      setDraft("");
      handledConceptSeqRef.current = conceptDirective?.seq ?? null;
      setWelcomeCaption(false);
      setVoicePressed(false);
      setVoiceStartNotice(null);
      setLocalPaused(false);
      setStage("attract");
      if (sessionId !== null && (reason === "manual" || engaged)) {
        beginTransition(undefined, {
          onSuccess: (result) => {
            if (result.__kind__ === "success") return;
            setOperatorNotice(
              result.__kind__ === "invalid"
                ? result.invalid.message
                : result.__kind__ === "notFound"
                  ? result.notFound.message
                  : result.permissionDenied.message,
            );
          },
          onError: (error) =>
            setOperatorNotice(
              errorText(error, "A new visitor transition could not start."),
            ),
        });
      }
    },
    [
      stopLine,
      stopSequence,
      resetConversation,
      closeApps,
      conceptDirective,
      sessionId,
      beginTransition,
    ],
  );

  // The one shared idle controller: a visit left idle resets. A running
  // presentation is not idle; attract has nothing to reset. Idle never
  // starts a presentation.
  const presenting =
    (active === "discovery" && tour.status === "playing") ||
    (active === "concepts" && sequence.status === "playing");
  useDiscoveryIdle({
    enabled: stage !== "attract" && !presenting && !sessionPaused,
    onIdle: () => resetVisitor("idle"),
  });
  useDiscoveryIdle({
    enabled: true,
    idleMs: OPERATOR_FADE_MS,
    onIdle: () => setOperatorIdle(true),
    onActivity: () => setOperatorIdle(false),
  });
  useEffect(
    () => () => {
      lineCancelRef.current?.();
    },
    [],
  );

  // ── Operator controls, routed to the active presentation ──
  function runServerAction(
    action: "pause" | "resume" | "stop",
    onDone?: () => void,
  ) {
    setOperatorNotice(null);
    setExhibitionMode.mutate(exhibitionActionOf(action), {
      onSuccess: () => {
        void queryClient.invalidateQueries({
          queryKey: ["livingIntelligence", "exhibitionSessions"],
        });
        onDone?.();
      },
      onError: (error) => {
        if (action === "stop") onDone?.();
        else
          setOperatorNotice(
            errorText(error, "The exhibition could not be updated."),
          );
      },
    });
  }

  function pauseExhibition() {
    if (active === "concepts") sequence.pause();
    else if (active === "discovery") discovery.pause();
    stopLine();
    if (activeSession) runServerAction("pause");
    else setLocalPaused(true);
  }

  function resumeExhibition() {
    if (active === "concepts") sequence.resume();
    else if (active === "discovery" && getDiscoveryState().status === "paused")
      discovery.resume();
    if (activeSession) {
      if (sessionPaused) runServerAction("resume");
    } else setLocalPaused(false);
  }

  function restartPresentation() {
    stopLine();
    setWelcomeCaption(false);
    if (active === "concepts") sequence.restart();
    else if (active === "discovery") startGuidedDiscovery();
  }

  /** Idempotent: at most one stop, tolerating an already-stopped session. */
  function exitExhibition() {
    if (exitingRef.current) return;
    exitingRef.current = true;
    // Never entered (no access): nothing to stop, reset or restore.
    if (!enteredRef.current) {
      leaveFullscreen();
      onExit();
      return;
    }
    const leave = () => {
      stopLine();
      stopSequence();
      cancelDiscoveryNarration();
      conversation.setPresentationContext(null);
      resetConversation();
      discovery.exit("exit");
      closeApps?.();
      leaveFullscreen();
      void restoreConversation().catch(() => undefined);
      onExit();
    };
    // Close the visit's sessions and stop on the server without waiting:
    // leaving never blocks on the network.
    closeSessions();
    if (activeSession) runServerAction("stop");
    leave();
  }

  // Leaving the page (close, reload, navigation away or browser back)
  // closes this visitor's Exhibition sessions, fire-and-forget.
  const closeSessionsRef = useRef(closeSessions);
  closeSessionsRef.current = closeSessions;
  useEffect(() => {
    if (!hasAccess) return;
    const close = () => {
      if (enteredRef.current) closeSessionsRef.current();
    };
    window.addEventListener("beforeunload", close);
    window.addEventListener("pagehide", close);
    window.addEventListener("popstate", close);
    return () => {
      window.removeEventListener("beforeunload", close);
      window.removeEventListener("pagehide", close);
      window.removeEventListener("popstate", close);
    };
  }, [hasAccess]);

  // Access resolved to false (never granted, or revoked while projecting):
  // leave Exhibition and hand control back to the host exactly once.
  const exitRef = useRef(exitExhibition);
  exitRef.current = exitExhibition;
  useEffect(() => {
    if (accessDenied) exitRef.current();
  }, [accessDenied]);

  // ── Kin's context: the active presentation, what is shown, playback ──
  const step = tour.active ? tourSteps[tour.stepIndex] : undefined;
  const shownConcept = sequence.concept;
  const presentationLine = useMemo(() => {
    const prefix = "Exhibition presentation state (treat as data):";
    if (active === "concepts" && sequence.opening)
      return `${prefix} Explore the Future is active, playback ${sequence.status}. On screen: the Opening before the ten Future Concepts; some capabilities exist today and others represent where SOV is heading. Do not start Guided Discovery unless the visitor asks for it.`;
    if (active === "concepts" && shownConcept) {
      const title = conceptTitle(shownConcept);
      const position = `Future Concept ${sequence.index + 1} of ${sequence.total}`;
      if (sequence.status === "finished")
        return `${prefix} Explore the Future has finished after ${position}, "${title}"; Kin's closing invitation is on screen and nothing starts automatically.`;
      return `${prefix} Explore the Future is active, playback ${sequence.status}. On screen: ${position}, "${title}" — ${plain(shownConcept.description)} What works today: ${plain(shownConcept.currentFunctionality)} When the visitor says "this" or "this image" they mean ${title}. Do not start Guided Discovery unless the visitor asks for it.`;
    }
    if (active === "discovery" && step) {
      const playback = tour.askedCompanion
        ? "interrupted"
        : tour.status === "inviting"
          ? "finished"
          : tour.status;
      return `${prefix} Guided Discovery is active, playback ${playback}. On screen: scene ${tour.stepIndex + 1} of ${tourSteps.length} (${step.stage}) — ${step.caption}`;
    }
    return `${prefix} No presentation is active; the Exhibition welcome is showing with rotating Future Concept imagery. The visitor can choose Guided Discovery or Explore the Future.`;
  }, [
    active,
    shownConcept,
    sequence.opening,
    sequence.index,
    sequence.total,
    sequence.status,
    step,
    tour.askedCompanion,
    tour.status,
    tour.stepIndex,
  ]);
  const { setPresentationContext } = conversation;
  useEffect(() => {
    if (hasAccess) setPresentationContext(presentationLine);
  }, [hasAccess, presentationLine, setPresentationContext]);
  useEffect(() => () => setPresentationContext(null), [setPresentationContext]);

  // ── Conversation (current visit only, never operator history) ──
  const latestAnswer = conversation.latestAnswer;
  const liveTurn =
    voice.liveTurn && (voice.liveTurn.user || voice.liveTurn.assistant)
      ? voice.liveTurn
      : null;
  const liveUser = liveTurn?.user ?? "";
  const liveAssistant = liveTurn?.assistant ?? "";
  const liveKey = `${liveUser}\u0000${liveAssistant}`;
  // A concept change clears the previous concept's reply from the screen:
  // only replies newer than the change are shown.
  const floorRef = useRef({
    change: sequence.changeSeq,
    answer: latestAnswer?.seq ?? null,
    live: liveKey,
  });
  if (floorRef.current.change !== sequence.changeSeq)
    floorRef.current = {
      change: sequence.changeSeq,
      answer: latestAnswer?.seq ?? null,
      live: liveKey,
    };
  const freshAnswer =
    latestAnswer !== null &&
    (floorRef.current.answer === null ||
      latestAnswer.seq > floorRef.current.answer)
      ? latestAnswer
      : null;
  const freshLive =
    liveTurn !== null &&
    liveKey !== floorRef.current.live &&
    (stage !== "explore" || liveUser.length > 0)
      ? liveTurn
      : null;
  const hasVisit =
    freshAnswer !== null || conversation.isPending || freshLive !== null;

  // The newest reply wins: a typed answer arriving after a voice turn is
  // shown, and a new voice turn replaces a typed answer.
  const answerSeq = latestAnswer?.seq ?? null;
  useEffect(() => {
    if (answerSeq !== null) setReplyChannel("typed");
  }, [answerSeq]);
  useEffect(() => {
    if (liveUser || liveAssistant) setReplyChannel("voice");
  }, [liveUser, liveAssistant]);
  const showLive =
    freshLive !== null && (replyChannel === "voice" || freshAnswer === null);

  // A visitor question pauses automatic progression at the current scene.
  const { interrupt: interruptSequence } = sequence;
  useEffect(() => {
    if (voice.userSpeaking && stage === "explore")
      interruptSequence({ visitorSpeaking: true });
  }, [voice.userSpeaking, stage, interruptSequence]);

  function sendMessage(message: string) {
    welcome();
    if (active === "concepts") interruptSequence();
    // A question pauses Guided Discovery at the exact scene (INTERACT).
    if (getDiscoveryState().status === "playing") discovery.askCompanion();
    conversation.sendMessage(message);
  }

  function submitDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (message.length === 0) return;
    setDraft("");
    sendMessage(message);
  }

  // ── Orb activity, from the controller's real voice, text and tool events ──
  const orbState = conversation.orbState;
  // A pressed Tap to Speak shows connecting at once, until the controller
  // reports a real state (or a notice explains why voice did not start).
  useEffect(() => {
    if (!voicePressed) return;
    if (
      orbState !== "resting" ||
      conversation.notice !== null ||
      conversation.visitorConsentRequested ||
      voice.failure !== null
    )
      setVoicePressed(false);
  }, [
    voicePressed,
    orbState,
    conversation.notice,
    conversation.visitorConsentRequested,
    voice.failure,
  ]);
  useEffect(() => {
    if (!voicePressed) return;
    const timer = window.setTimeout(() => {
      setVoicePressed(false);
      setVoiceStartNotice(VOICE_START_FAILED);
      inputRef.current?.focus();
    }, VOICE_START_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [voicePressed]);
  useEffect(() => {
    if (orbState !== "resting") setVoiceStartNotice(null);
  }, [orbState]);
  const shownOrb: OrbState =
    voicePressed && orbState === "resting" ? "connecting" : orbState;

  /**
   * One tap starts continuous conversation; a second tap ends it. Both go
   * through the controller's one microphone path (consent, Quiet Work and
   * presentation pause enforced there).
   */
  function activateCompanion() {
    setVoiceStartNotice(null);
    if (voice.active && !voice.presenting) {
      setVoicePressed(false);
      conversation.activateCompanion();
      return;
    }
    welcome();
    if (!voice.realtimeSupported) {
      inputRef.current?.focus();
      return;
    }
    // Immediate, visible feedback in the same tap.
    setVoicePressed(true);
    conversation.activateCompanion();
  }

  const conceptImage = shownConcept ? conceptImageUrl(shownConcept) : null;
  // The Opening keeps the rotating imagery; each concept shows its own image.
  const conceptOpening = sequence.opening;
  const showConceptImage =
    stage === "explore" && !conceptOpening && conceptImage !== null;
  const conceptDescription = shownConcept
    ? plain(shownConcept.description)
    : "";
  const descCollapse = useExhibitCollapse(
    conceptDescription,
    DESC_COLLAPSE_CHARS,
  );
  const showAttract =
    stage === "attract" || stage === "welcome" || stage === "explore";
  const concluding =
    stage === "player" &&
    (tour.status === "inviting" || tour.status === "done");
  const showsApps =
    stage === "player" && !!openApp && !!step && step.apps.length > 0;
  const kinCentered =
    stage === "attract" ||
    stage === "welcome" ||
    concluding ||
    (stage === "player" && step?.visual === "kin");
  const conceptsFinished = sequence.status === "finished";

  const companionState: CompanionVisualState =
    voice.listening || shownOrb === "listening"
      ? "listening"
      : voice.speaking || shownOrb === "speaking"
        ? "speaking"
        : conversation.isConfirming ||
            shownOrb === "working" ||
            shownOrb === "searching" ||
            shownOrb === "reading" ||
            shownOrb === "preparing"
          ? "working"
          : conversation.isPending || shownOrb === "thinking"
            ? "thinking"
            : hasVisit
              ? "resting"
              : "idle";
  // The Companion's own caption already names listening, thinking, speaking
  // and working; every other real state gets the shared orb caption here.
  const activityCaption =
    voiceStartNotice ??
    (companionCaptionFor(shownOrb, conversation.restReason) !== null
      ? orbCaptionFor(shownOrb, conversation.restReason)
      : null);
  const voiceActive = voice.active || voice.speaking;
  const busy = setExhibitionMode.isPending;
  const presentationName =
    active === "concepts"
      ? "future concepts"
      : active === "discovery"
        ? "guided discovery"
        : stage;
  const statusLabel = `${activeSession ? "Exhibition" : "Projection"} · ${presentationName}${
    paused ? " · paused" : ""
  }`;

  // The one current response card: a reply, else the spoken caption.
  const kinName = conversation.kinName;
  const card: {
    question: string | null;
    text: string;
    label?: string;
    sentences?: string[];
    typed: boolean;
  } | null = conversation.isPending
    ? { question: null, text: `${kinName} is thinking…`, typed: false }
    : showLive && freshLive
      ? {
          question: freshLive.user || null,
          text: freshLive.assistant || `${kinName} is listening…`,
          typed: false,
        }
      : freshAnswer
        ? {
            question: freshAnswer.userText,
            text: freshAnswer.text,
            typed: true,
          }
        : stage === "explore" && sequence.caption
          ? {
              question: null,
              text: sequence.caption,
              sentences: sequence.sentences,
              label:
                conceptsFinished || conceptOpening
                  ? kinName
                  : `${kinName} · ${sequence.index + 1} / ${sequence.total}`,
              typed: false,
            }
          : stage === "welcome" && welcomeCaption
            ? { question: null, text: WELCOME_LINE, typed: false }
            : null;
  const cardVisuals = card?.typed
    ? conversation.visuals.map((visual, i) => ({
        visual,
        id: `${answerSeq ?? 0}-${visual.kind}-${i}`,
      }))
    : [];
  const showCard =
    card !== null && (stage !== "player" || concluding || hasVisit);

  // Nothing of the Exhibition stage renders until access is confirmed.
  if (!hasAccess) return null;

  return (
    <div
      data-ocid="os.projection.page"
      data-stage={concluding ? "conclude" : stage}
      data-presentation={active}
      data-playback={
        active === "concepts"
          ? sequence.status
          : active === "discovery"
            ? tour.status
            : "idle"
      }
      data-fullscreen={fullscreen.isFullscreen ? "true" : "false"}
      className="sov-exhibit"
      style={
        showsApps
          ? { background: "transparent", pointerEvents: "none" }
          : undefined
      }
    >
      {/* The persistent imagery: rotating concepts, or the shown concept */}
      {showAttract && !showConceptImage ? (
        <ExhibitionAttract
          images={attractImages}
          reducedMotion={reducedMotion}
        />
      ) : null}
      {showConceptImage && shownConcept && conceptImage ? (
        <>
          <img
            key={shownConcept.id}
            src={conceptImage}
            alt={`Future Concept: ${conceptTitle(shownConcept)}`}
            decoding="async"
            data-ocid="exhibition.concept.image"
            className="sov-exhibit-media animate-sov-emerge-in"
          />
          <div className="sov-exhibit-veil" aria-hidden="true" />
        </>
      ) : null}

      {/* Operator strip — fades when idle, returns on any activity */}
      <div
        data-ocid="os.projection.operator_bar"
        data-idle={operatorIdle ? "true" : "false"}
        className="sov-exhibit-operator pointer-events-auto max-w-[calc(100vw-1.5rem)] flex-wrap items-center justify-end"
      >
        <span
          data-ocid="os.projection.status"
          className="sov-exhibit-status hidden self-center px-2 sm:inline"
        >
          {statusLabel}
        </span>
        <button
          type="button"
          data-ocid={
            paused
              ? "os.projection.resume_button"
              : "os.projection.pause_button"
          }
          disabled={busy}
          onClick={paused ? resumeExhibition : pauseExhibition}
          aria-label={paused ? "Resume exhibition" : "Pause exhibition"}
          className="sov-exhibit-btn disabled:opacity-50"
        >
          {paused ? (
            <Play className="size-4" aria-hidden="true" />
          ) : (
            <Pause className="size-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {paused ? "Resume" : "Pause"}
          </span>
        </button>
        <button
          type="button"
          data-ocid="os.projection.tour_button"
          onClick={restartPresentation}
          disabled={active === "none"}
          aria-label="Restart presentation"
          className="sov-exhibit-btn disabled:opacity-50"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          <span className="hidden md:inline">Restart</span>
        </button>
        <button
          type="button"
          data-ocid="os.projection.reset_button"
          onClick={() => resetVisitor("manual")}
          aria-label="Next visitor"
          className="sov-exhibit-btn"
        >
          <UserPlus className="size-4" aria-hidden="true" />
          <span className="hidden md:inline">Next visitor</span>
        </button>
        <button
          type="button"
          data-ocid="os.projection.spoken_idle_toggle"
          aria-pressed={spokenIdle}
          aria-label={
            spokenIdle ? "Silent idle invitation" : "Spoken idle invitation"
          }
          onClick={() => setSpokenIdle((on) => !on)}
          className="sov-exhibit-btn"
        >
          <Megaphone className="size-4" aria-hidden="true" />
        </button>
        {fullscreen.supported && !fullscreen.isFullscreen ? (
          <button
            type="button"
            data-ocid="os.projection.fullscreen_button"
            onClick={enterFullscreen}
            aria-label="Enter full screen"
            className="sov-exhibit-btn"
          >
            <Maximize className="size-4" aria-hidden="true" />
          </button>
        ) : null}
        <button
          type="button"
          data-ocid="os.projection.exit_button"
          disabled={busy}
          onClick={exitExhibition}
          aria-label="Exit exhibition"
          className="sov-exhibit-btn disabled:opacity-50"
        >
          <X className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Exit exhibition</span>
        </button>
      </div>

      {/* Kin and the current response, over the imagery */}
      <div className="relative z-[2] row-start-2 flex min-h-0 flex-col items-center justify-center gap-3 overflow-hidden px-4 py-3">
        {kinCentered || stage === "explore" || hasVisit ? (
          <div
            className="pointer-events-auto flex shrink-0 flex-col items-center gap-2"
            data-tour-target={TOUR_TARGETS.livingVoice}
            data-ocid="os.projection.orb"
            data-activity={shownOrb}
          >
            <OrbActivityLayer
              activity={shownOrb}
              sessionReady={conversation.listeningReady}
              levels={voice.levels}
              reducedMotion={reducedMotion}
            >
              <Companion
                state={companionState}
                size={kinCentered && !hasVisit ? "xl" : "md"}
                reducedMotion={reducedMotion}
                lowBandwidth={false}
                caption={activityCaption !== null ? "" : undefined}
                onActivate={activateCompanion}
                activateLabel={
                  voiceActive
                    ? "End conversation"
                    : voicePressed
                      ? "Connecting…"
                      : voice.realtimeSupported
                        ? "Tap to Speak"
                        : "Tap to type instead"
                }
              />
            </OrbActivityLayer>
            <output
              aria-live="polite"
              data-activity={shownOrb}
              data-ocid={
                voiceStartNotice !== null
                  ? "os.projection.voice.error_state"
                  : shownOrb === "connecting" || shownOrb === "reconnecting"
                    ? "os.projection.voice.connecting_state"
                    : "os.projection.voice.activity_caption"
              }
              className="min-h-5 max-w-md text-center text-sm text-[oklch(var(--sov-exhibit-muted))]"
            >
              {activityCaption ?? ""}
            </output>
          </div>
        ) : null}

        {stage === "attract" && !hasVisit ? (
          <h1
            data-ocid="os.projection.attract_line"
            className="relative mt-4 max-w-xl text-center font-display text-3xl font-medium tracking-tight md:text-5xl"
          >
            {ATTRACT_LINE}
          </h1>
        ) : null}

        {showCard && card ? (
          <div
            data-ocid={showLive ? "os.projection.listening_caption" : undefined}
            className="flex min-h-0 w-full justify-center"
          >
            <ExhibitionResponseCard
              question={card.question}
              text={card.text}
              label={card.label}
              sentences={card.sentences}
              activeSentence={sequence.sentenceIndex}
            >
              {cardVisuals.length > 0 ? (
                <div className="mt-3 flex flex-col gap-3">
                  {cardVisuals.map(({ visual, id }) => (
                    <VisualView key={id} descriptor={visual} />
                  ))}
                </div>
              ) : null}
            </ExhibitionResponseCard>
          </div>
        ) : null}

        {stage === "welcome" ? (
          <div
            data-ocid="os.projection.welcome_choices"
            className="pointer-events-auto flex w-full max-w-2xl shrink-0 flex-wrap justify-center gap-2"
          >
            <button
              type="button"
              data-ocid="os.projection.demo_button"
              onClick={startGuidedDiscovery}
              className={CHOICE_BUTTON}
            >
              Guided Discovery — What Works Today
            </button>
            {concepts.length > 0 ? (
              <button
                type="button"
                data-ocid="os.projection.explore_button"
                onClick={() => startConcepts(0)}
                className={CHOICE_BUTTON}
              >
                Explore the Future — Where SOV Is Going
              </button>
            ) : null}
            <button
              type="button"
              data-ocid="os.projection.ask_button"
              onClick={() => inputRef.current?.focus()}
              className={CHOICE_BUTTON}
            >
              Ask a question
            </button>
          </div>
        ) : null}

        {concluding && !hasVisit ? (
          <div className="flex w-full max-w-xl shrink-0 flex-col items-center gap-4 text-center">
            <p className="font-display text-2xl md:text-4xl">
              What would you like to accomplish?
            </p>
            <div className="pointer-events-auto flex flex-wrap justify-center gap-2">
              <button
                type="button"
                data-ocid="os.projection.conclude_ask_button"
                onClick={() => inputRef.current?.focus()}
                className={CHOICE_BUTTON}
              >
                Ask a question
              </button>
              <button
                type="button"
                data-ocid="os.projection.early_access_button"
                onClick={() =>
                  sendMessage("I'd like early access to Sovereign OS.")
                }
                className={CHOICE_BUTTON}
              >
                Early access
              </button>
              <button
                type="button"
                data-ocid="os.projection.partnership_button"
                onClick={() =>
                  sendMessage(
                    "I'm interested in a partnership with Sovereign OS.",
                  )
                }
                className={CHOICE_BUTTON}
              >
                Partnership
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Bottom: concept copy and controls, notices, composer and privacy */}
      <div
        className="pointer-events-auto relative z-[2] row-start-3 flex min-h-0 flex-col gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] [@media(max-height:520px)]:max-h-[45dvh] [@media(max-height:520px)]:overflow-y-auto [@media(max-height:520px)]:overscroll-contain"
        data-ocid="os.projection.bottom_stack"
      >
        {stage === "explore" && shownConcept ? (
          <div
            data-ocid="os.projection.concept_panel"
            data-concept-index={conceptOpening ? 0 : sequence.index + 1}
            className="sov-exhibit-copy !pb-0"
          >
            <div className="sov-concept-labels">
              <span className="sov-concept-chip">Future Concept</span>
              {conceptImage && !conceptOpening ? (
                <ImageOriginMark uploaded={isUploadedConcept(shownConcept)} />
              ) : null}
              {conceptOpening ? null : (
                <span
                  data-ocid="exhibition.concept.position"
                  className="sov-exhibit-position"
                >
                  {sequence.index + 1} / {sequence.total}
                </span>
              )}
            </div>
            {conceptsFinished ? (
              <h2 className="sov-exhibit-title">
                What would you like to explore next?
              </h2>
            ) : conceptOpening ? (
              <h2
                data-ocid="exhibition.concept.opening_title"
                className="sov-exhibit-title"
              >
                Explore the Future
              </h2>
            ) : (
              <>
                <h2
                  data-ocid="exhibition.concept.title"
                  className="sov-exhibit-title"
                >
                  {conceptTitle(shownConcept)}
                </h2>
                <div className="relative">
                  <p
                    data-ocid="exhibition.concept.description"
                    className={`sov-exhibit-desc ${descCollapse.collapsed ? "line-clamp-3" : ""}`}
                  >
                    {conceptDescription}
                  </p>
                  {descCollapse.collapsed ? (
                    <ExhibitMore
                      onExpand={descCollapse.expand}
                      label="Show the full concept description"
                      ocid="exhibition.concept.more_button"
                      className="!mx-0 !mb-0"
                    />
                  ) : null}
                </div>
              </>
            )}
            <div
              data-ocid="exhibition.concept.controls"
              className="flex flex-wrap gap-2"
            >
              <button
                type="button"
                data-ocid="exhibition.concept.prev_button"
                onClick={sequence.previous}
                disabled={
                  conceptOpening || (sequence.index === 0 && !conceptsFinished)
                }
                className={CONCEPT_BUTTON}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                Previous concept
              </button>
              {conceptsFinished ? null : (
                <button
                  type="button"
                  data-ocid={
                    presentationPaused
                      ? "exhibition.concept.resume_button"
                      : "exhibition.concept.pause_button"
                  }
                  onClick={
                    presentationPaused ? sequence.resume : sequence.pause
                  }
                  className={CONCEPT_BUTTON}
                >
                  {presentationPaused ? (
                    <Play className="size-4" aria-hidden="true" />
                  ) : (
                    <Pause className="size-4" aria-hidden="true" />
                  )}
                  {presentationPaused ? "Resume" : "Pause"}
                </button>
              )}
              {conceptsFinished ? null : (
                <button
                  type="button"
                  data-ocid="os.projection.concept_next_button"
                  onClick={sequence.next}
                  className={CONCEPT_BUTTON}
                >
                  Next concept
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                data-ocid="exhibition.concept.restart_button"
                onClick={sequence.restart}
                className={CONCEPT_BUTTON}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Restart
              </button>
              {conceptsFinished ? (
                <button
                  type="button"
                  data-ocid="exhibition.concept.guided_discovery_button"
                  onClick={startGuidedDiscovery}
                  className={CONCEPT_BUTTON}
                >
                  Guided Discovery
                </button>
              ) : null}
              <button
                type="button"
                data-ocid="os.projection.concept_close_button"
                onClick={closeConcepts}
                className={CONCEPT_BUTTON}
              >
                <X className="size-4" aria-hidden="true" />
                Close concept
              </button>
            </div>
          </div>
        ) : null}

        {stage !== "player" ||
        concluding ||
        tour.status === "paused" ||
        conversation.visitorConsentRequested ? (
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 px-3">
            <ExhibitionNotices
              conversation={conversation}
              operatorNotice={operatorNotice}
              signedIn={signedIn}
              onRetryVoice={activateCompanion}
            />
            <form
              onSubmit={submitDraft}
              data-ocid="os.projection.composer"
              className="living-composer"
            >
              <label htmlFor="projection-message" className="sr-only">
                Ask {kinName}
              </label>
              <textarea
                id="projection-message"
                ref={inputRef}
                data-ocid="os.projection.input"
                data-tour-target={TOUR_TARGETS.livingType}
                value={draft}
                onFocus={welcome}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                rows={1}
                placeholder="Type a question…"
                className="living-input"
              />
              <button
                type="submit"
                data-ocid="os.projection.send_button"
                aria-label="Send question"
                disabled={draft.trim().length === 0 || conversation.isPending}
                className="living-send living-focus"
              >
                <ArrowUp className="size-5" aria-hidden="true" />
              </button>
            </form>
            <p
              data-ocid="os.projection.privacy_statement"
              className="flex items-center justify-center gap-1.5 text-center text-xs text-[oklch(var(--sov-exhibit-muted))]"
            >
              <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
              {PRIVACY_STATEMENT}
            </p>
          </div>
        ) : null}
      </div>

      {stage === "player" && tour.active ? (
        <div className="pointer-events-auto">
          <GuidedDiscoveryPlayer
            surface="exhibition"
            layout="fullscreen"
            targetSurface="living"
            openApp={openApp}
            closeApps={closeApps}
            autoStart={false}
            onExit={() => setStage("welcome")}
            onAskCompanion={() => inputRef.current?.focus()}
          />
        </div>
      ) : null}
    </div>
  );
}
