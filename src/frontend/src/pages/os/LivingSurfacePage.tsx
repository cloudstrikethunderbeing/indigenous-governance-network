import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import {
  Aperture,
  BookOpen,
  Camera,
  CheckCircle2,
  EyeOff,
  Keyboard,
  Mic,
  MicOff,
  Moon,
  Play,
  RefreshCw,
  ShieldCheck,
  SwitchCamera,
  UserPlus,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AnswerSource,
  type CapturedImageMetadata,
  KinAvatarStyle,
  KinEnvironment,
  KinOnboardingStatus,
  type NationId,
  type ProposedAction,
  RealtimeFailureKind,
  type StructuredVisual,
  VisualProvenance,
} from "@/backend";
import { resolveOpenTarget } from "@/components/os/appRegistry";
import { useSampleNationId } from "@/components/os/files/useSampleNationId";
import {
  OrbActivityLayer,
  orbCaptionFor,
} from "@/components/os/living/Companion";
import ConversationHistory from "@/components/os/living/ConversationHistory";
import ConversationSurface, {
  LinkifiedText,
  StructuredVisualView,
} from "@/components/os/living/ConversationSurface";
import ConversationalSignIn from "@/components/os/living/ConversationalSignIn";
import DueNotice from "@/components/os/living/DueNotice";
import EmbeddedPreviewNotice from "@/components/os/living/EmbeddedPreviewNotice";
import ExternalAiDisclosureNotice from "@/components/os/living/ExternalAiDisclosureNotice";
import FluidComponent from "@/components/os/living/FluidComponent";
import { FluidVisualActions } from "@/components/os/living/FluidFrame";
import InPlaceAppWindow, {
  isRenderableCapability,
} from "@/components/os/living/InPlaceAppWindow";
import { Caption } from "@/components/os/living/KinConversationView";
import KinOnboarding from "@/components/os/living/KinOnboarding";
import LocalClock from "@/components/os/living/LocalClock";
import OverflowSheet from "@/components/os/living/OverflowSheet";
import ProductivityPanel, {
  type ProductivityView,
} from "@/components/os/living/ProductivityPanel";
import VisualView from "@/components/os/living/VisualView";
import {
  ExhibitionMaskingProvider,
  RevealControl,
  useExhibitionMasking,
} from "@/components/os/living/ambient/ExhibitionMasking";
import { visualProvenance } from "@/components/os/living/ambient/ProvenanceBadge";
import WordStage from "@/components/os/living/ambient/WordStage";
import { ambientScene } from "@/components/os/living/ambient/scenes";
import { useDynamicVisuals } from "@/components/os/living/ambient/useDynamicVisuals";
import { useWelcome } from "@/components/os/living/ambient/useWelcome";
import GuidedDiscoveryPlayer from "@/components/os/tour/GuidedDiscoveryPlayer";
import {
  discovery,
  getDiscoveryState,
  useDiscoveryState,
} from "@/components/os/tour/discoveryStore";
import { TOUR_START_EVENT, requestTour } from "@/components/os/tour/tourState";
import { type TourAppKey, tourSteps } from "@/components/os/tour/tourSteps";
import ProjectionMode from "@/components/os/welcome/ProjectionMode";
import { useGuardianDemoActive } from "@/data/guardianProgramDemo";
import type {
  CameraDirective,
  CameraState,
} from "@/hooks/useConversationController";
import { useDueNotices } from "@/hooks/useDueNotices";
import type { SidekickTurnView } from "@/hooks/useEngine";
import {
  exhibitionActionOf,
  futureConceptErrorMessage,
  useGenerateImage,
  useSetExhibitionMode,
} from "@/hooks/useFutureConcepts";
import {
  attachImageAnalysisFailure,
  imageUnderstandingMessage,
  useAttachCapturedImageAnalysis,
  useDescribeImage,
  useImageUnderstandingAvailability,
} from "@/hooks/useIntelligence";
import { useMyKinSettings } from "@/hooks/useKin";
import {
  type WindowAction,
  useActiveNationSelection,
  useWindowActions,
} from "@/hooks/useLivingMode";
import { useLocalContext } from "@/hooks/useLocalContext";
import {
  peopleResultMessage,
  useConfirmPeopleSuggestion,
  useDismissPeopleSuggestion,
  useMyPeopleSuggestions,
} from "@/hooks/usePeople";
import { useHasExhibitionAccess } from "@/hooks/useQueries";
import {
  useConversationSurface,
  useExhibitionConversation,
} from "@/hooks/useSharedConversation";
import { useMyNations } from "@/hooks/useSovereign";
import {
  type CameraErrorKind,
  type CameraOpenOutcome,
  type CapturedPhoto,
  useVision,
} from "@/hooks/useVision";
import { useTapHold } from "@/hooks/useVoice";
import { cleanMessageText } from "@/lib/cleanText";
import { ExternalBlob } from "@caffeineai/object-storage";

/** The canvas scene for each Kin environment. */
const SCENES: Record<KinEnvironment, string> = {
  [KinEnvironment.riverbank]: "riverbank",
  [KinEnvironment.forest]: "cedar",
  [KinEnvironment.mountain]: "cedar",
  [KinEnvironment.meadow]: "meadow",
  [KinEnvironment.desert]: "meadow",
  [KinEnvironment.ocean]: "shoreline",
  [KinEnvironment.night]: "aurora",
};

/** The Kin form for each avatar style. */
const AVATARS: Record<KinAvatarStyle, string> = {
  [KinAvatarStyle.earth]: "pebble",
  [KinAvatarStyle.water]: "droplet",
  [KinAvatarStyle.fire]: "ember",
  [KinAvatarStyle.air]: "breeze",
};

/** Exit duration of an emergent surface, matching animate-sov-emerge-out. */
const LEAVE_MS = 220;

/** The one focus slot shows exactly one of these at a time. */
type Focus = "camera" | "app" | "visual" | "productivity" | "legacy";
const FOCUS_PRIORITY: Focus[] = [
  "camera",
  "app",
  "visual",
  "productivity",
  "legacy",
];

/**
 * An interface directive Kin returns by voice or typing. The controller may
 * not expose it yet, so it is read defensively.
 */
interface InterfaceDirective {
  seq: number;
  name: string;
  action?: string;
  app?: string;
  mode?: string;
  enabled?: boolean;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The camera state Kin hears for an open failure. */
function cameraStateForError(kind: CameraErrorKind | null): CameraState {
  if (kind === "denied") return "permission_denied";
  if (kind === "missing") return "no_camera";
  return "closed";
}

/** A captured photo as a data URL for the live voice session. */
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("the photo could not be read."));
    reader.onerror = () => reject(new Error("the photo could not be read."));
    reader.readAsDataURL(blob);
  });
}

/** An honest, plain reason image recognition did not happen. */
function recognitionFailureReason(raw: string): string {
  if (/unsupported_country_region_territory/i.test(raw) || /\b403\b/.test(raw))
    return "the image recognition provider does not serve this region (unsupported_country_region_territory)";
  const text = raw.trim();
  return text ? text : "image recognition is not available right now";
}

