import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  EyeOff,
  Focus,
  HelpCircle,
  LayoutGrid,
  Loader2,
  MonitorPlay,
  PanelLeft,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  type ComponentType,
  type MouseEvent,
  type MutableRefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { ExhibitionSessionState } from "@/backend";
import OsAccountControl from "@/components/os/OsAccountControl";
import OsDock from "@/components/os/OsDock";
import OsDrawer from "@/components/os/OsDrawer";
import OsHelpPanel from "@/components/os/OsHelpPanel";
import OsIntroModal from "@/components/os/OsIntroModal";
import OsMobileBar from "@/components/os/OsMobileBar";
import OsSidebar from "@/components/os/OsSidebar";
import OsWallpaper from "@/components/os/OsWallpaper";
import AppsWidget from "@/components/os/desktop/AppsWidget";
import DraftsWidget from "@/components/os/desktop/DraftsWidget";
import OsWidget, { OsWidgetRestore } from "@/components/os/desktop/OsWidget";
import WorkspaceWidget from "@/components/os/desktop/WorkspaceWidget";
import { useSampleNationId } from "@/components/os/files/useSampleNationId";
import { markIntroSeen, resetIntro } from "@/components/os/introState";
import ExhibitionModeControl from "@/components/os/living/ExhibitionModeControl";
import { usePresentationSurface } from "@/components/os/living/KinFloatingOrb";
import LivingModeToggle from "@/components/os/living/LivingModeToggle";
import CommunityPulse from "@/components/os/pulse/CommunityPulse";
import GuidedDiscoveryPlayer from "@/components/os/tour/GuidedDiscoveryPlayer";
import {
  discovery,
  getDiscoveryState,
  useDiscoveryState,
} from "@/components/os/tour/discoveryStore";
import { TOUR_START_EVENT, markTourSeen } from "@/components/os/tour/tourState";
import type { TourAppKey } from "@/components/os/tour/tourSteps";
import ProjectionMode from "@/components/os/welcome/ProjectionMode";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { sampleNation } from "@/data/sampleNation";
import {
  type WidgetKey,
  useDesktopPreferences,
} from "@/hooks/useDesktopPreferences";
import {
  exhibitionActionOf,
  useSetExhibitionMode,
} from "@/hooks/useFutureConcepts";
import {
  useActivateUndripFramework,
  useDeactivateUndripFramework,
  useMyExhibitionSessions,
} from "@/hooks/useLivingIntelligence";
import {
  useActiveNationSelection,
  useWindowActions,
} from "@/hooks/useLivingMode";
import { useHasExhibitionAccess, useIsCallerAdmin } from "@/hooks/useQueries";
import {
  useConversationSurface,
  useSharedConversation,
} from "@/hooks/useSharedConversation";
import {
  closeWindow,
  hasWindowState,
  restoreWindow,
  setWindowMode,
  subscribeWindowState,
} from "@/hooks/useWindowState";
import CalendarAppPage from "@/pages/os/CalendarAppPage";
import DiscussionsAppPage from "@/pages/os/DiscussionsAppPage";
import GovernanceAppPage from "@/pages/os/GovernanceAppPage";
import MembersAppPage from "@/pages/os/MembersAppPage";
import ProjectsAppPage from "@/pages/os/ProjectsAppPage";
import TreasuryAppPage from "@/pages/os/TreasuryAppPage";

/** The real Work Mode app windows each Discovery scene opens. */
const SCENE_APP_WINDOWS: Record<TourAppKey, ComponentType> = {
  projects: ProjectsAppPage,
  discussions: DiscussionsAppPage,
  members: MembersAppPage,
  governance: GovernanceAppPage,
  treasury: TreasuryAppPage,
  calendar: CalendarAppPage,
};

/**
 * The app windows Discovery opens on a host that stays on screen (the
 * desktop, the public demo and their full-screen presentations). Each scene
 * replaces the previous scene's windows, and every window closes when
 * Discovery leaves the screen by any path. The windows show the isolated
 * Guardian Program demo records while Discovery runs.
 */
