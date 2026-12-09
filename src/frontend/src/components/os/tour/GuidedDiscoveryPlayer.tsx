import { useCallback, useEffect, useRef, useState } from "react";

import { useReducedMotion } from "@/components/dao-preview/usePreviewMotion";
import LivingTourCaption from "@/components/os/tour/LivingTourCaption";
import LivingTourCursor from "@/components/os/tour/LivingTourCursor";
import LivingTourSpotlight, {
  useTourTarget,
} from "@/components/os/tour/LivingTourSpotlight";
import SceneVisual, {
  TreasuryBudgetSummary,
} from "@/components/os/tour/SceneVisual";
import {
  discovery,
  useDiscoveryState,
} from "@/components/os/tour/discoveryStore";
import {
  type TourAppKey,
  type TourSurface,
  tourSteps,
} from "@/components/os/tour/tourSteps";
import {
  resetSceneApps,
  useSceneReadiness,
} from "@/components/os/tour/useSceneReadiness";
import { useTourEngine } from "@/components/os/tour/useTourEngine";
import {
  type NarrationVoice,
  useRegisterNarrationVoice,
  useTourNarration,
} from "@/components/os/tour/useTourNarration";

/**
 * SOVEREIGN OS — the one authoritative Guided Discovery player.
 *
 * Living, the Work Mode desktop, the public demo and Exhibition all mount this
 * player on the shared Discovery store. The host chooses the surface, inline
 * or full-screen layout, how real app windows open (`openApp`) and close
 * (`closeApps`), and may hand over its voice controller. Scenes advance only
 * on events: visual ready, then narration done (or caption reading time).
 * Nothing here writes live records.
 */

export type PlayerSurface = "living" | "desktop" | "demo" | "exhibition";

export interface GuidedDiscoveryPlayerProps {
  surface: PlayerSurface;
  /** Inline over the host, or the full-screen presentation layout. */
  layout?: "inline" | "fullscreen";
  /** Which surface's controls to highlight; derived from `surface` by default. */
  targetSurface?: TourSurface;
  /** Open a real app window for a scene. */
  openApp?: (app: TourAppKey) => void;
  /** Close the scene's app windows when a scene has none. */
  closeApps?: () => void;
  /** The host's voice controller, when the host has not registered it. */
  voice?: NarrationVoice | null;
  quietWork?: boolean;
  /** Called when Discovery leaves the screen by any path. */
  onExit?: () => void;
  /** Called after "Ask the companion" pauses at the current scene. */
  onAskCompanion?: () => void;
  /** Start from scene 1 on mount when Discovery is idle. Defaults to true. */
  autoStart?: boolean;
  /** Raise the strip above an open composer. */
  lifted?: boolean;
}

/** How long each highlight in a scene stays before the next one, in ms. */
const HIGHLIGHT_STEP_MS = 3_200;

function VoiceRegistration({
  voice,
  quietWork,
}: {
  voice: NarrationVoice;
  quietWork: boolean;
}) {
  useRegisterNarrationVoice(voice, quietWork);
  return null;
}

/** The browser Fullscreen API on the whole document, independent of Exhibition. */
export function useDocumentFullscreen() {
  const supported =
    typeof document !== "undefined" && document.fullscreenEnabled === true;
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== "undefined" && !!document.fullscreenElement,
  );
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const enter = useCallback(() => {
    if (!supported || document.fullscreenElement) return;
    document.documentElement.requestFullscreen().catch(() => undefined);
  }, [supported]);
  const leave = useCallback(() => {
    if (document.fullscreenElement)
      document.exitFullscreen().catch(() => undefined);
  }, []);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) leave();
    else enter();
  }, [enter, leave]);
  return { supported, isFullscreen, enter, leave, toggle };
}

