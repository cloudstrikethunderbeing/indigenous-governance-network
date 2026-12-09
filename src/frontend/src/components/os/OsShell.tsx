import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, HelpCircle, Search, Settings } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";

import MinimizedTray from "@/components/os/MinimizedTray";
import OsAccountControl from "@/components/os/OsAccountControl";
import OsDock from "@/components/os/OsDock";
import OsDrawer from "@/components/os/OsDrawer";
import OsHelpPanel from "@/components/os/OsHelpPanel";
import OsIntroModal from "@/components/os/OsIntroModal";
import OsMobileBar from "@/components/os/OsMobileBar";
import OsNotificationsPanel, {
  unreadNotificationCount,
  useNotificationsRead,
} from "@/components/os/OsNotificationsPanel";
import OsSearchPanel from "@/components/os/OsSearchPanel";
import OsSidebar from "@/components/os/OsSidebar";
import OsWallpaper from "@/components/os/OsWallpaper";
import { osApps } from "@/components/os/appRegistry";
import { useSampleNationId } from "@/components/os/files/useSampleNationId";
import {
  hasSeenIntro,
  markIntroSeen,
  resetIntro,
  useIntroPrincipal,
} from "@/components/os/introState";
import LivingModeToggle from "@/components/os/living/LivingModeToggle";
import TourOverlay from "@/components/os/tour/TourOverlay";
import {
  TOUR_START_EVENT,
  markTourSeen,
  requestTour,
} from "@/components/os/tour/tourState";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { sampleNation } from "@/data/sampleNation";
import { useDesktopPreferences } from "@/hooks/useDesktopPreferences";

/** The app whose route is active, used for the header title. */
function useActiveApp(pathname: string) {
  return osApps.find(
    (app) => pathname === app.to || pathname.startsWith(`${app.to}/`),
  );
}

type ShellPanel = "search" | "notifications" | "help" | null;

/**
 * The SOVEREIGN OS shell for app and workspace views: the icon-only rail that
 * expands to labels, a header with the Nation name, search, notifications,
 * settings and Help, the app content, the dock and the mobile bottom bar plus
 * drawer. Reachable without signing in.
 */
