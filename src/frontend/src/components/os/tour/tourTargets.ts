/**
 * SOVEREIGN OS — Guided Discovery highlight targets.
 *
 * Each id names one individual control or content section. App windows render
 * the matching `data-tour-target="<id>"` attribute on that element; Living and
 * desktop controls may instead carry it as their `data-ocid`. Never point a
 * scene at a window frame: the frame is only the spotlight fallback.
 */
export const TOUR_TARGETS = {
  livingVoice: "living.voice_button",
  livingType: "living.type_button",
  livingCompanion: "living.companion",
  desktopHeader: "os.desktop_header",
  desktopDock: "os.dock",
  projectsObjectives: "tour.target.projects.objectives",
  projectsBudget: "tour.target.projects.budget",
  projectsMilestones: "tour.target.projects.milestones",
  projectsResponsibilities: "tour.target.projects.responsibilities",
  discussionsFeedback: "tour.target.discussions.feedback",
  membersList: "tour.target.members.list",
  governanceConstitution: "tour.target.governance.constitution",
  governanceEligibility: "tour.target.governance.eligibility",
  governanceVote: "tour.target.governance.vote",
  treasuryBudgetChart: "tour.target.treasury.budget_chart",
  calendarMilestones: "tour.target.calendar.milestones",
  calendarReporting: "tour.target.calendar.reporting",
  conceptImage: "tour.target.scene.image",
  futureConcepts: "tour.target.scene.future_concepts",
} as const;

export type TourTargetId = (typeof TOUR_TARGETS)[keyof typeof TOUR_TARGETS];

/**
 * Existing on-screen ocids that stand in for a target id until the element
 * carries the `data-tour-target` attribute itself.
 */
export const TOUR_TARGET_ALIASES: Partial<Record<TourTargetId, string[]>> = {
  "living.voice_button": ["living.mic_button"],
  "living.type_button": ["living.typing_button"],
};
