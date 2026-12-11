import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { Nation, NationId } from "@/backend";
import { PrivacyLevel } from "@/backend";
import { useSampleNationId } from "@/components/os/files/useSampleNationId";
import { sampleNation } from "@/data/sampleNation";
import { useActiveNation, useSwitchActiveNation } from "@/hooks/useEngine";
import { useMyNations } from "@/hooks/useSovereign";
import {
  closeWindow,
  getWindowMode,
  hasWindowState,
  restoreWindow,
  setWindowMode,
} from "@/hooks/useWindowState";

/**
 * SOVEREIGN OS — Living Mode / Work Mode preference and active Nation.
 *
 * Living Mode is the conversation-first surface at /os; Work Mode is the
 * existing windowed workspace at /os/work. The two modes share identity, data,
 * memory, capabilities and permissions — only the presentation changes. The
 * choice is a personal display preference, stored locally per workspace so it
 * survives reloads and is restored on this device, following the same pattern
 * as useDesktopPreferences.
 *
 * A signed-in person can belong to several Nations at once. The active Nation
 * is also a personal preference: it is remembered per account so switching
 * between Nations in Living Mode keeps each Nation's own permissions,
 * governance and data in view, and the choice survives a reload.
 */

/** The two presentation modes of the operating system. */
export type OsMode = "living" | "desktop";

/** The default mode: the calm, conversation-first Living Mode. */
export const defaultOsMode: OsMode = "living";

/** The route each mode presents. */
export const modeRoute: Record<OsMode, "/os" | "/os/work"> = {
  living: "/os",
  desktop: "/os/work",
};

/** The localStorage key for a workspace's mode preference. */
function storageKey(workspaceId: string): string {
  return `sovereign.os.mode.${workspaceId}`;
}

/** The window event broadcast when any mode preference changes. */
const MODE_EVENT = "sovereign:mode-change";

/** Read a stored mode, falling back to the default on any problem. */
function readMode(workspaceId: string): OsMode {
  if (typeof window === "undefined") return defaultOsMode;
  try {
    const raw = window.localStorage.getItem(storageKey(workspaceId));
    return raw === "living" || raw === "desktop" ? raw : defaultOsMode;
  } catch {
    return defaultOsMode;
  }
}

/**
 * The Living/Work mode for a workspace, with instant apply. Setting the mode
 * updates the preference and persists it locally, so the choice is restored on
 * reload and stays in sync across surfaces showing the same workspace.
 */
export function useLivingMode(workspaceId: string) {
  const [mode, setModeState] = useState<OsMode>(() => readMode(workspaceId));

  // Re-read when the workspace changes so each workspace keeps its own mode.
  useEffect(() => {
    setModeState(readMode(workspaceId));
  }, [workspaceId]);

  // Follow changes made elsewhere (e.g. the shell toggle) so every surface
  // showing the same workspace agrees on the active mode.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ workspaceId: string }>).detail;
      if (detail?.workspaceId === workspaceId) {
        setModeState(readMode(workspaceId));
      }
    };
    window.addEventListener(MODE_EVENT, listener);
    return () => window.removeEventListener(MODE_EVENT, listener);
  }, [workspaceId]);

  const setMode = useCallback(
    (next: OsMode) => {
      setModeState((current) => (current === next ? current : next));
      if (typeof window === "undefined") return;
      // Idempotent: an unchanged stored mode writes and broadcasts nothing.
      if (readMode(workspaceId) === next) return;
      try {
        window.localStorage.setItem(storageKey(workspaceId), next);
      } catch {
        // A storage failure never blocks the in-memory preference.
      }
      window.dispatchEvent(
        new CustomEvent(MODE_EVENT, { detail: { workspaceId } }),
      );
    },
    [workspaceId],
  );

  const toggleMode = useCallback(
    () => setMode(mode === "living" ? "desktop" : "living"),
    [mode, setMode],
  );

  return { mode, setMode, toggleMode };
}

