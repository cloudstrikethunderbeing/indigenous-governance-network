import { useCallback, useEffect, useRef } from "react";

import {
  type DiscoveryState,
  type TourExitReason,
  type TourStatus,
  discovery,
  getDiscoveryState,
  useDiscoveryState,
} from "@/components/os/tour/discoveryStore";
import type { InterfaceDirective } from "@/hooks/useConversationController";

export type { TourStatus } from "@/components/os/tour/discoveryStore";

/** The public surface of the tour engine. */
export interface TourEngine {
  status: TourStatus;
  /** The current step index. */
  stepIndex: number;
  /** Whether the tour is currently on screen. */
  active: boolean;
  /** Whether the tour is paused. */
  paused: boolean;
  /** Whether live narration is muted. */
  narrationMuted: boolean;
  /** Start (or restart) the tour, optionally from a given step index. */
  start: (fromIndex?: number) => void;
  /** Pause a playing tour. */
  pause: () => void;
  /** Resume a paused or inviting tour. */
  resume: () => void;
  /** Advance to the next step, or finish on the last step. */
  next: () => void;
  /** Go back one step. */
  back: () => void;
  /** Jump to a step. */
  goTo: (index: number) => void;
  /** Restart from the first step. */
  replay: () => void;
  /** Skip the rest of the tour and close it. */
  skip: () => void;
  /** Exit the tour immediately. */
  exit: () => void;
  /** Exit the tour, naming why (Escape, an invite action, a directive). */
  exitWith: (reason: TourExitReason) => void;
  /** Continue past an invitation to interact. */
  continueFromInvite: () => void;
  /** Close the tour so the visitor can ask Kin directly. */
  askCompanion: () => void;
}

/** The tour_control actions Kin may send. */
export type TourControlAction =
  | "start"
  | "pause"
  | "resume"
  | "next"
  | "back"
  | "go_to_step"
  | "exit";

/**
 * Apply a Kin `tour_control` directive to the shared Discovery store. Returns
 * true when the directive was a tour directive and was applied.
 */
export function applyTourDirective(
  directive: Pick<InterfaceDirective, "name" | "tourAction" | "step"> | null,
): boolean {
  if (!directive || directive.name !== "tour_control") return false;
  const step = directive.step;
  switch (directive.tourAction) {
    case "start":
      discovery.start(step ?? 0);
      return true;
    case "pause":
      discovery.pause();
      return true;
    case "resume": {
      // Resume the same scene index, replaying only its narration.
      const current = getDiscoveryState();
      if (current.active) {
        if (current.status === "paused") discovery.resume();
      } else discovery.start(step ?? 0);
      return true;
    }
    case "next":
      discovery.next();
      return true;
    case "back":
      discovery.back();
      return true;
    case "go_to_step":
      discovery.goTo(step ?? 0);
      return true;
    case "exit":
      discovery.exit("directive");
      return true;
    default:
      return false;
  }
}

/**
 * Drives Discovery through the one shared store. Any number of hosts may mount
 * this hook; they all see the same step and status. `onFinish` runs on every
 * host when the tour leaves the screen by any path, so each host restores its
 * own controls.
 */
export function useTourEngine({
  reducedMotion,
  onFinish,
  autoStart = false,
}: {
  reducedMotion: boolean;
  onFinish?: () => void;
  /** Begin playing as soon as the engine mounts (when not already running). */
  autoStart?: boolean;
}): TourEngine {
  const snapshot: DiscoveryState = useDiscoveryState();

  useEffect(() => {
    discovery.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  const autoStartRef = useRef(autoStart);
  useEffect(() => {
    if (autoStartRef.current && !getDiscoveryState().active) discovery.start(0);
  }, []);

  // Notify this host when Discovery leaves the screen, by any exit path.
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const wasActive = useRef(snapshot.active);
  useEffect(() => {
    if (wasActive.current && !snapshot.active) onFinishRef.current?.();
    wasActive.current = snapshot.active;
  }, [snapshot.active]);

  const exit = useCallback(() => discovery.exit("exit"), []);

  return {
    status: snapshot.status,
    stepIndex: snapshot.stepIndex,
    active: snapshot.active,
    paused: snapshot.paused,
    narrationMuted: snapshot.narrationMuted,
    start: discovery.start,
    pause: discovery.pause,
    resume: discovery.resume,
    next: discovery.next,
    back: discovery.back,
    goTo: discovery.goTo,
    replay: () => discovery.start(0),
    skip: () => discovery.exit("skip"),
    exit,
    exitWith: discovery.exit,
    continueFromInvite: discovery.resume,
    // Pause at the exact scene, keeping its visuals and apps.
    askCompanion: discovery.askCompanion,
  };
}
