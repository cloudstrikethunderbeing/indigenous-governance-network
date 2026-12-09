import { useMemo } from "react";

import type { NationId, OrganizationPrefill } from "@/backend";
import ParticipationCensus from "@/components/os/governance/activity/ParticipationCensus";
import FoundingCouncilPanel from "@/components/os/launcher/FoundingCouncilPanel";
import {
  LauncherPrefillContext,
  type LauncherPrefillState,
  hasPrefillDetails,
  launcherHrefFromPayload,
  launcherWording,
  parseLauncherSearch,
} from "@/components/os/launcher/launcherPrefill";
import UndripArticleBrowser from "@/components/os/undrip/UndripArticleBrowser";
import UndripInitiativesPanel from "@/components/os/undrip/UndripInitiativesPanel";
import UndripStatusPanel from "@/components/os/undrip/UndripStatusPanel";
import { useCensusSummary } from "@/hooks/useGovernanceActivity";
import {
  useMyUndripFrameworkStatus,
  useUndripArticles,
  useUndripInitiatives,
} from "@/hooks/useLivingIntelligence";
import { useIsCallerAdmin } from "@/hooks/useQueries";
import { useNationWorkspaceView } from "@/hooks/useSovereign";
import LaunchNationPage from "@/pages/os/LaunchNationPage";

/**
 * Organization applications opened in place on the Living canvas: the
 * existing launcher (with Kin's prefill), the founding council, the
 * Participation Census and the administrator-only UNDRIP workspace. Each one
 * is the same component Work Mode uses, reading the same records.
 */

/** The launcher search string for a prefill, through the shared helpers. */
export function launcherSearchFromPrefill(
  prefill: OrganizationPrefill | null | undefined,
): string {
  if (!prefill) return "";
  const href = launcherHrefFromPayload([
    ["orgType", prefill.orgType.__kind__],
    ["name", prefill.name ?? ""],
    ["mission", prefill.mission ?? ""],
    ["governance", prefill.governance ?? ""],
    ["membership", prefill.membership ?? ""],
    ["voting", prefill.voting ?? ""],
  ]);
  const index = href.indexOf("?");
  return index >= 0 ? href.slice(index) : "";
}

/** The existing five-step launcher, with Kin's details applied for review. */
export function LauncherBody({
  prefill,
}: {
  prefill: OrganizationPrefill | null | undefined;
}) {
  const searchStr = launcherSearchFromPrefill(prefill);
  const state = useMemo<LauncherPrefillState>(() => {
    const parsed = parseLauncherSearch(searchStr);
    const details = hasPrefillDetails(parsed) || parsed.orgType !== null;
    return {
      prefill: parsed,
      wording: launcherWording(parsed.orgType),
      applied: { fields: !details, governance: !details, answers: !details },
    };
  }, [searchStr]);

  return (
    <div data-ocid="living.window.launcher" className="living-launcher">
      <LauncherPrefillContext.Provider value={state}>
        <LaunchNationPage key={searchStr} />
      </LauncherPrefillContext.Provider>
    </div>
  );
}

/** The existing founding council panel for the Nation being founded. */
export function FoundingCouncilBody({ nation }: { nation: NationId }) {
  const view = useNationWorkspaceView(nation);
  return (
    <div data-ocid="living.window.founding_council">
      <FoundingCouncilPanel
        nation={nation}
        nationName={view.data?.nation.name ?? "Your organization"}
      />
    </div>
  );
}

/** The existing Participation Census summary. */
export function CensusBody({ nation }: { nation: NationId }) {
  const summary = useCensusSummary(nation);
  return (
    <div data-ocid="living.window.census">
      <ParticipationCensus
        summary={summary.data ?? null}
        isLoading={summary.isLoading}
      />
    </div>
  );
}

/** The UNDRIP workspace, behind the same administrator check as /os/undrip. */
export function UndripBody() {
  const admin = useIsCallerAdmin();
  if (admin.isLoading) {
    return (
      <p
        aria-live="polite"
        data-ocid="living.window.undrip.loading_state"
        className="py-6 text-center text-sm text-[oklch(var(--living-muted))]"
      >
        Checking access…
      </p>
    );
  }
  if (admin.data !== true) {
    return (
      <p
        data-ocid="living.window.undrip.not_authorised"
        className="rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-6 text-center text-sm text-[oklch(var(--living-muted))]"
      >
        The UNDRIP knowledge framework is available to its administrator only.
      </p>
    );
  }
  return <UndripWorkspace />;
}

function UndripWorkspace() {
  const status = useMyUndripFrameworkStatus();
  const articles = useUndripArticles();
  const initiatives = useUndripInitiatives();
  const list = articles.data ?? [];
  return (
    <div data-ocid="living.window.undrip" className="flex flex-col gap-4">
      <UndripStatusPanel
        status={status.data ?? null}
        articleCount={list.length}
        isLoading={status.isLoading}
      />
      <UndripArticleBrowser articles={list} isLoading={articles.isLoading} />
      <UndripInitiativesPanel
        initiatives={initiatives.data ?? []}
        isLoading={initiatives.isLoading}
      />
    </div>
  );
}
