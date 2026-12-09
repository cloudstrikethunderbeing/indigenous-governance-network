import { useEffect } from "react";

import {
  type ScenePlayTag,
  discovery,
  isCurrentPlay,
} from "@/components/os/tour/discoveryStore";
import {
  type TourAppKey,
  type TourStep,
  type TourSurface,
  resolveAppWindow,
  resolveTourTarget,
} from "@/components/os/tour/tourSteps";

/**
 * SOVEREIGN OS — event-driven scene readiness.
 *
 * A scene is visual ready when its apps report mounted (or their window
 * appears, or a bounded wait passes), its image loads (or its image-free
 * fallback renders), and its highlight target resolves or times out. Only
 * then does the player report `visual ready` for that exact scene play.
 * Missing targets never block a scene.
 */

const POLL_MS = 120;
const APP_MOUNT_TIMEOUT_MS = 3_500;
const IMAGE_TIMEOUT_MS = 6_000;
const TARGET_TIMEOUT_MS = 1_500;

const mountedApps = new Set<string>();
let imageReadyPlayId = -1;
/** The scene whose apps were last opened, shared by every mounted player. */
let lastOpenedKey = "";
let lastOpenedApps: TourAppKey[] = [];

/** App windows may report their mount explicitly. */
export function reportTourAppMounted(app: string, mounted = true): void {
  if (mounted) mountedApps.add(app);
  else mountedApps.delete(app);
}

/** The scene visual reports its image loaded, failed or fell back. */
export function reportSceneImageReady(playId: number): void {
  imageReadyPlayId = playId;
}

/** Forget which scene's apps were opened (on exit or reset). */
export function resetSceneApps(): void {
  lastOpenedKey = "";
  lastOpenedApps = [];
}

/** Whether a scene shows an image (or its image-free fallback). */
export function sceneNeedsImage(step: TourStep): boolean {
  return (
    step.visual === "conservation" ||
    step.visual === "impact" ||
    step.visual === "future"
  );
}

export function useSceneReadiness({
  step,
  tag,
  preparing,
  surface,
  openApp,
  closeApps,
}: {
  step: TourStep | undefined;
  tag: ScenePlayTag;
  /** Status is playing and the scene is in its preparing phase. */
  preparing: boolean;
  surface: TourSurface;
  openApp?: (app: TourAppKey) => void;
  closeApps?: () => void;
}): void {
  const { runId, sceneIndex, playId } = tag;

  useEffect(() => {
    if (!step || !preparing) return;
    const play: ScenePlayTag = { runId, sceneIndex, playId };
    // Open this scene's apps once per scene, never again on resume.
    const openKey = `${runId}:${sceneIndex}`;
    if (openKey !== lastOpenedKey) {
      lastOpenedKey = openKey;
      if (step.apps.length > 0) {
        for (const app of step.apps) openApp?.(app);
      } else if (lastOpenedApps.length > 0) closeApps?.();
      lastOpenedApps = step.apps;
    }

    const started = Date.now();
    let stage: "apps" | "image" | "target" = "apps";
    let stageStarted = started;
    let timer: number | null = null;
    const tick = () => {
      timer = null;
      if (!isCurrentPlay(play)) return;
      const now = Date.now();
      if (stage === "apps") {
        const mounted = step.apps.every(
          (app) => mountedApps.has(app) || resolveAppWindow(app, surface),
        );
        if (mounted || now - stageStarted > APP_MOUNT_TIMEOUT_MS) {
          stage = "image";
          stageStarted = now;
        }
      }
      if (stage === "image") {
        const ready = !sceneNeedsImage(step) || imageReadyPlayId === playId;
        if (ready || now - stageStarted > IMAGE_TIMEOUT_MS) {
          stage = "target";
          stageStarted = now;
        }
      }
      if (stage === "target") {
        const found = resolveTourTarget(step, surface) !== null;
        if (found || now - stageStarted > TARGET_TIMEOUT_MS) {
          discovery.reportVisualReady(play);
          return;
        }
      }
      timer = window.setTimeout(tick, POLL_MS);
    };
    timer = window.setTimeout(tick, 0);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [step, preparing, runId, sceneIndex, playId, surface, openApp, closeApps]);
}
