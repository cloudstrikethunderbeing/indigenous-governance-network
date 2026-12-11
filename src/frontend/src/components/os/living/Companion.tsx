import { Flame, Leaf, Loader2, Sparkles, Wind } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";

/**
 * The elemental companion — the interface itself, not a chatbot window.
 *
 * One original presence inspired by Earth, Water, Fire and Air. Earth is the
 * grounded centerpiece; the other elements express its conversational state:
 * listening is Water, thinking is Air, speaking is Fire, working is Earth in
 * motion, exploring is Earth. It consumes only the --living-element-* tokens
 * and the .living-companion[data-state] classes, so every surface expresses it
 * the same way. Motion is subtle and fully disabled under reduced motion and
 * low-bandwidth, where it becomes a calm static presence.
 *
 * The circle is a real control: tapping it asks the page to start listening.
 * When no handler is supplied it stays a calm, non-interactive presence.
 *
 * The listening state is made unmistakable — not only by motion, which reduced
 * motion and low-bandwidth switch off — but by a visible Water ring, a
 * "Listening" caption and a live region, so a tap by pointer, by keyboard or by
 * element id always shows that the companion is listening.
 */

/**
 * The companion's conversational state. The backend enum has no `working`
 * member, so work-in-progress is expressed as `thinking`; this local union adds
 * a distinct `working` presentation for a running capability so the surface can
 * show it apart from a model reply that is still being composed.
 */
export type CompanionVisualState =
  | "idle"
  | "resting"
  | "exploring"
  | "listening"
  | "thinking"
  | "speaking"
  | "reacting"
  | "working";

/**
 * The orb's activity state from the one shared conversation controller. It is
 * derived only from real voice, connection, microphone, tool and render
 * events — never from timers or simulated progress.
 *
 * - initializing: dormant, before the personal session is set up
 * - connecting: a voice session is being opened
 * - ready: session, audio transport and microphone are all live
 * - listening: the person is speaking (or holding to talk)
 * - thinking: Kin is composing a reply
 * - searching: a web research call is running
 * - reading: a call that opens one specific website is running
 * - preparing: a result arrived and is being rendered or composed
 * - speaking: Kin's remote audio is playing
 * - working: another capability is running
 * - reconnecting: the one automatic reconnect is in progress
 * - offline: the network or voice is unavailable
 * - quiet: Quiet Work (intelligence active, microphone off)
 * - resting: nothing is happening
 */
export type OrbState =
  | "initializing"
  | "quiet"
  | "connecting"
  | "ready"
  | "listening"
  | "thinking"
  | "searching"
  | "reading"
  | "preparing"
  | "speaking"
  | "working"
  | "reconnecting"
  | "offline"
  | "resting";

/** The companion presentation for an orb state. */
export function companionStateFor(orb: OrbState): CompanionVisualState {
  switch (orb) {
    case "listening":
    case "thinking":
    case "speaking":
    case "working":
      return orb;
    case "searching":
    case "reading":
    case "preparing":
      return "working";
    case "ready":
    case "initializing":
    case "connecting":
    case "reconnecting":
    case "offline":
    case "quiet":
    case "resting":
      return "resting";
  }
}

/** The short caption for each orb state, or null when none is shown. */
export function orbCaptionFor(
  orb: OrbState,
  restReason?: "quiet" | "auto" | null,
): string | null {
  switch (orb) {
    case "initializing":
      return "Waking up…";
    case "connecting":
      return "Connecting…";
    // "ready" is the live microphone: Kin is genuinely listening.
    case "ready":
    case "listening":
      return "Listening";
    case "thinking":
      return "Working";
    case "searching":
      return "Searching the web…";
    case "reading":
      return "Reading the website…";
    case "preparing":
      return "Preparing results…";
    case "speaking":
      return "Speaking";
    case "working":
      return "Working";
    case "reconnecting":
      return "Reconnecting…";
    case "offline":
      return "Unavailable";
    case "quiet":
      return "Quiet Work — Tap to resume";
    case "resting":
      return restReason === "quiet"
        ? "Quiet Work — Tap to resume"
        : restReason === "auto"
          ? "Resting — Tap to resume"
          : null;
  }
}

/** The .sov-kin form for each avatar style (shared by every orb). */
export const KIN_AVATAR_FORMS: Record<string, string> = {
  earth: "pebble",
  water: "droplet",
  fire: "ember",
  air: "breeze",
};

/**
 * The .sov-kin data-state for an orb state: the avatar CSS knows resting,
 * listening, thinking, speaking and quiet; finer activity rides data-activity.
 */
export function kinAvatarStateFor(orb: OrbState): string {
  switch (orb) {
    case "listening":
    case "speaking":
    case "quiet":
      return orb;
    case "thinking":
    case "working":
    case "searching":
    case "reading":
    case "preparing":
      return "thinking";
    default:
      return "resting";
  }
}

