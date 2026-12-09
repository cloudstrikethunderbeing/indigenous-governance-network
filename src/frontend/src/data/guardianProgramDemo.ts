import { useSyncExternalStore } from "react";

/**
 * SOVEREIGN OS — the Guardian Program guided-tour story.
 *
 * Everything in this module is static, in-memory and illustrative. It exists
 * only to tell one plain-language story during the guided tour: how a community
 * idea becomes a funded, measurable environmental project. Nothing here is
 * persisted, no backend call is made, and no figure represents a real balance,
 * vote, member, project or environmental outcome. The tour never writes to live
 * governance, treasury or member records.
 */

/** Prominent disclosure shown wherever the Guardian Program story appears. */
export const guardianProgramNotice =
  "SIMULATED STORY — ILLUSTRATIVE ONLY. NO REAL FUNDS, VOTES OR RECORDS.";

/** The headline figure of the story, shown strictly as a dollar amount. */
export const guardianProgramAmount = "$500,000";

/** The plain-language one-line premise of the story. */
export const guardianProgramPremise =
  "A community idea becomes a funded project that restores a river — decided together, step by step.";

/** The seven beats of the Guardian Program story, in order. */
export type GuardianStoryBeatId =
  | "idea"
  | "proposal"
  | "review"
  | "vote"
  | "budget"
  | "milestones"
  | "impact";

export interface GuardianStoryBeat {
  id: GuardianStoryBeatId;
  /** Short uppercase stage label. */
  stage: string;
  title: string;
  /** One plain-language sentence, free of governance jargon. */
  body: string;
  /** A short, concrete detail that makes the beat feel real. */
  detail: string;
}

export const guardianStoryBeats: GuardianStoryBeat[] = [
  {
    id: "idea",
    stage: "01 · Idea",
    title: "A neighbour has an idea",
    body: "Someone notices the river is struggling and suggests the community restore it together.",
    detail: "Posted in Discussions by a community member.",
  },
  {
    id: "proposal",
    stage: "02 · Proposal",
    title: "AI helps write it up",
    body: "An assistant turns the idea into a clear plan with goals, costs and a timeline.",
    detail: "AI drafts; people decide what stays.",
  },
  {
    id: "review",
    stage: "03 · Review",
    title: "The community reviews it",
    body: "Members read the plan, ask questions and suggest changes before anything is decided.",
    detail: "Open for comment for two weeks.",
  },
  {
    id: "vote",
    stage: "04 · Vote",
    title: "Members vote",
    body: "Everyone who belongs gets a say, and the result is recorded openly.",
    detail: "A clear majority says yes.",
  },
  {
    id: "budget",
    stage: "05 · Budget",
    title: "The budget is approved",
    body: `The community approves ${guardianProgramAmount} for the work, held in the shared treasury.`,
    detail: "Spending follows the approved plan.",
  },
  {
    id: "milestones",
    stage: "06 · Milestones",
    title: "Work happens in stages",
    body: "The team completes each stage and reports back before the next one begins.",
    detail: "Planting, monitoring, then reporting.",
  },
  {
    id: "impact",
    stage: "07 · Impact",
    title: "The river recovers",
    body: "The community sees measurable results and decides what to do next.",
    detail: "Healthier water, returning wildlife.",
  },
];

/** The proposed-only participation reward shown at the end of the story. */
export const guardianRewardNotice = {
  title: "Participation rewards — proposed only",
  body: "Contributors could earn recognition for taking part. This is a proposal, not a promise: no guaranteed financial return and no real transaction.",
};

/** The measurable environmental outcomes shown at the impact beat. */
export interface GuardianImpactMetric {
  id: string;
  label: string;
  value: string;
  note: string;
}

export const guardianImpactMetrics: GuardianImpactMetric[] = [
  {
    id: "water",
    label: "Water quality",
    value: "Improved",
    note: "Cleaner water measured at three sites.",
  },
  {
    id: "habitat",
    label: "Habitat restored",
    value: "2.4 km",
    note: "Riverbank replanted along the restored stretch.",
  },
  {
    id: "wildlife",
    label: "Wildlife",
    value: "Returning",
    note: "Salmon counted again in the monitored reach.",
  },
];

