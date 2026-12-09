import { useActor, useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  UserCheck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type FoundingSeatSummary,
  FoundingSetupStatus,
  type GovernanceError,
  type GovernanceRuleSet,
  type LaunchProgress,
  type LaunchProgressResult,
  type LaunchStatus,
  LaunchStep,
  type NationId,
  type NationLauncherConfig,
  NationLifecycleState,
  OrgFieldKey,
  SovereignError,
  WorkspaceAppStatus,
  createActor,
} from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import GovernanceProgress from "@/components/os/governance/GovernanceProgress";
import type { GovernanceViewKey } from "@/components/os/governance/governanceSections";
import { markIntroSeen } from "@/components/os/introState";
import FoundingCouncilPanel from "@/components/os/launcher/FoundingCouncilPanel";
import LaunchReveal from "@/components/os/launcher/LaunchReveal";
import LauncherSignedOutNotice from "@/components/os/launcher/LauncherSignedOutNotice";
import LauncherStepApps from "@/components/os/launcher/LauncherStepApps";
import LauncherStepConstitution from "@/components/os/launcher/LauncherStepConstitution";
import LauncherStepGovernance from "@/components/os/launcher/LauncherStepGovernance";
import LauncherStepIdentity from "@/components/os/launcher/LauncherStepIdentity";
import LauncherStepMembership from "@/components/os/launcher/LauncherStepMembership";
import LauncherStepRail from "@/components/os/launcher/LauncherStepRail";
import LauncherStepReview from "@/components/os/launcher/LauncherStepReview";
import {
  type LauncherPrefill,
  type LauncherWording,
  defaultFieldTitles,
  draftFieldKeys,
  initialFieldStatus,
  matchGovernance,
  orgFieldKeys,
  prefillConstitutionAnswers,
  prefillDraftPatch,
  useLauncherPrefill,
} from "@/components/os/launcher/launcherPrefill";
import {
  type FieldReviewStatus,
  type LauncherDraft,
  constitutionAnswerLabel,
  constitutionQuestions,
  constitutionTemplateLabel,
  fieldReviewStatusHint,
  fieldReviewStatusLabel,
  initialLauncherDraft,
  launcherSteps,
  membershipModelLabel,
  selectableApps,
  templateLabel,
  toMembershipVotingConfig,
  toNationTheme,
  votingModelLabel,
} from "@/components/os/launcher/launcherTypes";
import { findWallpaper, themeOptions } from "@/data/wallpapers";
import { useOrganizationFieldSchema } from "@/hooks/useEngine";
import {
  useBeginFoundingSetup,
  useConfirmFoundingSeat,
  useCreateNationFromLauncher,
  useDefaultRuleSet,
  useGovernanceModelOptions,
  useLaunchStatus,
  useMyNations,
  useRegisterCaller,
  useResumeLaunch,
  useSaveConstitution,
  useValidateGovernanceRuleSet,
} from "@/hooks/useSovereign";

/** A plain-language message for a launch error returned by the canister. */
function launchErrorMessage(
  error: SovereignError,
  wording: LauncherWording,
): string {
  const { noun } = wording;
  const article = /^[aeiou]/i.test(noun) ? "an" : "a";
  switch (error) {
    case SovereignError.missingName:
      return `Please give your ${noun} a name before launching.`;
    case SovereignError.nameTooLong:
      return `That name is too long. Please choose a shorter name for your ${noun}.`;
    case SovereignError.titleTooLong:
      return "That title is too long. Please shorten it and try again.";
    case SovereignError.missingGovernanceModel:
      return "Please choose a governance structure before launching.";
    case SovereignError.missingApps:
      return "Please select at least one application before launching.";
    case SovereignError.invalidTheme:
      return "The selected theme is not valid. Please choose another.";
    case SovereignError.notAuthorized:
      return `You are not authorized to launch ${article} ${noun}. Please sign in again.`;
    default:
      return `Your ${noun} could not be launched. Please try again.`;
  }
}

/**
 * A plain-language message for a rule set the canister rejected. The message
 * never uses governance jargon; it says what needs to change in ordinary words.
 */
function ruleSetErrorMessage(error: GovernanceError): string {
  switch (error.__kind__) {
    case "invalidThreshold":
      return "One of your choices needs a different amount. Please pick another answer.";
    case "invalidRuleSet":
      return "Some of your rules need a small change before they can be saved. Please review your answers.";
    case "missingTitle":
      return "Your rules need a name before they can be saved.";
    case "titleTooLong":
      return `That title is too long (${Number(error.titleTooLong).toLocaleString()} characters maximum).`;
    case "nameTooLong":
      return `That name is too long (${Number(error.nameTooLong).toLocaleString()} characters maximum).`;
    case "textTooLong":
      return `That text is too long (${Number(error.textTooLong).toLocaleString()} characters maximum).`;
    case "notAuthorized":
      return "You are not authorized to save these rules. Please sign in again.";
    case "notNationMember":
      return "Only a member of this Nation can save its rules.";
    default:
      return "Your rules could not be saved. Please review your answers and try again.";
  }
}

/** The default plain-language answer for each constitution question. */
function defaultConstitutionAnswers(): Record<string, string> {
  const answers: Record<string, string> = {};
  for (const question of constitutionQuestions) {
    answers[question.key] = question.options[0].key;
  }
  return answers;
}

/** A launch step that stopped, with what was saved before it. */
interface LaunchFailure {
  nation: NationId;
  nationName: string;
  /** The step that stopped, in plain words. */
  step: string;
  /** What was already saved before the step that stopped. */
  saved: string[];
  /** A plain-language reason the step stopped. */
  reason: string;
  /** Whether the creator can resume this same Nation. */
  canResume: boolean;
}

/** The plain-language name of the step a launch stopped at. */
function stoppedStepLabel(status: LaunchStatus): string {
  if (!status.constitutionSaved) return "Saving your rules";
  const callerSeat = status.callerSeats[0];
  if (!callerSeat) return "Recording your founding seat";
  return "Confirming your founding seat";
}

