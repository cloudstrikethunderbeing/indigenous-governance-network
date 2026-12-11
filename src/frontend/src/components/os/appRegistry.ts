import {
  Activity,
  BookOpen,
  Briefcase,
  Calendar,
  Compass,
  FileText,
  FolderOpen,
  Gavel,
  GraduationCap,
  HeartPulse,
  History,
  Home,
  Inbox,
  Languages,
  LayoutDashboard,
  Leaf,
  Link2,
  MessagesSquare,
  MonitorPlay,
  Network,
  PiggyBank,
  Rocket,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  Wallet,
  Wand2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/** Whether an app is a working feature or a labelled preview. */
export type OsAppStatus = "working" | "preview";

/** One app registered in the SOVEREIGN OS desktop shell. */
export interface OsApp {
  /** Stable key, also used as the deterministic marker suffix. */
  key: string;
  /** Route into the app. */
  to: string;
  label: string;
  /** One-line description shown in the drawer and window chrome. */
  description: string;
  icon: LucideIcon;
  status: OsAppStatus;
  /** Whether the app appears in the dock. */
  inDock: boolean;
  /**
   * The key of the app this entry lives inside, when it is not a top-level
   * app. A nested entry is reachable from its parent app and never appears in
   * the desktop grid, dock, sidebar, drawer or search as a separate app.
   */
  parentKey?: string;
  /**
   * When true, the app is only shown to administrators. The backend still
   * enforces authorization on every call; this only hides the entry from
   * everyone else.
   */
  adminOnly?: boolean;
  /**
   * When true, the app is part of the default desktop set shown in the
   * desktop grid, apps widget and sidebar. Every other app stays one tap away
   * under More apps and in the All apps launcher.
   */
  onDesktop?: boolean;
}

/**
 * The single source of truth for the SOVEREIGN OS app registry. It drives the
 * desktop icon grid, the dock, the sidebar and the mobile drawer, so a new app
 * is registered in exactly one place.
 */
export const osApps: OsApp[] = [
  {
    key: "dashboard",
    to: "/os/nation",
    label: "Dashboard",
    description: "The Nation's workspace at a glance.",
    icon: LayoutDashboard,
    status: "working",
    inDock: true,
  },
  {
    key: "files",
    onDesktop: true,
    to: "/os/files",
    label: "Files",
    description: "Folders and files the Nation stores.",
    icon: FolderOpen,
    status: "working",
    inDock: true,
  },
  {
    key: "governance",
    onDesktop: true,
    to: "/os/governance",
    label: "Governance",
    description: "Proposals, votes and decisions.",
    icon: Gavel,
    status: "working",
    inDock: true,
  },
  {
    key: "constitution",
    to: "/os/constitution",
    label: "DAO Constitution",
    description: "Write and confirm your organization's rules.",
    icon: ScrollText,
    status: "working",
    inDock: false,
    parentKey: "governance",
  },
  {
    key: "governance-control-center",
    to: "/os/governance/control-center",
    label: "Governance Control Center",
    description: "The Nation's state, succession plan and recovery.",
    icon: ShieldCheck,
    status: "working",
    inDock: false,
    parentKey: "governance",
  },
  {
    key: "discussions",
    to: "/os/discussions",
    label: "Discussions",
    description: "Community conversation threads.",
    icon: MessagesSquare,
    status: "working",
    inDock: true,
  },
  {
    key: "members",
    onDesktop: true,
    to: "/os/members",
    label: "Members",
    description: "Who belongs to the Nation and their roles.",
    icon: Users,
    status: "working",
    inDock: true,
  },
  {
    key: "documents",
    onDesktop: true,
    to: "/os/documents",
    label: "Documents",
    description: "Shared records and community knowledge.",
    icon: FileText,
    status: "working",
    inDock: true,
  },
  {
    key: "calendar",
    onDesktop: true,
    to: "/os/calendar",
    label: "Calendar",
    description: "Meetings, gatherings and events.",
    icon: Calendar,
    status: "working",
    inDock: true,
  },
  {
    key: "treasury",
    onDesktop: true,
    to: "/os/treasury",
    label: "Treasury",
    description: "Community income, spending and balance.",
    icon: Wallet,
    status: "working",
    inDock: true,
  },
  {
    key: "copilot",
    to: "/os/copilot",
    label: "Kin Preview",
    description: "Ask questions about the workspace.",
    icon: Sparkles,
    status: "preview",
    inDock: false,
  },
  {
    key: "projects",
    to: "/os/projects",
    label: "Projects",
    description: "Research and community initiatives.",
    icon: BookOpen,
    status: "preview",
    inDock: false,
  },
  {
    key: "conservation",
    to: "/os/conservation",
    label: "Conservation",
    description: "Sovereign Environment: lands, waters and stewardship.",
    icon: Leaf,
    status: "preview",
    inDock: false,
  },
  /*
   * Future Sovereign workspaces (Preview). They have no route of their own;
   * opening one shows the existing Future Concepts preview experience.
   */
  {
    key: "sovereign-health",
    to: "/os/concepts",
    label: "Sovereign Health",
    description: "Community-led health and wellbeing services.",
    icon: HeartPulse,
    status: "preview",
    inDock: false,
    onDesktop: false,
  },
  {
    key: "sovereign-education",
    to: "/os/concepts",
    label: "Sovereign Education",
    description: "Learning, schools and knowledge on the community's terms.",
    icon: GraduationCap,
    status: "preview",
    inDock: false,
    onDesktop: false,
  },
  {
    key: "sovereign-enterprise",
    to: "/os/concepts",
    label: "Sovereign Enterprise",
    description: "Community businesses, cooperatives and local economies.",
    icon: Briefcase,
    status: "preview",
    inDock: false,
    onDesktop: false,
  },
  {
    key: "sovereign-housing",
    to: "/os/concepts",
    label: "Sovereign Housing",
    description: "Homes, housing plans and community building projects.",
    icon: Home,
    status: "preview",
    inDock: false,
    onDesktop: false,
  },
  {
    key: "settings",
    to: "/os/settings",
    label: "Nation Settings",
    description: "Governance model, roles and privacy.",
    icon: Settings,
    status: "working",
    inDock: false,
  },
  {
    key: "network",
    to: "/os/network",
    label: "SOVEREIGN Network",
    description: "Nations open to collaboration.",
    icon: Network,
    status: "preview",
    inDock: false,
  },
  {
    key: "launcher",
    onDesktop: true,
    to: "/os/launcher",
    label: "Deploy a Nation",
    description: "Launch a new Nation in five guided steps.",
    icon: Rocket,
    status: "working",
    inDock: false,
  },
  {
    key: "sample",
    to: "/os/sample",
    label: "Sample Nation",
    description: "Explore a fully populated example Nation.",
    icon: Compass,
    status: "working",
    inDock: false,
  },
  {
    key: "savings",
    to: "/os/savings",
    label: "Cost Savings",
    description: "Estimate what self-hosting could save.",
    icon: PiggyBank,
    status: "working",
    inDock: false,
  },
  {
    key: "discovery",
    onDesktop: true,
    to: "/os/discovery",
    label: "Discovery",
    description: "Find the people, teams and Nations relevant to your work.",
    icon: Compass,
    status: "working",
    inDock: true,
  },
  {
    key: "messages",
    onDesktop: true,
    to: "/os/messages",
    label: "Messages",
    description: "Direct and group conversations with your collaborators.",
    icon: MessagesSquare,
    status: "working",
    inDock: true,
  },
  {
    key: "shared-with-me",
    to: "/os/shared-with-me",
    label: "Shared with me",
    description: "Files, tasks and documents others have shared with you.",
    icon: Inbox,
    status: "working",
    inDock: false,
  },
  {
    key: "action-log",
    to: "/os/action-log",
    label: "Action Log",
    description: "A transparent record of shares, checks and role changes.",
    icon: History,
    status: "working",
    inDock: false,
  },
  {
    key: "capabilities",
    to: "/os/capabilities",
    label: "Capabilities",
    description: "What the workspace can do, and what each action needs.",
    icon: Wand2,
    status: "working",
    inDock: false,
  },
  {
    key: "sidekick",
    onDesktop: true,
    to: "/os",
    label: "Kin",
    description: "The Living Mode home — talk to your Nation.",
    icon: Sparkles,
    status: "working",
    inDock: true,
  },
  {
    key: "onboarding",
    to: "/os/onboarding",
    label: "Onboarding",
    description: "A guided, resumable start for your Nation.",
    icon: Compass,
    status: "working",
    inDock: false,
  },
  {
    key: "memory",
    to: "/os/memory",
    label: "Memory",
    description: "What Kin remembers, and your control over it.",
    icon: BookOpen,
    status: "working",
    inDock: false,
  },
  {
    key: "living-profile",
    to: "/os/profile",
    label: "Living Profile",
    description: "What Kin knows about you, and your control over it.",
    icon: UserRound,
    status: "working",
    inDock: false,
  },
  {
    key: "knowledge",
    to: "/os/knowledge",
    label: "Knowledge & Transcripts",
    description:
      "Retained conversations and knowledge you can inspect and control.",
    icon: BookOpen,
    status: "working",
    inDock: false,
  },
  {
    key: "languages",
    onDesktop: true,
    to: "/os/languages",
    label: "Living Languages",
    description:
      "Your community's words and recordings, kept under its own control.",
    icon: Languages,
    status: "working",
    inDock: false,
  },
  {
    key: "connections",
    to: "/os/connections",
    label: "Connections",
    description: "Securely connect, review and revoke outside services.",
    icon: Link2,
    status: "working",
    inDock: false,
  },
  {
    key: "execution-log",
    to: "/os/execution-log",
    label: "Execution Log",
    description: "Every action Kin ran on your behalf.",
    icon: History,
    status: "working",
    inDock: false,
  },
  {
    key: "intelligence-settings",
    to: "/os/intelligence",
    label: "Intelligence Settings",
    description: "Providers, models, credentials and emergency shutdown.",
    icon: Sparkles,
    status: "working",
    inDock: false,
    adminOnly: true,
  },
  {
    key: "intelligence-diagnostics",
    to: "/os/intelligence/diagnostics",
    label: "Intelligence Diagnostics",
    description: "Connection status, spending caps and the last failure.",
    icon: Activity,
    status: "working",
    inDock: false,
    adminOnly: true,
    parentKey: "intelligence-settings",
  },
  {
    key: "usage-metering",
    to: "/os/usage",
    label: "Usage & Metering",
    description: "Requests, tokens, cost and voice minutes across the Nation.",
    icon: PiggyBank,
    status: "working",
    inDock: false,
    adminOnly: true,
  },
  {
    key: "undrip",
    to: "/os/undrip",
    label: "UNDRIP Knowledge",
    description: "The indexed UNDRIP framework and its authorization stages.",
    icon: ScrollText,
    status: "working",
    inDock: false,
    adminOnly: true,
  },
  {
    key: "exhibition",
    to: "/os/exhibition",
    label: "Exhibition Mode",
    description: "Run a public session of the Living Intelligence.",
    icon: MonitorPlay,
    status: "working",
    inDock: false,
    adminOnly: true,
  },
];

/** The apps shown in the dock, in registry order. */
export const dockApps = osApps.filter((app) => app.inDock);

/**
 * The apps a given viewer may see: everything, minus administrator-only entries
 * when the viewer is not an administrator. The backend still enforces
 * authorization; this only keeps the entry out of the navigation.
 */
export function visibleApps(
  isAdmin: boolean,
  hasExhibitionAccess = false,
): OsApp[] {
  if (isAdmin) return osApps;
  return osApps.filter(
    (app) =>
      !app.adminOnly || (app.key === "exhibition" && hasExhibitionAccess),
  );
}

/**
 * Whether a viewer may see a registered app, using the same rules as the Work
 * drawer. The backend still enforces authorization on every call.
 */
export function canSeeApp(
  key: string,
  isAdmin: boolean,
  hasExhibitionAccess = false,
): boolean {
  return visibleApps(isAdmin, hasExhibitionAccess).some(
    (app) => app.key === key,
  );
}

/**
 * The top-level apps: every app that is not nested inside another app. The
 * desktop grid, dock, sidebar, drawer and search read this list so a nested
 * entry such as the DAO Constitution never appears as a separate app.
 */
export const topLevelApps = osApps.filter((app) => app.parentKey === undefined);

/** The top-level apps a viewer may see, hiding administrator-only entries. */
export function topLevelAppsFor(
  isAdmin: boolean,
  hasExhibitionAccess = false,
): OsApp[] {
  return visibleApps(isAdmin, hasExhibitionAccess).filter(
    (app) => app.parentKey === undefined,
  );
}

/**
 * The default desktop set a viewer sees, Kin first. The rest of the viewer's
 * top-level apps, including admin-only apps for administrators, are returned
 * by moreAppsFor so nothing becomes unreachable.
 */
export function desktopAppsFor(
  isAdmin: boolean,
  hasExhibitionAccess = false,
): OsApp[] {
  const apps = topLevelAppsFor(isAdmin, hasExhibitionAccess).filter(
    (app) => app.onDesktop === true,
  );
  const kin = apps.filter((app) => app.key === "sidekick");
  return [...kin, ...apps.filter((app) => app.key !== "sidekick")];
}

/** The viewer's secondary top-level apps, shown under More apps. */
export function moreAppsFor(
  isAdmin: boolean,
  hasExhibitionAccess = false,
): OsApp[] {
  return topLevelAppsFor(isAdmin, hasExhibitionAccess).filter(
    (app) => app.onDesktop !== true,
  );
}

/** The apps nested inside a given parent app, in registry order. */
export function childApps(parentKey: string): OsApp[] {
  return osApps.filter((app) => app.parentKey === parentKey);
}

/** Look up an app by key, or undefined when it is not registered. */
export function findApp(key: string): OsApp | undefined {
  return osApps.find((app) => app.key === key);
}

/** The registered app whose route is exactly this path, if any. */
export function findAppByRoute(path: string): OsApp | undefined {
  return osApps.find((app) => app.to === path);
}

/**
 * How Kin's open_app keys open: a window app opens in place on the Living
 * canvas (or as its Work window), an experience or page app by its route.
 */
export type OpenTargetKind = "window" | "experience" | "page";

/** One target Kin can open, resolved from an open_app key. */
export interface OpenTarget {
  /** The canonical open_app key (backend AppTarget casing for windows). */
  key: string;
  kind: OpenTargetKind;
  route: string;
  label: string;
  /** Registry key whose visibility (canSeeApp) decides access; null = any. */
  accessKey: string | null;
}

/** Window apps, keyed as the backend AppTarget names them. */
const WINDOW_TARGETS: Record<string, string | null> = {
  files: "files",
  calendar: "calendar",
  members: "members",
  governance: "governance",
  treasury: "treasury",
  launcher: "launcher",
  constitution: "constitution",
  projects: "projects",
  undrip: "undrip",
  foundingCouncil: null,
  census: "governance-control-center",
};

/** Open targets that are not separate entries in the app registry. */
const EXTRA_TARGETS: OpenTarget[] = [
  {
    key: "foundingCouncil",
    kind: "window",
    route: "/os/founding",
    label: "Founding Council",
    accessKey: null,
  },
  {
    key: "census",
    kind: "window",
    route: "/os/governance/control-center",
    label: "Participation Census",
    accessKey: "governance-control-center",
  },
  {
    key: "dao-preview",
    kind: "experience",
    route: "/dao-preview",
    label: "DAO Preview",
    accessKey: null,
  },
  {
    key: "concepts",
    kind: "experience",
    route: "/os/concepts",
    label: "Future Concepts",
    accessKey: null,
  },
  {
    key: "guided-discovery",
    kind: "experience",
    route: "/os",
    label: "Guided Discovery",
    accessKey: null,
  },
];

const EXPERIENCE_KEYS = new Set(["languages", "exhibition"]);

/** Normalize an open_app key or route ("/os/files", "Files") for lookup. */
function openKeyOf(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^\/(os\/)?/, "")
    .replace(/\/$/, "");
}

