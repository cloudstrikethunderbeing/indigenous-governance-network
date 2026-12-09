import { Link } from "@tanstack/react-router";
import { AlertCircle, Loader2, RotateCcw, Wifi } from "lucide-react";

import {
  RealtimeVoiceConnectionState,
  type RealtimeVoiceStatus,
} from "@/backend";

/**
 * One concise line stating whether the native realtime voice connection is
 * available. The status is read from the backend's realtime voice status, so it
 * reflects the provider a realtime session would actually use rather than the
 * separate text path. When the realtime state is not connected, it names that
 * state's own label and last error as the reason and offers a retry that re-runs
 * the member's last message through the same native connection — it never starts
 * another conversational engine in its place. A healthy connection shows only
 * the provider, model and remaining usage, quietly.
 *
 * While the status loads, nothing is shown; a failed read is treated as
 * unavailable with a retry, never as a silent success. A fallback answer is
 * never presented as a healthy connection: the model is the only conversational
 * responder, so a fallback state is reported as a failure.
 */
export default function ConnectionStatus({
  onRetry,
  retrying,
  liveModel,
  voiceStatus,
}: {
  /** Re-run the last message through the native connection. */
  onRetry: () => void;
  /** Whether a retry is in flight. */
  retrying: boolean;
  /**
   * The backend's realtime voice status. It names the actual provider, model,
   * connection state and remaining usage, so the surface reports the real voice
   * path rather than a guess.
   */
  voiceStatus?: RealtimeVoiceStatus | null;
  /**
   * The model actually used for the live realtime session, when one is active.
   * Shown next to the connection status so the member can see which model is
   * answering right now.
   */
  liveModel?: string | null;
}) {
  if (!voiceStatus) {
    return (
      <p
        data-ocid="living.connection_status.loading"
        className="flex items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[oklch(var(--living-faint))]"
      >
        <Loader2 className="size-3 animate-spin" aria-hidden="true" />
        Checking connection
      </p>
    );
  }

  const connected =
    voiceStatus.state === RealtimeVoiceConnectionState.connected;

  if (connected) {
    return (
      <p
        data-ocid="living.connection_status.connected"
        className="flex min-w-0 items-center gap-1.5 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-[oklch(var(--living-faint))]"
      >
        <Wifi className="size-3 shrink-0" aria-hidden="true" />
        <span className="min-w-0 truncate">
          {voiceStatus.providerLabel} · {voiceStatus.model}
        </span>
        <span
          data-ocid="living.connection_status.voice_state"
          className="shrink-0 rounded-full border border-[oklch(var(--living-border))] px-1.5 py-0.5 text-[0.55rem] normal-case tracking-normal text-[oklch(var(--living-muted))]"
        >
          {voiceStatus.statusLabel} · {Number(voiceStatus.minutesRemaining)}m
          left
        </span>
        {liveModel ? (
          <span
            data-ocid="living.connection_status.live_model"
            className="shrink-0 rounded-full border border-[oklch(var(--living-cyan)/0.4)] px-1.5 py-0.5 text-[0.55rem] normal-case tracking-normal text-[oklch(var(--living-cyan))]"
          >
            Live · {liveModel}
          </span>
        ) : null}
      </p>
    );
  }

  const reason =
    voiceStatus.lastError ||
    voiceStatus.statusLabel ||
    "Realtime voice is unavailable.";

  return (
    <div
      data-ocid="living.connection_status.unavailable"
      aria-live="polite"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-[oklch(var(--living-intel-source-blocked)/0.4)] bg-[oklch(var(--living-intel-source-blocked-soft))] px-3 py-2"
    >
      <AlertCircle
        className="size-3.5 shrink-0 text-[oklch(var(--living-intel-source-blocked))]"
        aria-hidden="true"
      />
      <p className="min-w-0 flex-1 text-xs leading-relaxed text-[oklch(var(--living-foreground))]">
        {reason}
      </p>
      <button
        type="button"
        data-ocid="living.connection_status.retry_button"
        onClick={onRetry}
        disabled={retrying}
        className="living-focus inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[oklch(var(--living-border))] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] disabled:opacity-50"
      >
        {retrying ? (
          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <RotateCcw className="size-3.5" aria-hidden="true" />
        )}
        Retry
      </button>
      <Link
        to="/os/intelligence/diagnostics"
        data-ocid="living.connection_status.diagnostics_link"
        className="living-focus inline-flex min-h-[36px] items-center rounded-full px-2 text-xs font-semibold text-[oklch(var(--living-muted))] underline-offset-2 transition-smooth hover:text-[oklch(var(--living-foreground))] hover:underline"
      >
        Diagnostics
      </Link>
    </div>
  );
}
