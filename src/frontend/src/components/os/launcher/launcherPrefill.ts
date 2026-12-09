import { createContext, useContext } from "react";

import {
  type GovernanceModelOption,
  type OrgFieldDefinition,
  OrgFieldKey,
} from "@/backend";
import {
  type FieldReviewStatus,
  type LauncherDraft,
  membershipModelOptions,
  selectableApps,
  toFieldReviewStatus,
  votingModelOptions,
} from "@/components/os/launcher/launcherTypes";
import { type ThemeKey, wallpapers } from "@/data/wallpapers";

/**
 * Launcher prefill and type-aware wording.
 *
 * The launcher at /os/launcher reads one optional search param per shared
 * organization field, keyed by the backend field schema's argName (type, name,
 * mission, region, governance, membership, voting, applications, theme), plus
 * an optional "<argName>Status" param (confirmed, recommended, default,
 * undecided). They only prefill fields for the person to review and edit —
 * nothing is created until the launcher is completed and approved.
 */

/** The organization types the launcher can be opened for. */
export const launcherOrgTypes = [
  "business",
  "nonprofit",
  "cooperative",
  "team",
  "community",
  "nation",
  "custom",
] as const;

export type LauncherOrgType = (typeof launcherOrgTypes)[number];

/** Every shared organization field, in launcher order. */
export const orgFieldKeys: OrgFieldKey[] = [
  OrgFieldKey.orgType,
  OrgFieldKey.name,
  OrgFieldKey.mission,
  OrgFieldKey.region,
  OrgFieldKey.governanceModelKey,
  OrgFieldKey.membership,
  OrgFieldKey.voting,
  OrgFieldKey.applications,
  OrgFieldKey.theme,
];

/** The backend schema's argName for each field, used until the schema loads. */
const defaultArgNames: Record<OrgFieldKey, string> = {
  [OrgFieldKey.orgType]: "type",
  [OrgFieldKey.name]: "name",
  [OrgFieldKey.mission]: "mission",
  [OrgFieldKey.region]: "region",
  [OrgFieldKey.governanceModelKey]: "governance",
  [OrgFieldKey.membership]: "membership",
  [OrgFieldKey.voting]: "voting",
  [OrgFieldKey.applications]: "applications",
  [OrgFieldKey.theme]: "theme",
};

/** Accepted alternative keys (payload or older links). */
const argAliases: Partial<Record<OrgFieldKey, string>> = {
  [OrgFieldKey.orgType]: "orgType",
  [OrgFieldKey.governanceModelKey]: "governanceModelKey",
};

/** Plain-language titles used until the backend schema loads. */
export const defaultFieldTitles: Record<OrgFieldKey, string> = {
  [OrgFieldKey.orgType]: "Type",
  [OrgFieldKey.name]: "Name",
  [OrgFieldKey.mission]: "Mission",
  [OrgFieldKey.region]: "Region",
  [OrgFieldKey.governanceModelKey]: "Governance",
  [OrgFieldKey.membership]: "Membership",
  [OrgFieldKey.voting]: "Voting",
  [OrgFieldKey.applications]: "Applications",
  [OrgFieldKey.theme]: "Theme",
};

/** Fields the launcher always fills with a starting choice. */
const launcherDefaultFields = new Set<OrgFieldKey>([
  OrgFieldKey.orgType,
  OrgFieldKey.governanceModelKey,
  OrgFieldKey.membership,
  OrgFieldKey.voting,
  OrgFieldKey.applications,
  OrgFieldKey.theme,
]);

const maxLengths: Record<OrgFieldKey, number> = {
  [OrgFieldKey.orgType]: 40,
  [OrgFieldKey.name]: 80,
  [OrgFieldKey.mission]: 240,
  [OrgFieldKey.region]: 80,
  [OrgFieldKey.governanceModelKey]: 80,
  [OrgFieldKey.membership]: 80,
  [OrgFieldKey.voting]: 80,
  [OrgFieldKey.applications]: 240,
  [OrgFieldKey.theme]: 80,
};

/** The argName for each field, from the backend schema when it is known. */
export function fieldArgNames(
  schema?: OrgFieldDefinition[] | null,
): Record<OrgFieldKey, string> {
  const names = { ...defaultArgNames };
  for (const definition of schema ?? []) {
    if (definition.argName.trim().length > 0) {
      names[definition.key] = definition.argName.trim();
    }
  }
  return names;
}

/** The status a field gets when none is stated, matching the backend rules. */
function resolveStatus(
  key: OrgFieldKey,
  hasValue: boolean,
  stated: FieldReviewStatus | null,
): FieldReviewStatus {
  if (!hasValue) {
    if (stated === "default") return "default";
    return launcherDefaultFields.has(key) ? "default" : "undecided";
  }
  if (stated === null || stated === "undecided") return "recommended";
  return stated;
}

