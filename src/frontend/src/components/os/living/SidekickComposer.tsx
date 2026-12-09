import { ArrowUp, Mic, MicOff, Radio, VolumeX } from "lucide-react";
import { type FormEvent, useState } from "react";

import { useSharedConversation } from "@/hooks/useSharedConversation";
import { type VoiceController, holdToTalkProps } from "@/hooks/useVoice";

/**
 * The Sidekick composer: one calm input row at the foot of the conversation.
 * It owns its draft in local state and clears it synchronously on submit,
 * restoring it only if the send fails and the member has not typed something
 * newer. The parent owns the actual send so it can also drive the mode switch.
 *
 * When a voice controller is supplied, the composer carries exactly one
 * microphone control — a single tap-to-start and tap-to-end button — plus mute,
 * interrupt and the typed input. There is never a second microphone button.
 * While a realtime session is active, a typed message is sent into that same
 * session so voice and typing share one conversation.
 */
export default function SidekickComposer({
  onSend,
  isPending,
  voice,
}: {
  onSend: (message: string) => void;
  isPending: boolean;
  /** The shared voice controller, when the host supports spoken conversation. */
  voice?: VoiceController;
}) {
  const [draft, setDraft] = useState("");
  // The one microphone start/stop path: consent, Quiet Work, visitor
  // isolation and presentation pause are enforced by the controller.
  const { activateCompanion } = useSharedConversation().controller;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (message.length === 0 || isPending) return;
    setDraft("");
    // A typed message during an active voice session goes into that session.
    if (voice?.active) {
      voice.sendText(message);
      return;
    }
    onSend(message);
  }

  const voiceActive = voice ? voice.active || voice.speaking : false;

  return (
    <div className="mb-2 mt-2">
      {voice ? (
        <div
          data-ocid="sidekick.voice_controls"
          className="mb-2 flex flex-wrap items-center gap-1.5"
        >
          {/* The single microphone control: one tap starts, one tap ends. */}
          <button
            type="button"
            data-ocid="sidekick.voice_toggle_button"
            aria-pressed={voice.active}
            aria-label={voice.active ? "End voice" : "Start voice"}
            onClick={activateCompanion}
            disabled={!voice.realtimeSupported || voice.realtimePending}
            className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] hover:text-[oklch(var(--living-cyan))] disabled:opacity-50"
          >
            {voice.active ? (
              <MicOff className="size-4" aria-hidden="true" />
            ) : (
              <Mic className="size-4" aria-hidden="true" />
            )}
            {voice.realtimePending
              ? "Connecting…"
              : voice.active
                ? "End voice"
                : "Talk"}
          </button>

          {voice.active && voice.pushToTalk ? (
            <button
              type="button"
              data-ocid="sidekick.voice_hold_to_talk_button"
              aria-pressed={voice.talking}
              {...holdToTalkProps(voice)}
              className="living-focus inline-flex min-h-[44px] touch-none select-none items-center gap-1.5 rounded-full border border-[oklch(var(--living-cyan)/0.5)] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth"
            >
              <Mic className="size-4" aria-hidden="true" />
              {voice.talking ? "Release to send" : "Hold to talk"}
            </button>
          ) : null}

          {voice.audioBlocked ? (
            <button
              type="button"
              data-ocid="sidekick.voice_play_audio_button"
              onClick={voice.resumeAudio}
              className="living-focus inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-gold)/0.6)] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth"
            >
              Play voice
            </button>
          ) : null}

          {voice.active ? (
            <button
              type="button"
              data-ocid="sidekick.voice_mute_button"
              aria-pressed={voice.muted}
              onClick={() => (voice.muted ? voice.unmute() : voice.mute())}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--living-border))] px-3 text-xs font-semibold text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
            >
              {voice.muted ? (
                <MicOff className="size-4" aria-hidden="true" />
              ) : (
                <Mic className="size-4" aria-hidden="true" />
              )}
              {voice.muted ? "Unmute" : "Mute"}
            </button>
          ) : null}

          {voice.speaking ? (
            <button
              type="button"
              data-ocid="sidekick.voice_interrupt_button"
              onClick={() => voice.interrupt()}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--living-border))] px-3 text-xs font-semibold text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
            >
              <VolumeX className="size-4" aria-hidden="true" />
              Interrupt
            </button>
          ) : null}

          {voiceActive ? (
            <span
              data-ocid="sidekick.voice_realtime_active"
              className="inline-flex items-center gap-1 text-[0.65rem] leading-tight text-[oklch(var(--living-cyan))]"
            >
              <Radio className="size-3" aria-hidden="true" />
              Realtime voice active
            </span>
          ) : null}

          {!voice.realtimeSupported ? (
            <span
              data-ocid="sidekick.voice_fallback_notice"
              className="text-[0.65rem] leading-tight text-[oklch(var(--living-gold))]"
            >
              Voice is unavailable in this browser — type instead.
            </span>
          ) : null}

          {voice.realtimeNotice ? (
            <span
              data-ocid="sidekick.voice_realtime_notice"
              className="text-[0.65rem] leading-tight text-[oklch(var(--living-gold))]"
            >
              {voice.realtimeNotice}
            </span>
          ) : null}

          {voice.failure ? (
            <div
              data-ocid="sidekick.voice_failure"
              aria-live="polite"
              className="w-full rounded-xl border border-[oklch(var(--living-element-fire)/0.45)] bg-[oklch(var(--living-surface))] px-3 py-2"
            >
              <p className="text-xs font-semibold text-[oklch(var(--living-foreground))]">
                {voice.failure.summary}
              </p>
              <dl className="mt-1 space-y-0.5 font-mono text-[0.65rem] leading-tight text-[oklch(var(--living-muted))]">
                <div className="flex gap-1.5">
                  <dt className="shrink-0">HTTP</dt>
                  <dd className="min-w-0 break-words">
                    {voice.failure.httpStatus}
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="shrink-0">Code</dt>
                  <dd className="min-w-0 break-words">
                    {voice.failure.providerErrorCode}
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="shrink-0">Message</dt>
                  <dd className="min-w-0 break-words">
                    {voice.failure.providerErrorMessage}
                  </dd>
                </div>
              </dl>
              {voice.failure.guidance ? (
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[0.65rem] leading-tight text-[oklch(var(--living-muted))]">
                  {voice.failure.guidance.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : null}
              <button
                type="button"
                data-ocid="sidekick.voice_retry_button"
                onClick={() => {
                  // Retry opens the conversation again through the same path.
                  if (!voice.active) activateCompanion();
                }}
                disabled={voice.realtimePending}
                className="living-focus mt-2 inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-border))] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] disabled:opacity-50"
              >
                {voice.realtimePending ? "Retrying…" : "Retry"}
              </button>
            </div>
          ) : null}

          {voice.error ? (
            <span
              data-ocid="sidekick.voice_error"
              className="text-[0.65rem] leading-tight text-[oklch(var(--living-element-fire))]"
            >
              {voice.error}
            </span>
          ) : null}
          {/* No audio element here: the host surface mounts the one playback
              element for the shared voice controller. */}
        </div>
      ) : null}

      <form
        onSubmit={submit}
        data-ocid="sidekick.composer"
        className="living-composer"
      >
        <label htmlFor="sidekick-message" className="sr-only">
          Ask Kin anything
        </label>
        <textarea
          id="sidekick-message"
          data-ocid="sidekick.input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          rows={1}
          placeholder="Ask anything — pending work, treasury, proposals…"
          className="living-input"
        />
        <button
          type="submit"
          data-ocid="sidekick.send_button"
          aria-label="Send message"
          disabled={draft.trim().length === 0 || isPending}
          className="living-send living-focus"
        >
          <ArrowUp className="size-5" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