/** The caption for an orb state the companion has no own state for. */
export function companionCaptionFor(
  orb: OrbState,
  restReason?: "quiet" | "auto" | null,
): string | null {
  switch (orb) {
    case "connecting":
    case "quiet":
    case "initializing":
    case "ready":
    case "searching":
    case "reading":
    case "preparing":
    case "reconnecting":
    case "offline":
      return orbCaptionFor(orb);
    case "resting":
      return orbCaptionFor(orb, restReason);
    default:
      return null;
  }
}

/** Live audio levels (0–1) read on demand by the activity layer. */
export interface OrbLevels {
  mic: () => number;
  remote: () => number;
}

interface HaloStyle {
  /** Halo opacity; 0 hides it. */
  opacity: number;
  /** One rotation, in seconds; 0 keeps it still. */
  spin: number;
  reverse?: boolean;
  /** Amber reconnect pulse instead of the cosmic gradient. */
  amber?: boolean;
  /** The orb itself is dimmed (dormant or unavailable). */
  dim?: "dormant" | "unavailable";
  /** Which live level scales the halo. */
  level?: "mic" | "remote";
}

const HALO: Record<OrbState, HaloStyle> = {
  initializing: { opacity: 0, spin: 0, dim: "dormant" },
  connecting: { opacity: 0.25, spin: 18 },
  ready: { opacity: 0.7, spin: 16 },
  listening: { opacity: 0.6, spin: 12, level: "mic" },
  thinking: { opacity: 0.6, spin: 5 },
  searching: { opacity: 0.68, spin: 3.5 },
  reading: { opacity: 0.68, spin: 3.5, reverse: true },
  preparing: { opacity: 0.78, spin: 2.4 },
  speaking: { opacity: 0.6, spin: 9, level: "remote" },
  working: { opacity: 0.5, spin: 8 },
  reconnecting: { opacity: 0.75, spin: 0, amber: true },
  offline: { opacity: 0, spin: 0, dim: "unavailable" },
  quiet: { opacity: 0, spin: 0 },
  resting: { opacity: 0, spin: 0 },
};

const COSMIC_GRADIENT =
  "conic-gradient(from 0deg, oklch(var(--living-element-water) / 0.75), oklch(var(--living-element-air) / 0.7), oklch(var(--living-element-fire) / 0.6), oklch(var(--living-element-earth) / 0.7), oklch(var(--living-element-water) / 0.75))";

/**
 * The orb's activity layer around the existing orb: a multicolour cosmic glow
 * whose motion follows the real activity, an amber pulse while reconnecting,
 * a dim presence while dormant or unavailable, and a subtle green dot only
 * while the voice session is genuinely ready. Listening scales with the live
 * microphone level and speaking with Kin's remote audio; under reduced motion
 * the glow stays still.
 */
export function OrbActivityLayer({
  activity,
  sessionReady,
  levels,
  reducedMotion = false,
  children,
}: {
  activity: OrbState;
  /** The microphone is live and Kin can hear (the green dot, labelled "Listening"). */
  sessionReady: boolean;
  levels?: OrbLevels | null;
  reducedMotion?: boolean;
  children: ReactNode;
}) {
  const halo = HALO[activity];
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const level = halo.level;

  // While listening or speaking, the halo follows the real audio level.
  useEffect(() => {
    const node = haloRef.current;
    if (!node) return;
    node.style.transform = "";
    if (!level || !levels || reducedMotion) return;
    let frame = 0;
    const read = level === "mic" ? levels.mic : levels.remote;
    const tick = () => {
      const value = read();
      node.style.transform = `scale(${(1 + value * 0.35).toFixed(3)})`;
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
      node.style.transform = "";
    };
  }, [level, levels, reducedMotion]);

  const spin = halo.spin > 0 && !reducedMotion;
  const haloStyle: CSSProperties = {
    position: "absolute",
    inset: "-14px",
    borderRadius: "9999px",
    pointerEvents: "none",
    opacity: halo.opacity,
    filter: "blur(14px)",
    transition: "opacity 0.5s ease, transform 0.12s linear",
  };
  const fillStyle: CSSProperties = {
    background: halo.amber
      ? "radial-gradient(circle, oklch(var(--warning) / 0.75) 0%, oklch(var(--warning) / 0.25) 55%, transparent 72%)"
      : COSMIC_GRADIENT,
    ...(spin
      ? {
          animationDuration: `${halo.spin}s`,
          animationDirection: halo.reverse ? "reverse" : "normal",
        }
      : {}),
  };
  const orbStyle: CSSProperties =
    halo.dim === "dormant"
      ? { opacity: 0.55, filter: "saturate(0.45)", transition: "all 0.5s ease" }
      : halo.dim === "unavailable"
        ? { opacity: 0.4, filter: "grayscale(1)", transition: "all 0.5s ease" }
        : { transition: "all 0.5s ease" };

  return (
    <div
      className="relative grid place-items-center"
      data-activity={activity}
      data-ocid="living.orb.activity"
    >
      <span aria-hidden="true" style={haloStyle} ref={haloRef}>
        <span
          className={
            spin
              ? "block size-full rounded-full motion-safe:animate-spin"
              : halo.amber && !reducedMotion
                ? "block size-full rounded-full motion-safe:animate-pulse"
                : "block size-full rounded-full"
          }
          style={fillStyle}
        />
      </span>
      <div className="relative" style={orbStyle}>
        {children}
      </div>
      {sessionReady ? (
        <span
          data-ocid="living.voice.ready_dot"
          className="absolute right-1 top-1 size-2.5 rounded-full bg-[oklch(var(--living-live))] ring-2 ring-[oklch(var(--living-surface))]"
        >
          <span className="sr-only">Listening</span>
        </span>
      ) : null}
    </div>
  );
}

