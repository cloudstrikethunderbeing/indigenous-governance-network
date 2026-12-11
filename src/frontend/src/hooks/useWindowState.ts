import { useCallback, useEffect, useState } from "react";

/**
 * SOVEREIGN OS — floating window state.
 *
 * A window can be open, minimized or maximized. Minimizing remembers the mode
 * the window was in (open or maximized) so restoring returns it exactly where
 * it was. The state is shared across surfaces (the window chrome, the dock and
 * the minimized-window tray) through a window event, mirroring the
 * desktop-preference pattern. It is a per-session display preference, kept
 * separate from governance and identity settings.
 *
 * Closing a window clears its state so reopening the app starts fresh.
 */

/** The display state of one floating app window. */
export type WindowMode = "open" | "minimized" | "maximized";

/**
 * The window event broadcast when any window state changes. Pages (such as
 * the Living canvas) may listen to mirror the shared store; detail carries
 * `{ appKey, mode }`, where a closed window reports mode "open".
 */
export const WINDOW_EVENT = "sovereign:window-change";

/** The in-memory window state, keyed by app key. */
const windowState = new Map<string, WindowMode>();

/** The mode each minimized window returns to when restored. */
const restoreTargets = new Map<string, Exclude<WindowMode, "minimized">>();

/** Read the current mode for an app, defaulting to open. */
export function getWindowMode(appKey: string): WindowMode {
  return windowState.get(appKey) ?? "open";
}

/** Set the mode for an app and notify every listener. */
export function setWindowMode(appKey: string, mode: WindowMode): void {
  // Idempotent: an unchanged mode writes nothing and broadcasts nothing, so a
  // listener that re-applies the current mode can never start an event loop.
  if (windowState.get(appKey) === mode) return;
  if (mode === "minimized") {
    const current = getWindowMode(appKey);
    restoreTargets.set(appKey, current === "maximized" ? "maximized" : "open");
  } else {
    restoreTargets.delete(appKey);
  }
  windowState.set(appKey, mode);
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(WINDOW_EVENT, { detail: { appKey, mode } }),
  );
}

/**
 * Restore a minimized window to the mode it had before it was minimized.
 * A window that is not minimized is left untouched.
 */
export function restoreWindow(appKey: string): void {
  if (getWindowMode(appKey) !== "minimized") return;
  setWindowMode(appKey, restoreTargets.get(appKey) ?? "open");
}

/**
 * Close an app window: drop its state entirely so the next open starts fresh
 * (open, not minimized or maximized) and the tray no longer lists it.
 */
export function closeWindow(appKey: string): void {
  // Idempotent: a window with no entry is already closed; nothing to emit.
  if (!windowState.has(appKey) && !restoreTargets.has(appKey)) return;
  windowState.delete(appKey);
  restoreTargets.delete(appKey);
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(WINDOW_EVENT, { detail: { appKey, mode: "open" } }),
  );
}

/** Whether the store holds an entry for an app (it was minimized/maximized). */
export function hasWindowState(appKey: string): boolean {
  return windowState.has(appKey);
}

/** Subscribe to every window change; returns the unsubscribe function. */
export function subscribeWindowState(
  listener: (change: { appKey: string; mode: WindowMode }) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<{ appKey: string; mode: WindowMode }>)
      .detail;
    if (detail?.appKey) listener(detail);
  };
  window.addEventListener(WINDOW_EVENT, handler);
  return () => window.removeEventListener(WINDOW_EVENT, handler);
}

/** Every app key whose window is currently minimized, for the tray and dock. */
export function minimizedWindowKeys(): string[] {
  const keys: string[] = [];
  windowState.forEach((mode, key) => {
    if (mode === "minimized") keys.push(key);
  });
  return keys;
}

/**
 * The window mode for one app, with instant apply. The setters update the
 * shared state so the tray, the dock and the window chrome stay in sync.
 */
export function useWindowState(appKey: string) {
  const [mode, setMode] = useState<WindowMode>(() => getWindowMode(appKey));

  // Follow changes made elsewhere (e.g. the tray restoring a window).
  useEffect(() => {
    setMode(getWindowMode(appKey));
    if (typeof window === "undefined") return;
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ appKey: string }>).detail;
      if (detail?.appKey !== appKey) return;
      const next = getWindowMode(appKey);
      setMode((current) => (current === next ? current : next));
    };
    window.addEventListener(WINDOW_EVENT, listener);
    return () => window.removeEventListener(WINDOW_EVENT, listener);
  }, [appKey]);

  const minimize = useCallback(
    () => setWindowMode(appKey, "minimized"),
    [appKey],
  );
  const maximize = useCallback(
    () => setWindowMode(appKey, "maximized"),
    [appKey],
  );
  const restore = useCallback(() => restoreWindow(appKey), [appKey]);
  const toggleMaximize = useCallback(
    () =>
      setWindowMode(
        appKey,
        getWindowMode(appKey) === "maximized" ? "open" : "maximized",
      ),
    [appKey],
  );
  const close = useCallback(() => closeWindow(appKey), [appKey]);

  return { mode, minimize, maximize, restore, toggleMaximize, close };
}