export default function GuidedDiscoveryPlayer({
  surface,
  layout = "inline",
  targetSurface,
  openApp,
  closeApps,
  voice,
  quietWork = false,
  onExit,
  onAskCompanion,
  autoStart = true,
  lifted = false,
}: GuidedDiscoveryPlayerProps) {
  const reducedMotion = useReducedMotion();
  const narration = useTourNarration();
  const state = useDiscoveryState();
  const fullscreen = useDocumentFullscreen();
  const engine = useTourEngine({
    reducedMotion,
    autoStart,
    onFinish: () => {
      resetSceneApps();
      onExit?.();
    },
  });
  const highlightSurface: TourSurface =
    targetSurface ?? (surface === "desktop" ? "desktop" : "living");
  const step = state.active ? tourSteps[state.stepIndex] : undefined;
  const tag = {
    runId: state.runId,
    sceneIndex: state.stepIndex,
    playId: state.playId,
  };

  // Stable app callbacks so host re-renders never restart scene readiness.
  const openRef = useRef(openApp);
  openRef.current = openApp;
  const closeRef = useRef(closeApps);
  closeRef.current = closeApps;
  const stableOpen = useCallback(
    (app: TourAppKey) => openRef.current?.(app),
    [],
  );
  const stableClose = useCallback(() => closeRef.current?.(), []);

  useSceneReadiness({
    step,
    tag,
    preparing: state.status === "playing" && state.phase === "preparing",
    surface: highlightSurface,
    openApp: stableOpen,
    closeApps: stableClose,
  });

  // Step through the scene's highlights while it plays.
  const [highlightIndex, setHighlightIndex] = useState(0);
  const highlightCount = step?.highlights[highlightSurface].length ?? 0;
  const playing = state.status === "playing" && state.phase !== "preparing";
  useEffect(() => {
    void state.playId;
    setHighlightIndex(0);
  }, [state.playId]);
  useEffect(() => {
    if (!playing || highlightCount < 2) return;
    const timer = window.setInterval(
      () => setHighlightIndex((i) => (i + 1) % highlightCount),
      HIGHLIGHT_STEP_MS,
    );
    return () => window.clearInterval(timer);
  }, [playing, highlightCount]);
  const target = useTourTarget(
    step,
    highlightSurface,
    highlightIndex,
    `${state.playId}:${state.phase}`,
  );

  // Escape exits Discovery at any scene.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") discovery.exit("escape");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const voiceRegistration = voice ? (
    <VoiceRegistration voice={voice} quietWork={quietWork} />
  ) : null;

  if (!step) return voiceRegistration;

  const full = layout === "fullscreen";
  const stripStyle = full
    ? {
        bottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))",
        width: "min(46rem, calc(100% - 2rem))",
      }
    : lifted
      ? { bottom: "calc(10.5rem + env(safe-area-inset-bottom, 0px))" }
      : undefined;

  return (
    <div
      data-ocid="os.tour.overlay"
      data-surface={surface}
      data-layout={layout}
      className="contents"
    >
      {voiceRegistration}
      <SceneVisual
        step={step}
        playId={state.playId}
        reducedMotion={reducedMotion}
      />
      <LivingTourSpotlight target={target} />
      <LivingTourCursor
        target={target}
        reducedMotion={reducedMotion}
        clickKey={state.playId * 10 + highlightIndex}
      />
      <LivingTourCaption
        step={step}
        stepIndex={state.stepIndex}
        status={state.status}
        captionsVisible={state.captionsVisible}
        narrationEnabled={narration.enabled}
        quietWork={narration.quietWork}
        askedCompanion={state.askedCompanion}
        fullscreenSupported={fullscreen.supported}
        isFullscreen={fullscreen.isFullscreen}
        style={stripStyle}
        onPause={engine.pause}
        onResume={engine.resume}
        onBack={engine.back}
        onNext={engine.next}
        onRestart={() => engine.start(0)}
        onExit={engine.exit}
        onToggleNarration={narration.toggle}
        onToggleCaptions={() =>
          discovery.setCaptionsVisible(!state.captionsVisible)
        }
        onToggleFullscreen={fullscreen.toggle}
        onAskCompanion={() => {
          engine.askCompanion();
          onAskCompanion?.();
        }}
      >
        {step.visual === "treasury" && state.captionsVisible ? (
          <TreasuryBudgetSummary />
        ) : null}
      </LivingTourCaption>
    </div>
  );
}
