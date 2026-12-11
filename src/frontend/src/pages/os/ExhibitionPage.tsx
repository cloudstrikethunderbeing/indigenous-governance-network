import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { MonitorPlay } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { useSampleNationId } from "@/components/os/files/useSampleNationId";
import {
  consumeExhibitionPresentation,
  getExhibitionSpokenIdle,
} from "@/components/os/living/ExhibitionModeControl";
import ExhibitionPanel from "@/components/os/living/ExhibitionPanel";
import InPlaceAppWindow from "@/components/os/living/InPlaceAppWindow";
import type { TourAppKey } from "@/components/os/tour/tourSteps";
import ProjectionMode from "@/components/os/welcome/ProjectionMode";
import { useHasExhibitionAccess } from "@/hooks/useQueries";

/**
 * The full-screen exhibition on the one shared conversation. While it is
 * mounted ProjectionMode switches that conversation into the isolated
 * Exhibition visit (projection policy, exhibition context), so no visitor
 * turn ever enters the operator's history, memory or People; leaving restores
 * the administrator's previous conversation.
 *
 * It is the same Guided Discovery every host runs, shown full screen: the
 * shared live voice is already the narration voice so scenes are spoken by
 * Kin in sync, and scenes open real app windows in place (view only, so no
 * real record is ever changed). ProjectionMode drives the stages and closes
 * these windows on Next visitor, inactivity and Exit.
 */
function ExhibitionPresentation({
  onExit,
  spokenIdle,
}: {
  onExit: () => void;
  spokenIdle: boolean;
}) {
  const nation = useSampleNationId();
  const [openApps, setOpenApps] = useState<TourAppKey[]>([]);

  const openApp = useCallback((app: TourAppKey) => {
    setOpenApps((current) =>
      current.includes(app) ? current : [...current, app],
    );
  }, []);
  const closeApps = useCallback(() => setOpenApps([]), []);
  const closeApp = useCallback((app: TourAppKey) => {
    setOpenApps((current) => current.filter((key) => key !== app));
  }, []);

  return (
    <>
      {openApps.length > 0 ? (
        <div
          data-ocid="exhibition.app_layer"
          className="fixed inset-0 z-[69] flex flex-col items-center gap-3 overflow-y-auto bg-[oklch(var(--sov-exhibit-ground))] px-3 pb-[calc(12rem+env(safe-area-inset-bottom,0px))] pt-[calc(5rem+env(safe-area-inset-top,0px))]"
        >
          {openApps.map((app) => (
            <InPlaceAppWindow
              key={app}
              capabilityKey={app}
              nation={nation}
              canEdit={false}
              onClose={() => closeApp(app)}
            />
          ))}
        </div>
      ) : null}
      <ProjectionMode
        onExit={onExit}
        openApp={openApp}
        closeApps={closeApps}
        spokenIdle={spokenIdle}
      />
    </>
  );
}

/**
 * The Exhibition Mode page at /os/exhibition, reachable from Living and the
 * desktop. Administrators run the session through setExhibitionMode (server
 * refusals are shown verbatim) and present it full screen. Everyone else sees
 * no exhibition control at all.
 */
export default function ExhibitionPage() {
  const { isAuthenticated } = useInternetIdentity();
  const accessQuery = useHasExhibitionAccess();
  const hasAccess = accessQuery.data === true;
  const [presenting, setPresenting] = useState(() =>
    consumeExhibitionPresentation(),
  );
  const [spokenIdle, setSpokenIdle] = useState(getExhibitionSpokenIdle);

  // ProjectionMode has already issued the one stop; leaving only unmounts.
  const exitPresentation = useCallback(() => setPresenting(false), []);

  // Access lost (revoked) while presenting: unmounting ProjectionMode runs its
  // existing exit, restoring the personal conversation and workspace.
  const accessLost = accessQuery.data === false;
  useEffect(() => {
    if (accessLost) setPresenting(false);
  }, [accessLost]);

  return (
    <div
      data-ocid="page.exhibition"
      className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8"
    >
      <header className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-11 items-center justify-center rounded-2xl bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
        >
          <MonitorPlay className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-xl font-medium tracking-tight text-[oklch(var(--living-foreground))]">
            Exhibition Mode
          </h1>
          <p className="text-sm text-[oklch(var(--living-muted))]">
            Run a public, full-screen session of the Living Intelligence.
            Visitors converse temporarily; nothing is kept without consent.
          </p>
        </div>
      </header>

      {!isAuthenticated ? (
        <p
          data-ocid="exhibition.sign_in_required"
          className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
        >
          Sign in to run Exhibition Mode.
        </p>
      ) : accessQuery.isLoading ? (
        <p
          data-ocid="exhibition.loading_state"
          className="text-sm text-[oklch(var(--living-muted))]"
        >
          Checking your access…
        </p>
      ) : !hasAccess ? (
        <p
          data-ocid="exhibition.not_authorised"
          className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
        >
          Exhibition Mode is not available for this account.
        </p>
      ) : (
        <ExhibitionPanel
          onPresent={(options) => {
            setSpokenIdle(options.spokenIdle);
            setPresenting(true);
          }}
        />
      )}

      {presenting && hasAccess ? (
        <ExhibitionPresentation
          onExit={exitPresentation}
          spokenIdle={spokenIdle}
        />
      ) : null}
    </div>
  );
}
