import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useCallback } from "react";

import GuidedDiscoveryPlayer from "@/components/os/tour/GuidedDiscoveryPlayer";
import { getDiscoveryState } from "@/components/os/tour/discoveryStore";
import { requestTour } from "@/components/os/tour/tourState";
import type { TourAppKey } from "@/components/os/tour/tourSteps";
import { useModeNavigation } from "@/hooks/useLivingMode";
import { getWindowMode, restoreWindow } from "@/hooks/useWindowState";

/** The existing desktop route that opens each scene's application window. */
const appRoutes = {
  projects: "/os/projects",
  discussions: "/os/discussions",
  members: "/os/members",
  governance: "/os/governance",
  treasury: "/os/treasury",
  calendar: "/os/calendar",
} as const satisfies Record<TourAppKey, string>;
const appPaths = new Set<string>(Object.values(appRoutes));

/**
 * Discovery on the Work Mode desktop. A thin wrapper around the one Guided
 * Discovery player, kept so existing hosts compile until they mount the
 * player directly. `variant="default"` opens each scene's app window through
 * its existing route; `variant="projection"` does no navigation.
 */
export default function TourOverlay({
  onClose,
  variant = "default",
  onAskCompanion,
}: {
  onClose?: () => void;
  variant?: "default" | "projection";
  onAskCompanion?: (prompt: string) => void;
}) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const desktop = variant === "default";

  const openApp = useCallback(
    (app: TourAppKey) => {
      if (getWindowMode(app) === "minimized") restoreWindow(app);
      const route = appRoutes[app];
      if (pathname === route) return;
      void navigate({ to: route }).then(() => {
        // The app shell mounts its own player on request; the store keeps
        // the same scene, so Discovery continues inside the window.
        for (const delay of [50, 300]) {
          window.setTimeout(() => {
            if (getDiscoveryState().active) requestTour();
          }, delay);
        }
      });
    },
    [navigate, pathname],
  );

  const { goToMode } = useModeNavigation();
  const closeApps = useCallback(() => {
    if (appPaths.has(pathname)) goToMode("desktop");
  }, [goToMode, pathname]);

  return (
    <GuidedDiscoveryPlayer
      surface={desktop ? "desktop" : "exhibition"}
      targetSurface={desktop ? "desktop" : "living"}
      openApp={desktop ? openApp : undefined}
      closeApps={desktop ? closeApps : undefined}
      onExit={onClose}
      onAskCompanion={
        onAskCompanion
          ? () => {
              const step = getDiscoveryState().stepIndex;
              onAskCompanion(
                `I have a question about Discovery scene ${step + 1}.`,
              );
            }
          : undefined
      }
    />
  );
}
