import { useEffect, useRef } from "react";

/**
 * SOVEREIGN OS — the one shared Discovery idle controller.
 *
 * Every host (the desktop Exhibition replay and the full-screen Exhibition
 * reset) uses this single inactivity duration. Any pointer, key, touch or
 * wheel activity re-arms it; when it elapses `onIdle` fires once per idle
 * period. Disabled hosts arm nothing.
 */

/** The single inactivity duration for every Discovery host, in ms. */
export const DISCOVERY_IDLE_MS = 60_000;

const ACTIVITY_EVENTS: (keyof WindowEventMap)[] = [
  "pointerdown",
  "pointermove",
  "keydown",
  "touchstart",
  "wheel",
];

export function useDiscoveryIdle({
  enabled,
  onIdle,
  onActivity,
  idleMs = DISCOVERY_IDLE_MS,
}: {
  enabled: boolean;
  onIdle: () => void;
  /** Runs on every activity event (for example to show operator controls). */
  onActivity?: () => void;
  idleMs?: number;
}): void {
  const onIdleRef = useRef(onIdle);
  onIdleRef.current = onIdle;
  const onActivityRef = useRef(onActivity);
  onActivityRef.current = onActivity;

  useEffect(() => {
    if (!enabled) return;
    let timer: number | null = null;
    const arm = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        onIdleRef.current();
      }, idleMs);
      onActivityRef.current?.();
    };
    arm();
    for (const event of ACTIVITY_EVENTS)
      window.addEventListener(event, arm, { passive: true });
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      for (const event of ACTIVITY_EVENTS)
        window.removeEventListener(event, arm);
    };
  }, [enabled, idleMs]);
}
