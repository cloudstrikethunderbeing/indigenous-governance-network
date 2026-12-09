import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";

import {
  type ScenePlayTag,
  discovery,
  getDiscoveryState,
  isCurrentPlay,
  subscribeDiscovery,
  useDiscoveryState,
} from "@/components/os/tour/discoveryStore";
import { captionReadingMs, tourSteps } from "@/components/os/tour/tourSteps";
import type { VoiceController } from "@/hooks/useVoice";

/**
 * SOVEREIGN OS — the one Guided Discovery narration engine.
 *
 * Narration is authored text. When the live Kin voice is connected and not
 * muted, the engine hands the exact line to Kin with an instruction to speak
 * it verbatim and do nothing else, then waits for the voice to go from
 * speaking back to ready for that run before reporting `narration done`.
 * Without a voice (or muted), it waits a caption reading time instead. Every
 * job is tagged with the scene play; a scene change, pause, Quiet Work, exit
 * or reset cancels it: speech is interrupted, nothing is queued behind a busy
 * voice (the line is held until the voice is idle), and late callbacks drop.
 */

const NARRATION_KEY = "sovereign.os.tour.narration";
/** How long after a cancel a starting reply is still the stale narration. */
const STALE_REPLY_MS = 2_500;

function readPreference(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.sessionStorage.getItem(NARRATION_KEY) !== "0";
  } catch {
    return true;
  }
}

function writePreference(on: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(NARRATION_KEY, on ? "1" : "0");
  } catch {
    // A storage failure never blocks Discovery.
  }
}

export type NarrationVoice = Pick<
  VoiceController,
  | "ready"
  | "speaking"
  | "responding"
  | "userSpeaking"
  | "injectContext"
  | "interrupt"
> &
  Partial<Pick<VoiceController, "pending">>;

/** How long a line may wait for a starting voice before showing as text. */
const VOICE_READY_WAIT_MS = 10_000;

interface NarrationRegistry {
  ready: boolean;
  quietWork: boolean;
  preferred: boolean;
}

interface NarrationJob {
  key: string;
  text: string;
  tag: ScenePlayTag | null;
  onDone: () => void;
  injected: boolean;
  started: boolean;
  /** Held until the voice is idle, then injected. */
  holding: boolean;
  /** Wait for a starting voice to report ready before speaking. */
  waitForVoice: boolean;
  /** Held only because the voice is still starting. */
  awaitingReady: boolean;
}

let liveVoice: NarrationVoice | null = null;
let registry: NarrationRegistry = {
  ready: false,
  quietWork: false,
  preferred: readPreference(),
};
const listeners = new Set<() => void>();
let current: NarrationJob | null = null;
let handledSceneKey = "";
let timer: ReturnType<typeof setTimeout> | null = null;
let cancelledAt: number | null = null;
let jobSeq = 0;
/** How many hosts currently register a voice. */
let registrations = 0;

function canSpeak(): boolean {
  return Boolean(
    liveVoice?.ready &&
      registry.ready &&
      registry.preferred &&
      !registry.quietWork,
  );
}

function voiceBusy(): boolean {
  return Boolean(liveVoice && (liveVoice.responding || liveVoice.speaking));
}

/** A voice session is starting and narration speech is wanted. */
function voiceStarting(): boolean {
  return Boolean(
    liveVoice?.pending &&
      !liveVoice.ready &&
      registry.preferred &&
      !registry.quietWork,
  );
}