/**
 * The one shared mode-setting navigation used by app close, Home buttons,
 * Discovery exits and the mode toggle. It records the mode for the active
 * workspace through setMode (so the mode-change broadcast fires) and then
 * moves to that mode's route, so the active mode always matches what is shown.
 * `workspaceId` overrides the resolved active workspace when a host knows it.
 */
export function useModeNavigation(workspaceId?: string) {
  const { isAuthenticated, identity } = useInternetIdentity();
  const sampleNationId = useSampleNationId();
  const { activeNation } = useActiveNationSelection(
    isAuthenticated ? (identity?.getPrincipal().toText() ?? null) : null,
  );
  const resolvedId =
    workspaceId ?? (activeNation?.id ?? sampleNationId).toString();
  const { setMode } = useLivingMode(resolvedId);
  const navigate = useNavigate();
  const router = useRouter();

  const goToMode = useCallback(
    (next: OsMode) => {
      setMode(next);
      void navigate({ to: modeRoute[next] });
    },
    [setMode, navigate],
  );

  /**
   * Return from the screen at `path` (default: the current one) to the screen
   * shown before it opened — the Living canvas, the Work desktop or the
   * previous app. Only the route changes: the shared conversation provider,
   * voice and Quiet Work are untouched. False when nothing was recorded.
   */
  const returnToPreviousScreen = useCallback(
    (path?: string): boolean => {
      const current = path ?? router.state.location.pathname;
      const previous = previousScreenOf(current);
      if (previous === null) return false;
      if (previous === modeRoute.living) setMode("living");
      else if (previous === modeRoute.desktop) setMode("desktop");
      void navigate({ to: previous });
      return true;
    },
    [setMode, navigate, router],
  );

  return { goToMode, returnToPreviousScreen };
}

/* ------------------------------------------------------------------ */
/* Shared window and mode actions — one executor for X buttons and Kin  */
/* ------------------------------------------------------------------ */

/** One window or mode action, from a window control or from Kin. */
export type WindowAction =
  | {
      kind: "close";
      /** The app whose window closes (its store entry is cleared). */
      app?: string;
      /**
       * An in-place host's own close (the Living canvas). When given, the
       * route is left alone; otherwise the previous screen is restored.
       */
      onClose?: () => void;
      /** Where to go when no previous screen was recorded (default Work). */
      fallback?: OsMode;
    }
  | { kind: "minimize"; app: string }
  | { kind: "restore"; app: string }
  | { kind: "return_to_canvas" }
  | { kind: "switch_mode"; mode: OsMode };

export type WindowActionKind = WindowAction["kind"];

/** The verified outcome of one action: what is really on screen now. */
export interface WindowActionResult {
  kind: WindowActionKind;
  ok: boolean;
  message: string;
}

/** What the executor needs from the router and mode navigation. */
export interface WindowActionDeps {
  goToMode: (mode: OsMode) => void;
  returnToPreviousScreen: (path?: string) => boolean;
  /** The pathname the router currently shows. */
  currentPath: () => string;
}

/**
 * Execute one action. Close clears the window entry and returns to the
 * previous screen (fallback goToMode); minimize and restore use the shared
 * window store; return-to-canvas and switch go through goToMode. The
 * conversation, voice and Quiet Work are never touched.
 */
export function executeWindowAction(
  action: WindowAction,
  deps: WindowActionDeps,
): void {
  switch (action.kind) {
    case "close":
      if (action.app) closeWindow(action.app);
      if (action.onClose) {
        action.onClose();
        return;
      }
      if (!deps.returnToPreviousScreen())
        deps.goToMode(action.fallback ?? "desktop");
      return;
    case "minimize":
      setWindowMode(action.app, "minimized");
      return;
    case "restore":
      restoreWindow(action.app);
      return;
    case "return_to_canvas":
      deps.goToMode("living");
      return;
    case "switch_mode":
      deps.goToMode(action.mode);
      return;
  }
}

/** Resolve once `check` holds (from the next frame on) or false on timeout. */
export function waitForScreen(
  check: () => boolean,
  timeoutMs = 1500,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(check());
      return;
    }
    const started = Date.now();
    const poll = () => {
      if (check()) {
        resolve(true);
        return;
      }
      if (Date.now() - started >= timeoutMs) {
        resolve(false);
        return;
      }
      window.setTimeout(poll, 50);
    };
    window.requestAnimationFrame(() => poll());
  });
}

