import { useCallback, useEffect, useState } from "react";

/**
 * SOVEREIGN OS — desktop shell preferences.
 *
 * The navigation state (rail, expanded or hidden), widget arrangement, dock visibility and Focus Mode are
 * personal display preferences, deliberately kept separate from governance and
 * identity settings. They are stored locally per workspace so a visitor's
 * arrangement persists on this device and is restored on reload.
 */

/** The desktop widgets a visitor can collapse, move and hide. */
export type WidgetKey = "workspace" | "drafts" | "apps" | "pulse";

/** The fixed widget order; a visitor may reorder but never duplicate. */
export const widgetOrder: WidgetKey[] = [
  "workspace",
  "drafts",
  "apps",
  "pulse",
];

/**
 * The left navigation state: the icon-only rail, the rail expanded with
 * labels, or hidden entirely (restored from a small edge tab).
 */
export type NavigationState = "rail" | "expanded" | "hidden";

/** Every navigation state, in toggle order. */
export const navigationStates: NavigationState[] = [
  "rail",
  "expanded",
  "hidden",
];

/** The desktop preference for one workspace. */
export interface DesktopPreference {
  /** The left navigation state. */
  navigation: NavigationState;
  /** Whether the icon-only rail is expanded to show labels (navigation). */
  sidebarExpanded: boolean;
  /** Whether the dock is shown at the desktop edge. */
  dockVisible: boolean;
  /** Whether Focus Mode is hiding the chrome and widgets. */
  focusMode: boolean;
  /** The widget order, top to bottom. */
  widgetOrder: WidgetKey[];
  /** Widgets the visitor has collapsed to their header. */
  collapsedWidgets: WidgetKey[];
  /** Widgets the visitor has hidden from the desktop. */
  hiddenWidgets: WidgetKey[];
}

/** The default desktop: icon-only rail, dock shown, every widget open. */
export const defaultDesktopPreference: DesktopPreference = {
  navigation: "rail",
  sidebarExpanded: false,
  dockVisible: true,
  focusMode: false,
  widgetOrder,
  collapsedWidgets: [],
  hiddenWidgets: [],
};

/** The localStorage key for a workspace's desktop preference. */
function storageKey(workspaceId: string): string {
  return `sovereign.os.desktop.${workspaceId}`;
}

/** The window event broadcast when any desktop preference changes. */
const DESKTOP_EVENT = "sovereign:desktop-change";

/** Keep only known widget keys, in a stable, de-duplicated order. */
function normalizeOrder(order: WidgetKey[] | undefined): WidgetKey[] {
  if (!order) return widgetOrder;
  const known = order.filter((key) => widgetOrder.includes(key));
  const missing = widgetOrder.filter((key) => !known.includes(key));
  return [...known, ...missing];
}

/** Keep only known widget keys. */
function normalizeKeys(keys: WidgetKey[] | undefined): WidgetKey[] {
  if (!keys) return [];
  return keys.filter((key) => widgetOrder.includes(key));
}

function isNavigationState(value: unknown): value is NavigationState {
  return value === "rail" || value === "expanded" || value === "hidden";
}

/** The navigation state, migrating a stored sidebarExpanded preference. */
function normalizeNavigation(
  parsed: Partial<DesktopPreference>,
): NavigationState {
  if (isNavigationState(parsed.navigation)) return parsed.navigation;
  return parsed.sidebarExpanded ? "expanded" : "rail";
}

/** A preference with sidebarExpanded kept in step with the navigation. */
function withNavigation(
  preference: DesktopPreference,
  navigation: NavigationState,
): DesktopPreference {
  return {
    ...preference,
    navigation,
    sidebarExpanded: navigation === "expanded",
  };
}

/** Read a stored preference, falling back to the default on any problem. */
function readPreference(workspaceId: string): DesktopPreference {
  if (typeof window === "undefined") return defaultDesktopPreference;
  try {
    const raw = window.localStorage.getItem(storageKey(workspaceId));
    if (!raw) return defaultDesktopPreference;
    const parsed = JSON.parse(raw) as Partial<DesktopPreference>;
    const navigation = normalizeNavigation(parsed);
    return {
      navigation,
      sidebarExpanded: navigation === "expanded",
      dockVisible: parsed.dockVisible ?? defaultDesktopPreference.dockVisible,
      focusMode: parsed.focusMode ?? defaultDesktopPreference.focusMode,
      widgetOrder: normalizeOrder(parsed.widgetOrder),
      collapsedWidgets: normalizeKeys(parsed.collapsedWidgets),
      hiddenWidgets: normalizeKeys(parsed.hiddenWidgets),
    };
  } catch {
    return defaultDesktopPreference;
  }
}

