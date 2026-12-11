import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  Loader2,
  Maximize,
  Megaphone,
  MonitorPlay,
  Pause,
  Play,
  Square,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { ExhibitionSessionState } from "@/backend";
import { Switch } from "@/components/ui/switch";
import {
  exhibitionActionOf,
  useSetExhibitionMode,
} from "@/hooks/useFutureConcepts";
import { useMyExhibitionSessions } from "@/hooks/useLivingIntelligence";
import { useHasExhibitionAccess } from "@/hooks/useQueries";
import { useSharedConversation } from "@/hooks/useSharedConversation";

/** Set when a surface asks /os/exhibition to open the full-screen exhibition. */
let presentationRequested = false;
/** The administrator's spoken idle presentation choice; off by default. */
let spokenIdlePreference = false;

/** Ask the Exhibition page to open the full-screen exhibition on arrival. */
export function requestExhibitionPresentation(options?: {
  spokenIdle?: boolean;
}): void {
  presentationRequested = true;
  if (options?.spokenIdle !== undefined)
    spokenIdlePreference = options.spokenIdle;
}

/** Whether the idle presentation is spoken aloud (off unless switched on). */
export function getExhibitionSpokenIdle(): boolean {
  return spokenIdlePreference;
}

/** Remember the spoken idle choice for this browser session. */
export function setExhibitionSpokenIdle(on: boolean): void {
  spokenIdlePreference = on;
}

/** Read and clear a pending presentation request (used by the page). */
export function consumeExhibitionPresentation(): boolean {
  const requested = presentationRequested;
  presentationRequested = false;
  return requested;
}

/**
 * The Exhibition Mode control — a contextual state of the existing Living
 * Intelligence, not a separate application. It is reachable from the Living
 * Canvas and the Work Mode desktop, and only an administrator sees it.
 *
 * Start, pause, resume and stop all call the administrator-checked
 * setExhibitionMode endpoint; any server refusal is shown verbatim. "Present
 * full screen" opens the genuine full-screen exhibition at /os/exhibition.
 * Visitors converse temporarily; nothing here records a visitor.
 */
