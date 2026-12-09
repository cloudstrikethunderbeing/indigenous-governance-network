import { ArrowRight, MessagesSquare } from "lucide-react";
import { useEffect, useState } from "react";

import type { DiscussionThread } from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import { useActiveNation } from "@/components/os/attachments/useActiveNation";
import DiscussionThreadList from "@/components/os/discussions/DiscussionThreadList";
import DiscussionThreadView from "@/components/os/discussions/DiscussionThreadView";
import { TOUR_TARGETS } from "@/components/os/tour/tourTargets";
import { reportTourAppMounted } from "@/components/os/tour/useSceneReadiness";
import {
  guardianDemoLabel,
  guardianDiscussions,
  useGuardianDemoActive,
} from "@/data/guardianProgramDemo";
import { sampleNationNotice } from "@/data/sampleNation";
import {
  useDiscussionThreads,
  useEnsureSampleWorkspace,
  useNations,
} from "@/hooks/useSovereign";

/**
 * The isolated Guardian Program discussion: community feedback and how each
 * suggestion improved the proposal. Shown only during the guided Discovery;
 * fictional, read-only and never saved.
 */
export function GuardianDiscussionsDemo() {
  useEffect(() => {
    reportTourAppMounted("discussions");
    return () => reportTourAppMounted("discussions", false);
  }, []);

  return (
    <div className="space-y-4" data-ocid="os.discussions.guardian_demo">
      <p
        role="note"
        data-ocid="os.discussions.guardian_demo_label"
        className="rounded-md border border-dashed border-accent bg-accent/10 px-3 py-2 text-xs font-medium text-accent-foreground"
      >
        {guardianDemoLabel}
      </p>
      <section
        data-tour-target={TOUR_TARGETS.discussionsFeedback}
        aria-label="Community feedback on the Guardian Program"
        className="space-y-3"
      >
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 font-display text-lg font-medium text-foreground">
            <MessagesSquare className="size-4" aria-hidden="true" />
            Feedback on the Guardian Program
          </h3>
          <p className="text-sm text-muted-foreground">
            Members suggested changes, and each one made the plan better.
          </p>
        </div>
        <ul className="space-y-3">
          {guardianDiscussions.map((thread, index) => (
            <li
              key={thread.id}
              data-ocid={`os.discussions.guardian_demo.item.${index + 1}`}
              className="shell-panel space-y-2 p-4"
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 truncate text-sm font-medium text-foreground">
                  {thread.title}
                </p>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {thread.author}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                “{thread.feedback}”
              </p>
              <p className="flex items-start gap-2 rounded-md bg-muted px-3 py-2 text-xs font-medium text-foreground">
                <ArrowRight
                  className="mt-0.5 size-3.5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                {thread.change}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/**
 * The Discussions app: the sample Nation's conversation threads and their
 * posts, read from the Nation workspace API, with an interactive reply
 * workflow. All content is clearly-labelled simulated sample data.
 */
export default function DiscussionsAppPage() {
  const [selected, setSelected] = useState<DiscussionThread | null>(null);
  const { nationId, readOnly } = useActiveNation();
  const demoActive = useGuardianDemoActive();

  const { data: nations, isLoading: nationsLoading } = useNations();
  const { mutate: ensureSample, isPending: isEnsuringSample } =
    useEnsureSampleWorkspace();

  // Seed the built-in sample Nation once when the canister has none yet.
  // The Discovery demonstration never writes, so seeding waits until it ends.
  useEffect(() => {
    if (
      !demoActive &&
      !nationsLoading &&
      nations &&
      nations.length === 0 &&
      !isEnsuringSample
    ) {
      ensureSample();
    }
  }, [demoActive, nationsLoading, nations, isEnsuringSample, ensureSample]);

  const {
    data: threads,
    isLoading: threadsLoading,
    isError: threadsError,
  } = useDiscussionThreads(nationId);

  const isLoading = nationsLoading || threadsLoading;
  const hasThreads = (threads?.length ?? 0) > 0;

  return (
    <OsAppPage appKey="discussions">
      <div className="space-y-4">
        <header className="space-y-2">
          <p className="text-stamp text-accent">Discussions</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
            Community threads
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Open conversations among Nation members. Read any thread and add a
            reply — your reply is stored in the sample workspace.
          </p>
          <div className="rule-accent" />
        </header>

        <p
          data-ocid="os.discussions.sample_label"
          className="rounded-md border border-dashed border-accent bg-accent/10 px-3 py-2 text-xs font-medium text-accent-foreground"
        >
          {sampleNationNotice}
        </p>

        {demoActive ? (
          <GuardianDiscussionsDemo />
        ) : selected ? (
          <DiscussionThreadView
            thread={selected}
            nation={nationId}
            readOnly={readOnly}
            onBack={() => setSelected(null)}
          />
        ) : isLoading ? (
          <p
            data-ocid="os.discussions.loading_state"
            className="text-sm text-muted-foreground"
          >
            Loading threads…
          </p>
        ) : threadsError ? (
          <p
            data-ocid="os.discussions.error_state"
            role="alert"
            className="text-sm text-destructive"
          >
            The discussion threads could not be loaded. Please try again.
          </p>
        ) : hasThreads ? (
          <DiscussionThreadList
            threads={threads ?? []}
            onSelect={setSelected}
          />
        ) : (
          <p
            data-ocid="os.discussions.empty_state"
            className="shell-panel-alt p-4 text-sm text-muted-foreground"
          >
            No discussion threads yet. Threads appear here once the sample
            workspace is ready.
          </p>
        )}
      </div>
    </OsAppPage>
  );
}