/**
 * The desktop preference for a workspace, with instant apply. Every setter
 * updates the preference and persists it locally, so the arrangement is
 * restored on reload.
 */
export function useDesktopPreferences(workspaceId: string) {
  const [preference, setPreference] = useState<DesktopPreference>(() =>
    readPreference(workspaceId),
  );

  // Re-read when the workspace changes so each workspace keeps its own layout.
  useEffect(() => {
    setPreference(readPreference(workspaceId));
  }, [workspaceId]);

  // Follow changes made elsewhere (e.g. the workspace shell) so the rail, dock
  // and widgets stay in sync across surfaces showing the same workspace.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ workspaceId: string }>).detail;
      if (detail?.workspaceId === workspaceId) {
        setPreference(readPreference(workspaceId));
      }
    };
    window.addEventListener(DESKTOP_EVENT, listener);
    return () => window.removeEventListener(DESKTOP_EVENT, listener);
  }, [workspaceId]);

  const persist = useCallback(
    (next: DesktopPreference) => {
      setPreference(next);
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(
          storageKey(workspaceId),
          JSON.stringify(next),
        );
      } catch {
        // A storage failure never blocks the in-memory preference.
      }
      window.dispatchEvent(
        new CustomEvent(DESKTOP_EVENT, { detail: { workspaceId } }),
      );
    },
    [workspaceId],
  );

  /** Rail ↔ expanded; a hidden navigation is restored to the rail. */
  const toggleSidebar = useCallback(
    () =>
      persist(
        withNavigation(
          preference,
          preference.navigation === "rail" ? "expanded" : "rail",
        ),
      ),
    [persist, preference],
  );

  const setSidebarExpanded = useCallback(
    (sidebarExpanded: boolean) =>
      persist(
        withNavigation(preference, sidebarExpanded ? "expanded" : "rail"),
      ),
    [persist, preference],
  );

  const setNavigation = useCallback(
    (navigation: NavigationState) =>
      persist(withNavigation(preference, navigation)),
    [persist, preference],
  );

  const hideNavigation = useCallback(
    () => persist(withNavigation(preference, "hidden")),
    [persist, preference],
  );

  /** Restore a hidden navigation to the rail (or keep the current state). */
  const restoreNavigation = useCallback(
    () =>
      persist(
        withNavigation(
          preference,
          preference.navigation === "hidden" ? "rail" : preference.navigation,
        ),
      ),
    [persist, preference],
  );

  const toggleDock = useCallback(
    () => persist({ ...preference, dockVisible: !preference.dockVisible }),
    [persist, preference],
  );

  const setFocusMode = useCallback(
    (focusMode: boolean) => persist({ ...preference, focusMode }),
    [persist, preference],
  );

  const toggleWidgetCollapsed = useCallback(
    (key: WidgetKey) => {
      const collapsed = preference.collapsedWidgets.includes(key)
        ? preference.collapsedWidgets.filter((entry) => entry !== key)
        : [...preference.collapsedWidgets, key];
      persist({ ...preference, collapsedWidgets: collapsed });
    },
    [persist, preference],
  );

  const toggleWidgetHidden = useCallback(
    (key: WidgetKey) => {
      const hidden = preference.hiddenWidgets.includes(key)
        ? preference.hiddenWidgets.filter((entry) => entry !== key)
        : [...preference.hiddenWidgets, key];
      persist({ ...preference, hiddenWidgets: hidden });
    },
    [persist, preference],
  );

  const moveWidget = useCallback(
    (key: WidgetKey, direction: -1 | 1) => {
      const order = [...preference.widgetOrder];
      const index = order.indexOf(key);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= order.length) return;
      order[index] = order[target];
      order[target] = key;
      persist({ ...preference, widgetOrder: order });
    },
    [persist, preference],
  );

  const resetWidgets = useCallback(
    () =>
      persist({
        ...preference,
        widgetOrder,
        collapsedWidgets: [],
        hiddenWidgets: [],
      }),
    [persist, preference],
  );

  /** Bring every hidden widget back, keeping the visitor's saved order. */
  const restoreWidgets = useCallback(
    () => persist({ ...preference, hiddenWidgets: [] }),
    [persist, preference],
  );

  return {
    preference,
    navigation: preference.navigation,
    toggleSidebar,
    setSidebarExpanded,
    setNavigation,
    hideNavigation,
    restoreNavigation,
    toggleDock,
    setFocusMode,
    toggleWidgetCollapsed,
    toggleWidgetHidden,
    moveWidget,
    resetWidgets,
    restoreWidgets,
  };
}
