import { useRouterState } from "@tanstack/react-router";
import { Loader2, Monitor, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  type OsMode,
  modeRoute,
  useLivingMode,
  useModeNavigation,
} from "@/hooks/useLivingMode";

/**
 * The single, discreet Living ⇄ Work mode toggle. It is the one accessible
 * presentation switch on the Living surface and the Work Mode header, and it
 * persists the choice per workspace. Both modes share identity, data, memory,
 * capabilities and permissions, so switching only changes the presentation:
 * Living Mode is the conversation-first surface at /os, Work Mode is the
 * windowed desktop at /os/work. The open conversation, draft, in-progress
 * workflow and window state are preserved because they live outside the route.
 *
 * Choosing a mode always moves to that mode's surface and shows a brief busy
 * state until the destination is on screen, so no view is ever left
 * half-switched or frozen. The busy state is short and never blocks the rest
 * of the interface.
 */
export default function LivingModeToggle({
  workspaceId,
}: {
  workspaceId: string;
}) {
  const { mode } = useLivingMode(workspaceId);
  const { goToMode } = useModeNavigation(workspaceId);
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const [pending, setPending] = useState<OsMode | null>(null);
  const timerRef = useRef<number | null>(null);

  // Clear the busy state once the destination surface is on screen, or after a
  // short safety timeout so the control can never stay stuck.
  useEffect(() => {
    if (!pending) return;
    if (pathname === modeRoute[pending]) {
      setPending(null);
      return;
    }
    timerRef.current = window.setTimeout(() => setPending(null), 1200);
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [pending, pathname]);

  const options: Array<{
    value: OsMode;
    label: string;
    icon: typeof Sparkles;
  }> = [
    { value: "living", label: "Living", icon: Sparkles },
    { value: "desktop", label: "Work", icon: Monitor },
  ];

  function choose(next: OsMode) {
    // Record the preference and move to that mode's surface through the one
    // shared mode navigation. A repeated tap on the same target is harmless;
    // a tap on the other target is honoured instead of being dropped.
    if (pathname !== modeRoute[next]) setPending(next);
    goToMode(next);
  }

  return (
    <fieldset
      data-ocid="os.mode_toggle"
      aria-label="Presentation mode"
      className="living-mode-toggle"
    >
      <legend className="sr-only">Presentation mode</legend>
      {options.map((option) => {
        const active = mode === option.value;
        const busy = pending === option.value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            data-ocid={`os.mode_toggle.${option.value}`}
            aria-pressed={active}
            aria-busy={busy || undefined}
            aria-label={`Switch to ${option.label} Mode`}
            onClick={() => choose(option.value)}
            className={`living-mode-option living-focus ${
              active ? "living-mode-option-active" : ""
            } ${pending !== null && !busy ? "living-mode-option-dim" : ""}`}
          >
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Icon className="size-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{option.label}</span>
          </button>
        );
      })}
    </fieldset>
  );
}
