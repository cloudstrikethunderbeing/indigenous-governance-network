import {
  TOUR_TARGETS,
  TOUR_TARGET_ALIASES,
  type TourTargetId,
} from "@/components/os/tour/tourTargets";
import type { GuardianStoryBeatId } from "@/data/guardianProgramDemo";

export {
  TOUR_TARGETS,
  type TourTargetId,
} from "@/components/os/tour/tourTargets";

/**
 * SOVEREIGN OS — the fixed ten-scene Guided Discovery storyboard.
 *
 * Kin narrates every scene in the first person with the authored line below,
 * spoken verbatim. A scene names the real applications the host opens, the
 * individual controls or content sections to highlight on each surface, and
 * its visual. Scenes never write live records: app windows show the isolated
 * Guardian Program demo records while Discovery is active.
 */

/** The surfaces whose controls a scene highlights. */
export type TourSurface = "living" | "desktop";

/** The application keys a scene may open on its host surface. */
export type TourAppKey =
  | "projects"
  | "discussions"
  | "members"
  | "governance"
  | "treasury"
  | "calendar";

/** What the player shows for a scene beyond the opened apps. */
export type SceneVisual =
  | "kin"
  | "conservation"
  | "apps"
  | "treasury"
  | "impact"
  | "future";

/** Kept for hosts reading a single cursor target. */
export interface TourCursorTarget {
  ocid?: string;
  fallback: { x: number; y: number };
}

/** One scene of Guided Discovery. */
export interface TourStep {
  id: string;
  /** The Guardian Program story beat, kept for older readers. */
  beat: GuardianStoryBeatId;
  /** Uppercase stage label, e.g. "03 · Proposal". */
  stage: string;
  /** The exact first-person line Kin speaks; captions show the same text. */
  narration: string;
  /** The caption text (identical to the narration). */
  caption: string;
  /** Supporting detail under the caption. */
  detail?: string;
  /** The applications the host opens, in order. */
  apps: TourAppKey[];
  /** The first app, for hosts that open one app at a time. */
  app?: TourAppKey;
  visual: SceneVisual;
  /** Highlight targets per surface; the first is primary. */
  highlights: Record<TourSurface, TourTargetId[]>;
  /** Kept for older readers: the primary target per surface. */
  targets: Record<TourSurface, TourCursorTarget>;
  target: TourCursorTarget;
  /** The final scene waits for the visitor instead of ending. */
  invite?: { prompt: string; actionLabel: string };
}

const CENTER = { x: 0.5, y: 0.4 };
const T = TOUR_TARGETS;

type SceneInput = Omit<TourStep, "caption" | "app" | "targets" | "target">;

function scene(input: SceneInput): TourStep {
  const targets: Record<TourSurface, TourCursorTarget> = {
    living: { ocid: input.highlights.living[0], fallback: CENTER },
    desktop: { ocid: input.highlights.desktop[0], fallback: CENTER },
  };
  return {
    ...input,
    caption: input.narration,
    app: input.apps[0],
    targets,
    target: targets.living,
  };
}

function both(ids: TourTargetId[]): Record<TourSurface, TourTargetId[]> {
  return { living: ids, desktop: ids };
}

