import { ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ExpertiseProvenance, SovereignError } from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import CopilotComposer from "@/components/os/copilot/CopilotComposer";
import CopilotConversation from "@/components/os/copilot/CopilotConversation";
import CopilotStarterQuestions from "@/components/os/copilot/CopilotStarterQuestions";
import type { CopilotHelper, CopilotTurn } from "@/components/os/copilot/types";
import { useNationExpertise, useNationProjects } from "@/hooks/useCollective";
import {
  useAskCopilot,
  useEnsureSampleWorkspace,
  useNationMembers,
} from "@/hooks/useSovereign";

/** Human-readable messages for the backend's Copilot errors. */
const ERROR_MESSAGE: Partial<Record<SovereignError, string>> = {
  [SovereignError.missingBody]: "Type a question before asking Kin.",
  [SovereignError.bodyTooLong]:
    "That question is too long (2,000 characters maximum).",
  [SovereignError.titleTooLong]:
    "That title is too long. Please shorten it and try again.",
  [SovereignError.nameTooLong]:
    "That name is too long. Please shorten it and try again.",
  [SovereignError.unknownNation]:
    "The sample workspace is not available yet. Please try again.",
};

/** Plain-language labels for expertise provenance. */
const PROVENANCE_LABEL: Record<ExpertiseProvenance, string> = {
  [ExpertiseProvenance.verified]: "Verified",
  [ExpertiseProvenance.selfReported]: "Self-reported",
  [ExpertiseProvenance.aiSuggested]: "AI-suggested",
};

/** Example questions a visitor can tap to get started. */
const STARTER_QUESTIONS = [
  "Who can help with conservation planning?",
  "Who has expertise in data policy?",
  "What proposals are open right now?",
  "What is our treasury balance?",
];

/** Words that signal a "who can help" question. */
const HELP_TERMS = [
  "who",
  "help",
  "expert",
  "expertise",
  "skill",
  "know",
  "experience",
  "contact",
  "reach",
  "collaborat",
];

/** Whether a question is asking who can help with something. */
function isHelpQuestion(question: string): boolean {
  const lower = question.toLowerCase();
  return HELP_TERMS.some((term) => lower.includes(term));
}

/**
 * The AI Copilot app (Preview): an advisory, read-only question-and-answer
 * surface over the sample Nation workspace. It answers from the workspace data,
 * cites its sources, and never approves a proposal, casts a vote, changes
 * membership or moves treasury funds.
 */