/** What a launch had already saved, in plain words. */
function savedStepsLabel(status: LaunchStatus): string[] {
  const saved: string[] = ["Your Nation was created"];
  if (status.setupStatus === FoundingSetupStatus.foundingSetup) {
    saved.push("Founding setup started");
  }
  if (status.callerSeats.length > 0) {
    saved.push("Your founding seat was recorded");
  }
  if (status.constitutionSaved) {
    saved.push("Your rules were saved");
  }
  return saved;
}

/**
 * A plain-language reason a launch stopped, from the canister's launch status.
 * Expired and cancelled setups are reported with what the creator can do next
 * instead of a generic retry message.
 */
function stoppedReason(status: LaunchStatus): string {
  if (status.setupStatus === FoundingSetupStatus.expired) {
    return "Your founding setup window has expired. You can start a new launch to set up this Nation again.";
  }
  if (status.setupStatus === FoundingSetupStatus.cancelled) {
    return "This Nation's founding setup was cancelled. You can start a new launch to set it up again.";
  }
  if (status.blockedReason.trim().length > 0) return status.blockedReason;
  return "One step did not finish. You can resume from where it stopped.";
}

/** A plain-language reason a resume could not continue. */
function resumeErrorMessage(error: GovernanceError): string {
  switch (error.__kind__) {
    case "setupExpiredRecoverable":
      return "Your founding setup window has expired. Start a new launch to set up this Nation again.";
    case "setupCancelledRecoverable":
      return "This Nation's founding setup was cancelled. Start a new launch to set it up again.";
    case "notInFoundingSetup":
      return "This Nation is no longer in founding setup, so there is nothing left to resume.";
    case "notAuthorized":
      return "You are not authorized to resume this launch. Please sign in again.";
    default:
      return "This launch could not be resumed. Please try again.";
  }
}

/** The caller's own founding seat, if the canister reports one. */
function callerSeat(status: LaunchStatus): FoundingSeatSummary | null {
  return status.callerSeats[0] ?? null;
}

/**
 * Whether a launch has already created the Nation and recorded the creator's
 * founding seat, so the person belongs on the founding council rather than a
 * fresh wizard. A Nation that is Pending Activation, has a saved constitution
 * or has a confirmed seat is past the point of creation.
 */
function launchReachedCouncil(progress: LaunchProgress): boolean {
  return (
    progress.currentStep === LaunchStep.pendingActivation ||
    progress.currentStep === LaunchStep.constitutionSaved ||
    progress.currentStep === LaunchStep.seatConfirmed ||
    progress.currentStep === LaunchStep.active ||
    progress.pendingActivation
  );
}

/**
 * Whether a launch created the Nation but stopped before the creator's seat
 * was confirmed, so it can be finished from the launcher.
 */
function launchNeedsResume(progress: LaunchProgress): boolean {
  return (
    progress.currentStep === LaunchStep.nationCreated ||
    progress.currentStep === LaunchStep.foundingSeatRecorded
  );
}

/** One labelled choice in the review step's status list. */
interface ReviewItem {
  id: string;
  title: string;
  value: string;
  status: FieldReviewStatus;
}

const statusBadgeClass: Record<FieldReviewStatus, string> = {
  confirmed: "border-success/40 bg-success/10 text-success",
  recommended: "border-primary/40 bg-primary/10 text-primary",
  default: "border-border bg-muted text-muted-foreground",
  undecided: "border-warning/40 bg-warning/10 text-warning",
};

