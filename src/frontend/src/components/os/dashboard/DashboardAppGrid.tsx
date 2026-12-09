import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

import OsStatusMarker from "@/components/os/OsStatusMarker";
import {
  type OsApp,
  desktopAppsFor,
  moreAppsFor,
} from "@/components/os/appRegistry";
import { useHasExhibitionAccess, useIsCallerAdmin } from "@/hooks/useQueries";

/**
 * The dashboard's app grid: the default desktop apps as tappable tiles, each
 * with its glyph, name, short description and working/preview marker. Every
 * other top-level app sits under More apps, so nothing is unreachable. Nested
 * entries are reached from their parent app. Administrator-only apps appear
 * only for administrators.
 */
export default function DashboardAppGrid() {
  const adminQuery = useIsCallerAdmin();
  const hasExhibitionAccess = useHasExhibitionAccess().data === true;
  const isAdmin = adminQuery.data === true;
  const apps = desktopAppsFor(isAdmin, hasExhibitionAccess);
  const more = moreAppsFor(isAdmin, hasExhibitionAccess);
  const [moreOpen, setMoreOpen] = useState(false);
  return (
    <section
      data-ocid="os.dashboard.apps_section"
      aria-label="Nation apps"
      className="space-y-3"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-display text-lg font-medium text-[oklch(var(--os2-foreground))]">
          Your Nation's apps
        </h3>
        <span className="text-stamp text-[oklch(var(--os2-faint))]">
          {apps.length + more.length} apps
        </span>
      </div>
      <AppTiles apps={apps} ocid="os.dashboard.app_grid" />
      {more.length > 0 ? (
        <>
          <button
            type="button"
            data-ocid="os.dashboard.more_apps_toggle"
            aria-expanded={moreOpen}
            aria-controls="os-dashboard-more-apps"
            onClick={() => setMoreOpen((open) => !open)}
            className="os2-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[oklch(var(--os2-muted))] transition-smooth hover:text-[oklch(var(--os2-foreground))]"
          >
            {moreOpen ? "Fewer apps" : `More apps (${more.length})`}
            <ChevronDown
              className={`size-4 transition-transform ${moreOpen ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
          {moreOpen ? (
            <div id="os-dashboard-more-apps">
              <AppTiles apps={more} ocid="os.dashboard.more_apps_grid" />
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function AppTiles({ apps, ocid }: { apps: OsApp[]; ocid: string }) {
  return (
    <ul
      data-ocid={ocid}
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
    >
      {apps.map((app) => (
        <li key={app.key} className="min-w-0">
          <Link
            to={app.to}
            data-ocid={`os.dashboard.app_card.${app.key}`}
            aria-label={`${app.label} — ${app.status === "working" ? "Working" : "Preview"}. ${app.description}`}
            title={app.description}
            className="os2-icon os2-focus group h-full items-start text-left"
          >
            <span className="flex w-full items-start justify-between gap-2">
              <span className="os2-icon-glyph" aria-hidden="true">
                <app.icon className="size-5" />
              </span>
              <OsStatusMarker status={app.status} />
            </span>
            <span className="os2-icon-label">{app.label}</span>
            <span className="line-clamp-2 text-xs leading-snug text-[oklch(var(--os2-muted))]">
              {app.description}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
