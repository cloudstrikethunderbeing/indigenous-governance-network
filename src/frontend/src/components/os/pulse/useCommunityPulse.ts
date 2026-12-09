import { useMemo } from "react";

import { useSampleNationId } from "@/components/os/files/useSampleNationId";
import { useWeeklyChallenge } from "@/hooks/useQueries";
import {
  useCalendarEvents,
  useDiscussionThreads,
  useNationDocuments,
  useNationMembers,
  useNationProposals,
  useNationTreasurySummary,
} from "@/hooks/useSovereign";

/** One line of current governance activity drawn from the workspace. */
export interface PulseActivity {
  /** Stable identity for the row. */
  id: string;
  /** Short verb phrase, e.g. "Proposal open". */
  kind: string;
  /** The item's title or summary. */
  title: string;
  /** A supporting detail, e.g. a vote tally or a role. */
  detail: string;
  /** Where the visitor can go to take part. */
  to: string;
}

/** The Community Pulse: current activity, the open challenge and next steps. */
export interface CommunityPulse {
  /** Whether the workspace data is still loading. */
  isLoading: boolean;
  /** The most recent governance activity, newest first. */
  activity: PulseActivity[];
  /** The current community challenge question, when one is configured. */
  challengeQuestion: string | null;
  /** The number of open proposals, used to word the participate path. */
  openProposalCount: number;
}

/**
 * Reads the sample Nation workspace through the existing backend hooks and
 * distils it into a short, honest Community Pulse. Every figure comes from the
 * workspace itself; nothing is fabricated, and an empty workspace yields an
 * empty activity list rather than invented rows.
 */
export function useCommunityPulse(): CommunityPulse {
  const nationId = useSampleNationId();

  const proposals = useNationProposals(nationId);
  const threads = useDiscussionThreads(nationId);
  const documents = useNationDocuments(nationId);
  const members = useNationMembers(nationId);
  const events = useCalendarEvents(nationId);
  const treasury = useNationTreasurySummary(nationId);
  const challenge = useWeeklyChallenge();

  const isLoading =
    proposals.isLoading ||
    threads.isLoading ||
    documents.isLoading ||
    members.isLoading ||
    events.isLoading ||
    treasury.isLoading;

  const activity = useMemo<PulseActivity[]>(() => {
    const rows: PulseActivity[] = [];

    for (const proposal of proposals.data ?? []) {
      if (proposal.status !== "open") continue;
      const total =
        proposal.votesInFavor + proposal.votesAgainst + proposal.votesAbstain;
      rows.push({
        id: `proposal-${proposal.id}`,
        kind: "Proposal open",
        title: proposal.title,
        detail:
          total > 0n
            ? `${proposal.votesInFavor} in favour · ${proposal.votesAgainst} against`
            : "Awaiting the first vote",
        to: "/os/governance",
      });
    }

    for (const thread of threads.data ?? []) {
      rows.push({
        id: `thread-${thread.id}`,
        kind: "Discussion",
        title: thread.title,
        detail: "Open conversation",
        to: "/os/discussions",
      });
    }

    for (const document of documents.data ?? []) {
      rows.push({
        id: `document-${document.id}`,
        kind: "Document",
        title: document.title,
        detail: "Shared with the Nation",
        to: "/os/documents",
      });
    }

    for (const event of events.data ?? []) {
      rows.push({
        id: `event-${event.id}`,
        kind: "Event",
        title: event.title,
        detail: event.location || "Gathering",
        to: "/os/calendar",
      });
    }

    for (const member of members.data ?? []) {
      rows.push({
        id: `member-${member.id}`,
        kind: "Member",
        title: member.displayName,
        detail: member.roleLabel,
        to: "/os/members",
      });
    }

    if (treasury.data && treasury.data.transactionCount > 0n) {
      rows.push({
        id: "treasury",
        kind: "Treasury",
        title: "Community funds recorded",
        detail: `${treasury.data.transactionCount} transactions`,
        to: "/os/treasury",
      });
    }

    return rows.slice(0, 4);
  }, [
    proposals.data,
    threads.data,
    documents.data,
    events.data,
    members.data,
    treasury.data,
  ]);

  const openProposalCount = (proposals.data ?? []).filter(
    (proposal) => proposal.status === "open",
  ).length;

  return {
    isLoading,
    activity,
    challengeQuestion: challenge.data?.question ?? null,
    openProposalCount,
  };
}
