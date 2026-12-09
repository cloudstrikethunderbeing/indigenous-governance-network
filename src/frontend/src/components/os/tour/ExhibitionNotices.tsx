import { AlertTriangle } from "lucide-react";

import ExternalAiDisclosureNotice from "@/components/os/living/ExternalAiDisclosureNotice";
import type { ConversationController } from "@/hooks/useConversationController";
import { holdToTalkProps } from "@/hooks/useVoice";

/**
 * The Exhibition's conversation notices: operator notice, hold to talk,
 * blocked audio, visitor consent, genuine voice failures with Retry, voice
 * and conversation notices, and the external AI disclosure.
 */
export default function ExhibitionNotices({
  conversation,
  operatorNotice,
  signedIn,
  onRetryVoice,
}: {
  conversation: ConversationController;
  operatorNotice: string | null;
  signedIn: boolean;
  onRetryVoice: () => void;
}) {
  const { voice } = conversation;
  return (
    <>
      {operatorNotice ? (
        <p
          data-ocid="os.projection.operator_notice"
          aria-live="polite"
          className="text-center text-xs leading-relaxed text-[oklch(var(--living-gold))]"
        >
          {operatorNotice}
        </p>
      ) : null}

      {voice.active && voice.pushToTalk ? (
        <div className="flex justify-center">
          <button
            type="button"
            data-ocid="os.projection.hold_to_talk_button"
            aria-pressed={voice.talking}
            {...holdToTalkProps(voice)}
            className="sov-exhibit-btn touch-none select-none border border-[oklch(var(--sov-exhibit-border))] font-semibold"
          >
            {voice.talking ? "Release to send" : "Hold to talk"}
          </button>
        </div>
      ) : null}

      {voice.audioBlocked ? (
        <div className="flex justify-center">
          <button
            type="button"
            data-ocid="os.projection.play_audio_button"
            onClick={voice.resumeAudio}
            className="sov-exhibit-btn border border-[oklch(var(--sov-exhibit-border))] font-semibold"
          >
            Play {conversation.kinName}'s voice
          </button>
        </div>
      ) : null}

      {conversation.visitorConsentRequested ? (
        <div
          data-ocid="os.projection.visitor_consent"
          className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 py-2"
        >
          <p className="text-sm text-[oklch(var(--living-foreground))]">
            Your voice is sent to an external AI provider for this short
            conversation only. Nothing is kept.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid="os.projection.visitor_consent_accept_button"
              onClick={conversation.acceptVisitorConsent}
              className="living-focus inline-flex min-h-[44px] items-center rounded-full bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:opacity-90"
            >
              Agree and talk
            </button>
            <button
              type="button"
              data-ocid="os.projection.visitor_consent_cancel_button"
              onClick={conversation.dismissVisitorConsent}
              className="living-focus inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-border))] px-4 text-sm font-semibold text-[oklch(var(--living-foreground))] transition-smooth"
            >
              Not now
            </button>
          </div>
        </div>
      ) : null}

      {voice.failure ? (
        <div
          data-ocid="os.projection.voice_failure"
          aria-live="polite"
          className="rounded-xl border border-[oklch(var(--living-element-fire)/0.45)] bg-[oklch(var(--living-surface))] px-3 py-2"
        >
          <p className="flex items-center gap-1.5 text-sm font-semibold text-[oklch(var(--living-foreground))]">
            <AlertTriangle
              className="size-4 shrink-0 text-[oklch(var(--living-element-fire))]"
              aria-hidden="true"
            />
            {voice.failure.summary}
          </p>
          {voice.failure.guidance ? (
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-[oklch(var(--living-muted))]">
              {voice.failure.guidance.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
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
          <button
            type="button"
            data-ocid="os.projection.voice_retry_button"
            onClick={onRetryVoice}
            disabled={voice.realtimePending}
            className="living-focus mt-2 inline-flex min-h-[44px] items-center rounded-full border border-[oklch(var(--living-border))] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] disabled:opacity-50"
          >
            {voice.realtimePending ? "Retrying…" : "Retry"}
          </button>
        </div>
      ) : null}

      {!voice.failure && (voice.realtimeNotice || voice.error) ? (
        <p
          data-ocid="os.projection.voice_notice"
          aria-live="polite"
          className="text-center text-xs leading-relaxed text-[oklch(var(--living-gold))]"
        >
          {voice.realtimeNotice ?? voice.error}
        </p>
      ) : null}

      {conversation.notice ? (
        <p
          data-ocid="os.projection.notice"
          aria-live="polite"
          className="text-center text-xs leading-relaxed text-[oklch(var(--living-gold))]"
        >
          {conversation.notice}
        </p>
      ) : null}

      <ExternalAiDisclosureNotice
        signedIn={signedIn}
        refusalReason={voice.realtimeNotice}
      />
    </>
  );
}