function clearTimer(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

/** The instruction that makes Kin speak the authored line verbatim. */
function verbatimPrompt(text: string): string {
  return `Discovery narration. Speak the following line aloud exactly as written, word for word, in the first person as Kin. Do not add, change or summarize anything, do not greet, do not ask a question of your own, and do not call any tool or change anything on screen. Say only: "${text}"`;
}

function finish(job: NarrationJob): void {
  if (job !== current) return;
  clearTimer();
  current = null;
  job.onDone();
}

function armReading(job: NarrationJob): void {
  job.holding = false;
  job.awaitingReady = false;
  clearTimer();
  timer = setTimeout(() => finish(job), captionReadingMs(job.text));
}

function inject(job: NarrationJob): void {
  const voice = liveVoice;
  if (!voice) {
    armReading(job);
    return;
  }
  job.injected = true;
  job.started = false;
  job.holding = false;
  job.awaitingReady = false;
  voice.injectContext(verbatimPrompt(job.text), {
    respond: true,
    label: "Discovery",
  });
  // A safety net so a voice that never reports back cannot stall a scene.
  clearTimer();
  timer = setTimeout(
    () => finish(job),
    captionReadingMs(job.text) * 2 + 15_000,
  );
}

function begin(job: NarrationJob): void {
  if (!canSpeak()) {
    // A starting voice: hold the line until it reports ready, or show it as
    // on-screen text once the wait passes or the start fails.
    if (job.waitForVoice && voiceStarting()) {
      job.holding = true;
      job.awaitingReady = true;
      clearTimer();
      timer = setTimeout(() => {
        timer = null;
        if (job === current && !job.injected) armReading(job);
      }, VOICE_READY_WAIT_MS);
      return;
    }
    armReading(job);
    return;
  }
  const recentCancel =
    cancelledAt !== null && Date.now() - cancelledAt < STALE_REPLY_MS;
  // Never queue behind a busy voice or a just-cancelled reply: hold the line
  // until the voice is idle (onVoiceState injects it), with a safety net.
  if (voiceBusy() || recentCancel) {
    job.holding = true;
    clearTimer();
    const fallback = () => {
      timer = setTimeout(
        () => finish(job),
        captionReadingMs(job.text) + 12_000,
      );
    };
    if (!recentCancel) {
      fallback();
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      if (job !== current) return;
      if (voiceBusy()) {
        fallback();
        return;
      }
      cancelledAt = null;
      begin(job);
    }, STALE_REPLY_MS);
    return;
  }
  inject(job);
}

/** Cancel the current narration: interrupt its speech and drop callbacks. */
export function cancelDiscoveryNarration(): void {
  const job = current;
  clearTimer();
  current = null;
  if (job?.injected) {
    cancelledAt = Date.now();
    if (voiceBusy()) liveVoice?.interrupt();
  }
}

/**
 * Drop the current narration without interrupting the voice or marking the
 * next reply stale: the visitor started speaking, so the realtime session's
 * own barge-in already stopped the line and Kin's answer must not be cut.
 */
export function releaseDiscoveryNarration(): void {
  clearTimer();
  current = null;
}

function startJob(
  job: Omit<
    NarrationJob,
    "injected" | "started" | "holding" | "waitForVoice" | "awaitingReady"
  > & { waitForVoice?: boolean },
): void {
  cancelDiscoveryNarration();
  const next: NarrationJob = {
    ...job,
    injected: false,
    started: false,
    holding: false,
    waitForVoice: job.waitForVoice === true,
    awaitingReady: false,
  };
  current = next;
  begin(next);
}

/** React to a voice state transition (speaking, responding, ready). */
function onVoiceState(): void {
  const voice = liveVoice;
  if (!voice) return;
  const busy = voiceBusy();
  if (voice.userSpeaking) cancelledAt = null;
  const job = current;
  if (cancelledAt !== null && !job?.injected) {
    // A cancelled narration reply that starts late is interrupted.
    if (busy && Date.now() - cancelledAt < STALE_REPLY_MS) voice.interrupt();
    else if (!busy) cancelledAt = null;
  }
  if (!job) return;
  if (!job.injected) {
    // The voice stopped starting without becoming ready: show as text.
    if (job.awaitingReady && !canSpeak() && !voiceStarting()) {
      armReading(job);
      return;
    }
    if (job.holding && !busy && canSpeak() && cancelledAt === null) inject(job);
    return;
  }
  if (busy) job.started = true;
  else if (job.started) finish(job);
}

/** Muting mid-line stops speech; the scene continues on reading time. */
function onMuteChange(): void {
  const job = current;
  if (!job || canSpeak()) return;
  if (job.injected) {
    job.injected = false;
    cancelledAt = Date.now();
    if (voiceBusy()) liveVoice?.interrupt();
  }
  armReading(job);
}

// Drive scene narration from the shared store.
subscribeDiscovery(() => {
  const s = getDiscoveryState();
  if (current?.tag && !isCurrentPlay(current.tag)) cancelDiscoveryNarration();
  // Only scene narration belongs to Discovery; a standalone line (Exhibition
  // welcome, a Future Concept) is never cancelled by a Discovery update.
  if (!s.active && current?.tag) cancelDiscoveryNarration();
  if (!s.active || s.status !== "playing" || s.phase !== "narrating") return;
  const key = `scene:${s.runId}:${s.stepIndex}:${s.playId}`;
  if (key === handledSceneKey) return;
  handledSceneKey = key;
  const step = tourSteps[s.stepIndex];
  if (!step) return;
  const tag: ScenePlayTag = {
    runId: s.runId,
    sceneIndex: s.stepIndex,
    playId: s.playId,
  };
  startJob({
    key,
    text: step.narration,
    tag,
    onDone: () => discovery.reportNarrationDone(tag),
  });
});

