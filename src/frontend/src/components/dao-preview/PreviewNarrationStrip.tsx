import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowUp, Mic, MicOff } from "lucide-react";
import { type FormEvent, useCallback, useState } from "react";

import { useDocumentFullscreen } from "@/components/os/tour/GuidedDiscoveryPlayer";
import LivingTourCaption from "@/components/os/tour/LivingTourCaption";
import type { TourStatus } from "@/components/os/tour/discoveryStore";
import {
  discovery,
  useDiscoveryState,
} from "@/components/os/tour/discoveryStore";
import { useTourNarration } from "@/components/os/tour/useTourNarration";
import { useSharedConversation } from "@/hooks/useSharedConversation";

import { SEQUENCE_STEPS } from "./previewModules";

type PreviewNarrationStripProps = {
  step: number;
  status: TourStatus;
  /** Paused for a question to Kin; the step and progress are kept. */
  askedCompanion: boolean;
  onGoTo: (index: number) => void;
  onPause: () => void;
  onResume: () => void;
  onAskCompanion: () => void;
  onComplete: () => void;
};

/**
 * The DAO Preview's caption and control strip: the Guided Discovery strip
 * itself (pause, continue, previous, next, restart, captions, narration,
 * full screen and exit), fed with the preview's six authored lines. Exit
 * returns to where the visitor came from, else Living Mode when signed in,
 * else the deploy landing page.
 */
export default function PreviewNarrationStrip({
  step,
  status,
  askedCompanion,
  onGoTo,
  onPause,
  onResume,
  onAskCompanion,
  onComplete,
}: PreviewNarrationStripProps) {
  const narration = useTourNarration();
  const { controller } = useSharedConversation();
  const [question, setQuestion] = useState("");
  const { captionsVisible } = useDiscoveryState();
  const fullscreen = useDocumentFullscreen();
  const { identity } = useInternetIdentity();
  const signedIn = !!identity && !identity.getPrincipal().isAnonymous();
  const canGoBack = useCanGoBack();
  const router = useRouter();
  const navigate = useNavigate();
  const last = SEQUENCE_STEPS.length - 1;
  const current = SEQUENCE_STEPS[step] ?? SEQUENCE_STEPS[0];

  const exit = useCallback(() => {
    onPause();
    fullscreen.leave();
    if (canGoBack) router.history.back();
    else void navigate({ to: signedIn ? "/os" : "/deploy" });
  }, [onPause, fullscreen, canGoBack, router, navigate, signedIn]);

  /** A typed question never turns on the microphone. */
  function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (text.length === 0 || controller.isPending) return;
    setQuestion("");
    controller.sendMessage(text);
  }

  const asking = askedCompanion && status === "paused";
  const answer = controller.latestAnswer?.text ?? null;
  const micOpen = controller.voice.active && !controller.voice.presenting;

  return (
    <LivingTourCaption
      label="DAO Preview"
      total={SEQUENCE_STEPS.length}
      step={{ stage: current.title, caption: current.narration }}
      stepIndex={step}
      status={status}
      captionsVisible={captionsVisible}
      narrationEnabled={narration.enabled}
      quietWork={narration.quietWork}
      askedCompanion={askedCompanion}
      fullscreenSupported={fullscreen.supported}
      isFullscreen={fullscreen.isFullscreen}
      style={{ bottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))" }}
      onPause={onPause}
      onResume={onResume}
      onBack={() => onGoTo(step - 1)}
      onNext={() => (step >= last ? onComplete() : onGoTo(step + 1))}
      onRestart={() => onGoTo(0)}
      onExit={exit}
      onToggleNarration={narration.toggle}
      onToggleCaptions={() => discovery.setCaptionsVisible(!captionsVisible)}
      onToggleFullscreen={fullscreen.toggle}
      onAskCompanion={onAskCompanion}
    >
      {asking ? (
        <div className="mt-2 space-y-2" data-ocid="dao_preview.ask_panel">
          {answer ? (
            <p
              className="max-h-32 overflow-y-auto text-sm leading-relaxed text-[oklch(var(--living-foreground))]"
              aria-live="polite"
              data-ocid="dao_preview.ask_answer"
            >
              {answer}
            </p>
          ) : null}
          <form onSubmit={ask} className="flex items-center gap-1.5">
            <label htmlFor="dao-preview-question" className="sr-only">
              Ask Kin about this step
            </label>
            <input
              id="dao-preview-question"
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask Kin about this step…"
              autoComplete="off"
              data-ocid="dao_preview.ask_input"
              className="living-focus min-h-[44px] min-w-0 flex-1 rounded-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-4 text-sm text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-muted))]"
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={question.trim().length === 0 || controller.isPending}
              data-ocid="dao_preview.ask_send_button"
              className="sov-tour-btn min-h-[44px] min-w-[44px] disabled:opacity-50"
            >
              <ArrowUp className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={micOpen ? "Close microphone" : "Speak to Kin"}
              aria-pressed={micOpen}
              onClick={controller.activateCompanion}
              data-ocid="dao_preview.ask_mic_button"
              className="sov-tour-btn min-h-[44px] min-w-[44px]"
            >
              {micOpen ? (
                <MicOff className="size-4" aria-hidden="true" />
              ) : (
                <Mic className="size-4" aria-hidden="true" />
              )}
            </button>
          </form>
        </div>
      ) : null}
    </LivingTourCaption>
  );
}
