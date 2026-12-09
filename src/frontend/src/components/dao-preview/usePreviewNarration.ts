import { useCallback, useEffect, useState } from "react";

import type { TourStatus } from "@/components/os/tour/discoveryStore";
import {
  speakDiscoveryLine,
  usePresentationRegistration,
} from "@/components/os/tour/useTourNarration";

import { SEQUENCE_STEPS } from "./previewModules";

/**
 * DAO Preview pacing on the one Guided Discovery narration engine.
 *
 * Each step plays once its visual has painted (the next animation frame),
 * then hands its authored line to `speakDiscoveryLine`: the live voice speaks
 * it when connected and unmuted, otherwise the engine waits a caption reading
 * time. The step advances only when that line reports done. Pause, a step
 * change, a suspension (the reveal) or unmount cancel the line, so late
 * callbacks never move the sequence. Nothing here writes any record.
 */
export function usePreviewNarration(suspended: boolean) {
  const [step, setStep] = useState(0);
  const [status, setStatus] = useState<TourStatus>("playing");
  // Bumps on every play of a step so resume and restart replay its line.
  const [playId, setPlayId] = useState(0);
  const [askedCompanion, setAskedCompanion] = useState(false);
  const last = SEQUENCE_STEPS.length - 1;

  useEffect(() => {
    void playId;
    if (suspended || status !== "playing") return;
    const line = SEQUENCE_STEPS[step]?.narration;
    if (!line) return;
    let cancelLine: (() => void) | null = null;
    let live = true;
    const frame = window.requestAnimationFrame(() => {
      cancelLine = speakDiscoveryLine(
        line,
        () => {
          if (!live) return;
          if (step >= last) setStatus("inviting");
          else {
            setStep(step + 1);
            setPlayId((id) => id + 1);
          }
        },
        { waitForVoice: true },
      );
    });
    return () => {
      live = false;
      window.cancelAnimationFrame(frame);
      cancelLine?.();
    };
  }, [step, status, playId, suspended, last]);

  const goTo = useCallback(
    (index: number) => {
      setStep(Math.min(Math.max(0, index), last));
      setStatus("playing");
      setAskedCompanion(false);
      setPlayId((id) => id + 1);
    },
    [last],
  );
  const pause = useCallback(() => {
    setStatus((s) => (s === "playing" || s === "inviting" ? "paused" : s));
  }, []);
  const resume = useCallback(() => {
    setStatus("playing");
    setAskedCompanion(false);
    setPlayId((id) => id + 1);
  }, []);
  /** Ask Kin: pause here, keeping the step, for a typed or spoken question. */
  const askCompanion = useCallback(() => {
    setStatus("paused");
    setAskedCompanion(true);
  }, []);
  /** Settle at the current step without narrating (the reveal is open). */
  const settle = useCallback(() => setStatus("inviting"), []);

  // While it runs, DAO Preview is a presentation: the shared voice stays
  // output-only and the mic tap pauses it through askCompanion.
  usePresentationRegistration(
    "dao-preview",
    !suspended,
    askedCompanion,
    askCompanion,
  );

  return {
    step,
    status,
    askedCompanion,
    goTo,
    pause,
    resume,
    askCompanion,
    settle,
  };
}