/** The details a launcher can be opened with. Every field is optional. */
export interface LauncherPrefill {
  orgType: LauncherOrgType | null;
  name: string;
  mission: string;
  region: string;
  governance: string;
  membership: string;
  voting: string;
  applications: string;
  theme: string;
  /** How each field's value was decided before the launcher opened. */
  status: Record<OrgFieldKey, FieldReviewStatus>;
}

function emptyStatus(): Record<OrgFieldKey, FieldReviewStatus> {
  const status = {} as Record<OrgFieldKey, FieldReviewStatus>;
  for (const key of orgFieldKeys) status[key] = resolveStatus(key, false, null);
  return status;
}

export const emptyLauncherPrefill: LauncherPrefill = {
  orgType: null,
  name: "",
  mission: "",
  region: "",
  governance: "",
  membership: "",
  voting: "",
  applications: "",
  theme: "",
  status: emptyStatus(),
};

function toOrgType(value: string): LauncherOrgType | null {
  const lowered = value.trim().toLowerCase();
  if (lowered.length === 0) return null;
  return (
    launcherOrgTypes.find((type) => type === lowered) ??
    (lowered === "co-op" || lowered === "coop" ? "cooperative" : "custom")
  );
}

/**
 * Parse the launcher search string (e.g. "?type=cooperative&name=…"), keyed by
 * the schema argNames.
 */
export function parseLauncherSearch(
  searchStr: string,
  schema?: OrgFieldDefinition[] | null,
): LauncherPrefill {
  const params = new URLSearchParams(searchStr);
  const names = fieldArgNames(schema);
  const values = {} as Record<OrgFieldKey, string>;
  const status = {} as Record<OrgFieldKey, FieldReviewStatus>;
  for (const key of orgFieldKeys) {
    const alias = argAliases[key];
    const value = (
      params.get(names[key]) ??
      (alias ? params.get(alias) : null) ??
      ""
    )
      .trim()
      .slice(0, maxLengths[key]);
    const statedText =
      params.get(`${names[key]}Status`) ??
      (alias ? params.get(`${alias}Status`) : null) ??
      "";
    values[key] = value;
    status[key] = resolveStatus(
      key,
      value.length > 0,
      toFieldReviewStatus(statedText),
    );
  }
  return {
    orgType: toOrgType(values[OrgFieldKey.orgType]),
    name: values[OrgFieldKey.name],
    mission: values[OrgFieldKey.mission],
    region: values[OrgFieldKey.region],
    governance: values[OrgFieldKey.governanceModelKey],
    membership: values[OrgFieldKey.membership],
    voting: values[OrgFieldKey.voting],
    applications: values[OrgFieldKey.applications],
    theme: values[OrgFieldKey.theme],
    status,
  };
}

/** Whether any detail was provided beyond the type. */
export function hasPrefillDetails(prefill: LauncherPrefill): boolean {
  return [
    prefill.name,
    prefill.mission,
    prefill.region,
    prefill.governance,
    prefill.membership,
    prefill.voting,
    prefill.applications,
    prefill.theme,
  ].some((value) => value.length > 0);
}

/**
 * Build the launcher href from a fluid component payload. Payload keys may be
 * the schema argNames (or the orgType / governanceModelKey aliases), each with
 * an optional "<key>Status" entry.
 */
