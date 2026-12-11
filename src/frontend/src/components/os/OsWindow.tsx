import { Home, Maximize2, Minimize2, Minus, RotateCcw, X } from "lucide-react";
import type { ReactNode } from "react";

import OsStatusMarker from "@/components/os/OsStatusMarker";
import type { OsApp } from "@/components/os/appRegistry";
import { useWindowActions } from "@/hooks/useLivingMode";
import { useWindowState } from "@/hooks/useWindowState";

/**
 * An app window: a frosted floating card with a chrome bar carrying the app
 * title, its working/preview status, and Home, minimize, maximize/restore and
 * close controls.
 *
 * - Minimize collapses the body and leaves the chrome bar visible and
 *   clickable, with a Restore control, so the header never appears frozen.
 * - Maximize fills the workspace; restore returns the previous size.
 * - Close dismisses the window, clears its state and returns to the screen
 *   shown before it opened, so reopening the app starts fresh.
 *
 * The body is the app's own content.
 */
export default function OsWindow({
  app,
  children,
}: {
  app: OsApp;
  children: ReactNode;
}) {
  const { mode, toggleMaximize } = useWindowState(app.key);
  // The one shared executor: Kin's window and mode directives run the same.
  const { execute } = useWindowActions();
  const minimized = mode === "minimized";
  const maximized = mode === "maximized";

  // Close returns to the screen shown before this app opened (the Living
  // canvas, the Work desktop or the previous app); the desktop is the
  // fallback when nothing was recorded. The conversation is never touched.
  function closeWindow() {
    execute({ kind: "close", app: app.key, fallback: "desktop" });
  }

  return (
    <section
      data-ocid={`os.window.${app.key}`}
      data-window-mode={mode}
      aria-label={`${app.label} window`}
      className={`os2-window ${minimized ? "os2-window-minimized" : ""} ${
        maximized ? "os2-window-maximized" : ""
      }`}
    >
      <header className="os2-window-chrome">
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[oklch(var(--os2-cyan-soft))] text-[oklch(var(--os2-cyan))]"
          aria-hidden="true"
        >
          <app.icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="os2-window-title truncate">{app.label}</h1>
          <p className="truncate text-xs text-[oklch(var(--os2-muted))]">
            {minimized
              ? "Minimized — choose Restore to reopen"
              : app.description}
          </p>
        </div>
        <span className="hidden items-center gap-1.5 sm:flex">
          <OsStatusMarker status={app.status} />
          <span className="text-stamp text-[oklch(var(--os2-muted))]">
            {app.status === "working" ? "Working" : "Preview"}
          </span>
        </span>
        {minimized ? (
          <button
            type="button"
            data-ocid={`os.window.restore_button.${app.key}`}
            aria-label={`Restore ${app.label}`}
            onClick={() => execute({ kind: "restore", app: app.key })}
            className="os2-window-control os2-window-control-restore os2-focus"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span className="hidden text-xs font-medium sm:inline">
              Restore
            </span>
          </button>
        ) : (
          <>
            <button
              type="button"
              data-ocid={`os.window.home_button.${app.key}`}
              aria-label="Home — return to the desktop"
              onClick={() => execute({ kind: "switch_mode", mode: "desktop" })}
              className="os2-window-control os2-focus"
            >
              <Home className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-ocid={`os.window.minimize_button.${app.key}`}
              aria-label={`Minimize ${app.label}`}
              onClick={() => execute({ kind: "minimize", app: app.key })}
              className="os2-window-control os2-focus"
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-ocid={`os.window.maximize_button.${app.key}`}
              aria-label={
                maximized ? `Restore ${app.label}` : `Maximize ${app.label}`
              }
              aria-pressed={maximized}
              onClick={toggleMaximize}
              className="os2-window-control os2-focus"
            >
              {maximized ? (
                <Minimize2 className="size-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="size-4" aria-hidden="true" />
              )}
            </button>
          </>
        )}
        <button
          type="button"
          data-ocid={`os.window.close_button.${app.key}`}
          aria-label={`Close ${app.label}`}
          onClick={closeWindow}
          className="os2-window-control os2-window-control-close os2-focus"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>
      {minimized ? null : (
        <div
          data-ocid={`os.window.content.${app.key}`}
          className="os2-window-body p-4 md:p-6"
        >
          {children}
        </div>
      )}
    </section>
  );
}
