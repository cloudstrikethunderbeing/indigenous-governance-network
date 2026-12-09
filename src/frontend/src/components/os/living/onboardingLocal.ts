import { OnboardingKind, OnboardingPath } from "@/backend";

/**
 * The onboarding catalogue the surface falls back to while the backend's
 * kinds and paths are loading. There is no local conversational flow here: the
 * model is the only conversational responder, so onboarding runs through the
 * backend hooks and a visitor with no identity is asked to sign in.
 */

/** The organization kinds, in the backend's order. */
export const LOCAL_KINDS: Array<{ kind: OnboardingKind; label: string }> = [
  { kind: OnboardingKind.individual, label: "Individual" },
  { kind: OnboardingKind.nation, label: "Indigenous Nation" },
  { kind: OnboardingKind.business, label: "Business" },
  { kind: OnboardingKind.nonprofit, label: "Nonprofit" },
  { kind: OnboardingKind.cooperative, label: "Cooperative" },
  { kind: OnboardingKind.team, label: "Team" },
  { kind: OnboardingKind.community, label: "Community" },
];

/** The onboarding paths, in the backend's order. */
export const LOCAL_PATHS: Array<{ path: OnboardingPath; label: string }> = [
  {
    path: OnboardingPath.personalWorkspace,
    label: "Set up a personal workspace",
  },
  {
    path: OnboardingPath.joinOrganization,
    label: "Join an existing organization",
  },
  {
    path: OnboardingPath.establishOwn,
    label: "Establish your own organization",
  },
];

/**
 * The existing flows this conversation hands off to instead of duplicating.
 * `establishOwn` reuses the launcher (and its Constitution Builder step);
 * `joinOrganization` reuses the membership invitation flow.
 */
export const HANDOFF_ROUTES: Partial<
  Record<OnboardingPath, { to: string; label: string }>
> = {
  [OnboardingPath.establishOwn]: {
    to: "/os/launcher",
    label: "Open the launcher",
  },
  [OnboardingPath.joinOrganization]: {
    to: "/os/membership-invitation",
    label: "Open the invitation",
  },
};