export function useSceneAppWindows() {
  const active = useDiscoveryState().active;
  const [scene, setScene] = useState<{ key: string; apps: TourAppKey[] }>({
    key: "",
    apps: [],
  });
  const appsRef = useRef<TourAppKey[]>([]);
  // Synced after commit (declared first so later effects read the current
  // list); render itself never writes refs or state.
  useEffect(() => {
    appsRef.current = scene.apps;
  }, [scene.apps]);

  const openApp = useCallback((app: TourAppKey) => {
    const state = getDiscoveryState();
    const key = `${state.runId}:${state.stepIndex}`;
    restoreWindow(app);
    // A store entry lets Kin's shared close/minimize/restore find the window.
    if (!hasWindowState(app)) setWindowMode(app, "open");
    setScene((current) => {
      if (current.key !== key) return { key, apps: [app] };
      return current.apps.includes(app)
        ? current
        : { key, apps: [...current.apps, app] };
    });
  }, []);

  const closeApps = useCallback(() => {
    const open = appsRef.current;
    for (const app of open) closeWindow(app);
    // Idempotent: an empty scene stays the same object (no re-render).
    setScene((current) =>
      current.key === "" && current.apps.length === 0
        ? current
        : { key: "", apps: [] },
    );
  }, []);

  const closeApp = useCallback((app: TourAppKey) => {
    closeWindow(app);
    setScene((current) =>
      current.apps.includes(app)
        ? {
            ...current,
            apps: current.apps.filter((entry) => entry !== app),
          }
        : current,
    );
  }, []);

  useEffect(() => {
    if (!active) closeApps();
  }, [active, closeApps]);

  // A scene window closed through the shared executor (an X or Home click,
  // or Kin's close) leaves the scene; the executor already cleared its entry.
  useEffect(
    () =>
      subscribeWindowState(({ appKey, mode }) => {
        // Read-only listener: it never writes the store, so it cannot re-emit.
        if (mode !== "open" || hasWindowState(appKey)) return;
        if (!appsRef.current.includes(appKey as TourAppKey)) return;
        setScene((current) =>
          current.apps.includes(appKey as TourAppKey)
            ? {
                ...current,
                apps: current.apps.filter((entry) => entry !== appKey),
              }
            : current,
        );
      }),
    [],
  );

  return { apps: scene.apps, openApp, closeApps, closeApp };
}

/**
 * The open scene windows, above the host and below the Discovery caption.
 * A window's Close and Home controls close that window in place instead of
 * leaving the page.
 */
export function SceneAppWindows({
  apps,
  onClose,
  elevated = false,
}: {
  apps: TourAppKey[];
  onClose: (app: TourAppKey) => void;
  /** Raise above a full-screen presentation. */
  elevated?: boolean;
}) {
  // The one shared executor, so these controls behave as Kin's close does.
  const { execute } = useWindowActions();
  if (apps.length === 0) return null;
  return (
    <div
      data-ocid="os.tour.scene_windows"
      className={`pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center gap-3 px-3 pb-[13rem] pt-[calc(env(safe-area-inset-top,0px)+4.5rem)] md:px-6 ${
        elevated ? "z-[72]" : "z-[35]"
      }`}
    >
      {apps.map((app) => {
        const AppWindow = SCENE_APP_WINDOWS[app];
        const interceptLeave = (event: MouseEvent<HTMLDivElement>) => {
          const control = (event.target as HTMLElement).closest(
            `[data-ocid="os.window.close_button.${app}"], [data-ocid="os.window.home_button.${app}"]`,
          );
          if (!control) return;
          event.preventDefault();
          event.stopPropagation();
          // In place: the scene window closes without leaving the page.
          execute({ kind: "close", app, onClose: () => onClose(app) });
        };
        return (
          <div
            key={app}
            className="pointer-events-auto w-full max-w-3xl"
            onClickCapture={interceptLeave}
          >
            <AppWindow />
          </div>
        );
      })}
    </div>
  );
}

