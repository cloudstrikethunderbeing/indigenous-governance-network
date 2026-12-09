import { ChevronDown } from "lucide-react";
import { useState } from "react";

import OsAppIcon from "@/components/os/OsAppIcon";
import { desktopAppsFor, moreAppsFor } from "@/components/os/appRegistry";
import { useHasExhibitionAccess, useIsCallerAdmin } from "@/hooks/useQueries";

/**
 * The apps widget: the desktop icon grid. The default desktop set shows first;
 * every other app the viewer may open sits under More apps, in place.
 * Administrator-only apps appear only for administrators.
 */
export default function AppsWidget() {
  const adminQuery = useIsCallerAdmin();
  const hasExhibitionAccess = useHasExhibitionAccess().data === true;
  const isAdmin = adminQuery.data === true;
  const apps = desktopAppsFor(isAdmin, hasExhibitionAccess);
  const more = moreAppsFor(isAdmin, hasExhibitionAccess);
  const [moreOpen, setMoreOpen] = useState(false);
  return (
    <div className="space-y-3">
      <p className="text-xs text-[oklch(var(--os2-faint))]">
        Solid dot working · dashed ring preview
      </p>
      <div
        data-ocid="os.icon_grid"
        className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:gap-4 lg:grid-cols-6"
      >
        {apps.map((app) => (
          <OsAppIcon key={app.key} app={app} />
        ))}
      </div>
      {more.length > 0 ? (
        <>
          <button
            type="button"
            data-ocid="os.icon_grid.more_toggle"
            aria-expanded={moreOpen}
            aria-controls="os-icon-grid-more"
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
            <div
              id="os-icon-grid-more"
              data-ocid="os.icon_grid.more"
              className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:gap-4 lg:grid-cols-6"
            >
              {more.map((app) => (
                <OsAppIcon key={app.key} app={app} />
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