export default function CopilotAppPage() {
  const [nationId, setNationId] = useState<bigint | null>(null);
  const [turns, setTurns] = useState<CopilotTurn[]>([]);
  const [draft, setDraft] = useState("");
  const turnCounter = useRef(0);

  const { mutate: ensureWorkspace } = useEnsureSampleWorkspace();
  const askCopilot = useAskCopilot();

  // Grounded, read-only records used to answer "who can help" questions.
  const expertiseQuery = useNationExpertise(nationId ?? 0n);
  const projectsQuery = useNationProjects(nationId ?? 0n);
  const membersQuery = useNationMembers(nationId ?? 0n);

  // Seed the sample workspace once so a visitor always has a Nation to ask
  // about, then remember its id for every question. React Query's mutate is
  // stable across renders, so this effect runs once on mount.
  useEffect(() => {
    ensureWorkspace(undefined, {
      onSuccess: (id) => setNationId(id),
    });
  }, [ensureWorkspace]);

  function nextTurnId() {
    turnCounter.current += 1;
    return `turn-${turnCounter.current}`;
  }

  /**
   * Build the "who can help" suggestions from stored members, expertise and
   * projects. Read-only: it only reads records and never changes anything.
   */
  function buildHelpers(question: string): CopilotHelper[] {
    const members = membersQuery.data ?? [];
    const expertise = expertiseQuery.data ?? [];
    const projects = projectsQuery.data ?? [];
    if (members.length === 0) return [];

    const lower = question.toLowerCase();

    // Score each member by how many of their expertise labels or project
    // titles the question mentions, so the most relevant helpers come first.
    const scored = members.map((member) => {
      const principal = member.member.toString();
      const memberExpertise = expertise.filter(
        (entry) => entry.member.toString() === principal,
      );
      const memberProjects = projects.filter(
        (view) =>
          view.project.owner.toString() === principal ||
          view.project.members.some((m) => m.toString() === principal),
      );

      const matchedExpertise = memberExpertise.filter((entry) => {
        const label = entry.labelText.toLowerCase();
        return (
          lower.includes(label) ||
          label
            .split(/\s+/)
            .some((word) => word.length > 3 && lower.includes(word))
        );
      });
      const matchedProjects = memberProjects.filter((view) =>
        lower.includes(view.project.title.toLowerCase()),
      );

      const score = matchedExpertise.length * 2 + matchedProjects.length;
      return { member, matchedExpertise, matchedProjects, score };
    });

    const relevant = scored.filter((entry) => entry.score > 0);
    // When nothing matches by keyword, fall back to members who have any
    // recorded expertise so the answer still points somewhere useful.
    const chosen =
      relevant.length > 0
        ? relevant
        : scored.filter((entry) => entry.matchedExpertise.length > 0);

    return chosen
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map(({ member, matchedExpertise, matchedProjects }) => ({
        id: member.member.toString(),
        name: member.displayName,
        roleLabel: member.roleLabel,
        expertise: matchedExpertise.map((entry) => ({
          label: entry.labelText,
          provenance: PROVENANCE_LABEL[entry.provenance] ?? "Recorded",
        })),
        projects: matchedProjects.map((view) => view.project.title),
      }));
  }

  function ask(question: string, existingTurnId?: string) {
    if (nationId === null) return;
    const id = existingTurnId ?? nextTurnId();
    const helpers = isHelpQuestion(question)
      ? buildHelpers(question)
      : undefined;

    setTurns((current) => {
      const pendingTurn: CopilotTurn = { id, question, pending: true };
      if (existingTurnId) {
        return current.map((turn) => (turn.id === id ? pendingTurn : turn));
      }
      return [...current, pendingTurn];
    });

    askCopilot.mutate(
      { nation: nationId, question },
      {
        onSuccess: (result) => {
          setTurns((current) =>
            current.map((turn) => {
              if (turn.id !== id) return turn;
              if (result.__kind__ === "ok") {
                return {
                  id,
                  question,
                  answer: result.ok.answer,
                  sources: result.ok.sources,
                  helpers,
                  pending: false,
                };
              }
              return {
                id,
                question,
                pending: false,
                error:
                  ERROR_MESSAGE[result.err] ??
                  "Kin could not answer that question. Please try again.",
              };
            }),
          );
        },
        onError: () => {
          setTurns((current) =>
            current.map((turn) =>
              turn.id === id
                ? {
                    id,
                    question,
                    pending: false,
                    error:
                      "Kin could not answer that question. Please try again.",
                  }
                : turn,
            ),
          );
        },
      },
    );
  }

  function handleSubmit(question: string) {
    setDraft("");
    ask(question);
  }

  function handleRetry(turn: CopilotTurn) {
    ask(turn.question, turn.id);
  }

  const workspaceReady = nationId !== null;
  const pending = askCopilot.isPending;

  return (
    <OsAppPage appKey="copilot">
      <div className="space-y-5">
        <header className="space-y-2">
          <p className="text-stamp text-accent">Kin · Preview</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
            Ask about the workspace
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Kin answers questions about the Nation's proposals, governance,
            documents, membership and treasury — and points you to the members,
            projects and expertise that can help. It shows the workspace sources
            each answer drew on.
          </p>
          <div className="rule-accent" />
        </header>

        <div
          data-ocid="os.copilot.advisory_notice"
          role="note"
          className="flex items-start gap-2 rounded-md border border-accent/40 bg-accent/10 px-3 py-2.5"
        >
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-accent"
            aria-hidden="true"
          />
          <p className="text-xs leading-relaxed text-accent-foreground">
            Every answer is advisory, not authoritative. Kin cannot approve
            proposals, cast votes, change permissions or execute transactions —
            those decisions stay with the Nation's members and governance.
          </p>
        </div>

        <CopilotStarterQuestions
          questions={STARTER_QUESTIONS}
          onSelect={setDraft}
          disabled={!workspaceReady || pending}
        />

        {turns.length > 0 ? (
          <CopilotConversation turns={turns} onRetry={handleRetry} />
        ) : (
          <div
            data-ocid="os.copilot.empty_state"
            className="shell-panel flex flex-col items-center gap-2 p-6 text-center"
          >
            <p className="font-display text-base font-medium text-foreground">
              No questions yet
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              Tap an example question above or type your own to see how Kin
              answers from the workspace.
            </p>
          </div>
        )}

        <CopilotComposer
          onSubmit={handleSubmit}
          pending={pending || !workspaceReady}
          draft={draft}
          onDraftChange={setDraft}
        />
      </div>
    </OsAppPage>
  );
}
