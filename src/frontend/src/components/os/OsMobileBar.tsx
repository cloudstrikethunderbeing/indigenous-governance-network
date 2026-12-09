import { Link } from "@tanstack/react-router";
import { Bell, Home, LayoutGrid } from "lucide-react";

import {
  unreadNotificationCount,
  useNotificationsRead,
} from "@/components/os/OsNotificationsPanel";
import { dockApps } from "@/components/os/appRegistry";

/**
 * The bottom bar: a Home control, the most-used apps, a Notifications control
 * and a control that opens the floating Apps menu. The Notifications and Apps
 * controls carry an unread count badge that clears once the notifications are
 * read. Every target is at least 44px.
 *
 * The bar is the single entry point to the Apps menu, so it is present on every
 * surface that offers that menu — the Living surface, the Work desktop and the
 * app routes — not only on narrow viewports. On a wide pointer device the dock
 * is the primary launcher and the bar stays out of its way; the CSS decides
 * when the bar is visible so the menu is always one tap away.
 */
export default function OsMobileBar({
  onOpenDrawer,
  onOpenNotifications,
}: {
  onOpenDrawer: () => void;
  onOpenNotifications: () => void;
}) {
  const barApps = dockApps.slice(0, 3);
  const read = useNotificationsRead();
  const unread = read ? 0 : unreadNotificationCount();

  return (
    <nav
      aria-label="Mobile navigation"
      data-ocid="os.mobile_bar"
      className="os-bottom-bar fixed inset-x-0 bottom-0 z-40 flex items-center justify-around px-2 py-1.5"
    >
      <Link
        to="/os"
        data-ocid="os.mobile_bar.home_button"
        aria-label="Home — return to the desktop"
        className="os-focus-ring flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-foreground"
      >
        <Home className="size-5" aria-hidden="true" />
        <span className="text-[0.6rem] font-medium">Home</span>
      </Link>
      {barApps.map((app) => (
        <Link
          key={app.key}
          to={app.to}
          data-ocid={`os.mobile_bar.item.${app.key}`}
          aria-label={app.label}
          className="os-focus-ring flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-foreground"
        >
          <app.icon className="size-5" aria-hidden="true" />
          <span className="max-w-[3.5rem] truncate text-[0.6rem] font-medium">
            {app.label}
          </span>
        </Link>
      ))}
      <button
        type="button"
        data-ocid="os.mobile_bar.notifications_button"
        aria-label={
          unread > 0 ? `Notifications, ${unread} unread` : "Notifications"
        }
        onClick={onOpenNotifications}
        className="os-focus-ring relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-foreground"
      >
        <Bell className="size-5" aria-hidden="true" />
        <span className="text-[0.6rem] font-medium">Alerts</span>
        {unread > 0 ? (
          <span
            data-ocid="os.mobile_bar.notifications_badge"
            aria-hidden="true"
            className="absolute right-1 top-0.5 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-[oklch(var(--os2-cyan))] px-1 py-0.5 font-mono text-[0.55rem] font-semibold text-[oklch(var(--os2-ground-deep))]"
          >
            {unread}
          </span>
        ) : null}
      </button>
      <button
        type="button"
        data-ocid="os.mobile_bar.drawer_button"
        aria-label={
          unread > 0
            ? `Open all apps, ${unread} unread notifications`
            : "Open all apps"
        }
        onClick={onOpenDrawer}
        className="os-focus-ring relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-foreground"
      >
        <LayoutGrid className="size-5" aria-hidden="true" />
        <span className="text-[0.6rem] font-medium">Apps</span>
        {unread > 0 ? (
          <span
            data-ocid="os.mobile_bar.notifications_badge"
            aria-hidden="true"
            className="absolute right-1 top-0.5 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-[oklch(var(--os2-cyan))] px-1 py-0.5 font-mono text-[0.55rem] font-semibold text-[oklch(var(--os2-ground-deep))]"
          >
            {unread}
          </span>
        ) : null}
      </button>
    </nav>
  );
}
