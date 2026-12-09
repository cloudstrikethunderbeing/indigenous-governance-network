import { useSyncExternalStore } from "react";

import { tourSteps } from "@/components/os/tour/tourSteps";
import { setGuardianDemoActive } from "@/data/guardianProgramDemo";

/**
 * SOVEREIGN OS — the one shared Guided Discovery store.
 *
 * Every host (Living, the Work Mode desktop, the public demo, Exhibition) reads
 * and writes this module-level state. There are no fixed per-scene timers:
 * each scene play has a unique `playId`, the player reports `visual ready`
 * for it, the narration engine reports `narration done` for it, and only a
 * report for the current play moves the scene on. Any scene change, pause or
 * exit bumps `playId`, so stale reports and callbacks are ignored.
 */

/** The lifecycle of Discovery. `done` is kept for host compatibility. */
export type TourStatus = "idle" | "playing" | "paused" | "inviting" | "done";

/** Where the current scene play is: preparing visuals, narrating, settled. */
export type ScenePhase = "preparing" | "narrating" | "settled";

/** Why Discovery last ended, for hosts that react to a finish. */
export type TourExitReason =
  | "exit"
  | "skip"
  | "finish"
  | "escape"
  | "invite"
  | "ask"
  | "directive"
  | "reset";

/** The shared Discovery state. */
export interface DiscoveryState {
  status: TourStatus;
  stepIndex: number;
  paused: boolean;
  /** Whether live narration speech is muted (visitor or Quiet Work). */
  narrationMuted: boolean;
  /** Whether caption text is shown. Independent of narration. */
  captionsVisible: boolean;
  active: boolean;
  /** Increments on every start. */
  runId: number;
  /** Increments on every scene play (enter, resume, replay). */
  playId: number;
  phase: ScenePhase;
  /** Paused because the visitor chose to ask the companion. */
  askedCompanion: boolean;
  lastExit: TourExitReason | null;
}

/** A tag identifying one scene play; callbacks check it before acting. */
export interface ScenePlayTag {
  runId: number;
  sceneIndex: number;
  playId: number;
}

const lastIndex = tourSteps.length - 1;

let state: DiscoveryState = {
  status: "idle",
  stepIndex: 0,
  paused: false,
  narrationMuted: false,
  captionsVisible: true,
  active: false,
  runId: 0,
  playId: 0,
  phase: "preparing",
  askedCompanion: false,
  lastExit: null,
};
const listeners = new Set<() => void>();

function clamp(index: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(Math.max(0, Math.trunc(index)), lastIndex);
}

function set(patch: Partial<DiscoveryState>): void {
  const status = patch.status ?? state.status;
  state = {
    ...state,
    ...patch,
    paused: status === "paused",
    active: status !== "idle" && status !== "done",
  };
  setGuardianDemoActive(state.active);
  for (const listener of listeners) listener();
}

/** Begin a fresh play of a scene: new playId, visuals preparing. */
function play(index: number, patch: Partial<DiscoveryState> = {}): void {
  set({
    ...patch,
    status: "playing",
    stepIndex: clamp(index),
    playId: state.playId + 1,
    phase: "preparing",
    askedCompanion: false,
  });
}

function end(reason: TourExitReason): void {
  set({
    status: "idle",
    stepIndex: 0,
    playId: state.playId + 1,
    phase: "preparing",
    askedCompanion: false,
    lastExit: reason,
  });
}

/** Whether a tag still names the current scene play. */
export function isCurrentPlay(tag: ScenePlayTag): boolean {
  return (
    state.active &&
    tag.playId === state.playId &&
    tag.runId === state.runId &&
    tag.sceneIndex === state.stepIndex
  );
}

/** The tag of the current scene play. */
export function currentPlayTag(): ScenePlayTag {
  return {
    runId: state.runId,
    sceneIndex: state.stepIndex,
    playId: state.playId,
  };
}

export function subscribeDiscovery(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDiscoveryState(): DiscoveryState {
  return state;
}

export function useDiscoveryState(): DiscoveryState {
  return useSyncExternalStore(
    subscribeDiscovery,
    getDiscoveryState,
    getDiscoveryState,
  );
}

/** The shared Discovery actions. Every exit path returns to `idle`. */
export const discovery = {
  start(fromIndex = 0): void {
    play(fromIndex, { runId: state.runId + 1, lastExit: null });
  },
  /** Pause at the exact scene; visuals and apps stay as they are. */
  pause(): void {
    if (state.status === "playing" || state.status === "inviting")
      set({ status: "paused", playId: state.playId + 1 });
  },
  /** Pause because the visitor wants to ask the companion. */
  askCompanion(): void {
    if (!state.active) return;
    set({ status: "paused", playId: state.playId + 1, askedCompanion: true });
  },
  /** Resume the same scene, replaying only its narration from the start. */
  resume(): void {
    if (state.status === "paused") play(state.stepIndex);
  },
  next(): void {
    if (!state.active) return;
    if (state.stepIndex >= lastIndex) {
      end("finish");
      return;
    }
    play(state.stepIndex + 1);
  },
  back(): void {
    if (!state.active) return;
    play(Math.max(0, state.stepIndex - 1));
  },
  goTo(index: number): void {
    if (state.active) play(index);
    else discovery.start(index);
  },
  /** Replay the current scene from its start. */
  replayScene(): void {
    if (state.active) play(state.stepIndex);
  },
  exit(reason: TourExitReason = "exit"): void {
    if (!state.active && state.status === "idle") {
      set({ lastExit: reason });
      return;
    }
    end(reason);
  },
  /** The player reports that the scene's visuals are ready. */
  reportVisualReady(tag: ScenePlayTag): void {
    if (!isCurrentPlay(tag) || state.status !== "playing") return;
    if (state.phase === "preparing") set({ phase: "narrating" });
  },
  /** The narration engine reports that the scene's narration finished. */
  reportNarrationDone(tag: ScenePlayTag): void {
    if (!isCurrentPlay(tag) || state.status !== "playing") return;
    if (state.phase !== "narrating") return;
    if (state.stepIndex >= lastIndex) {
      set({ phase: "settled", status: "inviting" });
      return;
    }
    play(state.stepIndex + 1);
  },
  setNarrationMuted(muted: boolean): void {
    if (state.narrationMuted !== muted) set({ narrationMuted: muted });
  },
  setCaptionsVisible(on: boolean): void {
    if (state.captionsVisible !== on) set({ captionsVisible: on });
  },
  /** Kept for host compatibility; scenes no longer use motion-based timers. */
  setReducedMotion(_on: boolean): void {},
};