/** A consequential action awaiting approval: explicit Confirm and Cancel. */
function ActionGate({
  action,
  confirming,
  onConfirm,
  onCancel,
}: {
  action: ProposedAction;
  confirming: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <section
      className="sov-notice"
      aria-label="Confirmation required"
      data-ocid="living.confirmation.dialog"
    >
      <p className="flex items-center gap-1.5 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-[oklch(var(--living-muted))]">
        <ShieldCheck className="size-3.5" aria-hidden="true" />
        Confirmation required
      </p>
      <p className="mt-1.5 break-words text-sm leading-relaxed">
        {action.description}
      </p>
      {action.arguments.length > 0 ? (
        <dl
          className="mt-2 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs"
          data-ocid="living.confirmation.arguments"
        >
          {action.arguments.map(([key, value]) => (
            <div key={key} className="contents">
              <dt className="text-[oklch(var(--living-muted))]">
                {humanizeArgument(key)}
              </dt>
              <dd className="min-w-0 break-words text-[oklch(var(--living-foreground))]">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className="sov-notice-actions">
        <button
          type="button"
          disabled={confirming}
          onClick={onCancel}
          data-ocid="living.confirmation.cancel_button"
          className="sov-notice-action"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={confirming}
          onClick={onConfirm}
          data-ocid="living.confirmation.confirm_button"
          className="sov-notice-action border-[oklch(var(--sov-notice-mark))] font-semibold"
        >
          {confirming ? "Working…" : "Confirm"}
        </button>
      </div>
    </section>
  );
}

/** A readable label for a proposal argument key such as `nationId`. */
function humanizeArgument(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

/**
 * One calm inline prompt for the newest People suggestion Kin made. Nothing
 * is saved until the person taps Save; Dismiss saves nothing. It refreshes
 * after each completed exchange, so a new suggestion appears in place.
 */
function PeopleSuggestionPrompt({ refreshKey }: { refreshKey: string }) {
  const suggestions = useMyPeopleSuggestions();
  const confirm = useConfirmPeopleSuggestion();
  const dismiss = useDismissPeopleSuggestion();
  const [error, setError] = useState<string | null>(null);
  const refetch = suggestions.refetch;
  const lastKeyRef = useRef(refreshKey);
  useEffect(() => {
    if (lastKeyRef.current === refreshKey) return;
    lastKeyRef.current = refreshKey;
    void refetch();
  }, [refreshKey, refetch]);

  const list =
    suggestions.data?.__kind__ === "success" ? suggestions.data.success : [];
  const suggestion =
    list.length > 0
      ? list.reduce((newest, item) =>
          item.createdAt > newest.createdAt ? item : newest,
        )
      : null;
  if (!suggestion) return null;
  const busy = confirm.isPending || dismiss.isPending;

  const save = async () => {
    setError(null);
    try {
      const result = await confirm.mutateAsync({ suggestionId: suggestion.id });
      const message = peopleResultMessage(result);
      if (message) setError(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save.");
    }
  };
  const decline = async () => {
    setError(null);
    try {
      const result = await dismiss.mutateAsync(suggestion.id);
      const message = peopleResultMessage(result);
      if (message) setError(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not dismiss.");
    }
  };

  return (
    <div
      className="sov-notice w-full max-w-[34rem]"
      aria-live="polite"
      data-ocid="living.people_suggestion"
    >
      <p className="flex items-start gap-2 break-words text-sm leading-relaxed">
        <UserPlus
          className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-muted))]"
          aria-hidden="true"
        />
        <span className="min-w-0">
          <span className="font-medium">
            {suggestion.existingPersonId !== undefined
              ? `Update ${suggestion.name} in People?`
              : `Save ${suggestion.name} to People?`}
          </span>
          {suggestion.reason.trim() ? (
            <span className="block text-[oklch(var(--living-muted))]">
              {suggestion.reason}
            </span>
          ) : null}
        </span>
      </p>
      {error ? (
        <p
          className="mt-2 text-sm text-destructive"
          data-ocid="living.people_suggestion.error_state"
        >
          {error}
        </p>
      ) : null}
      <div className="sov-notice-actions">
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy}
          data-ocid="living.people_suggestion.save_button"
          className="sov-notice-action"
        >
          {confirm.isPending ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => void decline()}
          disabled={busy}
          data-ocid="living.people_suggestion.dismiss_button"
          className="sov-notice-action"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}

/** Form record kinds (by substring) and the registry app each opens in. */
const FORM_APPS: Array<[RegExp, string]> = [
  [/proposal|ballot|vote|governance/, "governance"],
  [/event|appointment|calendar|meeting/, "calendar"],
  [/task|project/, "projects"],
  [/member|invitation|join/, "members"],
  [/budget|treasury|expense/, "treasury"],
  [/constitution/, "constitution"],
  [/file|document/, "files"],
];

/** The registry key of the app a contextual visual belongs to, if any. */
function relatedAppOf(visual: StructuredVisual): string | null {
  const content = visual.content;
  if (content.__kind__ === "document") return "files";
  if (content.__kind__ === "image")
    return content.image.futureConcept ? "concepts" : null;
  if (content.__kind__ !== "form") return null;
  const kind = content.form.recordKind.toLowerCase();
  return FORM_APPS.find(([pattern]) => pattern.test(kind))?.[1] ?? null;
}

/** Whether a contextual visual is about words in a language. */
function isLanguageVisual(visual: StructuredVisual): boolean {
  return (
    visual.content.__kind__ === "form" &&
    /vocab|language|word/.test(visual.content.form.recordKind.toLowerCase())
  );
}

/** Shown in place of private records while an exhibition masks them. */
function MaskedRecord({ label }: { label: string }) {
  return (
    <section
      className="sov-panel w-full p-4 text-center"
      aria-label={`${label} hidden`}
      data-ocid="living.masked_record"
    >
      <p className="flex items-center justify-center gap-2 text-sm text-[oklch(var(--living-muted))]">
        <EyeOff className="size-4" aria-hidden="true" />
        {label} is hidden on this public screen.
      </p>
      <div className="mt-2">
        <RevealControl />
      </div>
    </section>
  );
}

/** A dismissible emergent surface with fluid enter and leave transitions. */
function EmergeFrame({
  title,
  leaving,
  onDismiss,
  ocid,
  children,
}: {
  title: string;
  leaving: boolean;
  onDismiss: () => void;
  ocid: string;
  children: ReactNode;
}) {
  return (
    <section
      className="sov-emerge"
      data-leaving={leaving ? "true" : "false"}
      aria-label={title}
      data-ocid={`${ocid}.panel`}
    >
      <div className="sov-emerge-bar">
        <h2 className="sov-emerge-title">{title}</h2>
        <button
          type="button"
          aria-label={`Close ${title}`}
          onClick={onDismiss}
          data-ocid={`${ocid}.close_button`}
          className="sov-control"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="p-3">{children}</div>
    </section>
  );
}

/**
 * SOV — the Focus Mode living canvas at / and /os.
 *
 * Signed out: only the welcome (wordmark, Kin, one line, one sign-in button).
 * Signed in: one viewport with Kin, the latest exchange and a single focus
 * slot (visual, app window, productivity panel or camera) that replaces in
 * place, plus one compact dock. The canvas scrolls as one page with no nested
 * scroll boxes. Everything else lives behind the single three-dot menu. The
 * page never scrolls itself.
 */
export default function LivingSurfacePage() {
  return (
    <ExhibitionMaskingProvider>
      <LivingSurface />
    </ExhibitionMaskingProvider>
  );
}

function LivingSurface() {
  // `isAuthenticated` is true for both a fresh login and a restored session.
  const { isAuthenticated } = useInternetIdentity();
  return isAuthenticated ? <SignedInSurface /> : <SignedOutWelcome />;
}

/** The ultra-minimal signed-out welcome. Nothing else is mounted. */
function SignedOutWelcome() {
  return (
    <div data-ocid="page.living" className="sov-shell sov-canvas">
      <header className="sov-header">
        <span className="sov-wordmark" data-ocid="living.wordmark">
          SOV
        </span>
      </header>
      <main className="sov-welcome" data-ocid="living.welcome">
        <div
          className="sov-kin"
          data-avatar="pebble"
          data-ocid="living.kin"
          aria-hidden="true"
        />
        <ConversationalSignIn />
      </main>
    </div>
  );
}

function SignedInSurface() {
  const sampleNationId = useSampleNationId();
  const { identity } = useInternetIdentity();
  const principalText = identity?.getPrincipal().toText() ?? null;

  const { activeNation } = useActiveNationSelection(principalText);
  const nationId = activeNation?.id ?? null;
  const workspaceId = (activeNation?.id ?? sampleNationId).toString();
  // The one shared window and mode executor, the same one the X/minimize
  // buttons of InPlaceAppWindow use.
  const windowActions = useWindowActions(workspaceId);

  // Visuals are saved only into a real, writable Nation — never the sample.
  const myNations = useMyNations();
  const saveNation = useMemo<NationId | null>(
    () => (myNations.data ?? []).find((n) => !n.isSample)?.id ?? null,
    [myNations.data],
  );

  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [typingOpen, setTypingOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Discovery is open exactly while the one shared store is active, so every
  // exit path (controls, Escape, final step, Kin) restores this surface.
  const tour = useDiscoveryState();
  const tourOpen = tour.active;
  const [projectionOpen, setProjectionOpen] = useState(false);
  const [onboardingClosed, setOnboardingClosed] = useState(false);
  const [getToKnowOpen, setGetToKnowOpen] = useState(false);
  const [openCapabilityKey, setOpenCapabilityKey] = useState<string | null>(
    null,
  );
  const [productivityView, setProductivityView] =
    useState<ProductivityView | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [dismissedVisualKey, setDismissedVisualKey] = useState<string | null>(
    null,
  );
  const [leaving, setLeaving] = useState<Focus | null>(null);
  const [focusOrder, setFocusOrder] = useState<Focus[]>([]);
  const [reducedMotion] = useState(prefersReducedMotion);
  const [lowBandwidth] = useState(
    () =>
      typeof navigator !== "undefined" &&
      "connection" in navigator &&
      (navigator as unknown as { connection?: { saveData?: boolean } })
        .connection?.saveData === true,
  );

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dynamicVisuals = useDynamicVisuals();
  const welcome = useWelcome();
  const masking = useExhibitionMasking();
  // Guided Discovery inside the Exhibition shows its isolated Guardian
  // Program demo records, never personal ones, so its scene windows show.
  const guardianDemo = useGuardianDemoActive();
  const appsMasked = masking.masked && !(projectionOpen && guardianDemo);
  const vision = useVision();
  // Mounted whenever signed in, so device time zone sync always runs.
  const dueNotices = useDueNotices({ signedIn: true });
  const kinSettings = useMyKinSettings();

  // The one shared conversation and voice (owned above the router), so Living,
  // Work, Guided Discovery and Exhibition all continue the same conversation.
  // Exhibition switches it into the isolated visitor visit while shown.
  const shared = useExhibitionConversation();
  const { controller, inExhibition } = shared;
  useConversationSurface({ access: "authenticated", nation: nationId });
  // The device's local context (time zone, locale, offset, clock, granted
  // location) reaches Kin only when it changes; the clock shows it.
  const localContext = useLocalContext({
    principal: principalText,
    setDeviceContext: controller.setDeviceContext,
  });
  const {
    turnViews,
    isPending,
    visuals,
    confirmingKey,
    voice,
    kin,
    kinName,
    quietWork,
    sendMessage,
    confirmAction,
    declineAction,
    openCapability: openCapabilityWindow,
    activateCompanion,
    enterQuietWork,
    resumeFromQuietWork,
  } = controller;

  // Kin narrates Discovery through the shared live voice (registered by the
  // conversation provider); Quiet Work mutes it while steps and captions
  // carry on, and leaving Quiet Work resumes narration.
  const interfaceDirective: InterfaceDirective | null =
    "interfaceDirective" in controller
      ? ((controller.interfaceDirective as InterfaceDirective | null) ?? null)
      : null;

  const activeNotice = notice ?? controller.notice;

  /** Bring a focus item to the front of the single focus slot. */
  const bringToFront = useCallback((item: Focus) => {
    setFocusOrder((order) => [...order.filter((f) => f !== item), item]);
  }, []);

  // The open app: a conversational directive (voice or typing) wins over a
  // manually opened capability. Opened windows stay mounted while hidden so
  // unfinished drafts survive; only the focused one is visible.
  const openAppDirective = controller.openApp;
  const activeAppKey: string | null = openAppDirective
    ? openAppDirective.app
    : openCapabilityKey;
  const [mountedApps, setMountedApps] = useState<string[]>([]);
  // Closed windows stay mounted (hidden) so drafts survive, but they are no
  // longer open: they are left out of what Kin hears as open windows.
  const [closedApps, setClosedApps] = useState<string[]>([]);
  useEffect(() => {
    if (!activeAppKey) return;
    setMountedApps((current) =>
      current.includes(activeAppKey) ? current : [...current, activeAppKey],
    );
    setClosedApps((current) =>
      current.includes(activeAppKey)
        ? current.filter((key) => key !== activeAppKey)
        : current,
    );
    bringToFront("app");
  }, [activeAppKey, bringToFront]);
  // Editing follows existing permissions: a signed-in member's real Nation,
  // never the read-only sample. The backend still enforces every rule.
  const canEditApps = nationId !== null && nationId !== sampleNationId;

  const activeVisual = controller.activeVisual;
  const activeVisualId = activeVisual?.visualId ?? null;
  useEffect(() => {
    if (activeVisualId !== null) bringToFront("visual");
  }, [activeVisualId, bringToFront]);

  // A new visual or word replaces the old one, and so do its notices: a
  // notice left over from before the change clears; one the change itself
  // raised stays.
  const dictionaryTerm = controller.dictionaryWord?.term ?? "";
  const surfaceKey = `${activeVisualId ?? ""}|${dictionaryTerm}`;
  const controllerNotice = controller.notice;
  const clearControllerNotice = controller.setNotice;
  const lastSurfaceRef = useRef({ key: surfaceKey, notice: controllerNotice });
  useEffect(() => {
    const last = lastSurfaceRef.current;
    if (last.key !== surfaceKey) {
      setNotice(null);
      if (controllerNotice !== null && controllerNotice === last.notice)
        clearControllerNotice(null);
    }
    lastSurfaceRef.current = { key: surfaceKey, notice: controllerNotice };
  }, [surfaceKey, controllerNotice, clearControllerNotice]);
  useEffect(() => {
    if (productivityView !== null) bringToFront("productivity");
  }, [productivityView, bringToFront]);
  useEffect(() => {
    if (cameraOpen) bringToFront("camera");
  }, [cameraOpen, bringToFront]);

  // Camera: open the live preview once consent is given (never silently).
  const imageAvailability = useImageUnderstandingAvailability();
  const describeImage = useDescribeImage();
  const [cameraReply, setCameraReply] = useState<string | null>(null);
  const imageAvailable = imageAvailability.data?.available === true;
  const {
    consentGranted: cameraConsent,
    active: cameraActive,
    starting: cameraStarting,
    error: cameraError,
    openCamera,
  } = vision;
  useEffect(() => {
    if (
      cameraOpen &&
      cameraConsent &&
      !cameraActive &&
      !cameraStarting &&
      !cameraError
    )
      void openCamera();
  }, [
    cameraOpen,
    cameraConsent,
    cameraActive,
    cameraStarting,
    cameraError,
    openCamera,
  ]);

  /**
   * Capture one original photo — only from Kin's explicit camera:capture
   * request or the person's tap — keep it with its metadata, and bring its
   * analysis into the active conversation when image understanding exists.
   */
  const attachAnalysis = useAttachCapturedImageAnalysis();
  const [capturedPhoto, setCapturedPhoto] = useState<CapturedPhoto | null>(
    null,
  );
  const [captureBusy, setCaptureBusy] = useState(false);
  const capturedUrl = useMemo(
    () => (capturedPhoto ? URL.createObjectURL(capturedPhoto.blob) : null),
    [capturedPhoto],
  );
  useEffect(
    () => () => {
      if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    },
    [capturedUrl],
  );

  // The camera request Kin is waiting on. It is answered only from the real
  // open, capture or close outcome, never before.
  const pendingCameraRef = useRef<CameraDirective | null>(null);
  /** Answer Kin's pending camera request when its action is one of these. */
  function settleCameraDirective(
    actions: readonly CameraDirective["action"][],
    ok: boolean,
    state?: CameraState,
    detail?: string,
  ): boolean {
    const pending = pendingCameraRef.current;
    if (!pending || !actions.includes(pending.action)) return false;
    pendingCameraRef.current = null;
    controller.resolveCameraDirective({
      seq: pending.seq,
      action: pending.action,
      ok,
      state,
      detail,
    });
    return true;
  }

  /** Tell Kin, honestly, that this photo was not recognized and why. */
  function shareRecognitionFailure(raw: string) {
    const reason = recognitionFailureReason(raw);
    setCameraReply(
      `I can't see this photo: ${reason}. The original stays on your device.`,
    );
    controller.discussCapturedImage(null, { failure: reason });
  }

  async function captureAndShare() {
    if (captureBusy) return;
    const photo = await vision.capturePhoto();
    if (!photo) {
      const detail = "no frame could be read from the camera preview";
      setCameraReply("The photo could not be captured. Try again.");
      if (!settleCameraDirective(["capture"], false, "capture_failed", detail))
        controller.reportCameraState("capture_failed", detail);
      return;
    }
    // The original is kept, with its metadata, whatever happens next.
    setCapturedPhoto(photo);
    settleCameraDirective(["capture"], true, "open");
    setCaptureBusy(true);
    setCameraReply(null);
    try {
      // A live voice session that accepts images sees the photo itself. This
      // never turns the microphone on or leaves Quiet Work.
      if (controller.voiceImageReady) {
        const data = await blobToDataUrl(photo.blob);
        const sent = controller.discussCapturedImage(null, {
          image: {
            data,
            mimeType: photo.mimeType,
            prompt: "The person just captured this photo. Describe it plainly.",
          },
        });
        if (sent) {
          setCameraReply(`Shared with ${kinName}.`);
          return;
        }
      }
      if (!imageAvailable) {
        shareRecognitionFailure(
          imageAvailability.isError
            ? "image recognition availability could not be checked"
            : "image recognition is not available for this account right now",
        );
        return;
      }
      const described = await describeImage.mutateAsync({
        prompt: "Describe what is in this image plainly.",
        image: photo.blob,
      });
      if (described.__kind__ !== "described") {
        shareRecognitionFailure(imageUnderstandingMessage(described));
        return;
      }
      const analysis = described.described.text;
      setCameraReply(analysis);
      const metadata: CapturedImageMetadata = {
        mimeType: photo.mimeType,
        width: BigInt(photo.width),
        height: BigInt(photo.height),
        byteSize: BigInt(photo.byteSize),
        capturedAt: BigInt(photo.capturedAtMs) * 1_000_000n,
      };
      const conversationId = await controller
        .resolveConversationId()
        .catch(() => null);
      // Attaching follows the person's retention settings on the server; a
      // failure there never withholds the real analysis from the live talk.
      let attachFailure: string | null = null;
      try {
        attachFailure = attachImageAnalysisFailure(
          await attachAnalysis.mutateAsync({
            conversationId,
            analysis,
            metadata,
          }),
        );
      } catch (error) {
        attachFailure =
          error instanceof Error ? error.message : "the request failed.";
      }
      if (attachFailure !== null)
        setNotice(
          `The photo was not added to the conversation: ${attachFailure}`,
        );
      // The attach result may be only a saved-state note, so the analysis
      // itself goes into the active conversation (voice context or typed).
      controller.discussCapturedImage(analysis);
    } catch (error) {
      shareRecognitionFailure(
        error instanceof Error ? error.message : "the request failed",
      );
    } finally {
      setCaptureBusy(false);
    }
  }

  // Kin's camera requests: open, capture (only once the preview is live) and
  // close. Each request is handled exactly once and answered from its real
  // outcome: the open result, the capture result or the closed stream.
  const cameraDirective = controller.cameraDirective;
  const handledCameraSeq = useRef<number | null>(null);
  const cameraRequest = useRef<(directive: CameraDirective) => void>(
    () => undefined,
  );
  cameraRequest.current = (directive) => {
    pendingCameraRef.current = directive;
    if (directive.action === "close") {
      closeCamera();
      return;
    }
    if (!vision.cameraSupported || vision.cameraAvailable === false) {
      settleCameraDirective(
        ["open", "capture"],
        false,
        "no_camera",
        vision.cameraSupported
          ? "no video input was found"
          : "this browser offers no camera access",
      );
      return;
    }
    setCameraOpen(true);
    if (vision.permission === "denied") {
      // The browser has already blocked the camera; the preview explains how
      // to allow it, and nothing is attempted silently.
      settleCameraDirective(
        ["open", "capture"],
        false,
        "permission_denied",
        "camera access is blocked in the browser settings",
      );
      return;
    }
    if (vision.active && !vision.starting) {
      if (directive.action === "capture") void captureAndShare();
      else settleCameraDirective(["open"], true, "open", "it was already open");
      return;
    }
    if (!vision.consentGranted) {
      // Still closed: the person must tap Allow camera on screen first.
      controller.reportCameraState(
        "closed",
        "waiting for the person to tap Allow camera on screen",
      );
      return;
    }
    // A preview that failed before is retried; otherwise the open-on-consent
    // effect opens it. Either way the open outcome answers Kin.
    if (vision.error && !vision.starting) void vision.openCamera();
  };
  useEffect(() => {
    if (!cameraDirective || cameraDirective.seq === handledCameraSeq.current)
      return;
    handledCameraSeq.current = cameraDirective.seq;
    cameraRequest.current(cameraDirective);
  }, [cameraDirective]);

  // Every settled open or switch attempt reaches the conversation as the
  // camera's real state, or answers Kin's pending request.
  const lastOpen = vision.lastOpen;
  const handledOpenSeq = useRef<number | null>(null);
  const onOpenOutcome = useRef<(outcome: CameraOpenOutcome) => void>(
    () => undefined,
  );
  onOpenOutcome.current = (outcome) => {
    if (outcome.ok) {
      if (pendingCameraRef.current?.action === "capture") {
        void captureAndShare();
        return;
      }
      if (settleCameraDirective(["open"], true, "open")) return;
      if (outcome.reason === "open") controller.reportCameraState("open");
      return;
    }
    const state = cameraStateForError(outcome.errorKind);
    const detail = outcome.message ?? undefined;
    if (settleCameraDirective(["open", "capture"], false, state, detail))
      return;
    controller.reportCameraState(state, detail);
  };
  useEffect(() => {
    if (!lastOpen || lastOpen.seq === handledOpenSeq.current) return;
    handledOpenSeq.current = lastOpen.seq;
    onOpenOutcome.current(lastOpen);
  }, [lastOpen]);

  // Discovery starts on request from the menu or Settings, always from the
  // first step, so it restarts immediately after any exit.
  useEffect(() => {
    const onStart = () => discovery.start(0);
    window.addEventListener(TOUR_START_EVENT, onStart);
    return () => window.removeEventListener(TOUR_START_EVENT, onStart);
  }, []);

  // Only a clear interruption pauses Discovery: a finished utterance whose
  // transcript holds real words. Speech detection alone (background sound,
  // a cough) never does. It pauses on the exact scene; Continue resumes it.
  const userSpeaking = voice.userSpeaking;
  const liveTurnId = voice.liveTurn?.id ?? null;
  const liveUserText = voice.liveTurn?.user ?? "";
  const spokenItemRef = useRef<string | null>(null);
  const pausedForItemRef = useRef<string | null>(null);
  // Push-to-talk has no speech detection: the item committed after a release
  // is the person's utterance.
  const talking = voice.talking;
  const wasTalkingRef = useRef(false);
  const awaitingTalkItemRef = useRef(false);
  const lastTurnIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (talking && !wasTalkingRef.current) {
      awaitingTalkItemRef.current = false;
      lastTurnIdRef.current = liveTurnId;
    } else if (!talking && wasTalkingRef.current) {
      awaitingTalkItemRef.current = true;
    }
    wasTalkingRef.current = talking;
  }, [talking, liveTurnId]);
  useEffect(() => {
    if (userSpeaking && liveTurnId !== null) spokenItemRef.current = liveTurnId;
    else if (
      !talking &&
      awaitingTalkItemRef.current &&
      liveTurnId !== null &&
      liveTurnId !== lastTurnIdRef.current
    ) {
      awaitingTalkItemRef.current = false;
      spokenItemRef.current = liveTurnId;
    }
  }, [userSpeaking, talking, liveTurnId]);
  useEffect(() => {
    if (userSpeaking || liveTurnId === null) return;
    if (spokenItemRef.current !== liveTurnId) return;
    if (pausedForItemRef.current === liveTurnId) return;
    if (!/[\p{L}\p{N}]/u.test(liveUserText)) return;
    pausedForItemRef.current = liveTurnId;
    discovery.pause();
  }, [userSpeaking, liveTurnId, liveUserText]);

  /** Close a focus item after its leave transition. */
  function dismiss(which: Focus, done: () => void) {
    if (reducedMotion) {
      done();
      return;
    }
    setLeaving(which);
    window.setTimeout(() => {
      setLeaving(null);
      done();
    }, LEAVE_MS);
  }

  /** Open a capability in place on the canvas; never navigates away. */
  function openCapability(capabilityKey: string) {
    setNotice(null);
    // Living Languages opens locally; the archive enforces its own access.
    if (capabilityKey !== "languages") openCapabilityWindow(capabilityKey);
    if (isRenderableCapability(capabilityKey)) {
      controller.closeOpenApp();
      setOpenCapabilityKey(capabilityKey);
      bringToFront("app");
    }
  }

  /** Hide the open app at once; it stays mounted so drafts are kept. */
  function hideApp() {
    controller.closeOpenApp();
    setOpenCapabilityKey(null);
  }

  /**
   * Close an app window; it stays mounted (hidden) so drafts are kept. The
   * X button and Kin's close both arrive here through the shared executor.
   */
  function closeApp(key: string | null) {
    if (key) {
      setClosedApps((current) =>
        current.includes(key) ? current : [...current, key],
      );
    }
    if (key !== null && key !== activeAppKey) return;
    dismiss("app", () => {
      hideApp();
      // Nothing left on the canvas: return to calm Focus Mode.
      if (!controller.activeVisual) controller.clearAmbience();
    });
  }

  /** Fade the active visual out and return the canvas to calm Focus Mode. */
  function dismissActiveVisual() {
    dismiss("visual", () => {
      // The shared visual action: clears the visual and tells Kin, no AI call.
      controller.visualActions.dismiss();
      if (activeAppKey === null) controller.clearAmbience();
    });
  }

  /** Close the camera; Kin hears the real closed state or its answer. */
  function closeCamera(detail?: string) {
    const wasOpen = vision.active;
    vision.closeCamera();
    setCameraOpen(false);
    if (settleCameraDirective(["close"], true, "closed", detail)) return;
    if (
      settleCameraDirective(
        ["open", "capture"],
        false,
        "closed",
        detail ?? "the camera was closed before the request finished",
      )
    )
      return;
    if (wasOpen) controller.reportCameraState("closed", detail);
  }

  // Discovery opens each scene's real applications in place through the usual
  // path, one primary visual at a time: the scene's first app is shown and any
  // companion app mounts hidden (ready, never stacked). A scene without apps,
  // or leaving Discovery, hides what Discovery opened, keeping drafts mounted.
  const tourOpenedAppRef = useRef<string | null>(null);
  const openTourApp = (app: TourAppKey) => {
    if (!isRenderableCapability(app)) return;
    const primary = tourSteps[getDiscoveryState().stepIndex]?.apps[0] ?? app;
    if (app !== primary) {
      setMountedApps((current) =>
        current.includes(app) ? current : [...current, app],
      );
      return;
    }
    if (app !== activeAppKey) openCapability(app);
    tourOpenedAppRef.current = app;
  };
  const closeTourApps = () => {
    const opened = tourOpenedAppRef.current;
    tourOpenedAppRef.current = null;
    if (opened && opened === activeAppKey) hideApp();
  };
  const closeTourAppsRef = useRef(closeTourApps);
  closeTourAppsRef.current = closeTourApps;
  useEffect(() => {
    if (!tourOpen) closeTourAppsRef.current();
  }, [tourOpen]);

  // Exhibition Mode, from Kin or the operator. Only administrators and
  // Exhibition-access holders may start it (the server enforces the same
  // gate); a start opens the full-screen projection on this same controller.
  const exhibitionAccess = useHasExhibitionAccess();
  const exhibitionAccessLost = exhibitionAccess.data === false;
  const setExhibitionMode = useSetExhibitionMode();
  // Full screen switches the shared conversation into the isolated Exhibition
  // visit (ProjectionMode calls enterExhibition on mount). Its own exit stops
  // Exhibition once (idempotently) and restores the administrator's previous
  // conversation, so leaving only restores the normal Living controls.
  function openProjection() {
    discovery.exit("exit");
    setMenuOpen(false);
    setProjectionOpen(true);
  }
  function exitProjection() {
    if (getDiscoveryState().active) discovery.exit("exit");
    setProjectionOpen(false);
  }
  const exhibitionDirective = controller.exhibitionDirective;
  const handledExhibitionSeq = useRef<number | null>(null);
  const exhibitionRequest = useRef<
    (action: "start" | "pause" | "resume" | "stop", context: string) => void
  >(() => undefined);
  exhibitionRequest.current = (action, context) => {
    // Without access a conversational Exhibition command neither starts a
    // session nor opens the projection.
    if (exhibitionAccess.data !== true) {
      setNotice("Exhibition Mode is not available for this account.");
      return;
    }
    setExhibitionMode.mutate(exhibitionActionOf(action, context), {
      onSuccess: (message) => {
        if (action === "start") {
          openProjection();
          return;
        }
        if (action === "stop" && projectionOpen) {
          // Clear the visitor's visit before the administrator's returns.
          if (getDiscoveryState().active) discovery.exit("exit");
          controller.reset();
          setProjectionOpen(false);
        }
        if (action === "stop") void shared.exitExhibition();
        setNotice(message);
      },
      onError: (error) => setNotice(futureConceptErrorMessage(error)),
    });
  };
  useEffect(() => {
    if (
      !exhibitionDirective?.exhibitionAction ||
      exhibitionDirective.seq === handledExhibitionSeq.current
    )
      return;
    handledExhibitionSeq.current = exhibitionDirective.seq;
    exhibitionRequest.current(
      exhibitionDirective.exhibitionAction,
      exhibitionDirective.context ?? "",
    );
  }, [exhibitionDirective]);

  // Access revoked while presenting: close the projection through its
  // existing exit (ProjectionMode's unmount restores the personal workspace).
  useEffect(() => {
    if (!exhibitionAccessLost || !projectionOpen) return;
    if (getDiscoveryState().active) discovery.exit("exit");
    setProjectionOpen(false);
  }, [exhibitionAccessLost, projectionOpen]);

  // Kin's generate_image requests: the real provider result becomes the one
  // active visual, labelled AI-generated; a failure shows its real message.
  const generateImage = useGenerateImage();
  const imageRequest = controller.imageRequest;
  const handledImageSeq = useRef<number | null>(null);
  const imageRequestRef = useRef<(prompt: string) => void>(() => undefined);
  imageRequestRef.current = (prompt) => {
    setNotice(null);
    generateImage.mutate(
      { prompt },
      {
        onSuccess: (image) => {
          if (!image.image && image.bytes.length === 0) {
            setNotice("The image was not created: it arrived without data.");
            return;
          }
          const blob =
            image.image ??
            ExternalBlob.fromBytes(
              new Uint8Array(image.bytes),
              image.contentType || "image/png",
              `${image.imageId}.png`,
            );
          const visual: StructuredVisual = {
            visualId: `generated-${image.imageId}`,
            provenance: VisualProvenance.aiGenerated,
            revision: 0n,
            updatedAt: image.generatedAt,
            content: {
              __kind__: "image",
              image: {
                title: prompt,
                caption: prompt,
                altText: prompt,
                attribution: "Created for you by an AI image model",
                futureConcept: false,
                image: blob,
                model: image.model,
                contentType: image.contentType,
              },
            },
          };
          controller.setActiveVisual(visual);
        },
        onError: (error) =>
          setNotice(
            `The image was not created: ${futureConceptErrorMessage(error)}`,
          ),
      },
    );
  };
  useEffect(() => {
    if (!imageRequest?.prompt || imageRequest.seq === handledImageSeq.current)
      return;
    handledImageSeq.current = imageRequest.seq;
    imageRequestRef.current(imageRequest.prompt);
  }, [imageRequest]);

  // Switch to Work Mode once: a repeated tap or a re-applied directive never
  // re-enters the switch. The camera is released and the preference recorded
  // synchronously, then the router switches surfaces client-side: the shared
  // conversation and its live voice (owned above the router) carry on, so
  // Kin keeps talking and nothing reconnects. Drafts are backend-owned.
  const switchingRef = useRef(false);
  function openWorkMode() {
    if (switchingRef.current) return;
    switchingRef.current = true;
    setMenuOpen(false);
    if (cameraOpen || vision.active) closeCamera("left for Work Mode");
    // The shared mode-setting navigation: records the mode, then moves.
    windowActions.execute({ kind: "switch_mode", mode: "desktop" });
    // Release the guard once navigation settles, so a blocked navigation
    // never leaves Work Mode unreachable.
    window.setTimeout(() => {
      switchingRef.current = false;
    }, 600);
  }

  /**
   * Open any app or experience by its registry key through the one shared
   * opener: window apps open in place here, experiences and pages by route.
   * Access (including Exhibition access) is checked there; the camera closes
   * first through the registered before-leave handler.
   */
  function openExperience(target: string | undefined) {
    if (!target) return;
    setMenuOpen(false);
    const result = shared.openAppByKey(target);
    if (result.status === "denied")
      setNotice(`${result.label} is not available for this account.`);
  }

  // Close the camera (and menu) before Kin or a control navigates away.
  const beforeLeaveRef = useRef<() => void>(() => undefined);
  beforeLeaveRef.current = () => {
    setMenuOpen(false);
    if (cameraOpen || vision.active) closeCamera("left Living Mode");
  };
  const { setBeforeLeave, reportOpenWindows } = controller;
  useEffect(() => {
    setBeforeLeave(() => beforeLeaveRef.current());
    return () => setBeforeLeave(null);
  }, [setBeforeLeave]);

  function openTyping() {
    setTypingOpen((open) => !open);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  /**
   * The one microphone: start or end continuous conversation. During Quiet
   * Work a tap is the explicit request to talk again, so it leaves Quiet Work
   * and starts voice on the same conversation.
   */
  function tapMic() {
    if (!voice.active && !voice.realtimeSupported) {
      if (quietWork) resumeFromQuietWork();
      setTypingOpen(true);
      window.setTimeout(() => inputRef.current?.focus(), 0);
      return;
    }
    activateCompanion();
  }

  function submitDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draft.trim();
    if (message.length === 0) return;
    setDraft("");
    setTypingOpen(false);
    // A typed question interrupts Discovery on the same step.
    discovery.pause();
    sendMessage(message);
  }

  // The latest typed answer is shown immediately and replaced in place once a
  // newer stored answer arrives.
  const latestAnswer = controller.latestAnswer;
  const displayTurns = useMemo(() => {
    if (!latestAnswer) return turnViews;
    const newerStored = turnViews.some(
      (turn) =>
        turn.speaker === "sidekick" &&
        (latestAnswer.afterTurnId === null ||
          turn.id > latestAnswer.afterTurnId),
    );
    if (newerStored) return turnViews;
    // The same answer already stored (compared as clean text) is shown once.
    const answerText = cleanMessageText(latestAnswer.text);
    for (let i = turnViews.length - 1; i >= 0; i--) {
      const turn = turnViews[i];
      if (turn.speaker !== "sidekick") continue;
      if (answerText.length > 0 && cleanMessageText(turn.text) === answerText)
        return turnViews;
      break;
    }
    const base = BigInt(latestAnswer.seq) * 2n;
    const shared: Omit<SidekickTurnView, "id" | "speaker" | "text" | "origin"> =
      {
        components: [],
        answerSource: AnswerSource.inference,
        fallbackCause: null,
        answeredByModel: true,
        answeredByFallback: false,
        blocked: false,
        limitReached: false,
        proposedActions: [],
      };
    return [
      ...turnViews,
      {
        ...shared,
        id: -base - 1n,
        speaker: "user",
        text: latestAnswer.userText,
        origin: null,
        answeredByModel: false,
      },
      {
        ...shared,
        id: -base,
        speaker: "sidekick",
        text: latestAnswer.text,
        origin: "activeModel",
      },
    ] satisfies SidekickTurnView[];
  }, [turnViews, latestAnswer]);

  // Only the latest exchange is shown; Earlier turns lives in the menu.
  const { activeTurn, latestUser } = useMemo(() => {
    let answer: SidekickTurnView | null = null;
    let user: SidekickTurnView | null = null;
    for (let i = displayTurns.length - 1; i >= 0; i--) {
      const turn = displayTurns[i];
      if (!answer && turn.speaker === "sidekick") answer = turn;
      if (!user && turn.speaker === "user") user = turn;
      if (answer && user) break;
    }
    return { activeTurn: answer, latestUser: user };
  }, [displayTurns]);

  // The live spoken turn is keyed by the provider's item/response id and
  // updates in place until its stored turn arrives; never compared by text.
  // While research really runs, Kin's partial words are held back so the turn
  // shows exactly one answer: the finished one.
  const researching =
    controller.researchStep === "searching" ||
    controller.researchStep === "reading";
  const rawLiveTurn =
    voice.active &&
    voice.liveTurn &&
    !voice.liveTurn.stored &&
    (voice.liveTurn.user || voice.liveTurn.assistant)
      ? voice.liveTurn
      : null;
  const liveTurn =
    rawLiveTurn && researching && rawLiveTurn.assistant
      ? rawLiveTurn.user
        ? { ...rawLiveTurn, assistant: "" }
        : null
      : rawLiveTurn;
  // Push-to-talk: the live session is in push-to-talk (a hold switched it, or
  // the Kin settings default); the next tap returns it to hands-free.
  const holdToTalk = voice.active && voice.pushToTalk && !quietWork;
  // The one mic button: a tap keeps today's behavior, a press-and-hold talks
  // in push-to-talk on the same session. A session the press needs starts
  // inside the gesture so the microphone and playback unlock there.
  const startedOnPress = useRef(false);
  const micGesture = useTapHold({
    onPressStart: () => {
      startedOnPress.current = false;
      if (voice.active) return;
      startedOnPress.current = true;
      tapMic();
    },
    onTap: () => {
      if (voice.audioBlocked) voice.resumeAudio();
      if (startedOnPress.current) {
        startedOnPress.current = false;
        return;
      }
      if (voice.active && voice.pushToTalk) voice.switchToHandsFree();
      else tapMic();
    },
    onHoldStart: () => voice.beginTalk(),
    onHoldEnd: () => {
      startedOnPress.current = false;
      voice.endTalk();
      if (voice.audioBlocked) voice.resumeAudio();
    },
  });
  // The saved state always comes from the backend's decision for the latest
  // exchange (voice or typed). Intentional non-retention (transcripts off) is
  // the person's choice, never an error; only a genuine failure is noted.
  const lastSave = controller.lastSave;
  const saveNote =
    lastSave && !lastSave.saved && !lastSave.intentional && !isPending
      ? lastSave.message
      : null;
  // People suggestions are re-read after each completed exchange.
  const [exchangeCount, setExchangeCount] = useState(0);
  useEffect(() => {
    if (lastSave) setExchangeCount((count) => count + 1);
  }, [lastSave]);
  const peopleRefreshKey = `${latestAnswer?.seq ?? "none"}:${exchangeCount}`;
  const answerKey = activeTurn ? activeTurn.id.toString() : "resting";
  const viewportKey = liveTurn ? "live-voice" : answerKey;
  const hasViewportContent = activeTurn !== null || isPending || !!liveTurn;
  const showLegacyVisuals =
    visuals.length > 0 &&
    dismissedVisualKey !== answerKey &&
    !liveTurn &&
    !activeVisual;
  useEffect(() => {
    if (showLegacyVisuals) bringToFront("legacy");
  }, [showLegacyVisuals, bringToFront]);

  // The single focus slot: the most recently opened item that is still
  // present, otherwise the first present one by priority.
  const present: Record<Focus, boolean> = {
    camera: cameraOpen,
    app: activeAppKey !== null,
    visual: activeVisual !== null,
    productivity: productivityView !== null,
    legacy: showLegacyVisuals,
  };
  const focus: Focus | null =
    [...focusOrder].reverse().find((item) => present[item]) ??
    FOCUS_PRIORITY.find((item) => present[item]) ??
    null;
  const compact = focus !== null;

  // Kin hears every mounted in-place app that is still open (shown, hidden
  // behind another focus item or minimized), with the visible one first as
  // the focused app. Closed windows stay mounted only to keep drafts.
  const visibleAppKey =
    focus === "app" && activeAppKey !== null && !appsMasked
      ? activeAppKey
      : null;
  const openWindowsKey = appsMasked
    ? ""
    : [
        ...(visibleAppKey ? [visibleAppKey] : []),
        ...mountedApps.filter(
          (key) => key !== visibleAppKey && !closedApps.includes(key),
        ),
      ].join("|");
  useEffect(() => {
    reportOpenWindows(openWindowsKey ? openWindowsKey.split("|") : []);
  }, [reportOpenWindows, openWindowsKey]);
  useEffect(() => () => reportOpenWindows([]), [reportOpenWindows]);

  // The active visual's direct controls (no AI request).
  const { visualActions, visualExpanded } = controller;
  const visualExpandedShown = visualExpanded && focus === "visual";
  const relatedAppKey = activeVisual ? relatedAppOf(activeVisual) : null;
  const relatedTarget = relatedAppKey
    ? resolveOpenTarget(relatedAppKey)
    : undefined;
  useEffect(() => {
    if (!visualExpandedShown) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") visualActions.expand(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visualExpandedShown, visualActions]);
  /** Run a direct visual open, showing a refusal when it opened nothing. */
  function runVisualOpen(open: () => { status: string; label: string }) {
    const result = open();
    if (result.status === "denied" || result.status === "unknown")
      setNotice(`${result.label} is not available for this account.`);
  }
  // The orb follows only the controller's real voice, text and tool events.
  const orbState = controller.orbState;
  const orbCaption = orbCaptionFor(orbState, controller.restReason);
  // The existing avatar CSS knows resting, listening, thinking and speaking;
  // the finer real-event activity travels in data-activity.
  const kinState =
    orbState === "listening" || orbState === "speaking" || orbState === "quiet"
      ? orbState
      : orbState === "thinking" ||
          orbState === "working" ||
          orbState === "searching" ||
          orbState === "reading" ||
          orbState === "preparing"
        ? "thinking"
        : orbState === "resting" && displayTurns.length === 0
          ? undefined
          : "resting";

  const voiceNotice = voice.realtimeNotice ?? voice.error ?? null;
  // Onboarding appears only from real loaded settings and stays until
  // finished or skipped; it can be reopened without resetting anything.
  const showOnboarding =
    kinSettings.loaded &&
    (getToKnowOpen ||
      (!onboardingClosed &&
        kinSettings.settings.onboarding === KinOnboardingStatus.notStarted));
  const closeOnboarding = useCallback(() => {
    setOnboardingClosed(true);
    setGetToKnowOpen(false);
  }, []);
  const closeHistory = useCallback(() => setHistoryOpen(false), []);

  // Any open sheet hides the dock and composer so nothing paints over it.
  // Discovery sits above the dock instead, so the mic, typing, camera and
  // Quiet Work stay reachable while it plays or is paused.
  const overlayOpen = menuOpen || historyOpen || showOnboarding;

  const ambience = controller.ambience;
  const scene = ambientScene(
    SCENES[kin.environment] ?? "riverbank",
    ambience?.scene,
    dynamicVisuals.enabled,
  );
  const showGreeting =
    welcome.ready &&
    !controller.hasConversation &&
    !quietWork &&
    !showOnboarding &&
    !compact;
  const activeVisualMasked =
    masking.masked &&
    activeVisual !== null &&
    visualProvenance(activeVisual) === VisualProvenance.record;

  // React to each new interface directive from Kin exactly once. While the
  // Living page hosts window directives (livingHostsWindowDirectives), this
  // handler is their one executor, routed through the shared window executor
  // so the result matches the X/minimize buttons; the controller only checks
  // the screen and confirms to Kin once it has really changed.
  const lastDirectiveSeq = useRef<number | null>(null);
  const handleDirective = useRef<(directive: InterfaceDirective) => void>(
    () => undefined,
  );
  handleDirective.current = (directive) => {
    switch (directive.name) {
      case "window_control": {
        const app = directive.app;
        if (directive.action === "open") {
          const target = app ?? mountedApps[mountedApps.length - 1];
          if (target) openCapability(target);
          return;
        }
        if (directive.action === "restore") {
          const target = app ?? mountedApps[mountedApps.length - 1];
          if (!target) return;
          windowActions.execute({ kind: "restore", app: target });
          // Shown through the one shared opener so Kin sees it focused.
          const shown = shared.openAppByKey(target);
          if (shown.status === "denied" || shown.status === "unknown")
            openCapability(target);
          return;
        }
        if (directive.action === "minimize") {
          const target = app ?? activeAppKey;
          if (!target) return;
          windowActions.execute({ kind: "minimize", app: target });
          // Like the minimize button, the window stays as its restorable
          // title bar; it is held on the canvas rather than as Kin's open app.
          if (target === activeAppKey && openAppDirective?.app === target) {
            controller.closeOpenApp();
            setOpenCapabilityKey(target);
          }
          return;
        }
        if (directive.action === "close") {
          const target = app ?? activeAppKey;
          const action: WindowAction = {
            kind: "close",
            app: target ?? undefined,
            onClose: () => closeApp(target),
          };
          windowActions.execute(action);
        }
        return;
      }
      case "return_to_canvas":
        windowActions.execute({ kind: "return_to_canvas" });
        hideApp();
        setProductivityView(null);
        if (cameraOpen) closeCamera();
        setDismissedVisualKey(answerKey);
        return;
      case "close_visual":
        setDismissedVisualKey(answerKey);
        return;
      case "switch_mode":
        // Already on the Living canvas: only Work Mode is a change here.
        if (directive.mode !== "living") openWorkMode();
        return;
      case "open_app":
        openExperience(directive.app);
        return;
      case "open_get_to_know_me":
        setGetToKnowOpen(true);
        return;
      default:
        return;
    }
  };
  useEffect(() => {
    if (!interfaceDirective) return;
    if (interfaceDirective.seq === lastDirectiveSeq.current) return;
    lastDirectiveSeq.current = interfaceDirective.seq;
    handleDirective.current(interfaceDirective);
  }, [interfaceDirective]);

  const voiceFailed = voice.failure !== null;

  return (
    <div
      data-ocid="page.living"
      data-scene={scene}
      data-visuals={dynamicVisuals.enabled ? "on" : "off"}
      data-mood={dynamicVisuals.enabled ? ambience?.mood : undefined}
      data-quiet={quietWork ? "true" : "false"}
      data-exhibition={projectionOpen ? "true" : "false"}
      className={`sov-shell sov-canvas ${lowBandwidth ? "living-low-bandwidth" : ""}`}
    >
      <header className="sov-header">
        <div className="flex min-w-0 items-center gap-3">
          <span className="sov-wordmark shrink-0" data-ocid="living.wordmark">
            SOV
          </span>
          {!projectionOpen && !inExhibition ? (
            <LocalClock context={localContext} />
          ) : null}
        </div>
        <OverflowSheet
          kin={kin}
          signedIn
          onOpenProductivity={(view) => setProductivityView(view)}
          onOpenFiles={() => openCapability("files")}
          onOpenTranscripts={() => setHistoryOpen(true)}
          onOpenWorkMode={openWorkMode}
          onStartTour={requestTour}
          onOpenGetToKnowMe={() => setGetToKnowOpen(true)}
          onOpenChange={setMenuOpen}
        />
      </header>

      <main
        className="sov-stage"
        data-compact={compact ? "true" : "false"}
        data-ocid="living.stage"
      >
        <div className="sov-orb">
          <div
            data-ocid="living.companion"
            className="inline-flex rounded-full"
          >
            <OrbActivityLayer
              activity={orbState}
              sessionReady={controller.listeningReady}
              levels={voice.levels}
              reducedMotion={reducedMotion || lowBandwidth}
            >
              <div
                className="sov-kin"
                data-avatar={AVATARS[kin.avatar] ?? "pebble"}
                data-state={kinState}
                data-activity={orbState}
                data-ocid="living.kin"
                aria-hidden="true"
              />
            </OrbActivityLayer>
          </div>
          <p className="sov-kin-name">{kinName}</p>
          <p className="sr-only" aria-live="polite">
            {orbCaption ? `${kinName}: ${orbCaption}` : ""}
          </p>
          {orbCaption && orbState !== "quiet" ? (
            <p
              className="text-sm text-[oklch(var(--living-muted))]"
              data-activity={orbState}
              data-ocid={
                orbState === "connecting" || orbState === "reconnecting"
                  ? "living.voice.connecting_state"
                  : "living.voice.activity_caption"
              }
            >
              {orbCaption}
            </p>
          ) : null}
          {quietWork ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span
                className="sov-quiet-pill"
                data-ocid="living.quiet_work.pill"
              >
                <Moon className="size-4" aria-hidden="true" />
                Quiet Work
              </span>
              <button
                type="button"
                onClick={resumeFromQuietWork}
                data-ocid="living.quiet_work.resume_button"
                className="sov-notice-action inline-flex items-center gap-1.5"
              >
                <Play className="size-4" aria-hidden="true" />
                Resume
              </button>
            </div>
          ) : null}
        </div>

        <WordStage
          phrases={ambience?.phrases ?? []}
          playKey={controller.ambienceSeq}
          mood={ambience?.mood}
          enabled={dynamicVisuals.enabled}
          greetingName={welcome.name}
          welcomeLine={welcome.reflection}
          showGreeting={showGreeting}
          onExplore={(word) => {
            // Opens the archive in place at the word's entry; never navigates.
            controller.openLanguageArchive(word.nationId, word.entryId);
            openCapability("languages");
          }}
        />
        {controller.dictionaryWord && !projectionOpen && !inExhibition ? (
          <div className="flex justify-center">
            <button
              type="button"
              data-ocid="living.dictionary.my_words_button"
              onClick={() => runVisualOpen(visualActions.openMyWords)}
              className="sov-notice-action inline-flex items-center gap-1.5"
            >
              <BookOpen className="size-4" aria-hidden="true" />
              My words
            </button>
          </div>
        ) : null}

        <div className="sov-focus" data-ocid="living.focus_slot">
          {voice.audioBlocked ? (
            <button
              type="button"
              onClick={voice.resumeAudio}
              data-ocid="living.play_audio_button"
              className="sov-notice-action"
            >
              Play {kinName}'s voice
            </button>
          ) : null}

          <div className="w-full max-w-[34rem] empty:hidden">
            <ExternalAiDisclosureNotice signedIn />
          </div>

          <DueNotice controller={dueNotices} />

          {generateImage.isPending ? (
            <p
              className="text-sm text-[oklch(var(--living-muted))]"
              aria-live="polite"
              data-ocid="living.image.loading_state"
            >
              Creating the image…
            </p>
          ) : null}

          {voiceFailed ? (
            <div
              className="flex w-full max-w-[34rem] flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-sm text-[oklch(var(--living-muted))]"
              aria-live="polite"
              data-ocid="living.voice_failure"
            >
              <span className="min-w-0">
                {voice.failure?.kind ===
                RealtimeFailureKind.geographicRestriction
                  ? "Voice isn't offered in your region yet — you can type."
                  : voice.failure?.stage
                    ? `Voice couldn't connect (${voice.failure.stage}): ${voice.failure.summary}`
                    : (voice.failure?.summary ?? "Voice couldn't start.")}
              </span>
              <button
                type="button"
                onClick={tapMic}
                data-ocid="living.voice_retry_button"
                className="sov-notice-action inline-flex items-center gap-1.5"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Retry
              </button>
              <EmbeddedPreviewNotice ocid="living.voice.open_in_browser_link" />
            </div>
          ) : null}

          {activeNotice || (voiceNotice && !voiceFailed) ? (
            <div
              className="sov-notice-compact"
              aria-live="polite"
              data-ocid="living.notice"
            >
              <p title={activeNotice ?? voiceNotice ?? undefined}>
                {activeNotice ?? voiceNotice}
              </p>
              {controller.personalContextError ? (
                <button
                  type="button"
                  aria-label="Retry"
                  onClick={() => void controller.retryPersonalContext()}
                  data-ocid="living.notice.retry_button"
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                </button>
              ) : null}
              {!notice && controller.researchRetryTopic ? (
                <button
                  type="button"
                  aria-label="Retry research"
                  onClick={() => {
                    const topic = controller.researchRetryTopic;
                    if (topic) controller.retryResearch(topic);
                  }}
                  data-ocid="living.notice.research_retry_button"
                >
                  <RefreshCw className="size-4" aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                aria-label="Dismiss notice"
                onClick={() => {
                  setNotice(null);
                  controller.setNotice(null);
                }}
                data-ocid="living.notice.dismiss_button"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          {controller.pendingActions.length > 0 ? (
            <div className="flex w-full max-w-[34rem] flex-col gap-2">
              {controller.pendingActions.map((action) => (
                <ActionGate
                  key={action.capabilityKey}
                  action={action}
                  confirming={confirmingKey === action.capabilityKey}
                  onConfirm={() => confirmAction(action)}
                  onCancel={() => declineAction(action)}
                />
              ))}
            </div>
          ) : null}

          {controller.completion ? (
            <div
              className="sov-notice w-full max-w-[34rem]"
              aria-live="polite"
              data-ocid="living.completion.success_state"
            >
              <p className="flex items-start gap-2 break-words text-sm leading-relaxed">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-live))]"
                  aria-hidden="true"
                />
                <span className="min-w-0">{controller.completion}</span>
              </p>
              <div className="sov-notice-actions">
                <button
                  type="button"
                  onClick={controller.clearCompletion}
                  data-ocid="living.completion.dismiss_button"
                  className="sov-notice-action"
                >
                  Got it
                </button>
              </div>
            </div>
          ) : null}

          {controller.relationshipMemory &&
          !quietWork &&
          !masking.masked &&
          focus === null ? (
            <PeopleSuggestionPrompt refreshKey={peopleRefreshKey} />
          ) : null}

          {/* The caption stays available while a visual or app is active;
              only the resting line steps aside then. */}
          <div
            className="w-full max-w-[34rem]"
            hidden={focus !== null && !hasViewportContent}
          >
            <ConversationSurface
              contentKey={viewportKey}
              hasContent={hasViewportContent}
              restingMessage={`${kinName} is here. Tap the microphone to talk, or type.`}
              onRetryResearch={controller.retryResearch}
            >
              <div className="sov-captions" aria-live="polite">
                {liveTurn ? (
                  <>
                    {liveTurn.user ? (
                      <Caption
                        speaker="you"
                        label="You"
                        ocid="living.live_user_transcript"
                      >
                        {cleanMessageText(liveTurn.user)}
                      </Caption>
                    ) : null}
                    {liveTurn.assistant ? (
                      <Caption
                        speaker="kin"
                        label={kinName}
                        ocid="living.live_assistant_transcript"
                      >
                        <LinkifiedText text={liveTurn.assistant} />
                      </Caption>
                    ) : null}
                  </>
                ) : (
                  <>
                    {latestUser ? (
                      <Caption
                        speaker="you"
                        label="You"
                        ocid="living.caption.you"
                      >
                        {cleanMessageText(latestUser.text)}
                      </Caption>
                    ) : null}
                    {isPending ? (
                      <Caption
                        speaker="kin"
                        label={kinName}
                        ocid="living.loading_state"
                      >
                        {controller.researchStep ? orbCaption : "Thinking…"}
                      </Caption>
                    ) : activeTurn?.text ? (
                      <Caption
                        speaker="kin"
                        label={kinName}
                        ocid="living.caption.kin"
                      >
                        <span className="whitespace-pre-wrap">
                          <LinkifiedText text={activeTurn.text} />
                        </span>
                      </Caption>
                    ) : null}
                    {!isPending && activeTurn
                      ? activeTurn.components.map((descriptor, index) => (
                          <FluidComponent
                            key={`${activeTurn.id.toString()}-${descriptor.componentKind}-${index.toString()}`}
                            descriptor={descriptor}
                            persisted
                            onOpenCapability={openCapability}
                          />
                        ))
                      : null}
                  </>
                )}
                {saveNote ? (
                  <p
                    className="text-xs text-[oklch(var(--living-muted))]"
                    data-ocid="living.save_state"
                  >
                    {saveNote}
                  </p>
                ) : null}
              </div>
            </ConversationSurface>
          </div>

          {focus === "visual" && activeVisual ? (
            <div
              data-ocid="living.active_visual"
              data-expanded={visualExpandedShown ? "true" : "false"}
              className={`w-full ${leaving === "visual" ? "animate-sov-emerge-out" : "animate-sov-emerge-in"} ${
                visualExpandedShown
                  ? "rounded-2xl bg-[oklch(var(--living-ground-deep)/0.97)] px-3 py-3"
                  : ""
              }`}
            >
              {activeVisualMasked ? (
                <MaskedRecord label="This record" />
              ) : (
                <div className="mx-auto flex w-full max-w-5xl flex-col gap-1">
                  <FluidVisualActions
                    title="this visual"
                    expanded={visualExpandedShown}
                    onExpandChange={visualActions.expand}
                    openLabel={relatedTarget?.label}
                    onOpenApp={
                      relatedTarget
                        ? () =>
                            runVisualOpen(() =>
                              visualActions.openRelatedApp(relatedTarget.key),
                            )
                        : undefined
                    }
                    onMyWords={
                      isLanguageVisual(activeVisual)
                        ? () => runVisualOpen(visualActions.openMyWords)
                        : undefined
                    }
                  />
                  <StructuredVisualView
                    key={activeVisual.visualId}
                    visual={activeVisual}
                    onChange={controller.setActiveVisual}
                    onDismiss={dismissActiveVisual}
                    onRetryResearch={controller.retryResearch}
                  />
                </div>
              )}
            </div>
          ) : null}

          {focus === "legacy" ? (
            <EmergeFrame
              title={visuals[0]?.title || "Visual"}
              leaving={leaving === "legacy"}
              onDismiss={() =>
                dismiss("legacy", () => setDismissedVisualKey(answerKey))
              }
              ocid="living.visual"
            >
              <div className="flex flex-col gap-3">
                {visuals.map((visual, index) => (
                  <VisualView
                    key={`${answerKey}-visual-${visual.kind}-${index.toString()}`}
                    descriptor={visual}
                    nation={saveNation}
                  />
                ))}
              </div>
            </EmergeFrame>
          ) : null}

          {focus === "productivity" && productivityView ? (
            <div
              className={`w-full ${leaving === "productivity" ? "animate-sov-emerge-out" : ""}`}
            >
              <ProductivityPanel
                view={productivityView}
                onViewChange={setProductivityView}
                onClose={() =>
                  dismiss("productivity", () => setProductivityView(null))
                }
              />
            </div>
          ) : null}

          {focus === "app" && appsMasked ? (
            <div className="w-full">
              <MaskedRecord label="This application" />
            </div>
          ) : null}
          {mountedApps.map((key) => (
            <div
              key={key}
              data-exhibition-keep
              hidden={focus !== "app" || key !== activeAppKey || appsMasked}
              className={`w-full ${leaving === "app" ? "animate-sov-emerge-out" : "animate-sov-emerge-in"}`}
            >
              <InPlaceAppWindow
                capabilityKey={key}
                nation={nationId}
                directive={
                  openAppDirective && openAppDirective.app === key
                    ? openAppDirective
                    : null
                }
                canEdit={canEditApps}
                onClose={() => closeApp(key)}
              />
            </div>
          ))}

          {focus === "camera" ? (
            <EmergeFrame
              title="Camera"
              leaving={leaving === "camera"}
              onDismiss={() => dismiss("camera", closeCamera)}
              ocid="living.camera"
            >
              {!vision.consentGranted ? (
                <div className="flex flex-col gap-3">
                  <p className="text-sm leading-relaxed text-[oklch(var(--living-muted))]">
                    The camera opens only with your consent. Nothing is recorded
                    or kept until you choose to capture.
                  </p>
                  <button
                    type="button"
                    data-ocid="living.camera_consent_button"
                    onClick={vision.grantConsent}
                    className="sov-notice-action inline-flex items-center justify-center gap-2 self-start"
                  >
                    <ShieldCheck className="size-4" aria-hidden="true" />
                    Allow camera
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="sov-camera w-full">
                    <video
                      ref={vision.videoRef}
                      muted
                      playsInline
                      aria-label="Live camera preview"
                    />
                    {vision.active ? (
                      <span
                        data-ocid="living.recording_indicator"
                        className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-destructive px-2 py-1 text-[0.62rem] font-semibold uppercase tracking-wider text-destructive-foreground"
                      >
                        <span className="size-2 rounded-full bg-current" />
                        Camera on
                      </span>
                    ) : null}
                    {vision.starting ? (
                      <output
                        data-ocid="living.camera.loading_state"
                        className="absolute inset-0 flex items-center justify-center text-sm text-[oklch(var(--living-muted))]"
                      >
                        Opening camera…
                      </output>
                    ) : null}
                    {vision.active && vision.canSwitch ? (
                      <button
                        type="button"
                        aria-label="Switch camera"
                        disabled={vision.starting}
                        onClick={() => void vision.switchCamera()}
                        data-ocid="living.camera.switch_button"
                        className="sov-control absolute right-2 top-2"
                      >
                        <SwitchCamera className="size-5" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>

                  {vision.error ? (
                    <div
                      className="sov-notice"
                      aria-live="polite"
                      data-ocid="living.camera.error_state"
                    >
                      <p className="text-sm font-semibold">
                        {vision.errorKind === "denied"
                          ? "Camera access is blocked"
                          : vision.errorKind === "missing"
                            ? "No camera found"
                            : "The camera could not start"}
                      </p>
                      <p className="mt-1 break-words text-sm leading-relaxed">
                        {vision.error}
                      </p>
                      <div className="sov-notice-actions">
                        <button
                          type="button"
                          onClick={() => void vision.openCamera()}
                          data-ocid="living.camera.retry_button"
                          className="sov-notice-action inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className="size-4" aria-hidden="true" />
                          Try again
                        </button>
                        <EmbeddedPreviewNotice ocid="living.camera.open_in_browser_link" />
                      </div>
                    </div>
                  ) : null}

                  {vision.active ? (
                    <button
                      type="button"
                      onClick={() => void captureAndShare()}
                      disabled={captureBusy || vision.starting}
                      data-ocid="living.camera.capture_button"
                      className="sov-notice-action inline-flex items-center justify-center gap-2 self-center font-semibold"
                    >
                      <Aperture className="size-4" aria-hidden="true" />
                      {captureBusy
                        ? `${kinName} is looking…`
                        : imageAvailable || controller.voiceImageReady
                          ? `Capture and ask ${kinName}`
                          : "Capture photo"}
                    </button>
                  ) : null}
                  {vision.active &&
                  !imageAvailable &&
                  !controller.voiceImageReady &&
                  !imageAvailability.isLoading ? (
                    <p
                      className="text-center text-sm text-[oklch(var(--living-muted))]"
                      data-ocid="living.camera.unavailable_state"
                    >
                      Image understanding isn't available yet. Photos stay on
                      your device.
                    </p>
                  ) : null}

                  {capturedPhoto && capturedUrl ? (
                    <figure
                      className="flex items-center gap-3"
                      data-ocid="living.camera.captured_photo"
                    >
                      <img
                        src={capturedUrl}
                        alt="The captured original"
                        className="size-16 shrink-0 rounded-md object-cover"
                      />
                      <figcaption className="min-w-0 text-xs text-[oklch(var(--living-muted))]">
                        {capturedPhoto.width}×{capturedPhoto.height} ·{" "}
                        {Math.max(1, Math.round(capturedPhoto.byteSize / 1024))}{" "}
                        KB ·{" "}
                        {new Date(
                          capturedPhoto.capturedAtMs,
                        ).toLocaleTimeString()}{" "}
                        ·{" "}
                        <a
                          href={capturedUrl}
                          download={`photo-${capturedPhoto.capturedAtMs}.jpg`}
                          data-ocid="living.camera.download_link"
                          className="underline underline-offset-2"
                        >
                          Save original
                        </a>
                      </figcaption>
                    </figure>
                  ) : null}

                  {cameraReply ? (
                    <Caption
                      speaker="kin"
                      label={kinName}
                      ocid="living.camera.reply"
                    >
                      <span className="whitespace-pre-wrap">{cameraReply}</span>
                    </Caption>
                  ) : null}
                </div>
              )}
            </EmergeFrame>
          ) : null}
        </div>
      </main>

      <footer className="sov-footer">
        {!overlayOpen && typingOpen ? (
          <form
            onSubmit={submitDraft}
            data-ocid="living.composer"
            className="living-composer w-full max-w-[34rem]"
          >
            <label htmlFor="living-message" className="sr-only">
              Message {kinName}
            </label>
            <textarea
              id="living-message"
              ref={inputRef}
              data-ocid="living.input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              rows={1}
              placeholder={`Message ${kinName}…`}
              className="living-input"
            />
            <button
              type="submit"
              data-ocid="living.send_button"
              aria-label="Send message"
              disabled={draft.trim().length === 0}
              className="living-send living-focus"
            >
              Send
            </button>
          </form>
        ) : null}

        {!overlayOpen ? (
          <nav
            className="sov-dock"
            aria-label="Conversation controls"
            data-ocid="living.controls"
          >
            <button
              type="button"
              data-ocid="living.typing_button"
              aria-label="Type a message"
              aria-pressed={typingOpen}
              onClick={openTyping}
              className="sov-control"
            >
              <Keyboard className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-ocid="living.mic_button"
              data-live={controller.listeningReady ? "true" : "false"}
              data-talking={voice.talking ? "true" : "false"}
              aria-pressed={holdToTalk ? voice.talking : voice.active}
              aria-label={
                quietWork
                  ? "Resume conversation"
                  : holdToTalk
                    ? "Hold to talk, tap for hands-free"
                    : voice.active
                      ? "End conversation"
                      : `Talk with ${kinName}`
              }
              {...(quietWork ? { onClick: tapMic } : micGesture)}
              className="sov-mic touch-none select-none [-webkit-touch-callout:none] [-webkit-user-select:none]"
            >
              {quietWork ? (
                <MicOff className="size-6" aria-hidden="true" />
              ) : (
                <Mic className="size-6" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              data-ocid="living.camera_button"
              aria-label={cameraOpen ? "Close camera" : "Open camera"}
              aria-pressed={cameraOpen}
              disabled={!vision.cameraSupported}
              onClick={() => (cameraOpen ? closeCamera() : setCameraOpen(true))}
              className="sov-control disabled:opacity-40"
            >
              <Camera className="size-5" aria-hidden="true" />
            </button>
            {holdToTalk ? (
              <button
                type="button"
                data-ocid="living.end_conversation_button"
                aria-label="End conversation"
                onClick={() => voice.stop()}
                className="sov-control"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              data-ocid="living.quiet_work.toggle"
              aria-label={quietWork ? "Resume from Quiet Work" : "Quiet Work"}
              aria-pressed={quietWork}
              onClick={quietWork ? resumeFromQuietWork : enterQuietWork}
              className="sov-control"
            >
              <Moon className="size-5" aria-hidden="true" />
            </button>
          </nav>
        ) : (
          <div className="h-[max(0.75rem,env(safe-area-inset-bottom))]" />
        )}
      </footer>

      {projectionOpen ? null : (
        <ConversationHistory
          open={historyOpen}
          onClose={closeHistory}
          onResume={controller.resumeConversation}
          onStartNew={controller.startNewConversation}
        />
      )}

      {showOnboarding && !projectionOpen ? (
        <KinOnboarding open onClose={closeOnboarding} />
      ) : null}

      {tourOpen && !projectionOpen && !overlayOpen ? (
        <GuidedDiscoveryPlayer
          surface="living"
          voice={voice}
          quietWork={quietWork}
          openApp={openTourApp}
          closeApps={closeTourApps}
          lifted={typingOpen}
          onAskCompanion={() => {
            setTypingOpen(true);
            window.setTimeout(() => inputRef.current?.focus(), 0);
          }}
        />
      ) : null}

      {projectionOpen ? (
        <ProjectionMode
          onExit={exitProjection}
          openApp={openTourApp}
          closeApps={closeTourApps}
        />
      ) : null}
    </div>
  );
}