/** The check that is true once an action's change is really on screen. */
export function windowActionSettled(
  action: WindowAction,
  beforePath: string,
  currentPath: () => string,
): () => boolean {
  switch (action.kind) {
    case "close": {
      const app = action.app;
      const inPlace = action.onClose !== undefined;
      return () =>
        (app === undefined || !hasWindowState(app)) &&
        (inPlace || currentPath() !== beforePath);
    }
    case "minimize":
      return () => getWindowMode(action.app) === "minimized";
    case "restore":
      return () => getWindowMode(action.app) !== "minimized";
    case "return_to_canvas":
      return () => currentPath() === modeRoute.living;
    case "switch_mode":
      return () => currentPath() === modeRoute[action.mode];
  }
}

/** A plain sentence for a verified (or failed) action. */
export function windowActionMessage(
  action: WindowAction,
  ok: boolean,
  label?: string,
): string {
  const name = label ?? ("app" in action && action.app ? action.app : "");
  const subject = name ? `${name}` : "The window";
  switch (action.kind) {
    case "close":
      return ok ? `${subject} is closed.` : `${subject} did not close.`;
    case "minimize":
      return ok ? `${subject} is minimized.` : `${subject} did not minimize.`;
    case "restore":
      return ok ? `${subject} is restored.` : `${subject} was not restored.`;
    case "return_to_canvas":
      return ok
        ? "Back on the Living canvas."
        : "The Living canvas did not open.";
    case "switch_mode": {
      const mode = action.mode === "living" ? "Living Mode" : "Work Mode";
      return ok ? `Switched to ${mode}.` : `${mode} did not open.`;
    }
  }
}

/** Execute an action, then verify the screen really changed. */
export async function runWindowAction(
  action: WindowAction,
  deps: WindowActionDeps,
  label?: string,
): Promise<WindowActionResult> {
  const beforePath = deps.currentPath();
  // Already there: nothing to change, and it is honestly the case.
  const already =
    (action.kind === "switch_mode" && beforePath === modeRoute[action.mode]) ||
    (action.kind === "return_to_canvas" && beforePath === modeRoute.living);
  if (!already) executeWindowAction(action, deps);
  const ok = already
    ? true
    : await waitForScreen(
        windowActionSettled(action, beforePath, deps.currentPath),
      );
  return {
    kind: action.kind,
    ok,
    message: windowActionMessage(action, ok, label),
  };
}

/**
 * The one shared window and mode executor as a hook, used by OsWindow,
 * InPlaceAppWindow and the shared conversation controller alike.
 */
export function useWindowActions(workspaceId?: string) {
  const { goToMode, returnToPreviousScreen } = useModeNavigation(workspaceId);
  const router = useRouter();
  const deps = useMemo<WindowActionDeps>(
    () => ({
      goToMode,
      returnToPreviousScreen,
      currentPath: () => router.state.location.pathname,
    }),
    [goToMode, returnToPreviousScreen, router],
  );
  const run = useCallback(
    (action: WindowAction, label?: string) =>
      runWindowAction(action, deps, label),
    [deps],
  );
  const execute = useCallback(
    (action: WindowAction) => executeWindowAction(action, deps),
    [deps],
  );
  return { run, execute, deps, goToMode, returnToPreviousScreen };
}

/**
 * Living-canvas directive contract. While the Living page hosts its own
 * in-place windows (this flag is true, the default), the shared controller
 * does NOT execute window_control, return_to_canvas or switch_mode on /os —
 * LivingSurfacePage's handleDirective does — and the controller only
 * verifies and reports the result. When the Living page adopts the shared
 * executor it calls setLivingHostsWindowDirectives(false) and stops
 * executing those directives itself, so nothing runs twice.
 */
let livingHostsDirectives = true;

export function setLivingHostsWindowDirectives(hosts: boolean): void {
  livingHostsDirectives = hosts;
}

