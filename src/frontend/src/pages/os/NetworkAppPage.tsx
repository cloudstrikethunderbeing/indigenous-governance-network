import { Loader2, Lock } from "lucide-react";

import type { PublishedExpertise } from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import { useActiveNation } from "@/components/os/attachments/useActiveNation";
import CollaborationRequestPanel from "@/components/os/collective/CollaborationRequestPanel";
import NetworkCollaborationAreas from "@/components/os/network/NetworkCollaborationAreas";
import NetworkNationCard from "@/components/os/network/NetworkNationCard";
import NetworkOptInPanel from "@/components/os/network/NetworkOptInPanel";
import NetworkSovereigntyNote from "@/components/os/network/NetworkSovereigntyNote";
import { usePublishedExpertise } from "@/hooks/useCollective";
import { useCollaborationState, useNetworkNations } from "@/hooks/useSovereign";

/**
 * The SOVEREIGN Network app: the Nations that have opted in, the expertise each
 * has published, and the collaboration requests between them. A Nation that has
 * not opted in is shown as private and not participating. Every request stays
 * pending until an authorized member of each Nation approves it.
 */
export default function NetworkAppPage() {
  const { nationId, readOnly } = useActiveNation();
  const { data: nationsData, isLoading: nationsLoading } = useNetworkNations();
  const { data: collaborationState } = useCollaborationState(nationId);
  const { data: publishedExpertise } = usePublishedExpertise(nationId);

  const nations = nationsData ?? [];
  const ownProfile = nations.find((nation) => nation.nation === nationId);
  const ownName = ownProfile?.name ?? "Your Nation";

  return (
    <OsAppPage appKey="network">
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="text-stamp text-accent">SOVEREIGN Network</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
            Nations open to collaboration
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Nations that have confirmed they are open to collaboration, with the
            expertise they have chosen to publish. Participation is opt-in, and
            a Nation that has not opted in stays private and does not appear
            here.
          </p>
          <div className="rule-accent" />
        </header>

        {collaborationState ? (
          <NetworkOptInPanel nationName={ownName} state={collaborationState} />
        ) : (
          <p
            data-ocid="os.network.state_error_state"
            role="alert"
            className="shell-panel p-4 text-sm text-muted-foreground"
          >
            The collaboration state could not be read. Please try again.
          </p>
        )}

        <NetworkSovereigntyNote />

        <CollaborationRequestPanel
          nationId={nationId}
          nationName={ownName}
          readOnly={readOnly}
          nations={nations}
        />

        <NetworkCollaborationAreas />

        <section
          data-ocid="os.network.list_section"
          aria-label="Participating Nations"
          className="flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-lg font-medium tracking-tight text-foreground">
              Participating Nations
            </h3>
            <span className="text-stamp text-muted-foreground">
              Opted in to the network
            </span>
          </div>

          {nationsLoading ? (
            <output
              data-ocid="os.network.loading_state"
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Loading the network…
            </output>
          ) : nations.length === 0 ? (
            <p
              data-ocid="os.network.empty_state"
              className="rounded-md border border-dashed border-border bg-muted/40 p-4 text-sm text-muted-foreground"
            >
              No Nation has opted in to the network yet. A Nation appears here
              only after an authorized administrator confirms participation.
            </p>
          ) : (
            <ul data-ocid="os.network.list" className="flex flex-col gap-3">
              {nations.map((nation, index) => (
                <NetworkNationCard
                  key={nation.nation.toString()}
                  profile={nation}
                  index={index}
                />
              ))}
            </ul>
          )}
        </section>

        <PublishedExpertiseSection
          nationName={ownName}
          entries={publishedExpertise ?? []}
        />
      </div>
    </OsAppPage>
  );
}

/**
 * The expertise the active Nation has published to the network. When the Nation
 * has not opted in, the backend returns nothing and this explains why.
 */
function PublishedExpertiseSection({
  nationName,
  entries,
}: {
  nationName: string;
  entries: PublishedExpertise[];
}) {
  return (
    <section
      data-ocid="os.network.expertise_section"
      aria-label="Published expertise"
      className="shell-panel flex flex-col gap-3 p-4"
    >
      <div className="flex flex-col gap-1">
        <p className="text-stamp text-accent">Published expertise</p>
        <h3 className="font-display text-lg font-medium tracking-tight text-foreground">
          What {nationName} shares with the network
        </h3>
      </div>

      {entries.length === 0 ? (
        <p
          data-ocid="os.network.expertise_empty_state"
          className="flex items-start gap-2 rounded-md border border-dashed border-border bg-muted/40 p-3 text-sm text-muted-foreground"
        >
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {nationName} has not published any expertise to the network. Only
          expertise a Nation chooses to publish is visible to other Nations.
        </p>
      ) : (
        <ul
          data-ocid="os.network.expertise_list"
          className="flex flex-col gap-2"
        >
          {entries.map((entry, index) => (
            <li
              key={entry.id.toString()}
              data-ocid={`os.network.expertise.item.${index + 1}`}
              className="flex flex-col gap-1 rounded-md border border-border bg-card p-3"
            >
              <p className="text-sm font-medium text-foreground">
                {entry.labelText}
              </p>
              {entry.description.length > 0 && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {entry.description}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