// ── Guardian Program demo records for app windows during Discovery ──────────
//
// Fictional, isolated, read-only records. App windows show them only while
// Discovery is active (useGuardianDemoActive), always with the notice below.
// They are never written to the backend and never mixed into real records.

/** The label app windows show on every Guardian Program demo record. */
export const guardianDemoLabel = "Demonstration — fictional Guardian Program";

export interface GuardianObjective {
  id: string;
  title: string;
  detail: string;
}

export const guardianObjectives: GuardianObjective[] = [
  {
    id: "protect",
    title: "Protect the old-growth forest",
    detail: "Safeguard 1,200 hectares of old-growth forest and its watershed.",
  },
  {
    id: "employ",
    title: "Create local employment",
    detail: "Hire and train 24 local Guardians for restoration and monitoring.",
  },
  {
    id: "restore",
    title: "Restore the watershed",
    detail: "Replant riverbanks and reopen salmon spawning channels.",
  },
  {
    id: "report",
    title: "Report openly",
    detail: "Publish quarterly progress reports to the whole community.",
  },
];

export interface GuardianBudgetLine {
  id: string;
  label: string;
  /** Whole US dollars. */
  amount: number;
}

/** The six-line simulated treasury budget, summing to $500,000. */
export const guardianTreasuryBudget: GuardianBudgetLine[] = [
  { id: "employment", label: "Employment", amount: 200_000 },
  { id: "restoration", label: "Restoration", amount: 125_000 },
  { id: "monitoring", label: "Monitoring", amount: 75_000 },
  { id: "equipment", label: "Equipment", amount: 50_000 },
  { id: "administration", label: "Administration", amount: 25_000 },
  { id: "contingency", label: "Contingency", amount: 25_000 },
];

/** The budget total, computed from the lines ($500,000). */
export const guardianBudgetTotal = guardianTreasuryBudget.reduce(
  (sum, line) => sum + line.amount,
  0,
);

/** Format a whole-dollar amount as $200K / $500,000 style text. */
export function formatGuardianAmount(amount: number, compact = false): string {
  if (compact && amount >= 1000) return `$${Math.round(amount / 1000)}K`;
  return `$${amount.toLocaleString("en-US")}`;
}

export interface GuardianMilestone {
  id: string;
  title: string;
  /** Plain display date, fictional. */
  due: string;
  responsible: string;
  reporting: string;
}

export const guardianMilestones: GuardianMilestone[] = [
  {
    id: "hire",
    title: "Hire and train Guardians",
    due: "Month 1–2",
    responsible: "Employment lead",
    reporting: "Hiring summary to members",
  },
  {
    id: "replant",
    title: "Riverbank replanting",
    due: "Month 3–6",
    responsible: "Restoration crew",
    reporting: "Monthly photo report",
  },
  {
    id: "monitor",
    title: "Water and wildlife monitoring",
    due: "Month 4–12",
    responsible: "Monitoring team",
    reporting: "Quarterly data report",
  },
  {
    id: "review",
    title: "Community impact review",
    due: "Month 12",
    responsible: "Program council",
    reporting: "Public annual report",
  },
];

export interface GuardianCalendarEntry {
  id: string;
  title: string;
  date: string;
  kind: "milestone" | "report";
}

export const guardianCalendar: GuardianCalendarEntry[] = [
  { id: "kickoff", title: "Program kickoff", date: "Mar 3", kind: "milestone" },
  {
    id: "hiring",
    title: "Guardians hired",
    date: "Apr 28",
    kind: "milestone",
  },
  { id: "q1", title: "Quarterly report 1", date: "Jun 30", kind: "report" },
  {
    id: "planting",
    title: "Replanting complete",
    date: "Aug 29",
    kind: "milestone",
  },
  { id: "q2", title: "Quarterly report 2", date: "Sep 30", kind: "report" },
  {
    id: "annual",
    title: "Public annual report",
    date: "Feb 27",
    kind: "report",
  },
];

