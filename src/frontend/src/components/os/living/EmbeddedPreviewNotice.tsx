import { ExternalLink } from "lucide-react";
import { useState } from "react";

/**
 * SOV — contextual "Open in browser" action.
 *
 * Browsers often block the microphone, camera, audio playback and sign-in
 * popups inside an embedded preview frame. This is not a banner: a host shows
 * it only next to a capability that just failed (or is being used) inside a
 * frame, by passing `show`. It renders nothing when the page is standalone.
 */

/** Whether this page runs inside a frame. A cross-origin parent counts. */
export function isEmbeddedFrame(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    // Reading window.top across origins throws: that is an embedded frame.
    return true;
  }
}

export default function EmbeddedPreviewNotice({
  ocid = "os.living.embedded_preview_notice",
  show = true,
}: {
  ocid?: string;
  /** Whether an affected capability failed or is in use right now. */
  show?: boolean;
}) {
  const [embedded] = useState(isEmbeddedFrame);
  if (!embedded || !show) return null;
  const href = typeof window === "undefined" ? "/" : window.location.href;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-ocid={ocid}
      className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-medium text-[oklch(var(--living-cyan))] underline-offset-4 hover:underline"
    >
      Open in browser
      <ExternalLink className="size-3.5" aria-hidden="true" />
    </a>
  );
}