export default function OsShell({
  pathname,
  children,
}: {
  pathname: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [panel, setPanel] = useState<ShellPanel>(null);
  const [introOpen, setIntroOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  // Work Mode always shows the sample Nation workspace, independent of sign-in
  // state and of any Nation the signed-in person created through the launcher.
  // The sample Nation id is a backend-owned sentinel, resolved from the backend
  // so the shell reads the same stored wallpaper preference that Appearance
  // settings writes.
  const sampleNationId = useSampleNationId();
  const activeNationId = sampleNationId;
  const activeApp = useActiveApp(pathname);
  const desktop = useDesktopPreferences(activeNationId.toString());
  const notificationsRead = useNotificationsRead();
  const unread = notificationsRead ? 0 : unreadNotificationCount();

  // Show the optional introduction on a person's first visit. The
  // launcher and the shared invitation pages are focused flows: never cover
  // them with the intro, so signing in from them keeps the person on the page
  // instead of being pulled to the desktop or sample Nation by an intro action.
  const onLauncher = pathname === "/os/launcher";
  const onInvitation =
    pathname === "/os/founding" || pathname === "/os/membership-invitation";
  // Shown once per person per device: the flag is in localStorage, keyed per
  // principal, and checked only after a stored session has been restored.
  const { principal, ready: identityReady } = useIntroPrincipal();
  useEffect(() => {
    if (!identityReady || onLauncher || onInvitation) return;
    if (!hasSeenIntro(principal)) setIntroOpen(true);
  }, [identityReady, principal, onLauncher, onInvitation]);

  const startTour = useCallback(() => {
    setPanel(null);
    setDrawerOpen(false);
    setTourOpen(true);
  }, []);

  const closeTour = useCallback(() => {
    markTourSeen();
    setTourOpen(false);
  }, []);

  // Any surface can ask the shell to start the guided tour.
  useEffect(() => {
    const onStart = () => startTour();
    window.addEventListener(TOUR_START_EVENT, onStart);
    return () => window.removeEventListener(TOUR_START_EVENT, onStart);
  }, [startTour]);

  function closeIntro() {
    markIntroSeen();
    setIntroOpen(false);
  }

  function replayIntro() {
    resetIntro();
    setPanel(null);
    setIntroOpen(true);
  }

  function exploreTour() {
    closeIntro();
    requestTour();
  }

  return (
    <div className="os2-desktop relative flex min-h-dvh flex-col">
      <OsWallpaper workspaceId={activeNationId.toString()} />
      <div className="relative z-10 flex flex-1">
        <OsSidebar
          navigation={desktop.navigation}
          onToggle={desktop.toggleSidebar}
          onHide={desktop.hideNavigation}
          onRestore={desktop.restoreNavigation}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header
            data-ocid="os.header"
            className="sticky top-0 z-30 border-b border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-chrome))] backdrop-blur-xl"
          >
            <div className="flex items-center gap-2 px-4 py-3 md:gap-3 md:px-6">
              <div className="min-w-0 flex-1">
                <p className="text-stamp text-[oklch(var(--os2-cyan))]">
                  Nation workspace
                </p>
                <h1 className="truncate font-display text-lg font-medium tracking-tight text-[oklch(var(--os2-foreground))] md:text-xl">
                  {activeApp?.label ?? sampleNation.name}
                </h1>
              </div>

              <div className="shrink-0">
                <LivingModeToggle workspaceId={activeNationId.toString()} />
              </div>

              <button
                type="button"
                data-ocid="os.search_button"
                aria-label="Search apps and documents"
                onClick={() => setPanel("search")}
                className="os2-focus hidden size-11 items-center justify-center rounded-lg text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] hover:text-[oklch(var(--os2-foreground))] sm:flex"
              >
                <Search className="size-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                data-ocid="os.notifications_button"
                aria-label={
                  unread > 0
                    ? `Notifications, ${unread} unread`
                    : "Notifications"
                }
                onClick={() => setPanel("notifications")}
                className="os2-focus relative hidden size-11 items-center justify-center rounded-lg text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] hover:text-[oklch(var(--os2-foreground))] sm:flex"
              >
                <Bell className="size-5" aria-hidden="true" />
                {unread > 0 ? (
                  <span
                    data-ocid="os.notifications_badge"
                    aria-hidden="true"
                    className="absolute right-1 top-1 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-[oklch(var(--os2-cyan))] px-1 py-0.5 font-mono text-[0.55rem] font-semibold text-[oklch(var(--os2-ground-deep))]"
                  >
                    {unread}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                data-ocid="os.help_button"
                aria-label="Help"
                onClick={() => setPanel("help")}
                className="os2-focus hidden size-11 items-center justify-center rounded-lg text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] hover:text-[oklch(var(--os2-foreground))] sm:flex"
              >
                <HelpCircle className="size-5" aria-hidden="true" />
              </button>

              <Link
                to="/os/settings"
                data-ocid="os.settings_button"
                aria-label="Nation settings"
                className="os2-focus hidden size-11 items-center justify-center rounded-lg text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] hover:text-[oklch(var(--os2-foreground))] sm:flex"
              >
                <Settings className="size-5" aria-hidden="true" />
              </Link>

              <div className="shrink-0">
                <OsAccountControl />
              </div>

              <span
                data-ocid="os.nation_chip"
                className="hidden items-center gap-2 rounded-full border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface)/0.7)] py-1 pl-2 pr-3 lg:flex"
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
            </div>
          </header>

          <main
            data-ocid="page.os_workspace"
            className="flex-1 px-4 py-6 pb-24 md:px-6 md:py-8 md:pb-8"
          >
            <div className="mx-auto max-w-6xl">{children}</div>
          </main>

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
        </div>
      </div>

      <MinimizedTray />

      {desktop.preference.dockVisible ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 hidden justify-center pb-4 md:flex">
          <div className="pointer-events-auto">
            <OsDock />
          </div>
        </div>
      ) : null}

      <OsMobileBar
        onOpenDrawer={() => setDrawerOpen(true)}
        onOpenNotifications={() => setPanel("notifications")}
      />
      <OsDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onOpenHelp={() => setPanel("help")}
      />

      <Sheet
        open={panel !== null}
        onOpenChange={(open) => !open && setPanel(null)}
      >
        <SheetContent
          side="right"
          data-ocid="os.shell_panel"
          className="os-drawer w-full max-w-md overflow-y-auto"
        >
          <SheetHeader>
            <SheetTitle className="font-display">
              {panel === "search"
                ? "Search"
                : panel === "notifications"
                  ? "Notifications"
                  : "Help"}
            </SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-6">
            {panel === "search" ? <OsSearchPanel /> : null}
            {panel === "notifications" ? <OsNotificationsPanel /> : null}
            {panel === "help" ? (
              <OsHelpPanel
                onReplayIntro={replayIntro}
                onReplayTour={startTour}
              />
            ) : null}
            {panel === "help" ? (
              <div className="mt-4 border-t border-border pt-4">
                <OsAccountControl variant="panel" />
              </div>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      <OsIntroModal
        open={introOpen}
        onExploreTour={exploreTour}
        onExplore={() => {
          closeIntro();
          void navigate({ to: "/os/sample" });
        }}
        onSkip={closeIntro}
      />

      {tourOpen ? <TourOverlay onClose={closeTour} /> : null}
    </div>
  );
}
