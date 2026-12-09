import { Link } from "@tanstack/react-router";
import { Bell, HelpCircle, Home, Settings, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import OsAccountControl from "@/components/os/OsAccountControl";
import OsNotificationsPanel, {
  unreadNotificationCount,
  useNotificationsRead,
} from "@/components/os/OsNotificationsPanel";
import OsStatusMarker from "@/components/os/OsStatusMarker";
import { topLevelAppsFor } from "@/components/os/appRegistry";
import { useHasExhibitionAccess, useIsCallerAdmin } from "@/hooks/useQueries";

/**
 * The single floating Apps menu, shared by the Living surface, the Work
 * desktop and every /os/* app route. It holds every app, the notifications
 * (with an unread count that clears when read), settings, Help and the account
 * control. The header stays pinned while the body scrolls reliably on a real
 * phone — including landscape and large phones — because the panel is bounded
 * to the dynamic viewport and only the body scrolls. It closes on Escape and on
 * an outside tap without trapping focus or blocking the surface beneath it.
 *
 * Notifications, Settings, Help and Home sit in a quick-access row directly
 * beneath the header, above the app tiles, so they are visible the moment the
 * menu opens instead of being buried at the bottom of a long app list. The
 * account control follows, then the full app list.
 *
 * Work Mode always shows the sample Nation workspace, so the menu offers no
 * Nation switching: a launcher-created Nation never becomes the active
 * workspace Nation here.
 *
 * The menu is not limited to narrow viewports: it opens on any device that
 * shows the Apps control, so the same menu — with Notifications, Settings and
 * account — appears on the Work desktop as well as on a phone.
 */
export default function OsDrawer({
  open,
  onOpenChange,
  onOpenHelp,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenHelp: () => void;
  /**
   * Accepted for callers that still pass a Nation selection, but Work Mode
   * always shows the sample Nation, so the menu renders no Nation switcher.
   */
  activeNationId?: bigint;
  onSelectNation?: (nationId: bigint) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const read = useNotificationsRead();
  const unread = read ? 0 : unreadNotificationCount();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const adminQuery = useIsCallerAdmin();
  const hasExhibitionAccess = useHasExhibitionAccess().data === true;
  const apps = topLevelAppsFor(adminQuery.data === true, hasExhibitionAccess);

  // Close on Escape and on an outside tap. Focus is never trapped.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(event.target as Node)
      ) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open, onOpenChange]);

  // Reset the notifications disclosure each time the menu closes.
  useEffect(() => {
    if (!open) setNotificationsOpen(false);
  }, [open]);

  if (!open) return null;

  const close = () => onOpenChange(false);

  return (
    <div
      data-ocid="os.drawer"
      className="os-apps-menu fixed inset-0 z-50 flex items-end justify-center sm:items-center"
    >
      {/* A dimmed backdrop so the menu reads as a sheet over the surface. */}
      <button
        type="button"
        aria-label="Close apps menu"
        tabIndex={-1}
        onClick={close}
        className="absolute inset-0 cursor-default bg-[oklch(var(--living-scrim,0.18_0.02_30/0.3))]"
      />
      <div
        ref={panelRef}
        aria-label="Apps menu"
        className="os-apps-menu-panel relative flex max-h-[100dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface))] shadow-2xl sm:rounded-2xl"
      >
        <header className="os-apps-menu-header flex shrink-0 items-center gap-2 border-b border-[oklch(var(--os2-border))] px-4 py-3">
          <h2 className="min-w-0 flex-1 truncate font-display text-base font-medium text-[oklch(var(--os2-foreground))]">
            Apps
          </h2>
          <button
            type="button"
            data-ocid="os.drawer.close_button"
            aria-label="Close apps menu"
            onClick={close}
            className="os2-focus flex size-11 items-center justify-center rounded-lg text-[oklch(var(--os2-muted))] transition-smooth hover:bg-[oklch(var(--os2-surface-raised))] hover:text-[oklch(var(--os2-foreground))]"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        <div
          data-ocid="os.drawer.scroll"
          className="os-apps-menu-scroll min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] pt-3"
        >
          {/* Quick access — Notifications, Settings, Help and Home, visible
              above the app tiles. */}
          <div
            data-ocid="os.drawer.quick_access"
            className="grid grid-cols-4 gap-2"
          >
            <button
              type="button"
              data-ocid="os.drawer.notifications_button"
              aria-expanded={notificationsOpen}
              aria-controls="os-drawer-notifications"
              onClick={() => setNotificationsOpen((value) => !value)}
              className="os2-focus relative flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface-raised))] px-1 py-2 text-[oklch(var(--os2-foreground))] transition-smooth hover:border-[oklch(var(--os2-cyan)/0.5)]"
            >
              <Bell className="size-5" aria-hidden="true" />
              <span className="text-[0.62rem] font-medium">Notifications</span>
              {unread > 0 ? (
                <span
                  data-ocid="os.drawer.notifications_badge"
                  className="absolute right-1.5 top-1.5 inline-flex min-w-[1.15rem] items-center justify-center rounded-full bg-[oklch(var(--os2-cyan))] px-1 py-0.5 font-mono text-[0.55rem] font-semibold text-[oklch(var(--os2-ground-deep))]"
                >
                  {unread}
                </span>
              ) : null}
            </button>

            <Link
              to="/os/settings"
              data-ocid="os.drawer.settings_link"
              onClick={close}
              className="os2-focus flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface-raised))] px-1 py-2 text-[oklch(var(--os2-foreground))] transition-smooth hover:border-[oklch(var(--os2-cyan)/0.5)]"
            >
              <Settings className="size-5" aria-hidden="true" />
              <span className="text-[0.62rem] font-medium">Settings</span>
            </Link>

            <button
              type="button"
              data-ocid="os.drawer.help_button"
              onClick={() => {
                close();
                onOpenHelp();
              }}
              className="os2-focus flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface-raised))] px-1 py-2 text-[oklch(var(--os2-foreground))] transition-smooth hover:border-[oklch(var(--os2-cyan)/0.5)]"
            >
              <HelpCircle className="size-5" aria-hidden="true" />
              <span className="text-[0.62rem] font-medium">Help</span>
            </button>

            <Link
              to="/os"
              data-ocid="os.drawer.home_link"
              onClick={close}
              className="os2-focus flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface-raised))] px-1 py-2 text-[oklch(var(--os2-foreground))] transition-smooth hover:border-[oklch(var(--os2-cyan)/0.5)]"
            >
              <Home className="size-5" aria-hidden="true" />
              <span className="text-[0.62rem] font-medium">Home</span>
            </Link>
          </div>

          {/* Notifications expand in place beneath the quick-access row. */}
          {notificationsOpen ? (
            <section
              id="os-drawer-notifications"
              aria-label="Notifications"
              data-ocid="os.drawer.notifications_panel"
              className="mt-3 rounded-lg border border-[oklch(var(--os2-border))] p-3"
            >
              <OsNotificationsPanel />
            </section>
          ) : null}

          {/* Account control, beside the tiles. */}
          <div className="mt-3 space-y-2">
            <div className="rounded-lg border border-[oklch(var(--os2-border))] p-3">
              <OsAccountControl variant="panel" />
            </div>
          </div>

          <p className="mt-4 px-1 text-stamp text-[oklch(var(--os2-muted))]">
            All apps
          </p>
          <nav aria-label="All apps" className="mt-1 flex flex-col gap-1">
            {apps.map((app) => (
              <Link
                key={app.key}
                to={app.to}
                data-ocid={`os.drawer_link.${app.key}`}
                onClick={close}
                className="nav-item os-focus-ring"
                activeProps={{ className: "nav-item nav-item-active" }}
              >
                <app.icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{app.label}</span>
                <OsStatusMarker status={app.status} />
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
}
