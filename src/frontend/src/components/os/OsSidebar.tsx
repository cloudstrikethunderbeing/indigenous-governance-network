import { Link } from "@tanstack/react-router";
import {
  ChevronLeft,
  ChevronRight,
  Home,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useState } from "react";

import OsStatusMarker from "@/components/os/OsStatusMarker";
import { desktopAppsFor, moreAppsFor } from "@/components/os/appRegistry";
import type { NavigationState } from "@/hooks/useDesktopPreferences";
import { useHasExhibitionAccess, useIsCallerAdmin } from "@/hooks/useQueries";

/**
 * The persistent desktop rail: the SOVEREIGN OS wordmark, a Home control and
 * the full app list. It has three states — icon rail (default), expanded with
 * labels, and fully hidden — remembered per workspace. A Hide navigation
 * control hides it, and a small edge tab labelled Show navigation brings it
 * back. Every row is a 44px nav item with a status marker. Administrator-only
 * apps appear only for administrators. Mobile uses the bottom bar instead.
 */
export default function OsSidebar({
  navigation,
  onToggle,
  onHide,
  onRestore,
}: {
  navigation: NavigationState;
  onToggle: () => void;
  onHide: () => void;
  onRestore: () => void;
}) {
  const adminQuery = useIsCallerAdmin();
  const hasExhibitionAccess = useHasExhibitionAccess().data === true;
  const isAdmin = adminQuery.data === true;
  const more = moreAppsFor(isAdmin, hasExhibitionAccess);
  const [moreOpen, setMoreOpen] = useState(false);
  const apps = moreOpen
    ? [...desktopAppsFor(isAdmin, hasExhibitionAccess), ...more]
    : desktopAppsFor(isAdmin, hasExhibitionAccess);
  const expanded = navigation === "expanded";

  if (navigation === "hidden") {
    return (
      <button
        type="button"
        data-ocid="os.sidebar.show_button"
        aria-label="Show navigation"
        onClick={onRestore}
        className="sov-tour-btn fixed left-0 top-1/2 z-40 hidden -translate-y-1/2 rounded-l-none border border-l-0 border-[oklch(var(--sov-dock-border))] bg-[oklch(var(--sov-dock))] px-2 py-3 shadow-sm backdrop-blur-xl md:inline-flex md:flex-col"
      >
        <PanelLeftOpen className="size-5 shrink-0" aria-hidden="true" />
        <span className="text-xs font-medium [writing-mode:vertical-rl]">
          Show navigation
        </span>
      </button>
    );
  }

  return (
    <aside
      data-ocid="os.sidebar"
      data-expanded={expanded}
      className={`os2-rail sticky top-0 hidden h-screen shrink-0 flex-col gap-3 overflow-y-auto p-2 transition-[width] duration-200 md:flex ${
        expanded ? "w-60" : "w-[4.5rem]"
      }`}
    >
      <Link
        to="/os"
        data-ocid="os.sidebar.wordmark"
        aria-label="SOVEREIGN OS — desktop"
        className="os2-focus flex min-h-[44px] items-center gap-2 rounded-xl px-2 py-2"
      >
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[oklch(var(--os2-cyan-soft))] font-display text-sm font-semibold text-[oklch(var(--os2-cyan))]"
        >
          S
        </span>
        {expanded ? (
          <span className="min-w-0 truncate font-display text-sm font-semibold tracking-tight text-[oklch(var(--os2-foreground))]">
            SOVEREIGN OS
          </span>
        ) : null}
      </Link>

      <button
        type="button"
        data-ocid="os.sidebar.toggle_button"
        aria-pressed={expanded}
        aria-label={expanded ? "Collapse the sidebar" : "Expand the sidebar"}
        onClick={onToggle}
        className="os2-rail-item os2-focus"
      >
        {expanded ? (
          <ChevronLeft className="size-5 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
        )}
        {expanded ? <span className="os2-rail-label">Collapse</span> : null}
      </button>

      <button
        type="button"
        data-ocid="os.sidebar.hide_button"
        aria-label="Hide navigation"
        title={expanded ? undefined : "Hide navigation"}
        onClick={onHide}
        className="os2-rail-item os2-focus"
      >
        <PanelLeftClose className="size-5 shrink-0" aria-hidden="true" />
        {expanded ? (
          <span className="os2-rail-label">Hide navigation</span>
        ) : null}
      </button>

      <span
        aria-hidden="true"
        className="mx-2 h-px shrink-0 bg-[oklch(var(--os2-border))]"
      />

      <Link
        to="/os"
        data-ocid="os.sidebar.home_link"
        aria-label="Home — the desktop"
        title="Home"
        className="os2-rail-item os2-focus"
        activeProps={{ className: "os2-rail-item os2-rail-item-active" }}
        activeOptions={{ exact: true }}
      >
        <Home className="size-5 shrink-0" aria-hidden="true" />
        {expanded ? <span className="os2-rail-label">Home</span> : null}
      </Link>

      <nav aria-label="SOVEREIGN OS apps" className="flex flex-col gap-1 pb-4">
        {apps.map((app) => (
          <Link
            key={app.key}
            to={app.to}
            data-ocid={`os.sidebar_link.${app.key}`}
            aria-label={`${app.label} — ${app.status === "working" ? "Working" : "Preview"}`}
            title={
              expanded ? app.description : `${app.label} — ${app.description}`
            }
            className="os2-rail-item os2-focus"
            activeProps={{ className: "os2-rail-item os2-rail-item-active" }}
          >
            <span className="relative flex shrink-0 items-center justify-center">
              <app.icon className="size-5" aria-hidden="true" />
              {expanded ? null : (
                <span className="absolute -right-1.5 -top-1.5">
                  <OsStatusMarker status={app.status} />
                </span>
              )}
            </span>
            {expanded ? (
              <>
                <span className="os2-rail-label min-w-0 flex-1 truncate">
                  {app.label}
                </span>
                <OsStatusMarker status={app.status} />
              </>
            ) : null}
          </Link>
        ))}
        {more.length > 0 ? (
          <button
            type="button"
            data-ocid="os.sidebar.more_apps_toggle"
            aria-expanded={moreOpen}
            aria-label={moreOpen ? "Show fewer apps" : "More apps"}
            title={expanded ? undefined : moreOpen ? "Fewer apps" : "More apps"}
            onClick={() => setMoreOpen((open) => !open)}
            className="os2-rail-item os2-focus"
          >
            <MoreHorizontal className="size-5 shrink-0" aria-hidden="true" />
            {expanded ? (
              <span className="os2-rail-label min-w-0 flex-1 truncate">
                {moreOpen ? "Fewer apps" : `More apps (${more.length})`}
              </span>
            ) : null}
          </button>
        ) : null}
      </nav>
    </aside>
  );
}
