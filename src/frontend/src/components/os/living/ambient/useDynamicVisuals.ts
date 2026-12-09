import { useCallback, useEffect, useState } from "react";

/**
 * The per-device "Dynamic visuals" preference. When off, the Living canvas
 * keeps the person's own scene and shows no cinematic phrases
 * (`data-visuals="off"`). The choice is kept in localStorage so it survives a
 * reload, and every open surface stays in sync through a window event.
 * A system preference for reduced motion always switches dynamic visuals off.
 */

const STORAGE_KEY = "sov.living.dynamicVisuals";
const CHANGE_EVENT = "sov:dynamic-visuals";

function readStored(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

function readReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useDynamicVisuals() {
  const [preferred, setPreferred] = useState<boolean>(() =>
    typeof window === "undefined" ? true : readStored(),
  );
  const [reducedMotion, setReducedMotion] = useState(readReducedMotion);

  useEffect(() => {
    const sync = () => setPreferred(readStored());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onMotion = () => setReducedMotion(query?.matches ?? false);
    query?.addEventListener?.("change", onMotion);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
      query?.removeEventListener?.("change", onMotion);
    };
  }, []);

  const setEnabled = useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
    } catch {
      // Storage unavailable: the choice still applies for this visit.
    }
    setPreferred(next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return {
    /** The person's saved choice on this device. */
    preferred,
    /** Whether the system asks for reduced motion. */
    reducedMotion,
    /** Whether scene changes and cinematic phrases may run. */
    enabled: preferred && !reducedMotion,
    setEnabled,
  };
}
