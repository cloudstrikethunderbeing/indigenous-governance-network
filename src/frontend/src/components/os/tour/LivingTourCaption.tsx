import {
  Captions,
  CaptionsOff,
  ChevronLeft,
  ChevronRight,
  Maximize,
  MessageCircle,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import type { TourStatus } from "@/components/os/tour/discoveryStore";
import { type TourStep, tourSteps } from "@/components/os/tour/tourSteps";
import { useSharedConversation } from "@/hooks/useSharedConversation";

/**
 * The one Guided Discovery strip: progress ("N / 10"), the caption, and the
 * controls — back, pause or continue, next, restart, Ask the companion, an
 * independent Captions toggle, an independent Narration toggle, Full Screen
 * and Exit. Every control is at least 44px.
 */
export default function LivingTourCaption({
  step,
  stepIndex,
  status,
  captionsVisible,
  narrationEnabled,
  quietWork,
  askedCompanion,
  fullscreenSupported,
  isFullscreen,
  style,
  children,
  onPause,
  onResume,
  onBack,
  onNext,
  onRestart,
  onExit,
  onToggleNarration,
  onToggleCaptions,
  onToggleFullscreen,
  onAskCompanion,
  total = tourSteps.length,
  label = "Discovery",
}: {
  /** The scene shown; only its stage, caption and detail are read. */
  step: Pick<TourStep, "stage" | "caption" | "detail">;
  stepIndex: number;
  /** How many scenes the presentation has. Defaults to Guided Discovery's. */
  total?: number;
  /** The presentation name shown in the progress label. */
  label?: string;
  status: TourStatus;
  captionsVisible: boolean;
  narrationEnabled: boolean;
  /** Quiet Work silences narration speech only. */
  quietWork: boolean;
  askedCompanion: boolean;
  fullscreenSupported: boolean;
  isFullscreen: boolean;
  style?: CSSProperties;
  /** Scene-specific supporting content (for example the budget summary). */
  children?: ReactNode;
  onPause: () => void;
  onResume: () => void;
  onBack: () => void;
  onNext: () => void;
  onRestart: () => void;
  onExit: () => void;
  onToggleNarration: () => void;
  onToggleCaptions: () => void;
  onToggleFullscreen: () => void;
  /** When absent, the Ask the companion control is not shown. */
  onAskCompanion?: () => void;
}) {
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === total - 1;
  const inviting = status === "inviting";
  const paused = status === "paused";
  const progress = `${Math.round(((stepIndex + 1) / total) * 100)}%`;
  // A caller's bottom offset feeds the strip's CSS variable, so its
  // max-height always matches the space actually left above it.
  const { bottom: bottomOffset, ...restStyle } = style ?? {};
  const stripStyle =
    bottomOffset === undefined
      ? style
      : ({
          ...restStyle,
          "--sov-tour-strip-bottom": `calc(${String(bottomOffset)} + env(keyboard-inset-height, 0px))`,
        } as CSSProperties);
  // Kin's voice needs one tap when playback is blocked or no session is open;
  // without it the presentation keeps advancing silently with captions.
  const { controller } = useSharedConversation();
  const needsStart =
    controller.presentationNeedsStart &&
    narrationEnabled &&
    !quietWork &&
    !paused &&
    !inviting;

  return (
    <section
      className="sov-tour-strip pointer-events-auto"
      style={stripStyle}
      aria-label={label === "Discovery" ? "Guided Discovery" : label}
      data-ocid="os.tour.caption"
      data-status={status}
    >
      <p
        className="sov-tour-step min-w-0 truncate"
        data-ocid="os.tour.progress"
      >
        {label} · {stepIndex + 1} / {total} · {step.stage}
      </p>

      <div aria-live="polite">
        {captionsVisible ? (
          <>
            <p className="sov-tour-caption" data-ocid="os.tour.caption_text">
              {step.caption}
            </p>
            {step.detail ? (
              <p className="mt-0.5 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
                {step.detail}
              </p>
            ) : null}
          </>
        ) : null}
        {paused ? (
          <p
            className="mt-1 text-xs text-[oklch(var(--living-muted))]"
            data-ocid="os.tour.paused_state"
          >
            {askedCompanion
              ? "Paused here — ask Kin anything, then continue from this scene."
              : "Paused — continue whenever you're ready."}
          </p>
        ) : null}
        {quietWork ? (
          <p
            className="mt-1 text-xs text-[oklch(var(--living-muted))]"
            data-ocid="os.tour.quiet_state"
          >
            Quiet Work — narration silenced.
          </p>
        ) : null}
      </div>

      {children}

      {needsStart ? (
        <button
          type="button"
          onClick={controller.startPresentation}
          data-ocid="os.tour.start_presentation_button"
          data-primary="true"
          className="sov-tour-btn mt-2 min-h-[44px]"
        >
          <Volume2 className="size-4" aria-hidden="true" />
          <span>Start Presentation</span>
        </button>
      ) : null}

      <div className="sov-tour-progress" aria-hidden="true">
        <div className="sov-tour-progress-fill" style={{ width: progress }} />
      </div>

      <div className="sov-tour-controls flex-wrap">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous scene"
            onClick={onBack}
            disabled={isFirst}
            data-ocid="os.tour.back_button"
            className="sov-tour-btn"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          {paused ? (
            <button
              type="button"
              onClick={onResume}
              data-ocid="os.tour.resume_button"
              data-primary="true"
              className="sov-tour-btn"
            >
              <Play className="size-4" aria-hidden="true" />
              Continue
            </button>
          ) : (
            <button
              type="button"
              aria-label="Pause Discovery"
              onClick={onPause}
              disabled={inviting}
              data-ocid="os.tour.pause_button"
              className="sov-tour-btn"
            >
              <Pause className="size-5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            aria-label={isLast ? "Finish Discovery" : "Next scene"}
            onClick={onNext}
            data-ocid="os.tour.next_button"
            className="sov-tour-btn"
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Start Discovery again"
            onClick={onRestart}
            data-ocid="os.tour.start_button"
            className="sov-tour-btn"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {onAskCompanion ? (
            <button
              type="button"
              onClick={onAskCompanion}
              data-ocid="os.tour.ask_button"
              data-primary={inviting ? "true" : undefined}
              className="sov-tour-btn"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              <span className={inviting ? "" : "sr-only sm:not-sr-only"}>
                Ask the companion
              </span>
            </button>
          ) : null}
          <button
            type="button"
            aria-pressed={captionsVisible}
            aria-label={captionsVisible ? "Hide captions" : "Show captions"}
            onClick={onToggleCaptions}
            data-ocid="os.tour.captions_toggle"
            className="sov-tour-btn"
          >
            {captionsVisible ? (
              <Captions className="size-4" aria-hidden="true" />
            ) : (
              <CaptionsOff className="size-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-pressed={narrationEnabled}
            aria-label={
              narrationEnabled ? "Turn narration off" : "Turn narration on"
            }
            onClick={onToggleNarration}
            data-ocid="os.tour.narration_toggle"
            className="sov-tour-btn"
          >
            {narrationEnabled ? (
              <Volume2 className="size-4" aria-hidden="true" />
            ) : (
              <VolumeX className="size-4" aria-hidden="true" />
            )}
          </button>
          {fullscreenSupported ? (
            <button
              type="button"
              aria-pressed={isFullscreen}
              aria-label={isFullscreen ? "Leave full screen" : "Full screen"}
              onClick={onToggleFullscreen}
              data-ocid="os.tour.fullscreen_button"
              className="sov-tour-btn"
            >
              {isFullscreen ? (
                <Minimize className="size-4" aria-hidden="true" />
              ) : (
                <Maximize className="size-4" aria-hidden="true" />
              )}
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Exit the tour"
            onClick={onExit}
            data-ocid="os.tour.exit_button"
            className="sov-tour-btn"
          >
            Exit
          </button>
        </div>
      </div>
    </section>
  );
}