export const tourSteps: TourStep[] = [
  scene({
    id: "welcome",
    beat: "idea",
    stage: "01 · Welcome",
    narration:
      "I'm Kin. Instead of opening applications, simply start a conversation.",
    detail: "Speak or type — whichever feels natural.",
    apps: [],
    visual: "kin",
    highlights: {
      living: [T.livingVoice, T.livingType],
      desktop: [T.desktopHeader],
    },
  }),
  scene({
    id: "purpose",
    beat: "idea",
    stage: "02 · Purpose",
    narration:
      "Let me show you an illustrative story. A community sets out to protect an old-growth forest and its watershed with a $500,000 Guardian Program that protects nature and creates local employment.",
    detail: "Illustrative story — no real funds or records.",
    apps: [],
    visual: "conservation",
    highlights: both([T.conceptImage]),
  }),
  scene({
    id: "proposal",
    beat: "proposal",
    stage: "03 · Proposal",
    narration:
      "I help transform an idea into a structured plan. Here are the objectives, the budget and the milestones.",
    apps: ["projects"],
    visual: "apps",
    highlights: both([
      T.projectsObjectives,
      T.projectsBudget,
      T.projectsMilestones,
    ]),
  }),
  scene({
    id: "participation",
    beat: "review",
    stage: "04 · Participation",
    narration:
      "Members share their feedback in Discussions, and each suggestion makes the proposal stronger.",
    detail: "Fictional community members and feedback.",
    apps: ["discussions", "members"],
    visual: "apps",
    highlights: both([T.discussionsFeedback, T.membersList]),
  }),
  scene({
    id: "governance",
    beat: "vote",
    stage: "05 · Governance",
    narration: "I support decisions. Your community retains authority.",
    detail: "Constitution, who may vote, and a simulated vote.",
    apps: ["governance"],
    visual: "apps",
    highlights: both([
      T.governanceConstitution,
      T.governanceEligibility,
      T.governanceVote,
    ]),
  }),
  scene({
    id: "treasury",
    beat: "budget",
    stage: "06 · Treasury",
    narration:
      "This simulated budget shows where every dollar goes: $200,000 for employment, $125,000 for restoration, $75,000 for monitoring, $50,000 for equipment, $25,000 for administration and $25,000 for contingency.",
    detail: "Simulated budget — no real funds.",
    apps: ["treasury"],
    visual: "treasury",
    highlights: both([T.treasuryBudgetChart]),
  }),
  scene({
    id: "implementation",
    beat: "milestones",
    stage: "07 · Implementation",
    narration:
      "I keep the work on track: who is responsible, the timelines, the milestones and when each report is due.",
    apps: ["projects", "calendar"],
    visual: "apps",
    highlights: both([T.projectsResponsibilities, T.calendarMilestones]),
  }),
  scene({
    id: "impact",
    beat: "impact",
    stage: "08 · Impact",
    narration:
      "In this illustrative story, the watershed recovers and twenty-four people find local work. Technology isn't the objective. Improving lives and protecting nature is.",
    detail: "Illustrative outcomes.",
    apps: [],
    visual: "impact",
    highlights: both([T.conceptImage]),
  }),
  scene({
    id: "future",
    beat: "impact",
    stage: "09 · Future",
    narration:
      "These are Future Concepts. The same conversation can help a person plan their life, a business serve its customers, and an institution serve its community.",
    detail: "Future Concepts — ideas, not current features.",
    apps: [],
    visual: "future",
    highlights: both([T.futureConcepts]),
  }),
  scene({
    id: "conclusion",
    beat: "impact",
    stage: "10 · Conclusion",
    narration:
      "Thank you for exploring with me. What would you like to accomplish?",
    detail: "Ask a question, explore further, or talk about partnership.",
    apps: [],
    visual: "kin",
    highlights: {
      living: [T.livingCompanion],
      desktop: [T.desktopDock],
    },
    invite: {
      prompt: "What would you like to accomplish?",
      actionLabel: "Ask the companion",
    },
  }),
];

/** The number of scenes ("N / 10"). */
export const tourSceneCount = tourSteps.length;

/** A scene's primary target on a surface. */
export function stepTarget(
  entry: TourStep,
  surface: TourSurface,
): TourCursorTarget {
  return entry.targets[surface];
}

/**
 * The last visible match for a selector. A full-screen host renders after
 * the surface beneath it, so the last visible match is the one on top.
 */
function visible(selector: string): HTMLElement | null {
  const matches = document.querySelectorAll<HTMLElement>(selector);
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    const rect = matches[i].getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return matches[i];
  }
  return null;
}

/** The on-screen element for one target id, or null when absent. */
export function resolveTargetId(id: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const escaped = CSS.escape(id);
  const direct =
    visible(`[data-tour-target="${escaped}"]`) ??
    visible(`[data-ocid="${escaped}"]`);
  if (direct) return direct;
  for (const alias of TOUR_TARGET_ALIASES[id as TourTargetId] ?? []) {
    const element = visible(`[data-ocid="${CSS.escape(alias)}"]`);
    if (element) return element;
  }
  return null;
}

/** The window frame of an opened app, used only as a spotlight fallback. */
export function resolveAppWindow(
  app: TourAppKey,
  surface: TourSurface,
): HTMLElement | null {
  const prefix = surface === "desktop" ? "os.window" : "living.window";
  return resolveTargetId(`${prefix}.${app}`);
}

/**
 * The element to highlight for a scene: the highlight at `index`, else any
 * other highlight, else the scene's first app window. Null never blocks.
 */
export function resolveTourTarget(
  entry: TourStep,
  surface: TourSurface,
  index = 0,
): HTMLElement | null {
  const ids = entry.highlights[surface];
  const ordered = [...ids.slice(index), ...ids.slice(0, index)];
  for (const id of ordered) {
    const element = resolveTargetId(id);
    if (element) return element;
  }
  for (const app of entry.apps) {
    const element = resolveAppWindow(app, surface);
    if (element) return element;
  }
  return null;
}

/** Reading time for a caption when no voice narrates it, in ms. */
export function captionReadingMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(16_000, Math.max(4_000, 1_500 + words * 330));
}