/**
 * Resolve an open_app key (as Kin or a page names it) to what opens, using
 * this registry as the single source. Undefined when nothing matches.
 */
export function resolveOpenTarget(raw: string): OpenTarget | undefined {
  const key = openKeyOf(raw);
  if (!key) return undefined;
  const extra = EXTRA_TARGETS.find(
    (target) => target.key.toLowerCase() === key,
  );
  if (extra) return extra;
  const app =
    osApps.find((entry) => entry.key === key) ??
    osApps.find((entry) => openKeyOf(entry.to) === key);
  if (!app) return undefined;
  const isWindow = app.key in WINDOW_TARGETS;
  return {
    key: app.key,
    kind: isWindow
      ? "window"
      : EXPERIENCE_KEYS.has(app.key)
        ? "experience"
        : "page",
    route: app.to,
    label: app.label,
    accessKey: isWindow ? (WINDOW_TARGETS[app.key] ?? null) : app.key,
  };
}

/** Whether a viewer may open a resolved target (same rules as canSeeApp). */
export function canOpenTarget(
  target: OpenTarget,
  isAdmin: boolean,
  hasExhibitionAccess = false,
): boolean {
  if (target.accessKey === null) return true;
  return canSeeApp(target.accessKey, isAdmin, hasExhibitionAccess);
}