export function launcherHrefFromPayload(
  payload: Array<[string, string]>,
  schema?: OrgFieldDefinition[] | null,
): string {
  const params = new URLSearchParams();
  const names = fieldArgNames(schema);
  const read = (key: string) =>
    payload.find(([entry]) => entry === key)?.[1]?.trim() ?? "";
  for (const field of orgFieldKeys) {
    const alias = argAliases[field];
    const value = read(names[field]) || (alias ? read(alias) : "");
    const stated =
      read(`${names[field]}Status`) || (alias ? read(`${alias}Status`) : "");
    if (value.length > 0) params.set(names[field], value);
    if (toFieldReviewStatus(stated))
      params.set(`${names[field]}Status`, stated);
  }
  const query = params.toString();
  return query.length > 0 ? `/os/launcher?${query}` : "/os/launcher";
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

/** Type-aware launcher copy. Nation wording appears only for the nation type. */
export interface LauncherWording {
  isNation: boolean;
  /** Lower-case noun, e.g. "cooperative"; "Nation" for the nation type. */
  noun: string;
  /** Capitalized noun, e.g. "Cooperative". */
  nounTitle: string;
  namePlaceholder: string;
}

const nouns: Record<LauncherOrgType, string> = {
  business: "business",
  nonprofit: "nonprofit",
  cooperative: "cooperative",
  team: "team",
  community: "community",
  nation: "Nation",
  custom: "organization",
};

const placeholders: Record<LauncherOrgType, string> = {
  business: "e.g. Harbour Street Bakery",
  nonprofit: "e.g. Riverbend Food Bank",
  cooperative: "e.g. Northshore Growers Co-op",
  team: "e.g. Trail Restoration Crew",
  community: "e.g. Maple Street Neighbours",
  nation: "e.g. Cedar River Nation",
  custom: "e.g. Riverside Collective",
};

export function launcherWording(
  orgType: LauncherOrgType | null,
): LauncherWording {
  const noun = orgType ? nouns[orgType] : "organization";
  return {
    isNation: orgType === "nation",
    noun,
    nounTitle: noun.charAt(0).toUpperCase() + noun.slice(1),
    namePlaceholder: orgType ? placeholders[orgType] : placeholders.custom,
  };
}

/* ------------------------------------------------------------------ */
/* Prefill → draft                                                     */
/* ------------------------------------------------------------------ */

const templateForType: Partial<Record<LauncherOrgType, string>> = {
  business: "business",
  nonprofit: "nonprofit",
  cooperative: "cooperative",
  community: "community",
  team: "community",
  custom: "customDao",
};

/** The shared field each draft key belongs to, for review labels. */
export const draftFieldKeys: Partial<Record<keyof LauncherDraft, OrgFieldKey>> =
  {
    templateKey: OrgFieldKey.orgType,
    name: OrgFieldKey.name,
    shortDescription: OrgFieldKey.mission,
    region: OrgFieldKey.region,
    governanceModelKey: OrgFieldKey.governanceModelKey,
    membershipModel: OrgFieldKey.membership,
    votingModel: OrgFieldKey.voting,
    quorumPercent: OrgFieldKey.voting,
    approvalThresholdPercent: OrgFieldKey.voting,
    selectedAppKeys: OrgFieldKey.applications,
    themeKey: OrgFieldKey.theme,
    wallpaperKey: OrgFieldKey.theme,
    blurEnabled: OrgFieldKey.theme,
  };

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function matchOption(
  value: string,
  options: Array<{ key: string; label: string }>,
  aliases: Array<[string, string]>,
): string | null {
  const wanted = normalize(value);
  if (wanted.length === 0) return null;
  const direct = options.find(
    (option) =>
      normalize(option.key) === wanted || normalize(option.label) === wanted,
  );
  if (direct) return direct.key;
  return aliases.find(([fragment]) => wanted.includes(fragment))?.[1] ?? null;
}

/** The membership model key a provided membership detail matches. */
export function matchMembership(value: string): string | null {
  return matchOption(value, membershipModelOptions, [
    ["invit", "inviteOnly"],
    ["request", "requestApproval"],
    ["approv", "requestApproval"],
    ["apply", "requestApproval"],
    ["open", "openToCommunity"],
    ["anyone", "openToCommunity"],
  ]);
}

/** The voting model key a provided voting detail matches. */
export function matchVoting(value: string): string | null {
  return matchOption(value, votingModelOptions, [
    ["super", "supermajority"],
    ["twothird", "supermajority"],
    ["consensus", "consensus"],
    ["unanim", "consensus"],
    ["majority", "simpleMajority"],
  ]);
}

/** The governance model key a provided governance detail matches. */
export function matchGovernance(
  value: string,
  options: GovernanceModelOption[],
): string | null {
  const wanted = normalize(value);
  if (wanted.length === 0) return null;
  const exact = options.find(
    (option) =>
      normalize(option.modelKey) === wanted ||
      normalize(option.labelText) === wanted,
  );
  if (exact) return exact.modelKey;
  const partial = options.find(
    (option) =>
      normalize(option.labelText).includes(wanted) ||
      wanted.includes(normalize(option.labelText)),
  );
  return partial?.modelKey ?? null;
}

/** The app keys a provided applications detail names, in registry order. */
export function matchApplications(value: string): string[] {
  const wanted = value
    .split(/[,;/]|\band\b/i)
    .map(normalize)
    .filter((entry) => entry.length > 0);
  if (wanted.length === 0) return [];
  return selectableApps
    .filter((app) =>
      wanted.some(
        (entry) =>
          entry === normalize(app.appKey) ||
          entry === normalize(app.displayName),
      ),
    )
    .map((app) => app.appKey);
}

/** The theme and wallpaper a provided theme detail names. */
export function matchTheme(value: string): {
  themeKey?: ThemeKey;
  wallpaperKey?: string;
} {
  const wanted = normalize(value);
  if (wanted.length === 0) return {};
  const result: { themeKey?: ThemeKey; wallpaperKey?: string } = {};
  if (wanted.includes("dark")) result.themeKey = "dark";
  else if (wanted.includes("light")) result.themeKey = "light";
  else if (wanted.includes("system") || wanted.includes("auto"))
    result.themeKey = "system";
  const wallpaper = wallpapers.find(
    (entry) =>
      wanted.includes(normalize(entry.key)) ||
      wanted.includes(normalize(entry.label)),
  );
  if (wallpaper) result.wallpaperKey = wallpaper.key;
  return result;
}

/** The draft fields the prefill sets, apart from the governance model. */
export function prefillDraftPatch(
  prefill: LauncherPrefill,
): Partial<LauncherDraft> {
  const patch: Partial<LauncherDraft> = {};
  if (prefill.name.length > 0) patch.name = prefill.name;
  if (prefill.mission.length > 0) patch.shortDescription = prefill.mission;
  if (prefill.region.length > 0) patch.region = prefill.region;
  const membership = matchMembership(prefill.membership);
  if (membership) patch.membershipModel = membership;
  const voting = matchVoting(prefill.voting);
  if (voting) patch.votingModel = voting;
  const apps = matchApplications(prefill.applications);
  if (apps.length > 0) patch.selectedAppKeys = apps;
  const theme = matchTheme(prefill.theme);
  if (theme.themeKey) patch.themeKey = theme.themeKey;
  if (theme.wallpaperKey) patch.wallpaperKey = theme.wallpaperKey;
  const template = prefill.orgType ? templateForType[prefill.orgType] : null;
  if (template) {
    patch.templateKey = template;
    patch.constitutionTemplateKey = template;
  }
  return patch;
}

/** The Constitution Builder answers the provided details imply. */
export function prefillConstitutionAnswers(
  prefill: LauncherPrefill,
): Array<[string, string]> {
  const answers: Array<[string, string]> = [];
  const membership = matchMembership(prefill.membership);
  if (membership === "inviteOnly") answers.push(["whoJoins", "inviteOnly"]);
  if (membership === "requestApproval")
    answers.push(["whoJoins", "requestApproval"]);
  if (membership === "openToCommunity") answers.push(["whoJoins", "open"]);
  const voting = matchVoting(prefill.voting);
  if (voting === "simpleMajority") answers.push(["decisionStyle", "majority"]);
  if (voting === "supermajority")
    answers.push(["decisionStyle", "supermajority"]);
  if (voting === "consensus") answers.push(["decisionStyle", "consensus"]);
  return answers;
}

/**
 * The review status each field starts with: the stated prefill status when the
 * value was actually applied to the draft, otherwise the launcher default.
 */
export function initialFieldStatus(
  prefill: LauncherPrefill,
): Record<OrgFieldKey, FieldReviewStatus> {
  const patch = prefillDraftPatch(prefill);
  const applied = new Set<OrgFieldKey>();
  for (const draftKey of Object.keys(patch) as Array<keyof LauncherDraft>) {
    const field = draftFieldKeys[draftKey];
    if (field) applied.add(field);
  }
  // The governance model is matched later, once the models are known.
  if (prefill.governance.length > 0)
    applied.add(OrgFieldKey.governanceModelKey);
  // The type always shapes the launcher's wording, even without a template.
  if (prefill.orgType !== null) applied.add(OrgFieldKey.orgType);
  const status = { ...prefill.status };
  for (const key of orgFieldKeys) {
    if (status[key] === "undecided" || status[key] === "default") continue;
    if (!applied.has(key)) status[key] = resolveStatus(key, false, null);
  }
  // The launcher always pre-selects a template, so the type is never open.
  if (status[OrgFieldKey.orgType] === "undecided") {
    status[OrgFieldKey.orgType] = "default";
  }
  return status;
}

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

/**
 * Which parts of the prefill have been applied to the current launcher draft,
 * so each is applied once and the person's own edits are never overwritten.
 */
export interface LauncherPrefillApplied {
  fields: boolean;
  governance: boolean;
  answers: boolean;
}

export interface LauncherPrefillState {
  prefill: LauncherPrefill;
  wording: LauncherWording;
  applied: LauncherPrefillApplied;
}

export const LauncherPrefillContext = createContext<LauncherPrefillState>({
  prefill: emptyLauncherPrefill,
  wording: launcherWording(null),
  applied: { fields: true, governance: true, answers: true },
});

export function useLauncherPrefill(): LauncherPrefillState {
  return useContext(LauncherPrefillContext);
}