export interface GuardianDiscussionThread {
  id: string;
  title: string;
  author: string;
  feedback: string;
  /** How the feedback improved the proposal. */
  change: string;
}

export const guardianDiscussions: GuardianDiscussionThread[] = [
  {
    id: "youth",
    title: "Include young people",
    author: "Maya (fictional)",
    feedback: "Could some Guardian roles be apprenticeships for youth?",
    change: "Six apprenticeship places added to employment.",
  },
  {
    id: "elders",
    title: "Learn from Elders",
    author: "Joseph (fictional)",
    feedback: "Elders know where the salmon used to spawn.",
    change: "Knowledge walks added before replanting begins.",
  },
  {
    id: "reports",
    title: "Clearer reporting",
    author: "Priya (fictional)",
    feedback: "Monthly photos would help everyone follow along.",
    change: "Monthly photo reports added to milestones.",
  },
];

export interface GuardianMember {
  id: string;
  name: string;
  role: string;
}

export const guardianMembers: GuardianMember[] = [
  { id: "m1", name: "Maya R.", role: "Youth representative" },
  { id: "m2", name: "Joseph T.", role: "Elder advisor" },
  { id: "m3", name: "Priya S.", role: "Monitoring volunteer" },
  { id: "m4", name: "Daniel K.", role: "Restoration crew lead" },
  { id: "m5", name: "Aiyana L.", role: "Program council" },
];

/** A short constitution excerpt for the Governance window. */
export const guardianConstitutionExcerpt = {
  title: "Community Constitution — excerpt",
  articles: [
    "Decisions that spend shared funds are made by a vote of eligible members.",
    "Every proposal is open for comment for at least 14 days before a vote.",
    "Spending follows the approved plan and is reported openly.",
  ],
};

/** Who may vote, in plain language. */
export const guardianEligibilityRules: string[] = [
  "A member for at least 8 days",
  "Active in the community within the last 30 days",
  "One member, one vote",
];

/** The simulated vote on the Guardian Program proposal. */
export const guardianSimulatedVote = {
  question: "Approve the $500,000 Guardian Program?",
  yes: 142,
  no: 18,
  abstain: 9,
  eligible: 186,
  result: "Approved (simulated)",
};

export interface GuardianOutcome {
  id: string;
  kind: "environment" | "employment";
  label: string;
  value: string;
}

/** Illustrative outcomes shown at the Impact scene. */
export const guardianImpactOutcomes: GuardianOutcome[] = [
  {
    id: "forest",
    kind: "environment",
    label: "Forest protected",
    value: "1,200 ha",
  },
  {
    id: "river",
    kind: "environment",
    label: "Riverbank restored",
    value: "2.4 km",
  },
  {
    id: "salmon",
    kind: "environment",
    label: "Salmon returning",
    value: "Yes",
  },
  { id: "jobs", kind: "employment", label: "Local jobs", value: "24" },
  {
    id: "apprentices",
    kind: "employment",
    label: "Youth apprenticeships",
    value: "6",
  },
];

// ── Demo-active store ───────────────────────────────────────────────────────

let demoActive = false;
const demoListeners = new Set<() => void>();

/** Set by the Discovery store; app windows never call it. */
export function setGuardianDemoActive(on: boolean): void {
  if (demoActive === on) return;
  demoActive = on;
  for (const listener of demoListeners) listener();
}

function subscribeDemo(listener: () => void): () => void {
  demoListeners.add(listener);
  return () => {
    demoListeners.delete(listener);
  };
}

function getDemoActive(): boolean {
  return demoActive;
}

/** Whether app windows should show the Guardian Program demo records. */
export function useGuardianDemoActive(): boolean {
  return useSyncExternalStore(subscribeDemo, getDemoActive, getDemoActive);
}
