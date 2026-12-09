import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { Nation, NationId } from "@/backend";
import { PrivacyLevel } from "@/backend";
import { useSampleNationId } from "@/components/os/files/useSampleNationId";
import { sampleNation } from "@/data/sampleNation";
import { useActiveNation, useSwitchActiveNation } from "@/hooks/useEngine";
import { useMyNations } from "@/hooks/useSovereign";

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
      setModeState(next);
      if (typeof window === "undefined") return;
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

  const goToMode = useCallback(
    (next: OsMode) => {
      setMode(next);
      void navigate({ to: modeRoute[next] });
    },
    [setMode, navigate],
  );

  return { goToMode };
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