/** A titled list of choices, each with its Confirmed/Recommended/… label. */
function ReviewStatusList({
  title,
  items,
  marker,
}: {
  title: string;
  items: ReviewItem[];
  marker: string;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      <ul
        data-ocid={`os.launcher.review_status.${marker}_list`}
        className="divide-y divide-border/60 rounded-lg border border-border bg-card"
      >
        {items.map((item, index) => (
          <li
            key={item.id}
            data-ocid={`os.launcher.review_status.${marker}.${index + 1}`}
            className="flex min-h-[44px] min-w-0 items-center gap-3 px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-muted-foreground">
                {item.title}
              </p>
              <p className="truncate text-sm font-medium text-foreground">
                {item.value}
              </p>
            </div>
            <span
              title={fieldReviewStatusHint(item.status)}
              data-ocid={`os.launcher.review_status.${marker}_badge.${index + 1}`}
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass[item.status]}`}
            >
              {fieldReviewStatusLabel(item.status)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The starting review status of each constitution item. */
function initialRuleStatus(
  prefill: LauncherPrefill,
  fieldStatus: Record<OrgFieldKey, FieldReviewStatus>,
): Record<string, FieldReviewStatus> {
  const status: Record<string, FieldReviewStatus> = {
    template: prefillDraftPatch(prefill).constitutionTemplateKey
      ? fieldStatus[OrgFieldKey.orgType]
      : "default",
  };
  for (const question of constitutionQuestions)
    status[question.key] = "default";
  return status;
}

/** The constitution answers come from the membership and voting fields. */
const answerSourceField: Record<string, OrgFieldKey | undefined> = {
  whoJoins: OrgFieldKey.membership,
  decisionStyle: OrgFieldKey.voting,
};

/** Whether two draft values are the same choice. */
function sameDraftValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * The Nation OS launcher. A signed-in user names their Nation, picks an example
 * template and governance structure, configures membership and voting, selects
 * apps and a theme, builds the organization's constitution from a few simple
 * questions, then reviews, confirms the governance rules and launches.
 *
 * Launching creates the Nation, begins its founding setup, confirms the
 * creator's own Founding Authority #1 seat in place (never appointing them into
 * a seat they already hold) and saves the confirmed constitution. The Nation
 * then lands in Pending Activation with 1/3 founding progress — it is never
 * reported as active, because activation needs three distinct authorities. If
 * the creator already has a Nation, that same Nation is resumed instead of
 * creating a duplicate, and a failed step keeps the Nation with a Resume action.
 */
export default function LaunchNationPage() {
  const navigate = useNavigate();
  const { wording, prefill } = useLauncherPrefill();
  const fieldSchema = useOrganizationFieldSchema();
  const queryClient = useQueryClient();
  const { identity, isAuthenticated, isInitializing } = useInternetIdentity();
  const { actor, isFetching } = useActor(createActor);
  const signedIn = isAuthenticated;
  const callerPrincipal = identity?.getPrincipal() ?? null;

  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<LauncherDraft>(initialLauncherDraft);
  const [answers, setAnswers] = useState<Record<string, string>>(
    defaultConstitutionAnswers,
  );
  // How each shared field and constitution item was decided. Values Kin
  // collected keep their stated status; any manual edit marks it Confirmed.
  const [fieldStatus, setFieldStatus] = useState<
    Record<OrgFieldKey, FieldReviewStatus>
  >(() => initialFieldStatus(prefill));
  const [ruleStatus, setRuleStatus] = useState<
    Record<string, FieldReviewStatus>
  >(() => initialRuleStatus(prefill, initialFieldStatus(prefill)));
  // Prefill values still waiting to be applied by the step components, so
  // applying them is not mistaken for a manual edit.
  const pendingDraftPrefill = useRef<Partial<LauncherDraft> | null>(null);
  if (pendingDraftPrefill.current === null) {
    pendingDraftPrefill.current = prefillDraftPatch(prefill);
  }
  const pendingGovernancePrefill = useRef(prefill.governance.length > 0);
  const pendingAnswerPrefill = useRef<Map<string, string> | null>(null);
  if (pendingAnswerPrefill.current === null) {
    pendingAnswerPrefill.current = new Map(prefillConstitutionAnswers(prefill));
  }
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [constitutionError, setConstitutionError] = useState<string | null>(
    null,
  );
  const [constitutionSaved, setConstitutionSaved] = useState(false);
  const [launchedNation, setLaunchedNation] = useState<NationId | null>(null);
  const [launchedName, setLaunchedName] = useState("");
  const [launchedTemplate, setLaunchedTemplate] = useState(
    initialLauncherDraft.constitutionTemplateKey,
  );
  const [resumed, setResumed] = useState(false);
  const [failure, setFailure] = useState<LaunchFailure | null>(null);
  const [registrationError, setRegistrationError] = useState<string | null>(
    null,
  );
  // The principal already registered in this mount, so the effect registers
  // once per signed-in person even as the actor's fetching state toggles.
  const registeredPrincipalRef = useRef<string | null>(null);

  const governance = useGovernanceModelOptions();
  const defaultRuleSet = useDefaultRuleSet(draft.templateKey);
  const myNations = useMyNations();
  const createNation = useCreateNationFromLauncher();
  const saveConstitution = useSaveConstitution();
  const validateRuleSet = useValidateGovernanceRuleSet();
  const beginFounding = useBeginFoundingSetup();
  const confirmSeat = useConfirmFoundingSeat();
  const resumeLaunch = useResumeLaunch();
  const registerCaller = useRegisterCaller();
  const failureStatus = useLaunchStatus(failure?.nation ?? null);

  /**
   * The caller's own Nations, resolved from the full list `listMyNations`
   * returns. That list also includes Nations the caller merely belongs to and
   * the built-in sample Nation, so both are excluded here: the launcher only
   * ever resumes a Nation the signed-in person owns, never another Nation's
   * state and never the sample Nation's state.
   */
  const ownedCandidates = useMemo(
    () => (myNations.data ?? []).filter((nation) => !nation.isSample),
    [myNations.data],
  );

  /**
   * Probe every owned Nation for an existing launch. The canister still
   * owner-gates each read (`getLaunchProgress` returns `#notAuthorized` for a
   * Nation the caller does not own), so a non-owned Nation is ignored even if
   * it slipped through. Probing the full list — not a fixed first three — means
   * a person with several Nations still lands on the right one.
   */
  const progressQueries = useQueries({
    queries: ownedCandidates.map((candidate) => ({
      queryKey: ["launchProgress", candidate.id.toString()],
      queryFn: async (): Promise<LaunchProgressResult | null> => {
        if (!actor) return null;
        return actor.getLaunchProgress(candidate.id);
      },
      enabled: !!actor && !isFetching,
      staleTime: 0,
    })),
  });

  const governanceOptions = governance.data ?? [];
  const defaultGovernanceModelKey = governanceOptions[0]?.modelKey ?? "";

  /**
   * The launcher is a focused, multi-step flow. Mark the first-visit
   * introduction as seen so the shared shell never opens it over the wizard —
   * signing in from the launcher must keep the person on the launcher, not send
   * them to the desktop or sample Nation through an intro action.
   */
  useEffect(() => {
    markIntroSeen();
  }, []);

  /**
   * Pre-select a sensible default governance structure once the canister
   * reports the available models, so a first-time user can continue without
   * configuring anything. The user can still change it on step two.
   */
  useEffect(() => {
    if (defaultGovernanceModelKey.length === 0) return;
    setDraft((current) =>
      current.governanceModelKey.length > 0
        ? current
        : { ...current, governanceModelKey: defaultGovernanceModelKey },
    );
  }, [defaultGovernanceModelKey]);

  /**
   * Register the signed-in person so the launcher accepts them. This runs once
   * per signed-in principal, right after sign-in, and is idempotent on the
   * canister, so a restored session or a second visit never registers twice.
   * A failure is reported with a retry action instead of leaving the person
   * stuck at an unauthorized launch.
   */
  const register = registerCaller.mutate;
  const principalText = callerPrincipal?.toString() ?? "";
  useEffect(() => {
    // Wait for the authenticated actor before registering. On a reload the
    // restored identity resolves before the actor is created, so registering
    // immediately threw "Backend is not ready" and surfaced a false
    // account-setup network error. The actor is ready once it exists and is not
    // still being fetched.
    if (!signedIn || principalText.length === 0) return;
    if (!actor || isFetching) return;
    if (registeredPrincipalRef.current === principalText) return;
    registeredPrincipalRef.current = principalText;
    setRegistrationError(null);
    register(undefined, {
      onSuccess: (result) => {
        if (result.__kind__ !== "ok") {
          setRegistrationError(
            "We could not register this account for launching. Please try again.",
          );
        }
      },
      onError: () => {
        setRegistrationError(
          "We could not reach the network to register this account. Please check your connection and try again.",
        );
      },
    });
  }, [signedIn, principalText, actor, isFetching, register]);

  /**
   * On arrival, discard any cached launch state and re-read the signed-in
   * person's own Nations and their launch progress from the canister. The
   * shared query cache is keyed only by Nation id and has no stale time, so a
   * value cached earlier in this tab — for this account or a previous one —
   * could otherwise re-open a stale founding council after a reload. Refetching
   * here guarantees the council reflects the current caller's own Nation and
   * seat, never a cached or another Nation's state.
   *
   * This waits for the caller's principal so the refetch runs against the
   * authenticated actor, not the anonymous actor created before a restored
   * identity resolves. `useActor` also refetches every query when the actor
   * changes, so the final read is always the signed-in caller's.
   */
  useEffect(() => {
    if (!signedIn || principalText.length === 0) return;
    void queryClient.invalidateQueries({ queryKey: ["myNations"] });
    void queryClient.invalidateQueries({ queryKey: ["launchProgress"] });
    void queryClient.invalidateQueries({ queryKey: ["launchStatus"] });
    void queryClient.invalidateQueries({ queryKey: ["foundingStatus"] });
    void queryClient.invalidateQueries({
      queryKey: ["foundingInvitationLinks"],
    });
    void queryClient.invalidateQueries({ queryKey: ["activeConstitution"] });
  }, [signedIn, principalText, queryClient]);

  /**
   * Whether the signed-in person's own Nations and every owned Nation's launch
   * progress have been read fresh after this mount.
   *
   * `isLoading` is not enough: a query that is disabled while the actor is
   * still being created (or recreated for a restored identity) reports
   * `isLoading === false` with no data, and the anonymous actor's empty
   * `listMyNations` result is also "loaded". Deciding from either would leave
   * the launcher on the empty wizard after a reload.
   *
   * A query that was already cached before this page mounted (Work Mode reads
   * the same `myNations` key) can miss `isFetchedAfterMount` even after the
   * mount refetch, which stranded the launcher on the empty wizard after a
   * reload. So the Nation list counts as settled once it has finished fetching
   * after mount OR already carries a result and is not fetching now. The mount
   * effect invalidates the key and `useActor` refetches on actor change, so the
   * result is the signed-in caller's own Nations, never another account's.
   */
  const myNationsSettled =
    principalText.length > 0 &&
    !!actor &&
    !isFetching &&
    !myNations.isFetching &&
    myNations.isFetched &&
    (myNations.isFetchedAfterMount || myNations.data !== undefined);

  /**
   * Whether every owned Nation's launch progress has been read fresh after this
   * mount.
   *
   * A probe counts as settled only once it has actually completed a fetch
   * (`isFetched`) and is not fetching now. Requiring `isFetched` is what stops
   * a probe that was disabled while the actor was still being created from
   * counting as settled with no data: a disabled query reports
   * `isFetching === false` but `isFetched === false`, so it is never mistaken
   * for a finished read. The probe count must also match the owned Nation count,
   * so an empty probe list (before the Nation list arrives) can never be
   * vacuously "settled" and let the resume effect run against nothing.
   */
  const probesSettled =
    myNationsSettled &&
    progressQueries.length === ownedCandidates.length &&
    progressQueries.every(
      (query) =>
        !query.isFetching &&
        query.isFetched &&
        (query.isFetchedAfterMount || query.data !== undefined),
    );
  function patchDraft(patch: Partial<LauncherDraft>) {
    const pending = pendingDraftPrefill.current ?? {};
    const touched = new Set<OrgFieldKey>();
    let templateTouched = false;
    for (const key of Object.keys(patch) as Array<keyof LauncherDraft>) {
      if (key in pending && sameDraftValue(pending[key], patch[key])) {
        delete pending[key];
        continue;
      }
      if (
        key === "governanceModelKey" &&
        pendingGovernancePrefill.current &&
        patch.governanceModelKey ===
          matchGovernance(prefill.governance, governanceOptions)
      ) {
        pendingGovernancePrefill.current = false;
        continue;
      }
      if (key === "constitutionTemplateKey") templateTouched = true;
      const field = draftFieldKeys[key];
      if (field) touched.add(field);
    }
    if (touched.size > 0) {
      setFieldStatus((current) => {
        const next = { ...current };
        for (const field of touched) next[field] = "confirmed";
        return next;
      });
    }
    if (templateTouched) {
      setRuleStatus((current) => ({ ...current, template: "confirmed" }));
    }
    setDraft((current) => ({ ...current, ...patch }));
  }

  function answerQuestion(questionKey: string, answerKey: string) {
    const pending = pendingAnswerPrefill.current;
    const fromPrefill = pending?.get(questionKey) === answerKey;
    if (fromPrefill) pending?.delete(questionKey);
    const source = answerSourceField[questionKey];
    const prefillStatus = source ? fieldStatus[source] : "recommended";
    setRuleStatus((current) => ({
      ...current,
      [questionKey]: fromPrefill
        ? prefillStatus === "confirmed"
          ? "confirmed"
          : "recommended"
        : "confirmed",
    }));
    setAnswers((current) => ({ ...current, [questionKey]: answerKey }));
    setConstitutionError(null);
    setConstitutionSaved(false);
  }

  /** Every shared field, labelled with how it was decided. */
  const fieldReviewItems = useMemo<ReviewItem[]>(() => {
    const schemaTitles = new Map(
      (fieldSchema.data ?? []).map((definition) => [
        definition.key,
        definition.title,
      ]),
    );
    const governanceLabel =
      governanceOptions.find(
        (option) => option.modelKey === draft.governanceModelKey,
      )?.labelText ?? draft.governanceModelKey;
    const themeLabel =
      themeOptions.find((option) => option.key === draft.themeKey)?.label ??
      draft.themeKey;
    const appNames = selectableApps
      .filter((app) => draft.selectedAppKeys.includes(app.appKey))
      .map((app) => app.displayName);
    const values: Record<OrgFieldKey, string> = {
      [OrgFieldKey.orgType]: prefill.orgType
        ? wording.nounTitle
        : templateLabel(draft.templateKey),
      [OrgFieldKey.name]: draft.name.trim(),
      [OrgFieldKey.mission]: draft.shortDescription.trim(),
      [OrgFieldKey.region]: draft.region.trim(),
      [OrgFieldKey.governanceModelKey]: governanceLabel,
      [OrgFieldKey.membership]: membershipModelLabel(draft.membershipModel),
      [OrgFieldKey.voting]: `${votingModelLabel(draft.votingModel)} · ${draft.approvalThresholdPercent}% to pass`,
      [OrgFieldKey.applications]: appNames.join(", "),
      [OrgFieldKey.theme]: `${themeLabel} · ${findWallpaper(draft.wallpaperKey).label}`,
    };
    const order =
      fieldSchema.data && fieldSchema.data.length > 0
        ? fieldSchema.data.map((definition) => definition.key)
        : orgFieldKeys;
    return order.map((key) => {
      const value = values[key] ?? "";
      const status =
        value.length === 0 && fieldStatus[key] !== "undecided"
          ? "undecided"
          : value.length > 0 && fieldStatus[key] === "undecided"
            ? "default"
            : fieldStatus[key];
      return {
        id: key,
        title: schemaTitles.get(key) ?? defaultFieldTitles[key],
        value: value.length > 0 ? value : "Not set",
        status,
      };
    });
  }, [
    fieldSchema.data,
    governanceOptions,
    draft,
    prefill.orgType,
    wording,
    fieldStatus,
  ]);

  /** Every constitution item, labelled with how it was decided. */
  const ruleReviewItems = useMemo<ReviewItem[]>(
    () => [
      {
        id: "template",
        title: "Rules start from",
        value: constitutionTemplateLabel(draft.constitutionTemplateKey),
        status: ruleStatus.template ?? "default",
      },
      ...constitutionQuestions.map((question) => ({
        id: question.key,
        title: question.question,
        value: constitutionAnswerLabel(
          question.key,
          answers[question.key] ?? "",
        ),
        status: ruleStatus[question.key] ?? "default",
      })),
    ],
    [draft.constitutionTemplateKey, answers, ruleStatus],
  );

  const nameValid = draft.name.trim().length > 0;
  const governanceValid = draft.governanceModelKey.length > 0;
  const appsValid = draft.selectedAppKeys.length > 0;

  /**
   * Whether the current step's required choices are complete. The Constitution
   * step never blocks Continue: pressing Continue there saves the recommended
   * rules and advances, so a person who keeps the defaults is never stuck.
   */
  function canAdvance(): boolean {
    if (step === 1) return nameValid;
    if (step === 2) return governanceValid;
    if (step === 4) return appsValid;
    return true;
  }

  function goNext() {
    if (!canAdvance()) return;
    setStep((current) => Math.min(current + 1, launcherSteps.length));
  }

  function goBack() {
    setStep((current) => Math.max(current - 1, 1));
  }

  /** The governance views the launcher's choices already set up. */
  function completedGovernanceViews(): GovernanceViewKey[] {
    const views: GovernanceViewKey[] = ["constitutional", "membership"];
    if (draft.votingModel.length > 0) views.push("voting");
    if (draft.rulesConfirmed) views.push("proposals");
    return views;
  }

  /**
   * The rules the Constitution Builder's answers produce. The canister's
   * default rule set for the chosen template supplies every advanced field; the
   * builder's plain-language answers override the few the user actually chose.
   */
  const constitutionRules = useMemo<GovernanceRuleSet | null>(() => {
    const base = defaultRuleSet.data;
    if (!base) return null;
    const decisionStyle = answers.decisionStyle ?? "";
    const whoJoins = answers.whoJoins ?? "";
    const discussionTime = answers.discussionTime ?? "";
    const approvalThresholdPercent =
      decisionStyle === "supermajority"
        ? 75n
        : decisionStyle === "consensus"
          ? 90n
          : 60n;
    const discussionDays =
      discussionTime === "oneDay" ? 1n : discussionTime === "oneWeek" ? 7n : 3n;
    const membershipEligibility =
      whoJoins === "open"
        ? "Anyone in the community may join."
        : whoJoins === "requestApproval"
          ? "People request to join and an administrator approves each request."
          : "Members join only when an administrator invites them.";
    return {
      ...base,
      approvalThresholdPercent,
      proposalDiscussionPeriodDays: discussionDays,
      membershipEligibility,
    };
  }, [defaultRuleSet.data, answers]);

  /**
   * Validate the chosen rules before they are saved. A rejected rule set is
   * reported in plain language and nothing is marked ready. The rules are
   * actually saved, and the founding setup begun, when the Nation is launched
   * on the final step. Resolves to whether the rules are ready to continue.
   */
  function saveConstitutionRules(): Promise<boolean> {
    setConstitutionError(null);
    const rules = constitutionRules;
    if (!rules) {
      setConstitutionError(
        "Your rules are still loading. Please wait a moment and try again.",
      );
      return Promise.resolve(false);
    }
    return new Promise<boolean>((resolve) => {
      validateRuleSet.mutate(rules, {
        onSuccess: (error) => {
          if (error) {
            setConstitutionError(ruleSetErrorMessage(error));
            resolve(false);
            return;
          }
          setConstitutionSaved(true);
          patchDraft({ constitutionConfirmed: true });
          resolve(true);
        },
        onError: () => {
          setConstitutionError(
            "Your rules could not be checked. Please check your connection and try again.",
          );
          resolve(false);
        },
      });
    });
  }

  /**
   * Continue from the Constitution step. If the rules are already saved it
   * advances straight away; otherwise it saves the recommended rules first and
   * advances only once they are ready, so keeping the defaults never dead-ends.
   */
  async function continueFromConstitution() {
    if (constitutionSaved) {
      goNext();
      return;
    }
    const ready = await saveConstitutionRules();
    if (ready) goNext();
  }

  const isSavingConstitution = validateRuleSet.isPending;

  /** Record a stopped launch, keeping the Nation and what was saved. */
  const recordFailure = useCallback(
    (
      nation: NationId,
      nationName: string,
      stoppedStep: string,
      saved: string[],
      reason: string,
      canResume: boolean,
    ) => {
      setFailure({
        nation,
        nationName,
        step: stoppedStep,
        saved,
        reason,
        canResume,
      });
      setLaunchError(null);
    },
    [],
  );

  /**
   * Launch the Nation. The canister only accepts a constitution while the
   * Nation is in Founding Setup, so the launch runs in the order the backend
   * requires: create the Nation, begin its founding setup, confirm the
   * creator's own Founding Authority #1 seat in place, then save the confirmed
   * rules.
   *
   * The Nation is then left in Pending Activation with 1/3 founding progress.
   * Activation is never attempted here: it needs three distinct authorities to
   * accept, so calling it now would only produce a false failure. A Nation the
   * creator already has is resumed, not duplicated, and a failed step keeps the
   * Nation with a Resume action instead of a generic retry.
   */
  async function launch() {
    // Launch only after the person's explicit approval on the review step.
    if (!draft.rulesConfirmed) return;
    setLaunchError(null);
    setFailure(null);
    const config: NationLauncherConfig = {
      name: draft.name.trim(),
      shortDescription: draft.shortDescription.trim(),
      region: draft.region.trim(),
      governanceModelKey: draft.governanceModelKey,
      membershipVoting: toMembershipVotingConfig(draft),
      selectedApps: selectableApps
        .filter((app) => draft.selectedAppKeys.includes(app.appKey))
        .map((app) => ({
          appKey: app.appKey,
          displayName: app.displayName,
          oneLineDescription: app.oneLineDescription,
          status:
            app.status === "preview"
              ? WorkspaceAppStatus.preview
              : WorkspaceAppStatus.working,
          iconKey: app.iconKey,
        })),
      theme: toNationTheme(draft),
    };

    const rules = constitutionRules ?? defaultRuleSet.data;
    if (!rules) {
      setLaunchError(
        "Your rules are still loading. Please wait a moment and try again.",
      );
      return;
    }

    if (!callerPrincipal) {
      setLaunchError(
        "Your founding authority could not be recorded. Please sign in again.",
      );
      return;
    }

    try {
      // Create or resume the caller's Nation in one idempotent call. The
      // canister resumes the caller's own Nation when one already exists (from
      // an interrupted or repeated launch) and repairs its founding seat, so a
      // second Nation is never created. A Nation the caller merely belongs to
      // is never resumed, because only owned Nations are considered.
      const ownedIds = new Set(
        ownedCandidates.map((candidate) => candidate.id.toString()),
      );
      let nation: NationId;
      let isResumed = false;
      let nationName = config.name;

      const created = await createNation.mutateAsync(config);
      if (created.__kind__ !== "ok") {
        setLaunchError(launchErrorMessage(created.err, wording));
        return;
      }
      nation = created.ok;
      isResumed = ownedIds.has(nation.toString());
      if (isResumed) {
        const owned = ownedCandidates.find(
          (candidate) => candidate.id.toString() === nation.toString(),
        );
        if (owned) nationName = owned.name;
      }

      const begun = await beginFounding.mutateAsync(nation);
      if (begun.__kind__ !== "ok") {
        recordFailure(
          nation,
          nationName,
          "Starting the founding setup",
          [isResumed ? "Your Nation was found" : "Your Nation was created"],
          "Your Nation could not start its founding setup. You can resume this launch to try again.",
          true,
        );
        return;
      }

      // Confirm the creator's own Founding Authority #1 seat in place. The
      // canister accepts a pending seat the caller already holds and is a no-op
      // when it is already accepted, so the creator is never appointed into a
      // seat they already hold.
      const status = await resumeLaunch.mutateAsync(nation);
      if (status.__kind__ !== "ok") {
        recordFailure(
          nation,
          nationName,
          "Reading your founding seat",
          ["Your Nation was created", "Founding setup started"],
          resumeErrorMessage(status.err),
          status.err.__kind__ !== "setupExpiredRecoverable" &&
            status.err.__kind__ !== "setupCancelledRecoverable",
        );
        return;
      }

      const seat = callerSeat(status.ok);
      if (!seat) {
        recordFailure(
          nation,
          nationName,
          "Recording your founding seat",
          ["Your Nation was created", "Founding setup started"],
          "Your founding seat could not be found. You can resume this launch to try again.",
          true,
        );
        return;
      }

      const confirmed = await confirmSeat.mutateAsync({
        nation,
        appointment: seat.appointmentId,
      });
      if (confirmed.__kind__ !== "ok") {
        recordFailure(
          nation,
          nationName,
          "Confirming your founding seat",
          ["Your Nation was created", "Founding setup started"],
          "Your founding seat could not be confirmed. You can resume this launch to try again.",
          true,
        );
        return;
      }

      const saved = await saveConstitution.mutateAsync({
        nation,
        templateKey: draft.constitutionTemplateKey,
        rules,
      });
      if (saved.__kind__ !== "ok") {
        recordFailure(
          nation,
          nationName,
          "Saving your rules",
          [
            "Your Nation was created",
            "Founding setup started",
            "Your founding seat was confirmed",
          ],
          ruleSetErrorMessage(saved.err),
          true,
        );
        return;
      }

      setLaunchedName(nationName);
      setLaunchedTemplate(draft.constitutionTemplateKey);
      setResumed(isResumed);
      setLaunchedNation(nation);
    } catch {
      setLaunchError(
        `Your ${wording.noun} could not be launched. Please check your connection and try again.`,
      );
    }
  }

  /**
   * Resume a launch that stopped. The canister reports the current launch
   * status and never re-runs a step that is already saved; the page then
   * continues from the step that stopped.
   */
  async function resume() {
    if (!failure) return;
    setLaunchError(null);
    const result = await resumeLaunch.mutateAsync(failure.nation);
    if (result.__kind__ !== "ok") {
      setFailure({
        ...failure,
        reason: resumeErrorMessage(result.err),
        canResume:
          result.err.__kind__ !== "setupExpiredRecoverable" &&
          result.err.__kind__ !== "setupCancelledRecoverable",
      });
      return;
    }
    const status = result.ok;
    if (status.lifecycleState === NationLifecycleState.active) {
      setLaunchedName(failure.nationName);
      setLaunchedTemplate(draft.constitutionTemplateKey);
      setResumed(true);
      setLaunchedNation(failure.nation);
      setFailure(null);
      return;
    }
    if (status.constitutionSaved && callerSeat(status)) {
      setLaunchedName(failure.nationName);
      setLaunchedTemplate(draft.constitutionTemplateKey);
      setResumed(true);
      setLaunchedNation(failure.nation);
      setFailure(null);
      return;
    }
    setFailure({
      ...failure,
      step: stoppedStepLabel(status),
      saved: savedStepsLabel(status),
      reason: stoppedReason(status),
      canResume: status.canResume,
    });
  }

  const isLaunching =
    createNation.isPending ||
    beginFounding.isPending ||
    confirmSeat.isPending ||
    resumeLaunch.isPending ||
    saveConstitution.isPending;

  /**
   * Resume an existing launch on arrival. A person who signs in and already
   * owns a Nation — from an earlier, interrupted or repeated launch — must not
   * be shown a blank wizard that would create a second Nation. When the
   * canister reports their Nation already reached the founding council, the
   * page lands on that council with the creator's seat held and the Nation
   * shown as Pending Activation. A Nation that stopped before the seat was
   * confirmed is offered as a resumable launch instead.
   *
   * The decision is made only from a fresh read of the signed-in person's own
   * Nations: the effect waits for every owned Nation's progress to settle, and
   * the progress queries are refetched on mount so a cached value from an
   * earlier session or another account can never re-open a stale council.
   */
  useEffect(() => {
    if (!signedIn) return;
    if (launchedNation !== null || failure !== null) return;
    if (isLaunching) return;
    if (!probesSettled) return;
    for (let index = 0; index < progressQueries.length; index += 1) {
      const probe = progressQueries[index];
      const candidate = ownedCandidates[index];
      if (!probe.data || probe.data.__kind__ !== "ok" || !candidate) continue;
      const progress = probe.data.ok;
      if (launchReachedCouncil(progress)) {
        setLaunchedName(candidate.name);
        setLaunchedTemplate(draft.constitutionTemplateKey);
        setResumed(true);
        setLaunchedNation(progress.nation);
        return;
      }
      if (launchNeedsResume(progress)) {
        recordFailure(
          progress.nation,
          candidate.name,
          "Confirming your founding seat",
          ["Your Nation was created"],
          "Your Nation was created earlier but its founding setup did not finish. Resume to confirm your founding seat and save your rules.",
          true,
        );
        return;
      }
    }
  }, [
    signedIn,
    launchedNation,
    failure,
    isLaunching,
    probesSettled,
    progressQueries,
    ownedCandidates,
    draft.constitutionTemplateKey,
    recordFailure,
  ]);

  if (launchedNation !== null) {
    return (
      <OsAppPage appKey="launcher">
        <div data-ocid="page.os_launcher" className="min-w-0 space-y-6">
          <div
            data-ocid="os.launcher.success_state"
            className="flex min-w-0 items-start gap-3 rounded-lg border border-success/40 bg-success/10 p-4"
          >
            <CheckCircle2
              className="mt-0.5 size-5 shrink-0 text-success"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {resumed
                  ? `${launchedName} is ready to continue`
                  : `${launchedName} is created`}
              </p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {resumed
                  ? `We found your existing ${wording.noun} and resumed its founding setup instead of creating a duplicate.`
                  : `Your ${wording.noun}, its constitution and your founding seat are saved. It is pending activation until all three founding authorities accept.`}
              </p>
            </div>
          </div>

          <LaunchReveal
            nation={launchedNation}
            nationName={launchedName}
            templateKey={launchedTemplate}
            onInvite={() => {
              document
                .getElementById("founding-council")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            onOpenNation={() => {
              void navigate({ to: "/os/nation" });
            }}
          />

          <div id="founding-council" className="scroll-mt-24">
            <FoundingCouncilPanel
              nation={launchedNation}
              nationName={launchedName}
            />
          </div>
        </div>
      </OsAppPage>
    );
  }

  return (
    <OsAppPage appKey="launcher">
      <div data-ocid="page.os_launcher" className="min-w-0 space-y-6">
        <div className="space-y-2">
          <p className="text-stamp text-accent">Launch an organization</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-foreground md:text-3xl">
            {wording.isNation
              ? "Launch your Nation OS"
              : `Launch your ${wording.noun}`}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Six guided steps to a private, community-controlled workspace for
            your {wording.noun}.
          </p>
        </div>

        {isInitializing ? (
          <output
            data-ocid="os.launcher.loading_state"
            className="block rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground"
          >
            Checking your sign-in…
          </output>
        ) : !signedIn ? (
          <LauncherSignedOutNotice signInFailed={registrationError !== null} />
        ) : (
          <div className="min-w-0 space-y-6">
            <div
              data-ocid="os.launcher.identity_notice"
              className="flex min-w-0 items-start gap-3 rounded-lg border border-border bg-muted/40 p-4"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
              >
                <UserCheck className="size-4" />
              </span>
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium text-foreground">
                  {`You are signed in. This account is your ${wording.noun}'s deployer and Founding Authority #1.`}
                </p>
                <p
                  data-ocid="os.launcher.principal"
                  className="break-all font-mono text-[11px] text-muted-foreground"
                >
                  Signed in as: {principalText.length > 0 ? principalText : "—"}
                </p>
              </div>
            </div>

            {registrationError ? (
              <div
                data-ocid="os.launcher.registration_error_state"
                className="min-w-0 space-y-3 rounded-lg border border-warning/40 bg-warning/10 p-4"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <AlertTriangle
                    className="mt-0.5 size-5 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      We could not finish setting up your account
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {registrationError}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-ocid="os.launcher.registration_retry_button"
                  disabled={registerCaller.isPending}
                  onClick={() => {
                    setRegistrationError(null);
                    register(undefined, {
                      onSuccess: (result) => {
                        if (result.__kind__ !== "ok") {
                          setRegistrationError(
                            "We could not register this account for launching. Please try again.",
                          );
                        }
                      },
                      onError: () => {
                        setRegistrationError(
                          "We could not reach the network to register this account. Please check your connection and try again.",
                        );
                      },
                    });
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  {registerCaller.isPending ? "Trying again…" : "Try again"}
                </button>
              </div>
            ) : null}

            {failure ? (
              <div
                data-ocid="os.launcher.failure_state"
                className="min-w-0 space-y-3 rounded-lg border border-warning/40 bg-warning/10 p-4"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <AlertTriangle
                    className="mt-0.5 size-5 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      {failure.nationName} was kept — the launch stopped at:{" "}
                      {failure.step}
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {failure.reason}
                    </p>
                  </div>
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    What was saved
                  </p>
                  <ul className="space-y-1">
                    {failure.saved.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-sm text-foreground"
                      >
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        <span className="min-w-0">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {failure.canResume ? (
                  <button
                    type="button"
                    data-ocid="os.launcher.resume_button"
                    disabled={resumeLaunch.isPending}
                    onClick={() => {
                      void resume();
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                    {resumeLaunch.isPending ? "Resuming…" : "Resume launch"}
                  </button>
                ) : (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    This Nation can no longer be resumed. Start a new launch to
                    set it up again.
                  </p>
                )}
                {failureStatus.data ? (
                  <p className="text-xs text-muted-foreground">
                    {Number(failureStatus.data.acceptedAuthorities)} of{" "}
                    {Number(failureStatus.data.requiredAuthorities)} founding
                    authorities have accepted.
                  </p>
                ) : null}
              </div>
            ) : null}

            <LauncherStepRail currentStep={step} onSelectStep={setStep} />

            <GovernanceProgress
              completed={completedGovernanceViews()}
              compact
            />

            <div className="shell-panel min-w-0 p-4 md:p-6">
              {step === 1 ? (
                <LauncherStepIdentity draft={draft} onChange={patchDraft} />
              ) : null}
              {step === 2 ? (
                <LauncherStepGovernance
                  draft={draft}
                  options={governance.data ?? []}
                  isLoading={governance.isLoading}
                  isError={governance.isError}
                  onChange={patchDraft}
                />
              ) : null}
              {step === 3 ? (
                <LauncherStepMembership draft={draft} onChange={patchDraft} />
              ) : null}
              {step === 4 ? (
                <LauncherStepApps draft={draft} onChange={patchDraft} />
              ) : null}
              {step === 5 ? (
                <LauncherStepConstitution
                  draft={draft}
                  answers={answers}
                  validationMessage={constitutionError}
                  isSaving={isSavingConstitution}
                  saved={constitutionSaved}
                  onChange={patchDraft}
                  onAnswer={answerQuestion}
                  onSave={saveConstitutionRules}
                />
              ) : null}
              {step === 6 ? (
                <section
                  data-ocid="os.launcher.review_status.panel"
                  aria-label="How each choice was made"
                  className="mb-6 min-w-0 space-y-4 rounded-lg border border-border bg-muted/30 p-4"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      How each choice was made
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Confirmed means you chose it. Recommended was suggested
                      for you, Default is the usual starting choice, and
                      Undecided is still open. Change anything to make it
                      Confirmed — nothing is created until you approve and
                      launch below.
                    </p>
                  </div>
                  <ReviewStatusList
                    title="Your choices"
                    items={fieldReviewItems}
                    marker="field"
                  />
                  <ReviewStatusList
                    title="Your rules"
                    items={ruleReviewItems}
                    marker="rule"
                  />
                </section>
              ) : null}
              {step === 6 ? (
                <LauncherStepReview
                  draft={draft}
                  governanceOptions={governance.data ?? []}
                  isLaunching={isLaunching}
                  launchError={launchError}
                  onLaunch={() => {
                    void launch();
                  }}
                  onConfirmRules={(confirmed) =>
                    patchDraft({ rulesConfirmed: confirmed })
                  }
                />
              ) : null}
            </div>

            <div className="flex min-w-0 flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                data-ocid="os.launcher.back_button"
                disabled={step === 1}
                onClick={goBack}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground transition-smooth hover:border-primary/50 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back
              </button>

              {step < launcherSteps.length ? (
                <button
                  type="button"
                  data-ocid="os.launcher.next_button"
                  disabled={!canAdvance() || isSavingConstitution}
                  onClick={() => {
                    if (step === 5) {
                      void continueFromConstitution();
                      return;
                    }
                    goNext();
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                >
                  {step === 5 && isSavingConstitution
                    ? "Saving your rules…"
                    : "Continue"}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {step === 1 && !nameValid ? (
              <p
                data-ocid="os.launcher.name_required_hint"
                className="text-xs text-muted-foreground"
              >
                Enter a name to continue.
              </p>
            ) : null}
            {step === 2 && !governanceValid ? (
              <p
                data-ocid="os.launcher.governance_required_hint"
                className="text-xs text-muted-foreground"
              >
                Choose a governance structure to continue.
              </p>
            ) : null}
            {step === 4 && !appsValid ? (
              <p
                data-ocid="os.launcher.apps_required_hint"
                className="text-xs text-muted-foreground"
              >
                Select at least one application to continue.
              </p>
            ) : null}
            {step === 5 && !constitutionSaved ? (
              <p
                data-ocid="os.launcher.constitution_required_hint"
                className="text-xs text-muted-foreground"
              >
                Continue saves your recommended rules and moves you on.
              </p>
            ) : null}
          </div>
        )}
      </div>
    </OsAppPage>
  );
}
