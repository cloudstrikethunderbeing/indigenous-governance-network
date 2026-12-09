import { useLocation } from "@tanstack/react-router";
import { useMemo } from "react";

import {
  LauncherPrefillContext,
  type LauncherPrefillState,
  hasPrefillDetails,
  launcherWording,
  parseLauncherSearch,
} from "@/components/os/launcher/launcherPrefill";
import LaunchNationPage from "@/pages/os/LaunchNationPage";

/**
 * The five-step launcher route. It reads the optional search params type,
 * name, mission, governance, membership and voting, and shares them with the
 * launcher steps so the wording fits the chosen type and the provided details
 * prefill the matching fields for review. Nothing is created until the person
 * completes and confirms the launcher; the launch flow itself lives in
 * LaunchNationPage, unchanged.
 */
export default function LauncherAppPage() {
  const searchStr = useLocation({ select: (location) => location.searchStr });

  const state = useMemo<LauncherPrefillState>(() => {
    const prefill = parseLauncherSearch(searchStr);
    const details = hasPrefillDetails(prefill) || prefill.orgType !== null;
    return {
      prefill,
      wording: launcherWording(prefill.orgType),
      // Each part is applied once per opening; nothing to apply is "applied".
      applied: { fields: !details, governance: !details, answers: !details },
    };
  }, [searchStr]);

  return (
    <LauncherPrefillContext.Provider value={state}>
      {/* A new set of details starts a fresh draft for review. */}
      <LaunchNationPage key={searchStr} />
    </LauncherPrefillContext.Provider>
  );
}