export function livingHostsWindowDirectives(): boolean {
  return livingHostsDirectives;
}

/* ------------------------------------------------------------------ */
/* Screen history — where to return when an app or experience closes    */
/* ------------------------------------------------------------------ */

/** The screens visited in this tab, oldest first (bounded). */
const screenStack: string[] = [];
const SCREEN_STACK_MAX = 24;

/**
 * Record that `path` is now shown. Returning to a screen already in the
 * stack drops everything after it, so closing walks back in order.
 */
export function noteScreen(path: string) {
  const index = screenStack.lastIndexOf(path);
  if (index >= 0) {
    screenStack.splice(index + 1);
    return;
  }
  screenStack.push(path);
  if (screenStack.length > SCREEN_STACK_MAX) screenStack.shift();
}

/** The screen shown before `path` opened, or null when none was recorded. */
export function previousScreenOf(path: string): string | null {
  const index = screenStack.lastIndexOf(path);
  if (index <= 0) return null;
  return screenStack[index - 1] ?? null;
}

/**
 * Track every route change for previous-screen restoration. Mounted once in
 * the shared conversation provider, above the router outlet.
 */
export function useScreenHistory() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  useEffect(() => {
    noteScreen(pathname);
  }, [pathname]);
  return pathname;
}

/* ------------------------------------------------------------------ */
/* Active Nation — which of the caller's Nations the workspace shows   */
/* ------------------------------------------------------------------ */

/**
 * The Nations a signed-in person belongs to, and which one the workspace is
 * currently showing.
 *
 * A signed-in person can belong to several Nations. The active Nation is the
 * one the backend records for the caller, so switching is real and persists
 * across reloads. A personal conversation never defaults to the sample Nation:
 * the sample Nation is only the active Nation for a visitor with no identity,
 * or when the caller has no Nation of their own yet.
 *
 * `nations` lists the caller's own Nations (never the sample) so a switcher can
 * offer them. `selectNation` switches through the backend-authorized method and
 * reports a plain refusal reason instead of pretending the switch happened.
 */
export function useActiveNationSelection(principal: string | null) {
  const myNations = useMyNations();
  const sampleNationId = useSampleNationId();
  const activeNationQuery = useActiveNation();
  const switchNation = useSwitchActiveNation();

  const signedIn = principal !== null;

  const nations: Nation[] = useMemo(
    () => (myNations.data ?? []).filter((nation) => !nation.isSample),
    [myNations.data],
  );

  // The sample Nation, resolved from the caller's list or a read-only stand-in
  // so a visitor still lands on a real workspace id.
  const sample = useMemo<Nation>(() => {
    const fromList = (myNations.data ?? []).find((nation) => nation.isSample);
    if (fromList) return fromList;
    return {
      id: sampleNationId,
      name: sampleNation.name,
      region: sampleNation.region,
      governanceModel: sampleNation.governanceModel,
      privacyLevel: PrivacyLevel.privateToMembers,
      isSample: true,
      shortDescription: sampleNation.shortDescription,
      openToCollaboration: sampleNation.openToCollaboration,
      timestamp: 0n,
    };
  }, [myNations.data, sampleNationId]);

  // The active Nation: the backend's persisted selection when the caller is
  // signed in and has one, otherwise the caller's first own Nation, otherwise
  // the sample Nation for a visitor with nothing of their own.
  const activeNation = useMemo<Nation | null>(() => {
    if (!signedIn) return sample;
    const persisted = activeNationQuery.data;
    if (persisted) return persisted;
    if (nations.length > 0) return nations[0];
    return sample;
  }, [signedIn, activeNationQuery.data, nations, sample]);

  const selectNation = useCallback(
    (nationId: NationId) => {
      if (!signedIn) return;
      switchNation.mutate(nationId);
    },
    [signedIn, switchNation],
  );

  return {
    nations,
    activeNation,
    selectNation,
    switching: switchNation.isPending,
    switchError:
      switchNation.data && switchNation.data.__kind__ === "refused"
        ? switchNation.data.refused.message
        : null,
    isLoading: myNations.isLoading || activeNationQuery.isLoading,
  };
}
