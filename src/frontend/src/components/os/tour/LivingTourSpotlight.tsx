import { useEffect, useState } from "react";

import {
  type TourStep,
  type TourSurface,
  resolveTourTarget,
} from "@/components/os/tour/tourSteps";

/** How often, and how many times, a scene looks for a target that mounts late. */
const RETRY_MS = 250;
const MAX_TRIES = 12;

/**
 * The element a scene highlights: its individual control or content section
 * at `index`, falling back to the opened app window, or null. An app window
 * mounts a moment later, so the lookup retries briefly; a missing target
 * never blocks the scene.
 */
export function useTourTarget(
  step: TourStep | undefined,
  surface: TourSurface = "living",
  index = 0,
  playKey: number | string = 0,
): HTMLElement | null {
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    void playKey;
    if (!step) {
      setTarget(null);
      return;
    }
    let tries = 0;
    let timer: number | undefined;
    const find = () => {
      const element = resolveTourTarget(step, surface, index);
      setTarget(element);
      if (!element && tries < MAX_TRIES) {
        tries += 1;
        timer = window.setTimeout(find, RETRY_MS);
      }
    };
    find();
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [step, surface, index, playKey]);

  return target;
}

/**
 * Highlights the real control by marking it with `data-sov-spotlight`, which
 * draws an outline without resizing or covering it.
 */
export default function LivingTourSpotlight({
  target,
}: {
  target: HTMLElement | null;
}) {
  useEffect(() => {
    if (!target) return;
    target.setAttribute("data-sov-spotlight", "true");
    return () => target.removeAttribute("data-sov-spotlight");
  }, [target]);

  return null;
}