/**
 * The full-screen exhibition presentation over the desktop, on the one shared
 * conversation. ProjectionMode switches that conversation into the isolated
 * Exhibition visit while mounted (projection policy, nothing retained) and
 * restores the administrator's conversation on leave. The shared voice is
 * already the narration voice, so Discovery narrates through Kin; scenes
 * open the real app windows through `openApp`.
 */
function DesktopProjection({
  onExit,
  openApp,
  closeApps,
}: {
  onExit: () => void;
  openApp: (app: TourAppKey) => void;
  closeApps: () => void;
}) {
  // The floating Kin orb steps aside while the presentation is shown.
  usePresentationSurface(true);
  return (
    <>
      <ProjectionMode onExit={onExit} openApp={openApp} closeApps={closeApps} />
    </>
  );
}

/**
 * Discovery on the desktop, narrated through the one shared conversation and
 * its live voice, so the same conversation and voice continue between Living
 * and Work Mode. When that voice is already connected the tour narrates
 * through it; otherwise the session starts only from the tour start gesture
 * (`startRef`) for a signed-in person, and without a session captions and
 * caption reading time drive the scenes. Only a session the tour itself
 * started ends when Discovery leaves the screen.
 */
function DesktopDiscovery({
  signedIn,
  active,
  startRef,
  openApp,
  closeApps,
}: {
  signedIn: boolean;
  active: boolean;
  startRef: MutableRefObject<(() => void) | null>;
  openApp: (app: TourAppKey) => void;
  closeApps: () => void;
}) {
  // The desktop is a personal surface: no Nation scope, default access.
  useConversationSurface({ nation: null });
  // The floating Kin orb steps aside while Discovery presents.
  usePresentationSurface(active);
  const { controller, voice } = useSharedConversation();
  const { startPresentation } = controller;
  const startedRef = useRef(false);
  // Narrow inputs so these effects rerun only when the values they read
  // change, not whenever the shared voice object is recreated.
  const voiceActive = voice.active;
  const realtimeSupported = voice.realtimeSupported;
  const stopVoice = voice.stop;

  useEffect(() => {
    startRef.current = () => {
      if (!signedIn || voiceActive || !realtimeSupported) return;
      startedRef.current = true;
      // Output-only presentation voice through the controller.
      startPresentation();
    };
    return () => {
      startRef.current = null;
    };
  }, [startRef, signedIn, voiceActive, realtimeSupported, startPresentation]);

  useEffect(() => {
    if (active || !startedRef.current) return;
    startedRef.current = false;
    if (voiceActive) stopVoice();
  }, [active, voiceActive, stopVoice]);

  return (
    <>
      {active ? (
        <GuidedDiscoveryPlayer
          surface="desktop"
          voice={voice}
          quietWork={controller.quietWork}
          openApp={openApp}
          closeApps={closeApps}
          onExit={markTourSeen}
        />
      ) : null}
    </>
  );
}

/**
 * The SOVEREIGN OS desktop — the primary product surface. A cinematic desktop
 * with a wallpaper ground, an icon-only rail that expands to labels, a dock,
 * and four widgets (workspace, drafts, apps, Community Pulse) the visitor can
 * collapse, move and hide. The drafts widget reads and writes the same backend
 * records Living Mode shows, so an edit made here continues in conversation.
 * Focus Mode hides the chrome and widgets in one action. Reachable without
 * signing in.
 */