/**
 * Whether a voice reply now arriving belongs to a Discovery narration run.
 * Such replies are display-only: the controller ignores their directives.
 */
export function isDiscoveryNarrationResponse(): boolean {
  if (current?.injected) return true;
  return cancelledAt !== null && Date.now() - cancelledAt < STALE_REPLY_MS * 2;
}

/**
 * Speak one authored line outside the scene sequence (Exhibition welcome,
 * a Future Concept). Returns a cancel function. `onDone` runs once the line
 * finishes (or its reading time passes without a voice). With
 * `waitForVoice`, a voice that is still starting is awaited until it reports
 * ready; if it fails or takes too long the line continues as on-screen text.
 */
export function speakDiscoveryLine(
  text: string,
  onDone?: () => void,
  options?: { waitForVoice?: boolean },
): () => void {
  jobSeq += 1;
  const key = `line:${jobSeq}`;
  startJob({
    key,
    text,
    tag: null,
    onDone: () => onDone?.(),
    waitForVoice: options?.waitForVoice,
  });
  return () => {
    if (current?.key === key) cancelDiscoveryNarration();
  };
}

/** Kept for older callers: speak a line, returning whether a voice is used. */
export function narrateThroughVoice(text: string): boolean {
  const message = text.trim();
  if (!message) return false;
  speakDiscoveryLine(message);
  return canSpeak();
}

/** An explicit narration-complete signal from a host's voice controller. */
export function notifyNarrationDone(): void {
  if (current?.injected) finish(current);
}