export default function ExhibitionModeControl({
  variant = "canvas",
}: {
  /** `canvas` is the compact Living control; `desktop` is the Work header chip. */
  variant?: "canvas" | "desktop";
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useInternetIdentity();
  const accessQuery = useHasExhibitionAccess();
  const sessions = useMyExhibitionSessions();
  const setExhibitionMode = useSetExhibitionMode();
  const { exitExhibition } = useSharedConversation();

  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [spokenIdle, setSpokenIdle] = useState(getExhibitionSpokenIdle);

  const hasAccess = accessQuery.data === true;
  const activeSession =
    (sessions.data ?? []).find(
      (session) => session.state !== ExhibitionSessionState.closed,
    ) ?? null;
  const busy = setExhibitionMode.isPending;

  // Close the panel on Escape so it never traps the surface.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Only administrators and Exhibition-access holders see the control. The
  // backend still enforces the same gate on every call.
  if (!isAuthenticated || !hasAccess) return null;

  function runAction(action: "start" | "pause" | "resume" | "stop") {
    setNotice(null);
    setExhibitionMode.mutate(exhibitionActionOf(action, "Exhibition Mode"), {
      onSuccess: (message) => {
        setNotice(message);
        // Ending the session restores the administrator's conversation and
        // clears Reveal/Hide (idempotent when no visit is active).
        if (action === "stop") void exitExhibition();
        void queryClient.invalidateQueries({
          queryKey: ["livingIntelligence", "exhibitionSessions"],
        });
      },
      // The server's own refusal (for example a non-administrator) verbatim.
      onError: (error) =>
        setNotice(
          error instanceof Error && error.message
            ? error.message
            : "The exhibition could not be updated.",
        ),
    });
  }

  const startExhibition = () => runAction("start");
  const togglePause = () =>
    runAction(
      activeSession?.state === ExhibitionSessionState.paused
        ? "resume"
        : "pause",
    );
  const endExhibition = () => runAction("stop");

  function presentExhibition() {
    setOpen(false);
    requestExhibitionPresentation({ spokenIdle });
    void navigate({ to: "/os/exhibition" });
  }

  function toggleSpokenIdle(on: boolean) {
    setSpokenIdle(on);
    setExhibitionSpokenIdle(on);
  }

  const triggerClass =
    variant === "canvas"
      ? `living-control living-focus ${
          activeSession ? "living-control-active" : ""
        }`
      : "os2-focus flex size-11 shrink-0 items-center justify-center rounded-lg text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] hover:text-[oklch(var(--os2-foreground))]";

  return (
    <div className="relative">
      <button
        type="button"
        data-ocid="exhibition.open_button"
        aria-label="Exhibition Mode"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-pressed={activeSession !== null}
        onClick={() => setOpen((value) => !value)}
        className={triggerClass}
      >
        <MonitorPlay className="size-5" aria-hidden="true" />
      </button>

      {open ? (
        <div
          data-ocid="exhibition.panel"
          aria-label="Exhibition Mode"
          className="absolute right-0 z-50 mt-2 max-h-[min(32rem,calc(100dvh-6rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)))] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-3 shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[oklch(var(--living-foreground))]">
              Exhibition Mode
            </p>
            <button
              type="button"
              data-ocid="exhibition.close_button"
              aria-label="Close Exhibition Mode panel"
              onClick={() => setOpen(false)}
              className="living-focus flex size-9 items-center justify-center rounded-full text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mb-3 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
            {activeSession
              ? `A session is ${activeSession.state}. Visitors converse temporarily; nothing is recorded without consent.`
              : "Open a public session for visitors. The UNDRIP framework is activated for you while it runs."}
          </p>

          {notice ? (
            <p
              data-ocid="exhibition.notice"
              aria-live="polite"
              className="mb-2 text-xs leading-relaxed text-[oklch(var(--living-gold))]"
            >
              {notice}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            {activeSession ? (
              <>
                <button
                  type="button"
                  data-ocid="exhibition.pause_button"
                  disabled={busy}
                  onClick={togglePause}
                  className="living-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[oklch(var(--living-border))] px-4 text-sm font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : activeSession.state === ExhibitionSessionState.paused ? (
                    <Play className="size-4" aria-hidden="true" />
                  ) : (
                    <Pause className="size-4" aria-hidden="true" />
                  )}
                  {activeSession.state === ExhibitionSessionState.paused
                    ? "Resume session"
                    : "Pause session"}
                </button>
                <button
                  type="button"
                  data-ocid="exhibition.present_button"
                  onClick={presentExhibition}
                  className="living-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105"
                >
                  <Maximize className="size-4" aria-hidden="true" />
                  Present full screen
                </button>
                <SpokenIdleSwitch
                  checked={spokenIdle}
                  onChange={toggleSpokenIdle}
                  id="exhibition-control-spoken-idle"
                />
                <button
                  type="button"
                  data-ocid="exhibition.end_button"
                  disabled={busy}
                  onClick={endExhibition}
                  className="living-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[oklch(var(--living-gold)/0.6)] px-4 text-sm font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:bg-[oklch(var(--living-gold)/0.12)] disabled:opacity-50"
                >
                  <Square className="size-4" aria-hidden="true" />
                  End session
                </button>
              </>
            ) : (
              <button
                type="button"
                data-ocid="exhibition.start_button"
                disabled={busy}
                onClick={startExhibition}
                className="living-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105 disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <MonitorPlay className="size-4" aria-hidden="true" />
                )}
                Start Exhibition Mode
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The optional spoken idle presentation switch, off by default. When on, the
 * full-screen exhibition presents the scenes aloud while nobody is engaging;
 * when off, Attract stays silent.
 */
export function SpokenIdleSwitch({
  checked,
  onChange,
  id,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  id: string;
}) {
  return (
    <div className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-[oklch(var(--living-border))] px-3 py-2">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="flex items-center gap-1.5 text-sm font-medium text-[oklch(var(--living-foreground))]">
          <Megaphone className="size-3.5" aria-hidden="true" />
          Spoken idle presentation
        </span>
        <span className="block text-xs text-[oklch(var(--living-muted))]">
          {checked
            ? "I present the story aloud between visitors."
            : "I wait quietly until a visitor says hello."}
        </span>
      </label>
      <Switch
        id={id}
        data-ocid="exhibition.spoken_idle_switch"
        checked={checked}
        onCheckedChange={onChange}
        className="living-focus shrink-0"
      />
    </div>
  );
}
