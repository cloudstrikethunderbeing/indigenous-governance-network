import { Link } from "@tanstack/react-router";
import { Home } from "lucide-react";
import { useEffect, useState } from "react";

import OsStatusMarker from "@/components/os/OsStatusMarker";
import { dockApps } from "@/components/os/appRegistry";
import { useModeNavigation } from "@/hooks/useLivingMode";
import { minimizedWindowKeys, restoreWindow } from "@/hooks/useWindowState";

/** The window event broadcast when any window state changes. */
const WINDOW_EVENT = "sovereign:window-change";

/**
 * The minimalist frosted dock at the desktop edge: the most-used apps plus a
 * persistent Home control that returns the visitor to the desktop from any app
 * or workspace view. Each item carries its working/preview status marker.
 *
 * A minimized app window stays reachable here — it is marked as minimized and
 * choosing it restores the window where it was.
 */
export default function OsDock() {
  const [minimizedKeys, setMinimizedKeys] = useState<string[]>([]);
  const { goToMode } = useModeNavigation();

  // Track which app windows are minimized so the dock can show them.
  useEffect(() => {
    const sync = () => setMinimizedKeys(minimizedWindowKeys());
    sync();
    window.addEventListener(WINDOW_EVENT, sync);
    return () => window.removeEventListener(WINDOW_EVENT, sync);
  }, []);

  return (
    <nav
      aria-label="Dock"
      data-ocid="os.dock"
      className="os2-dock flex items-center gap-1.5 p-2 md:gap-2 md:p-3"
    >
      <button
        type="button"
        data-ocid="os.dock.home_button"
        aria-label="Home — return to the desktop"
        onClick={() => goToMode("desktop")}
        className="os2-dock-item os2-focus"
      >
        <Home className="size-5" aria-hidden="true" />
      </button>
      <span
        aria-hidden="true"
        className="mx-0.5 h-8 w-px bg-[oklch(var(--os2-border))] md:mx-1"
      />
      {dockApps.map((app) => {
        const minimized = minimizedKeys.includes(app.key);
        return (
          <Link
            key={app.key}
            to={app.to}
            onClick={() => {
              if (minimized) restoreWindow(app.key);
            }}
            data-ocid={`os.dock.item.${app.key}`}
            data-minimized={minimized || undefined}
            aria-label={`${app.label} — ${app.status === "working" ? "Working" : "Preview"}${minimized ? " (minimized, choose to restore)" : ""}`}
            className="os2-dock-item os2-focus"
            activeProps={{ className: "os2-dock-item os2-dock-item-active" }}
          >
            <app.icon className="size-5" aria-hidden="true" />
            <span className="absolute right-1 top-1">
              <OsStatusMarker status={app.status} />
            </span>
            {minimized ? (
              <span
                aria-hidden="true"
                className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-[oklch(var(--os2-cyan))]"
              />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
