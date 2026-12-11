import { useRouterState } from "@tanstack/react-router";
import { Mic, MicOff, X } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore } from "react";

import { orbCaptionFor } from "@/components/os/living/Companion";
import { KinConversationView } from "@/components/os/living/KinConversationView";
import { usePresentationMode } from "@/components/os/tour/useTourNarration";
import type { ConversationController } from "@/hooks/useConversationController";

type OrbState = ConversationController["orbState"];

/** Real activity states that animate the orb; dormant ones dim it. */
function orbMotionFor(state: OrbState): "active" | "dim" | "still" {
  switch (state) {
    case "listening":
    case "thinking":
    case "searching":
    case "reading":
    case "preparing":
    case "speaking":
    case "working":
    case "reconnecting":
      return "active";
    case "initializing":
    case "offline":
    case "quiet":
      return "dim";
    default:
      return "still";
  }
}

/* ------------------------------------------------------------------ */
/* Presentation surface flag                                           */
/* ------------------------------------------------------------------ */

// Surfaces that present full-screen (projection, DAO Preview, Discovery
// players) set this while mounted so the floating orb steps aside.
let presentationSurfaces = 0;
const surfaceListeners = new Set<() => void>();

function notifySurfaces() {
  for (const listener of surfaceListeners) listener();
}

/** Mark a presentation surface as shown (true) or gone (false). */
export function setPresentationSurface(active: boolean): void {
  presentationSurfaces = Math.max(0, presentationSurfaces + (active ? 1 : -1));
  notifySurfaces();
}

function subscribeSurfaces(listener: () => void) {
  surfaceListeners.add(listener);
  return () => {
    surfaceListeners.delete(listener);
  };
}

function presentationSurfaceShown(): boolean {
  return presentationSurfaces > 0;
}

/** Hide the floating orb while the calling surface is mounted and active. */
export function usePresentationSurface(active = true): void {
  useEffect(() => {
    if (!active) return;
    setPresentationSurface(true);
    return () => setPresentationSurface(false);
  }, [active]);
}

/** Routes with their own orb, or full-screen presentations. */
const HIDDEN_ROUTES = new Set([
  "/os",
  "/os/exhibition",
  "/os/demo",
  "/os/sidekick",
]);

/**
 * The one floating Kin orb, mounted once by ConversationProvider. It shows the
 * shared controller's real orb state, and its panel renders the same shared
 * conversation — never a second controller, voice session or audio element.
 */
export function KinFloatingOrb({
  controller,
  signedIn,
  exhibition,
}: {
  controller: ConversationController;
  signedIn: boolean;
  exhibition: boolean;
}) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const presentation = usePresentationMode();
  const surfaceShown = useSyncExternalStore(
    subscribeSurfaces,
    presentationSurfaceShown,
    presentationSurfaceShown,
  );
  const [open, setOpen] = useState(false);
  const panelId = useId();

  const hidden =
    !signedIn ||
    exhibition ||
    presentation.active ||
    surfaceShown ||
    !pathname.startsWith("/os/") ||
    HIDDEN_ROUTES.has(pathname);

  // A hidden orb never leaves its panel open behind a presentation.
  useEffect(() => {
    if (hidden) setOpen(false);
  }, [hidden]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (hidden) return null;

  const { orbState, listeningReady, restReason, quietWork } = controller;
  const kinName = controller.kinName || "Kin";
  const caption =
    orbCaptionFor(orbState, restReason) ??
    (quietWork ? "Quiet Work — Tap to resume" : "Resting — Tap to resume");
  // Green and "pressed" only while the microphone is genuinely live.
  const micLabel = listeningReady
    ? `${kinName} is listening`
    : quietWork || restReason !== null || orbState === "resting"
      ? "Resume listening"
      : `Talk with ${kinName}`;

  return (
    <>
      {open ? (
        <section
          id={panelId}
          className="sov-orb-panel"
          aria-label={`${kinName} conversation`}
          data-ocid="kin_orb.panel"
        >
          <div className="sov-orb-panel-header">
            <div className="min-w-0">
              <h2 className="sov-orb-panel-title truncate">{kinName}</h2>
              <p
                className="text-xs text-muted-foreground"
                aria-live="polite"
                data-activity={orbState}
              >
                {caption}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!listeningReady) controller.activateCompanion();
              }}
              aria-label={micLabel}
              aria-pressed={listeningReady}
              title={micLabel}
              data-live={listeningReady ? "true" : "false"}
              className={
                listeningReady
                  ? "ml-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-live)_/_0.18)] text-[oklch(var(--living-live))] ring-1 ring-[oklch(var(--living-live)_/_0.5)] transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  : "ml-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-smooth hover:bg-muted/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              }
              data-ocid="kin_orb.mic_button"
            >
              {listeningReady ? (
                <Mic className="size-4" aria-hidden="true" />
              ) : (
                <MicOff className="size-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={`Close ${kinName}`}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-smooth hover:bg-muted/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-ocid="kin_orb.close_button"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <KinConversationView controller={controller} ocidPrefix="kin_orb" />
        </section>
      ) : null}
      <button
        type="button"
        className="sov-orb-float"
        data-open={open ? "true" : "false"}
        data-activity={orbState}
        aria-label={`${open ? "Close" : "Open"} ${kinName}: ${caption}`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        title={`${kinName}: ${caption}`}
        onClick={() => setOpen((current) => !current)}
        data-ocid="kin_orb.open_button"
      >
        {/* One CSS-animated element (transform/opacity only): no blur, no
            per-frame loop and no audio meter — it only reads shared state. */}
        <span
          className="sov-orb-core"
          data-motion={orbMotionFor(orbState)}
          data-activity={orbState}
          data-ocid="kin_orb.activity"
          aria-hidden="true"
        />
        {listeningReady ? (
          <span
            className="sov-orb-ready"
            aria-hidden="true"
            data-ocid="kin_orb.ready_dot"
          />
        ) : null}
      </button>
    </>
  );
}