function update(patch: Partial<NarrationRegistry>): void {
  const next = { ...registry, ...patch };
  if (
    next.ready === registry.ready &&
    next.quietWork === registry.quietWork &&
    next.preferred === registry.preferred
  )
    return;
  const couldSpeak = canSpeak();
  registry = next;
  discovery.setNarrationMuted(registry.quietWork || !registry.preferred);
  onMuteChange();
  // The voice connected mid-line: hand the current authored line to it so
  // the tour narrates from now on, whoever started it.
  const job = current;
  if (!couldSpeak && canSpeak() && job && !job.injected && !job.holding)
    begin(job);
  onVoiceState();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getRegistry(): NarrationRegistry {
  return registry;
}

/**
 * Every host that registers a voice. The shared conversation provider
 * registers the one live voice for the signed-in person, so a desktop tour
 * narrates whenever that voice is connected, however the tour was started.
 * The first registration with a ready voice speaks; Quiet Work from any host
 * silences speech.
 */
interface NarrationHost {
  voice: NarrationVoice | null;
  quietWork: boolean;
}
const hosts = new Map<number, NarrationHost>();
let hostSeq = 0;

/** Pick the live voice and the combined ready / Quiet Work state. */
function syncHosts(): void {
  let chosen: NarrationVoice | null = null;
  let fallback: NarrationVoice | null = null;
  let quietWork = false;
  for (const host of hosts.values()) {
    if (host.quietWork) quietWork = true;
    if (!host.voice) continue;
    if (!chosen && host.voice.ready) chosen = host.voice;
    if (!fallback) fallback = host.voice;
  }
  liveVoice = chosen ?? fallback;
  update({ ready: Boolean(chosen), quietWork });
}

/**
 * Register the host's live voice controller and Quiet Work state. Quiet Work
 * silences narration speech only; the scene position and conversation stay.
 */
export function useRegisterNarrationVoice(
  voice: NarrationVoice | null,
  quietWork: boolean,
): void {
  const idRef = useRef<number | null>(null);
  if (idRef.current === null) {
    hostSeq += 1;
    idRef.current = hostSeq;
  }
  const id = idRef.current;
  // Keep the latest controller object (its flags change every render).
  const existing = hosts.get(id);
  if (existing) {
    if (liveVoice === existing.voice) liveVoice = voice;
    existing.voice = voice;
  }
  const ready = Boolean(voice?.ready);
  const speaking = Boolean(voice?.speaking);
  const responding = Boolean(voice?.responding);
  const userSpeaking = Boolean(voice?.userSpeaking);
  const pending = Boolean(voice?.pending);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the controller object changes every render; ready and Quiet Work drive registration.
  useEffect(() => {
    hosts.set(id, { voice, quietWork });
    syncHosts();
  }, [id, ready, quietWork]);
  useEffect(() => {
    void speaking;
    void responding;
    void userSpeaking;
    void pending;
    const host = hosts.get(id);
    if (!host || host.voice === liveVoice) onVoiceState();
  }, [id, speaking, responding, userSpeaking, pending]);
  useEffect(() => {
    registrations += 1;
    return () => {
      registrations -= 1;
      hosts.delete(id);
      if (registrations > 0) {
        syncHosts();
        return;
      }
      cancelDiscoveryNarration();
      liveVoice = null;
      update({ ready: false, quietWork: false });
    };
  }, [id]);
}

/* ------------------------------------------------------------------ */
/* Presentation mode: Guided Discovery, Exhibition and DAO Preview      */
/* ------------------------------------------------------------------ */

/**
 * Whether a scripted presentation is running (output-only voice) and whether
 * it is paused for the visitor to ask Kin. Guided Discovery comes from the
 * shared store; Exhibition and DAO Preview register themselves here.
 */
export interface PresentationMode {
  active: boolean;
  asking: boolean;
}

interface PresentationEntry {
  asking: boolean;
  ask: () => void;
}

const presentations = new Map<string, PresentationEntry>();
const presentationListeners = new Set<() => void>();
let presentationMode: PresentationMode = { active: false, asking: false };

function syncPresentation(): void {
  const d = getDiscoveryState();
  let active = d.active;
  let asking = d.active && d.askedCompanion;
  for (const entry of presentations.values()) {
    active = true;
    if (entry.asking) asking = true;
  }
  if (active === presentationMode.active && asking === presentationMode.asking)
    return;
  presentationMode = { active, asking };
  for (const listener of presentationListeners) listener();
}

subscribeDiscovery(syncPresentation);

export function getPresentationMode(): PresentationMode {
  return presentationMode;
}

export function subscribePresentationMode(listener: () => void): () => void {
  presentationListeners.add(listener);
  return () => {
    presentationListeners.delete(listener);
  };
}

export function usePresentationMode(): PresentationMode {
  return useSyncExternalStore(
    subscribePresentationMode,
    getPresentationMode,
    getPresentationMode,
  );
}

/**
 * Pause every running presentation for a question to Kin (the same
 * askCompanion behaviour everywhere). Returns whether one was running.
 */
export function askDuringPresentation(): boolean {
  if (!presentationMode.active) return false;
  const d = getDiscoveryState();
  if (d.active && !d.askedCompanion) discovery.askCompanion();
  for (const entry of presentations.values()) {
    if (!entry.asking) entry.ask();
  }
  return true;
}

/**
 * Register a non-Discovery presentation (Exhibition, DAO Preview) while it
 * runs, with its Ask Kin state and its own ask handler.
 */
export function usePresentationRegistration(
  id: string,
  active: boolean,
  asking: boolean,
  onAsk: () => void,
): void {
  const askRef = useRef(onAsk);
  askRef.current = onAsk;
  const askingRef = useRef(asking);
  askingRef.current = asking;
  useEffect(() => {
    if (!active) return;
    presentations.set(id, {
      asking: askingRef.current,
      ask: () => askRef.current(),
    });
    syncPresentation();
    return () => {
      presentations.delete(id);
      syncPresentation();
    };
  }, [id, active]);
  useEffect(() => {
    const entry = presentations.get(id);
    if (!entry || entry.asking === asking) return;
    entry.asking = asking;
    syncPresentation();
  }, [id, asking]);
}

export interface TourNarration {
  /** Whether the visitor wants narration speech. */
  enabled: boolean;
  /** Whether a live voice is connected. */
  supported: boolean;
  /** Whether narration speech is silenced (visitor or Quiet Work). */
  muted: boolean;
  /** Whether Quiet Work is what silences it. */
  quietWork: boolean;
  toggle: () => void;
  setEnabled: (on: boolean) => void;
  speak: (text: string) => void;
  stop: () => void;
}

export function useTourNarration(): TourNarration {
  const reg = useSyncExternalStore(subscribe, getRegistry, getRegistry);
  const { narrationMuted } = useDiscoveryState();

  const setEnabled = useCallback((on: boolean) => {
    writePreference(on);
    update({ preferred: on });
  }, []);
  const toggle = useCallback(
    () => setEnabled(!registry.preferred),
    [setEnabled],
  );
  const speak = useCallback((text: string) => {
    speakDiscoveryLine(text);
  }, []);
  const stop = useCallback(() => cancelDiscoveryNarration(), []);

  return useMemo(
    () => ({
      enabled: reg.preferred,
      supported: reg.ready,
      muted: narrationMuted,
      quietWork: reg.quietWork,
      toggle,
      setEnabled,
      speak,
      stop,
    }),
    [
      reg.preferred,
      reg.ready,
      reg.quietWork,
      narrationMuted,
      toggle,
      setEnabled,
      speak,
      stop,
    ],
  );
}