/** The element glyph that tints the core for each state. */
const STATE_GLYPH: Record<CompanionVisualState, typeof Leaf> = {
  idle: Leaf,
  resting: Leaf,
  exploring: Leaf,
  listening: Wind,
  thinking: Wind,
  speaking: Flame,
  reacting: Sparkles,
  working: Leaf,
};

/** A short, non-gimmicky label for the state, for assistive tech. */
const STATE_LABEL: Record<CompanionVisualState, string> = {
  idle: "The companion is here, breathing calmly",
  resting: "The companion is resting",
  exploring: "The companion is exploring",
  listening: "The companion is listening",
  thinking: "The companion is thinking",
  speaking: "The companion is speaking",
  reacting: "The companion is reacting",
  working: "The companion is working",
};

/** The visible, plain-language caption shown beneath the companion. */
const STATE_CAPTION: Record<CompanionVisualState, string> = {
  idle: "Here with you",
  resting: "Resting",
  exploring: "Looking",
  listening: "Listening",
  thinking: "Working",
  speaking: "Speaking",
  reacting: "Here with you",
  working: "Working",
};

export default function Companion({
  state,
  size = "xl",
  reducedMotion = false,
  lowBandwidth = false,
  caption,
  onActivate,
  activateLabel = "Tap to speak",
}: {
  state: CompanionVisualState;
  size?: "sm" | "md" | "xl";
  reducedMotion?: boolean;
  lowBandwidth?: boolean;
  caption?: string | null;
  /** When supplied, the circle becomes a button that starts listening. */
  onActivate?: () => void;
  activateLabel?: string;
}) {
  const Glyph = STATE_GLYPH[state];
  const sizeClass =
    size === "sm"
      ? "living-companion-sm"
      : size === "md"
        ? "living-companion-md"
        : "living-companion-xl";
  const glyphSize = size === "sm" ? "size-4" : "size-7";
  const listening = state === "listening";

  const core = (
    <>
      <span className="living-companion-vein" aria-hidden="true" />
      <span
        className="living-companion-vein living-companion-vein-inner"
        aria-hidden="true"
      />
      <span className="living-companion-glyph" aria-hidden="true">
        {state === "thinking" || state === "working" ? (
          <Loader2 className={`${glyphSize} animate-spin`} />
        ) : (
          <Glyph className={glyphSize} />
        )}
      </span>
    </>
  );

  const shellClass = `living-companion ${sizeClass} ${
    lowBandwidth ? "living-low-bandwidth" : ""
  } ${listening ? "living-companion-listening" : ""}`;

  // The caption is always present, in every conversational state, so the
  // companion never loses its readable label while a conversation is active.
  // While listening it is always the word "Listening", never an overridable
  // interim transcript, so a tap always shows a visible listening state.
  const captionText = listening
    ? STATE_CAPTION.listening
    : (caption ?? STATE_CAPTION[state]);

  const captionLine = (
    <span
      data-ocid="living.companion_caption"
      className="living-companion-caption"
    >
      {captionText}
    </span>
  );

  if (onActivate) {
    return (
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          data-ocid="living.companion"
          data-state={state}
          data-listening={listening ? "true" : "false"}
          data-reduced-motion={reducedMotion ? "true" : "false"}
          aria-label={activateLabel}
          aria-pressed={listening}
          onClick={onActivate}
          className={`${shellClass} living-companion-button living-focus`}
        >
          {core}
          <span className="sr-only" aria-live="polite">
            {listening
              ? STATE_LABEL.listening
              : (caption ?? STATE_LABEL[state])}
          </span>
        </button>
        {captionLine}
        <span
          data-ocid="living.companion.activate_button"
          className="living-companion-activate"
        >
          {activateLabel}
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        data-ocid="living.companion"
        data-state={state}
        data-listening={listening ? "true" : "false"}
        data-reduced-motion={reducedMotion ? "true" : "false"}
        className={shellClass}
      >
        {core}
        <span className="sr-only" aria-live="polite">
          {listening ? STATE_LABEL.listening : (caption ?? STATE_LABEL[state])}
        </span>
      </div>
      {captionLine}
    </div>
  );
}