export default function OsDesktopPage() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  // The introduction opens here only when replayed from Help.
  const [introOpen, setIntroOpen] = useState(false);
  // Discovery is one shared store: whether the tour is on screen comes from it,
  // so the X, Ask the companion, Exit, Escape and the final step all restore
  // the dock and controls, and a tour paused on Living shows here paused.
  const discoveryState = useDiscoveryState();
  const tourOpen = discoveryState.active;
  const [presenting, setPresenting] = useState(false);
  // The sample Nation id is a backend-owned sentinel, so it is resolved from
  // the backend rather than assumed. Work Mode always shows the sample Nation
  // workspace, independent of sign-in state and of any Nation the signed-in
  // person created through the launcher, so every desktop surface — wallpaper,
  // preferences, widgets, drawer and apps — reads this same id.
  const sampleNationId = useSampleNationId();
  const desktop = useDesktopPreferences(sampleNationId.toString());
  const { preference } = desktop;
  const focusMode = preference.focusMode;
  /** Starts the desktop narration voice session inside the tour start tap. */
  const narrationStartRef = useRef<(() => void) | null>(null);

  /** Open Discovery; a run already in progress (or paused) is kept. */
  const startTour = useCallback(() => {
    setHelpOpen(false);
    setDrawerOpen(false);
    if (!getDiscoveryState().active) discovery.start(0);
  }, []);

  /** Start Discovery from the first step, restarting any current run. */
  const restartTour = useCallback(() => {
    setHelpOpen(false);
    setDrawerOpen(false);
    discovery.start(0);
    // The tap is the gesture that starts the narration voice session.
    narrationStartRef.current?.();
  }, []);

  // The real app windows Discovery opens, shared by the inline tour and the
  // full-screen presentation.
  const sceneWindows = useSceneAppWindows();

  // Apps open through the one shared opener (access checked there), and Kin
  // knows which Work windows are on screen.
  const { controller: sharedController, openAppByKey } =
    useSharedConversation();
  const { reportOpenWindows } = sharedController;
  const sceneKey = sceneWindows.apps.join("|");
  useEffect(() => {
    reportOpenWindows(sceneKey ? sceneKey.split("|") : []);
  }, [reportOpenWindows, sceneKey]);
  useEffect(() => () => reportOpenWindows([]), [reportOpenWindows]);
  // Any surface (welcome screen, Help) can ask the desktop to start the tour.
  useEffect(() => {
    const onStart = () => startTour();
    window.addEventListener(TOUR_START_EVENT, onStart);
    return () => window.removeEventListener(TOUR_START_EVENT, onStart);
  }, [startTour]);

  // Exhibition Mode is administrator-only and checked on the server. Starting
  // it opens the real exhibition session and presents the full-screen
  // projection; the idle timer then replays the shared tour.
  const { isAuthenticated, identity } = useInternetIdentity();
  // The Living/Work mode preference is keyed by the active Nation workspace,
  // the same key Living Mode writes, so the toggle shows the real mode.
  const { activeNation } = useActiveNationSelection(
    isAuthenticated ? (identity?.getPrincipal().toText() ?? null) : null,
  );
  const modeWorkspaceId = (activeNation?.id ?? sampleNationId).toString();
  const adminQuery = useIsCallerAdmin();
  const isAdmin = adminQuery.data === true;
  // Exhibition entry points open to administrators and Exhibition-access
  // holders; the UNDRIP framework stays administrator-only.
  const accessQuery = useHasExhibitionAccess();
  const hasAccess = accessQuery.data === true;
  const accessLost = accessQuery.data === false;
  const queryClient = useQueryClient();
  const sessions = useMyExhibitionSessions();
  const setExhibition = useSetExhibitionMode();
  const activateUndrip = useActivateUndripFramework();
  const deactivateUndrip = useDeactivateUndripFramework();
  const [exhibitionNotice, setExhibitionNotice] = useState<string | null>(null);

  const activeSession =
    (sessions.data ?? []).find(
      (session) => session.state !== ExhibitionSessionState.closed,
    ) ?? null;
  const exhibitionOn = activeSession !== null;
  const exhibitionBusy =
    setExhibition.isPending ||
    activateUndrip.isPending ||
    deactivateUndrip.isPending;

  const refreshSessions = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: ["livingIntelligence", "exhibitionSessions"],
    });
  }, [queryClient]);

  const startExhibition = useCallback(() => {
    setExhibitionNotice(null);
    const start = () =>
      setExhibition.mutate(exhibitionActionOf("start", "Exhibition Mode"), {
        onSuccess: (message) => {
          setExhibitionNotice(message);
          refreshSessions();
          setPresenting(true);
        },
        onError: (error) =>
          setExhibitionNotice(
            error instanceof Error
              ? error.message
              : "Exhibition Mode could not be started.",
          ),
      });
    // The UNDRIP framework activates for the administrator only; the server
    // then decides whether Exhibition Mode may start.
    if (isAdmin) activateUndrip.mutate(undefined, { onSettled: start });
    else start();
  }, [isAdmin, activateUndrip, setExhibition, refreshSessions]);

  const stopExhibition = useCallback(() => {
    setExhibitionNotice(null);
    setPresenting(false);
    setExhibition.mutate(exhibitionActionOf("stop"), {
      onSuccess: (message) => {
        setExhibitionNotice(message);
        refreshSessions();
        if (isAdmin) deactivateUndrip.mutate(undefined);
      },
      onError: (error) =>
        setExhibitionNotice(
          error instanceof Error
            ? error.message
            : "Exhibition Mode could not be stopped.",
        ),
    });
  }, [isAdmin, setExhibition, deactivateUndrip, refreshSessions]);

  /**
   * The presentation has left full screen. ProjectionMode's single,
   * idempotent exit has already stopped the session, ended Discovery and
   * closed the scene windows, so the host only restores its controls (the
   * Guided tour restarts immediately) and refreshes the session list.
   */
  const exitPresentation = useCallback(() => {
    setPresenting(false);
    refreshSessions();
    if (isAdmin) deactivateUndrip.mutate(undefined);
  }, [isAdmin, refreshSessions, deactivateUndrip]);

  // Access revoked while presenting: unmounting the projection runs its
  // existing exit, restoring the personal workspace.
  useEffect(() => {
    if (accessLost) setPresenting(false);
  }, [accessLost]);

  // Guided Discovery starts only when a visitor or operator chooses it: an
  // idle desktop never starts it, even with an exhibition session on.
  const exhibition = {
    enabled: exhibitionOn,
    toggle: exhibitionOn ? stopExhibition : startExhibition,
    stop: stopExhibition,
  };

  const visibleWidgets = preference.widgetOrder.filter(
    (key) => !preference.hiddenWidgets.includes(key),
  );
  const hasHiddenWidgets = preference.hiddenWidgets.length > 0;

  function renderWidget(key: WidgetKey) {
    const index = visibleWidgets.indexOf(key);
    const collapsed = preference.collapsedWidgets.includes(key);
    const common = {
      widgetKey: key,
      collapsed,
      canMoveUp: index > 0,
      canMoveDown: index < visibleWidgets.length - 1,
      onToggleCollapsed: () => desktop.toggleWidgetCollapsed(key),
      onHide: () => desktop.toggleWidgetHidden(key),
      onMoveUp: () => desktop.moveWidget(key, -1),
      onMoveDown: () => desktop.moveWidget(key, 1),
    };
    if (key === "workspace") {
      return (
        <OsWidget key={key} {...common}>
          <WorkspaceWidget />
        </OsWidget>
      );
    }
    if (key === "drafts") {
      return (
        <OsWidget key={key} {...common}>
          <DraftsWidget activeNationId={sampleNationId} />
        </OsWidget>
      );
    }
    if (key === "apps") {
      return (
        <OsWidget key={key} {...common}>
          <AppsWidget />
        </OsWidget>
      );
    }
    // The Community Pulse widget shows current governance activity, the open
    // community challenge and ways to contribute, all drawn from the workspace.
    return (
      <OsWidget key={key} {...common}>
        <CommunityPulse />
      </OsWidget>
    );
  }

  return (
    <div className="os2-desktop relative flex min-h-dvh flex-col">
      <OsWallpaper workspaceId={sampleNationId.toString()} />
      <div className="relative z-10 flex flex-1">
        {focusMode ? null : (
          <OsSidebar
            navigation={desktop.navigation}
            onToggle={desktop.toggleSidebar}
            onHide={desktop.hideNavigation}
            onRestore={desktop.restoreNavigation}
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {focusMode ? null : (
            <header
              data-ocid="os.desktop_header"
              className="sticky top-0 z-30 border-b border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-chrome))] backdrop-blur-xl"
            >
              <div className="flex flex-wrap items-center gap-2 px-3 py-3 sm:flex-nowrap sm:px-4 md:gap-3 md:px-6">
                <div className="min-w-[7rem] flex-1 sm:min-w-0">
                  <p className="text-stamp text-[oklch(var(--os2-cyan))]">
                    SOVEREIGN OS
                  </p>
                  <h1 className="truncate font-display text-lg font-medium tracking-tight text-[oklch(var(--os2-foreground))] md:text-xl">
                    Desktop
                  </h1>
                </div>
                <span
                  data-ocid="os.desktop_nation_chip"
                  className="hidden items-center gap-2 rounded-full border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface)/0.7)] py-1 pl-2 pr-3 sm:flex"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-6 items-center justify-center rounded-full bg-[oklch(var(--os2-cyan))] font-mono text-[0.6rem] font-semibold text-[oklch(var(--os2-ground-deep))]"
                  >
                    CR
                  </span>
                  <span className="max-w-[9rem] truncate text-xs font-medium text-[oklch(var(--os2-foreground))]">
                    {sampleNation.name}
                  </span>
                </span>
                <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1 sm:flex-nowrap sm:gap-2 md:gap-3">
                  <div className="shrink-0">
                    <LivingModeToggle workspaceId={modeWorkspaceId} />
                  </div>
                  <div className="shrink-0">
                    <ExhibitionModeControl variant="desktop" />
                  </div>
                  <div className="shrink-0">
                    <OsAccountControl />
                  </div>
                  <button
                    type="button"
                    data-ocid="os.desktop_apps_button"
                    aria-label="Open all apps"
                    aria-haspopup="dialog"
                    onClick={() => setDrawerOpen(true)}
                    className="os2-focus flex size-11 shrink-0 items-center justify-center rounded-lg text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] hover:text-[oklch(var(--os2-foreground))]"
                  >
                    <LayoutGrid className="size-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-ocid="os.desktop_help_button"
                    aria-label="Help"
                    onClick={() => setHelpOpen(true)}
                    className="os2-focus flex size-11 shrink-0 items-center justify-center rounded-lg text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] hover:text-[oklch(var(--os2-foreground))]"
                  >
                    <HelpCircle className="size-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-ocid="os.focus_mode_button"
                    aria-pressed={focusMode}
                    aria-label="Enter Focus Mode"
                    onClick={() => desktop.setFocusMode(true)}
                    className="os2-focus flex size-11 shrink-0 items-center justify-center rounded-lg text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] hover:text-[oklch(var(--os2-foreground))]"
                  >
                    <Focus className="size-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </header>
          )}

          <main
            data-ocid="page.os_desktop"
            className="flex-1 px-4 py-6 pb-28 md:px-6 md:py-8 md:pb-32"
          >
            <div className="mx-auto max-w-6xl space-y-4 md:space-y-6">
              {focusMode ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    data-ocid="os.focus_exit_button"
                    onClick={() => desktop.setFocusMode(false)}
                    className="os2-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface)/0.8)] px-4 text-sm font-medium text-[oklch(var(--os2-foreground))] backdrop-blur-xl transition-smooth hover:border-[oklch(var(--os2-cyan)/0.5)]"
                  >
                    <Focus className="size-4" aria-hidden="true" />
                    Exit Focus Mode
                  </button>
                </div>
              ) : null}

              {focusMode ? null : (
                <>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      data-ocid="os.dock_toggle_button"
                      aria-pressed={preference.dockVisible}
                      onClick={desktop.toggleDock}
                      className="os2-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface)/0.6)] px-4 text-xs font-medium text-[oklch(var(--os2-muted))] transition-smooth hover:text-[oklch(var(--os2-foreground))]"
                    >
                      {preference.dockVisible ? (
                        <Eye className="size-3.5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="size-3.5" aria-hidden="true" />
                      )}
                      {preference.dockVisible ? "Dock shown" : "Dock hidden"}
                    </button>
                    <button
                      type="button"
                      data-ocid="os.sidebar_toggle_button"
                      aria-pressed={preference.sidebarExpanded}
                      onClick={desktop.toggleSidebar}
                      className="os2-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface)/0.6)] px-4 text-xs font-medium text-[oklch(var(--os2-muted))] transition-smooth hover:text-[oklch(var(--os2-foreground))]"
                    >
                      <PanelLeft className="size-3.5" aria-hidden="true" />
                      {preference.navigation === "expanded"
                        ? "Labels shown"
                        : preference.navigation === "hidden"
                          ? "Navigation hidden"
                          : "Icons only"}
                    </button>
                    {hasHiddenWidgets ? (
                      <OsWidgetRestore onRestore={desktop.restoreWidgets} />
                    ) : null}
                    <button
                      type="button"
                      data-ocid="os.tour.start_button"
                      onClick={restartTour}
                      className="os2-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[oklch(var(--os2-cyan)/0.5)] bg-[oklch(var(--os2-cyan-soft))] px-4 text-xs font-semibold text-[oklch(var(--os2-cyan))] transition-smooth hover:opacity-90"
                    >
                      <Play className="size-3.5" aria-hidden="true" />
                      Guided tour
                    </button>
                    {isAuthenticated && hasAccess ? (
                      <button
                        type="button"
                        data-ocid="os.exhibition.toggle_button"
                        aria-pressed={exhibition.enabled}
                        disabled={exhibitionBusy}
                        onClick={exhibition.toggle}
                        className="os2-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface)/0.6)] px-4 text-xs font-medium text-[oklch(var(--os2-muted))] transition-smooth hover:text-[oklch(var(--os2-foreground))] disabled:opacity-50"
                      >
                        {exhibitionBusy ? (
                          <Loader2
                            className="size-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <MonitorPlay
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        )}
                        {exhibition.enabled
                          ? "Exhibition Mode on"
                          : "Exhibition Mode"}
                      </button>
                    ) : null}
                  </div>

                  <div
                    data-ocid="os.widget_layer"
                    className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2"
                  >
                    {visibleWidgets.map((key) => renderWidget(key))}
                  </div>

                  {exhibition.enabled && hasAccess ? (
                    <div
                      data-ocid="os.exhibition.banner"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[oklch(var(--os2-cyan)/0.4)] bg-[oklch(var(--os2-cyan-soft))] px-4 py-2.5"
                    >
                      <p className="min-w-0 text-xs leading-relaxed text-[oklch(var(--os2-foreground))]">
                        Exhibition Mode is on — the tour replays after a quiet
                        moment, and visitors can converse temporarily.
                      </p>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {hasAccess ? (
                          <button
                            type="button"
                            data-ocid="os.exhibition.present_button"
                            onClick={() => setPresenting(true)}
                            className="os2-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[oklch(var(--os2-cyan))] px-3 text-xs font-semibold text-[oklch(var(--os2-ground-deep))] transition-smooth hover:opacity-90"
                          >
                            <Play className="size-3.5" aria-hidden="true" />
                            Present full screen
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => openAppByKey("exhibition")}
                          data-ocid="os.exhibition.open_panel_link"
                          className="os2-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[oklch(var(--os2-cyan)/0.5)] bg-[oklch(var(--os2-surface))] px-3 text-xs font-semibold text-[oklch(var(--os2-cyan))] transition-smooth hover:opacity-90"
                        >
                          <MonitorPlay
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          Open Exhibition panel
                        </button>
                        <button
                          type="button"
                          data-ocid="os.exhibition.stop_button"
                          disabled={exhibitionBusy}
                          onClick={exhibition.stop}
                          className="os2-focus inline-flex min-h-[44px] items-center rounded-lg border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface))] px-3 text-xs font-medium text-[oklch(var(--os2-foreground))] transition-smooth hover:border-[oklch(var(--os2-cyan)/0.5)] disabled:opacity-50"
                        >
                          Stop and resume normal use
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {exhibitionNotice ? (
                    <p
                      data-ocid="os.exhibition.notice"
                      aria-live="polite"
                      className="rounded-xl border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface)/0.7)] px-4 py-2 text-xs leading-relaxed text-[oklch(var(--os2-foreground))]"
                    >
                      {exhibitionNotice}
                    </p>
                  ) : null}

                  {visibleWidgets.length === 0 ? (
                    <div className="flex flex-col items-center gap-3 py-16 text-center">
                      <LayoutGrid
                        className="size-6 text-[oklch(var(--os2-faint))]"
                        aria-hidden="true"
                      />
                      <p className="text-sm text-[oklch(var(--os2-muted))]">
                        Every widget is hidden. Restore them to see your
                        workspace.
                      </p>
                      <button
                        type="button"
                        data-ocid="os.widgets.restore_empty_button"
                        onClick={desktop.restoreWidgets}
                        className="os2-focus inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[oklch(var(--os2-cyan))] px-5 text-sm font-semibold text-[oklch(var(--os2-ground-deep))] transition-smooth hover:opacity-90"
                      >
                        <RotateCcw className="size-4" aria-hidden="true" />
                        Restore widgets
                      </button>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </main>

          {focusMode ? null : (
            <footer className="hidden border-t border-[oklch(var(--os2-border))] px-4 py-4 text-center md:block md:px-6">
              <p className="text-xs text-[oklch(var(--os2-faint))]">
                © {new Date().getFullYear()}. Built with love using{" "}
                <a
                  href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[oklch(var(--os2-cyan))] underline-offset-2 hover:underline"
                >
                  caffeine.ai
                </a>
              </p>
            </footer>
          )}
        </div>
      </div>

      {focusMode || !preference.dockVisible ? null : (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 hidden justify-center pb-4 md:flex">
          <div className="pointer-events-auto">
            <OsDock />
          </div>
        </div>
      )}

      {focusMode ? null : (
        <>
          <OsMobileBar
            onOpenDrawer={() => setDrawerOpen(true)}
            onOpenNotifications={() => setDrawerOpen(true)}
          />
          <OsDrawer
            open={drawerOpen}
            onOpenChange={setDrawerOpen}
            onOpenHelp={() => setHelpOpen(true)}
          />
        </>
      )}

      <Sheet open={helpOpen} onOpenChange={setHelpOpen}>
        <SheetContent
          side="right"
          data-ocid="os.desktop_help_panel"
          className="os-drawer w-full max-w-md overflow-y-auto"
        >
          <SheetHeader>
            <SheetTitle className="font-display">Help</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-6">
            <OsHelpPanel
              onReplayIntro={() => {
                resetIntro();
                setHelpOpen(false);
                setIntroOpen(true);
              }}
              onReplayTour={restartTour}
            />
            <div className="mt-4 border-t border-border pt-4">
              <OsAccountControl variant="panel" />
            </div>
            <button
              type="button"
              onClick={() => {
                setHelpOpen(false);
                openAppByKey("sample");
              }}
              data-ocid="os.help_panel.sample_link"
              className="os2-focus mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[oklch(var(--os2-cyan))] px-4 text-sm font-semibold text-[oklch(var(--os2-ground-deep))] transition-smooth hover:opacity-90"
            >
              Explore the Sample Nation
            </button>
          </div>
        </SheetContent>
      </Sheet>

      <OsIntroModal
        open={introOpen}
        onExploreTour={() => {
          markIntroSeen();
          setIntroOpen(false);
          restartTour();
        }}
        onExplore={() => {
          markIntroSeen();
          setIntroOpen(false);
          openAppByKey("sample");
        }}
        onSkip={() => {
          markIntroSeen();
          setIntroOpen(false);
        }}
      />

      <SceneAppWindows
        apps={sceneWindows.apps}
        onClose={sceneWindows.closeApp}
        elevated={presenting && hasAccess}
      />

      {presenting && hasAccess ? (
        <DesktopProjection
          onExit={exitPresentation}
          openApp={sceneWindows.openApp}
          closeApps={sceneWindows.closeApps}
        />
      ) : (
        <DesktopDiscovery
          signedIn={isAuthenticated}
          active={tourOpen}
          startRef={narrationStartRef}
          openApp={sceneWindows.openApp}
          closeApps={sceneWindows.closeApps}
        />
      )}
    </div>
  );
}
