import {
  ActionConfirmationState,
  AnswerSource,
  AnswerSource__1,
  type AudioRoute,
  type AwarenessToolResult,
  type CanvasContext,
  type CapabilityDescriptor,
  type CapabilityInvocation,
  type CapabilityReport,
  type ChatAnswerResult,
  type ClearMemoryResult,
  type ControlWord,
  type ConversationContext,
  type ConversationListResult,
  ConversationOwnership,
  type ConversationResult,
  type ConversationResume,
  type ConversationSummaryResult,
  type ConversationTurn,
  type ConversationTurnsResult,
  type ConversationalOnboardingPlan,
  type ExhibitionTurnContext,
  type Explanation,
  type ExternalConnection,
  type ExternalConnectionId,
  FallbackReason,
  type GatewayResponse,
  type InferenceQuotaSettings,
  type InferenceQuotaStatus,
  type InferenceUsageRecord,
  type IntelligenceSurface,
  type KinChatResult,
  LivingProfileCategory,
  type LivingProfileFactView,
  type MemoryEntry,
  type MemoryEntryId,
  type MemoryKind,
  type MemoryResult,
  type MemoryScope,
  MemorySource,
  type Nation,
  type NationId,
  type NationSwitchResult,
  type OnboardingKind,
  type OnboardingPath,
  type OnboardingSessionId,
  type OpenLivingWindowResult,
  type PersonalContext,
  type ProfileFact,
  type ProfileFactId,
  type ProposedAction,
  type RealtimeContinuity,
  type RealtimeErrorClearResult,
  type RealtimeExchange,
  type RealtimeExchangeResult,
  type RealtimeImageSupport,
  type RealtimeSessionConsentResult,
  type RealtimeSessionResult,
  type RealtimeToolResult,
  type RealtimeVoiceResult,
  type RealtimeVoiceStatus,
  type Recommendation__1,
  type ResumeConversationResult,
  type RetentionConsent,
  type RetentionConsentResult,
  type RetentionDecisionResult,
  RetentionSwitch,
  type RollingSummaryResult,
  type SaveVisualResult,
  type SidekickConnectionStatus,
  type SidekickConversationId,
  type SidekickSpeaker,
  type SystemAwarenessReport,
  type VisitContext,
  type VoiceSessionReportResult,
  type VoiceSessionStatus,
  type WindowEdit,
  type WindowSyncResult,
  type WorkflowPlanId,
  type backendInterface,
  createActor,
} from "@/backend";
import {
  createActorWithConfig,
  useInternetIdentity,
} from "@caffeineai/core-infrastructure";
import { ExternalBlob } from "@caffeineai/object-storage";
import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";

/** How long a call waits for the signed-in actor before reporting it. */
const ACTOR_WAIT_MS = 15_000;

/**
 * The backend actor for the current identity, read from the same cached actor
 * query the platform's `useActor` builds (same key, same construction), but
 * without its mount effect that invalidates and refetches every cached query.
 * Personal hooks mount dozens of observers at once (the Memory sheet alone
 * mounts ~40); with `useActor` each mount refetched the whole cache and
 * exhausted the browser tab. Identity changes are handled by
 * `useIdentityCacheGuard` and by principal-scoped query keys instead.
 */
export function useSharedActor(): {
  actor: backendInterface | null;
  isFetching: boolean;
} {
  const { identity, isAuthenticated } = useInternetIdentity();
  const query = useQuery({
    queryKey: ["actor", identity?.getPrincipal().toString()],
    queryFn: async (): Promise<backendInterface> => {
      if (!isAuthenticated || !identity) {
        return createActorWithConfig(createActor);
      }
      return createActorWithConfig(createActor, {
        agentOptions: { identity },
      });
    },
    staleTime: Number.POSITIVE_INFINITY,
  });
  return { actor: query.data ?? null, isFetching: query.isFetching };
}

/** The signed-in principal as text, or "visitor" when signed out. */
export function usePrincipalScope(): string {
  const { identity, isAuthenticated } = useInternetIdentity();
  if (!isAuthenticated || !identity) return "visitor";
  return identity.getPrincipal().toText();
}

/** Query roots that hold one person's private data. */
const PERSONAL_QUERY_ROOTS = new Set(["engine", "knowledge", "people"]);

/** The last signed-in principal each query cache served (null: none). */
const lastSignedInByClient = new WeakMap<QueryClient, string | null>();

/**
 * Drop every cached personal query when the signed-in identity signs out or
 * changes, so a second person never sees the first person's memory,
 * knowledge, profile or People. Many hooks run this effect; only the first one
 * after a change acts, because the recorded principal is then up to date.
 */
function useIdentityCacheGuard(signedInKey: string | null) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const known = lastSignedInByClient.has(queryClient);
    const previous = lastSignedInByClient.get(queryClient) ?? null;
    if (known && previous === signedInKey) return;
    lastSignedInByClient.set(queryClient, signedInKey);
    if (!known || previous === null) return;
    const isPersonal = (key: readonly unknown[]) =>
      typeof key[0] === "string" &&
      PERSONAL_QUERY_ROOTS.has(key[0]) &&
      (signedInKey === null || !key.includes(signedInKey));
    void queryClient.cancelQueries({
      predicate: (query) => isPersonal(query.queryKey),
    });
    queryClient.removeQueries({
      predicate: (query) =>
        isPersonal(query.queryKey) && query.getObserversCount() === 0,
    });
    void queryClient.resetQueries({
      predicate: (query) => isPersonal(query.queryKey),
    });
  }, [queryClient, signedInKey]);
}
/** The Living Profile export payload as the generated binding returns it. */
export type LivingProfileExport = Awaited<
  ReturnType<backendInterface["exportMyLivingProfile"]>
>;

/* ------------------------------------------------------------------ */
/* Sidekick conversation                                               */
/* ------------------------------------------------------------------ */

/** Why the one personal setup step did not complete. */
export type PersonalSetupErrorKind =
  | "anonymous"
  | "registrationRequired"
  | "rejected"
  | "unavailable";

/**
 * A personal setup failure carrying the exact reason, the next step and when it
 * happened. Its message is the full sentence the conversation shows.
 */
export class PersonalSetupError extends Error {
  readonly kind: PersonalSetupErrorKind;
  readonly reason: string;
  readonly nextStep: string;
  readonly occurredAt: Date;
  constructor(kind: PersonalSetupErrorKind, reason: string, nextStep: string) {
    super(`${reason} ${nextStep}`);
    this.name = "PersonalSetupError";
    this.kind = kind;
    this.reason = reason;
    this.nextStep = nextStep;
    this.occurredAt = new Date();
  }
}

/** The exact rejection text from an agent error, or its whole message. */
function rejectionReason(cause: unknown): string {
  const message =
    cause instanceof Error ? cause.message : String(cause ?? "Unknown error");
  const match = message.match(/Reject text:\s*([^\n]+)/i);
  return (match ? match[1] : message).trim();
}

function toPersonalSetupError(cause: unknown): PersonalSetupError {
  if (cause instanceof PersonalSetupError) return cause;
  return new PersonalSetupError(
    "rejected",
    `Personal setup was rejected by the backend: ${rejectionReason(cause)}`,
    "Select Retry setup to try again.",
  );
}

/**
 * The one authoritative initialization for every signed-in session, including
 * restored sessions and reloads. It calls `ensurePersonalContext` once per
 * principal (deduplicated by the query; idempotent on repeat), and every
 * dependent hook waits for it. The last failure is kept with its exact reason
 * and time, and `retry` runs the same setup again.
 */
export function usePersonalContext() {
  const { actor, isFetching } = useSharedActor();
  const { identity, isAuthenticated } = useInternetIdentity();
  const queryClient = useQueryClient();
  const principalKey = identity?.getPrincipal().toText() ?? "restoring";
  useIdentityCacheGuard(isAuthenticated && identity ? principalKey : null);
  const queryKey = ["engine", "personalContext", principalKey] as const;
  const lastErrorKey = [
    "engine",
    "personalContextLastError",
    principalKey,
  ] as const;
  // The newest actor and identity, read by async callers that started before
  // the signed-in actor finished building (e.g. a tap right after sign-in).
  const latest = useRef({ actor, isFetching, isAuthenticated, principalKey });
  latest.current = { actor, isFetching, isAuthenticated, principalKey };
  const waitForActor = async (): Promise<backendInterface> => {
    const deadline = Date.now() + ACTOR_WAIT_MS;
    for (;;) {
      const current = latest.current;
      if (current.actor && !current.isFetching) return current.actor;
      if (Date.now() > deadline)
        throw new PersonalSetupError(
          "unavailable",
          "The connection to the backend is not ready yet.",
          "Wait a moment, then select Retry setup.",
        );
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  };
  const initialize = async (): Promise<PersonalContext> => {
    try {
      const ready = await waitForActor();
      const result = await ready.ensurePersonalContext();
      if (result.__kind__ === "ready") return result.ready;
      if (result.__kind__ === "anonymous")
        throw new PersonalSetupError(
          "anonymous",
          "You are signed out, so your personal conversation cannot start.",
          "Sign in with Internet Identity to continue.",
        );
      throw new PersonalSetupError(
        "registrationRequired",
        `Personal setup needs attention: ${result.registrationRequired.reason}`,
        "Select Retry setup; if the same reason returns, share it with support.",
      );
    } catch (cause) {
      const error = toPersonalSetupError(cause);
      queryClient.setQueryData(lastErrorKey, error);
      throw error;
    }
  };
  const query = useQuery({
    queryKey,
    queryFn: initialize,
    enabled: isAuthenticated && !!actor && !isFetching,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const lastError = useQuery<PersonalSetupError | null>({
    queryKey: lastErrorKey,
    queryFn: () => null,
    enabled: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const ensureReady = async (): Promise<PersonalContext> => {
    if (!latest.current.isAuthenticated)
      throw new PersonalSetupError(
        "anonymous",
        "You are signed out, so your personal conversation cannot start.",
        "Sign in with Internet Identity to continue.",
      );
    await waitForActor();
    return queryClient.fetchQuery({
      queryKey: ["engine", "personalContext", latest.current.principalKey],
      queryFn: initialize,
      staleTime: Number.POSITIVE_INFINITY,
      retry: false,
    });
  };
  const isReady = isAuthenticated && !!actor && !isFetching && !!query.data;
  return {
    ...query,
    error: query.error ? toPersonalSetupError(query.error) : null,
    isLoading: isAuthenticated && (isFetching || !actor || query.isPending),
    /** True once the signed-in actor is built and personal setup succeeded. */
    isReady,
    /**
     * Whether personal reads may run now: always for a signed-out visitor
     * (anonymous defaults), and only after setup for a signed-in person.
     */
    gate: !isAuthenticated || isReady,
    /** The most recent setup failure, kept after a later success. */
    lastError: lastError.data ?? null,
    /** Run the one setup step again. */
    retry: () => query.refetch(),
    ensureReady,
    /**
     * The actor to call once personal setup has completed (for a signed-in
     * person) or once the visitor actor exists, so no call ever races
     * registration.
     */
    readyActor: async (): Promise<backendInterface> => {
      if (latest.current.isAuthenticated) await ensureReady();
      return waitForActor();
    },
  };
}

/**
 * Whether personal reads may run: true for a signed-out visitor and, for a
 * signed-in person, only after personal setup has completed.
 */
export function usePersonalReady(): boolean {
  return usePersonalContext().gate;
}

/** The caller's own Sidekick conversation turns, oldest first. */
export function useSidekickTurns() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const { identity } = useInternetIdentity();
  return useQuery({
    queryKey: [
      "engine",
      "sidekickTurns",
      identity?.getPrincipal().toText() ?? "visitor",
    ],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMySidekickTurns();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/**
 * How a Sidekick answer was produced, in plain terms the thread can state:
 * the active model answered, the deterministic fallback answered, or the answer
 * was blocked by quota or by the emergency shutdown. A member's own message is
 * never classified.
 */
export type AnswerOrigin =
  | "activeModel"
  | "fallback"
  | "blockedByQuota"
  | "blockedByShutdown";

/**
 * Why the deterministic fallback answered instead of the model, in plain terms
 * the thread can state: no credential is configured, the provider errored, the
 * quota was reached, or intelligence is paused by the emergency shutdown. A
 * member's own message and a model answer carry no reason.
 */
export type FallbackCause =
  | "noCredential"
  | "providerError"
  | "quotaReached"
  | "emergencyShutdown"
  | null;

/** Map the backend's typed fallback reason to the plain cause the UI states. */
export function fallbackCause(reason: FallbackReason): FallbackCause {
  switch (reason) {
    case FallbackReason.noCredential:
      return "noCredential";
    case FallbackReason.providerError:
      return "providerError";
    case FallbackReason.quotaReached:
      return "quotaReached";
    case FallbackReason.emergencyShutdown:
      return "emergencyShutdown";
    default:
      return null;
  }
}

/**
 * A Sidekick turn as the conversation renders it: the plain answer text, the
 * trusted fluid components, and — for each proposed action — whether it is
 * still awaiting confirmation, was confirmed, or was declined, plus the plain
 * result of running it. The raw capability key is kept only for wiring the
 * confirm call; it is never shown to the member.
 */
export interface SidekickTurnView {
  id: bigint;
  speaker: "user" | "sidekick";
  text: string;
  components: ConversationTurn["components"];
  /** Whether the platform model or the deterministic fallback answered. */
  answerSource: AnswerSource;
  /** The plain origin of a Sidekick answer, or null for a member's message. */
  origin: AnswerOrigin | null;
  /**
   * Why the fallback answered, taken from the backend's typed reason. Null for
   * a model answer, a member's message, or a turn with no recorded reason.
   */
  fallbackCause: FallbackCause;
  /** Whether the platform model answered this turn. */
  answeredByModel: boolean;
  /** Whether the deterministic fallback answered this turn. */
  answeredByFallback: boolean;
  /** Whether this answer was blocked by quota or shutdown. */
  blocked: boolean;
  /**
   * Whether this turn is a Sidekick answer that hit an inference limit and was
   * served by the fallback instead. Only Sidekick answers can be limited; a
   * member's own message is never flagged.
   */
  limitReached: boolean;
  proposedActions: ProposedAction[];
}

/** Map one backend turn to the view the conversation renders. */
export function toSidekickTurnView(turn: ConversationTurn): SidekickTurnView {
  const isSidekickAnswer = turn.speaker !== "user";
  const answeredByModel = turn.answerSource === AnswerSource.inference;
  const cause = isSidekickAnswer ? fallbackCause(turn.fallbackReason) : null;
  const origin: AnswerOrigin | null = isSidekickAnswer
    ? answeredByModel
      ? "activeModel"
      : cause === "quotaReached"
        ? "blockedByQuota"
        : cause === "emergencyShutdown"
          ? "blockedByShutdown"
          : "fallback"
    : null;
  return {
    id: turn.id,
    speaker: turn.speaker === "user" ? "user" : "sidekick",
    text: turn.text,
    components: turn.components,
    answerSource: turn.answerSource,
    origin,
    fallbackCause: cause,
    answeredByModel,
    answeredByFallback: isSidekickAnswer && !answeredByModel,
    blocked: origin === "blockedByQuota" || origin === "blockedByShutdown",
    limitReached:
      isSidekickAnswer && !answeredByModel && cause === "quotaReached",
    proposedActions: turn.proposedActions,
  };
}

/**
 * Map a gateway response to the plain origin the thread states. A blocked
 * answer is never presented as a model reply: quota and shutdown are named
 * plainly so the member knows why no model answered.
 */
export function gatewayAnswerOrigin(source: AnswerSource__1): AnswerOrigin {
  switch (source) {
    case AnswerSource__1.activeModel:
      return "activeModel";
    case AnswerSource__1.blockedByQuota:
      return "blockedByQuota";
    case AnswerSource__1.blockedByShutdown:
      return "blockedByShutdown";
    default:
      return "fallback";
  }
}

/**
 * The plain-language note a turn shows about how it was answered, or null when
 * the platform model answered normally. A fallback or blocked answer is always
 * labelled with its real reason — no credential, provider error, quota or
 * shutdown — so simulated or degraded output is never presented as a real model
 * reply and never mislabelled as an inference limit.
 */
export function sidekickAnswerNote(turn: SidekickTurnView): string | null {
  if (turn.answeredByModel) return null;
  switch (turn.fallbackCause) {
    case "noCredential":
      return "Answered by fallback — no AI provider is configured, so the built-in answer was used.";
    case "providerError":
      return "Answered by fallback — the AI provider could not be reached, so the built-in answer was used.";
    case "quotaReached":
      return "Answered by fallback — the inference limit was reached, so the model did not reply.";
    case "emergencyShutdown":
      return "Answered by fallback — intelligence is paused, so the built-in answer was used.";
    default:
      return "Answered by fallback — the model did not reply, so the built-in answer was used.";
  }
}

/** Whether a proposed action still needs a human decision. */
export function isAwaitingConfirmation(action: ProposedAction): boolean {
  return (
    action.confirmationState === ActionConfirmationState.awaitingConfirmation
  );
}

/** Whether a proposed action was confirmed and ran. */
export function isConfirmed(action: ProposedAction): boolean {
  return action.confirmationState === ActionConfirmationState.confirmed;
}

/** Whether a proposed action was declined by the member. */
export function isDeclined(action: ProposedAction): boolean {
  return action.confirmationState === ActionConfirmationState.declined;
}

/**
 * The plain-language result of a proposed action, or null when it has not run
 * yet. Never surfaces a raw error code: a failure becomes a sentence.
 */
export function actionResultMessage(action: ProposedAction): string | null {
  switch (action.result.__kind__) {
    case "succeeded":
      return action.result.succeeded.message;
    case "failed":
      return action.result.failed.message;
    case "permissionDenied":
      return action.result.permissionDenied.message;
    default:
      return null;
  }
}

/** Send a message to the Nation Sidekick. */
export function useSendSidekickMessage() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      message,
      nation,
    }: {
      message: string;
      nation: NationId | null;
    }) => {
      const actor = await context.readyActor();
      return actor.sendSidekickMessage(message, nation);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickTurns"],
      });
    },
  });
}

/** Confirm a proposed Sidekick action, running the named capability. */
export function useConfirmSidekickAction() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      capabilityKey,
      arguments: args,
    }: {
      capabilityKey: string;
      arguments: Array<[string, string]>;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.confirmSidekickAction(capabilityKey, args);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickTurns"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "capabilityInvocations"],
      });
    },
  });
}

/**
 * Decline a proposed Sidekick action. The backend revalidates the proposal,
 * records the turn as declined and runs nothing, so the confirmation gate
 * closes without the action ever happening.
 */
export function useDeclineSidekickAction() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      capabilityKey,
      arguments: args,
    }: {
      capabilityKey: string;
      arguments: Array<[string, string]>;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.declineSidekickAction(capabilityKey, args);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickTurns"],
      });
    },
  });
}

/**
 * The caller's Sidekick connection status: whether the native intelligence
 * connection is available, which provider and model answer, and how much of the
 * allowance remains. The surface reads this to show one concise status line and
 * a retry action when the connection is unavailable — it never starts another
 * conversational engine in its place.
 */
export function useSidekickConnectionStatus() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "sidekickConnectionStatus"],
    queryFn: async (): Promise<SidekickConnectionStatus | null> => {
      if (!actor) return null;
      return actor.getSidekickConnectionStatus();
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * Retry the caller's most recent Sidekick message through the native
 * intelligence connection. The backend re-runs the same turn, so a retry never
 * duplicates the member's message or starts a different engine.
 */
export function useRetrySidekickMessage() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (nation: NationId | null) => {
      const actor = await context.readyActor();
      return actor.retrySidekickMessage(nation);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickTurns"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickConnectionStatus"],
      });
    },
  });
}

/**
 * The caller's unfinished conversation and work, restored on load: the recent
 * turns, stored summaries, and the interrupted workflow prompt when one exists.
 * A member returning to the surface continues exactly where they left off.
 */
export function useMyConversationResume() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  return useQuery({
    queryKey: ["engine", "conversationResume"],
    queryFn: async (): Promise<ConversationResume | null> => {
      if (!actor) return null;
      return actor.getMyConversationResume();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** Clear the caller's Sidekick conversation. */
export function useClearSidekickTurns() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.clearMySidekickTurns();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickTurns"],
      });
    },
  });
}

/**
 * Send one message through the shared intelligence gateway and receive the
 * model's reply with its plain answer source, quota and metering. This is the
 * provider-independent path: the same call serves Sidekick and Discovery, and
 * the reply always states whether the active model, the fallback, quota or the
 * shutdown produced it.
 */
export function useGatewayComplete() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      surface,
      message,
      contextSummary,
      recentTurns,
      relevantMemory,
    }: {
      surface: IntelligenceSurface;
      message: string;
      contextSummary: string;
      recentTurns: Array<{
        text: string;
        intent: string;
        speaker: SidekickSpeaker;
      }>;
      relevantMemory: MemoryEntry[];
    }): Promise<GatewayResponse> => {
      const actor = await context.readyActor();
      return actor.gatewayComplete(surface, message, {
        contextSummary,
        recentTurns: recentTurns.map((turn) => ({
          text: turn.text,
          intent: turn.intent,
          speaker: turn.speaker,
        })),
        relevantMemory,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickTurns"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "inferenceQuota"],
      });
    },
  });
}

/** The conversational onboarding plan for an organization kind and path. */
export function useConversationalOnboardingPlan(
  kind: OnboardingKind,
  path: OnboardingPath,
) {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "conversationalOnboardingPlan", kind, path],
    queryFn: async (): Promise<ConversationalOnboardingPlan | null> => {
      if (!actor) return null;
      return actor.getConversationalOnboardingPlan(kind, path);
    },
    enabled: !!actor && !isFetching,
  });
}

/** The caller's profile facts: profession, interests, goals and preferences. */
export function useMyProfileFacts() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  return useQuery({
    queryKey: ["engine", "profileFacts"],
    queryFn: async (): Promise<ProfileFact[]> => {
      if (!actor) return [];
      return actor.listMyProfileFacts();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** Correct a profile fact so the Sidekick continues from the updated state. */
export function useCorrectProfileFact() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      factId,
      value,
    }: {
      factId: ProfileFactId;
      value: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.correctProfileFact(factId, value);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "profileFacts"],
      });
    },
  });
}

/** Clear the caller's profile facts. */
export function useClearMyProfileFacts() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.clearMyProfileFacts();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "profileFacts"],
      });
    },
  });
}

/** A returning member's greeting, or null when there is nothing to restore. */
export function useReturningGreeting() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  return useQuery({
    queryKey: ["engine", "returningGreeting"],
    queryFn: async (): Promise<string | null> => {
      if (!actor) return null;
      return actor.getReturningGreeting();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** Capability, collaborator, project and opportunity recommendations. */
export function useConversationalRecommendations() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  return useQuery({
    queryKey: ["engine", "conversationalRecommendations"],
    queryFn: async (): Promise<Recommendation__1[]> => {
      if (!actor) return [];
      return actor.getConversationalRecommendations();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/* ------------------------------------------------------------------ */
/* Capability catalogue and workflow plans                             */
/* ------------------------------------------------------------------ */

/** The full capability catalogue the conversational layer can reach. */
export function useCapabilityCatalogue() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "capabilityCatalogue"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listCapabilityCatalogue();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Search the capability catalogue for a natural-language request. */
export function useSearchCapabilities(request: string) {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "searchCapabilities", request],
    queryFn: async (): Promise<CapabilityDescriptor[]> => {
      if (!actor) return [];
      return actor.searchCapabilities(request);
    },
    enabled: !!actor && !isFetching && request.trim().length > 0,
  });
}

/** Resolve a natural-language request into a workflow plan. */
export function useResolveWorkflowPlan() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      nation,
      request,
    }: {
      nation: NationId;
      request: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.resolveWorkflowPlan(nation, request);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "workflowPlan"],
      });
    },
  });
}

/** A single workflow plan by id, or null when it does not exist. */
export function useWorkflowPlan(plan: WorkflowPlanId) {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "workflowPlan", plan.toString()],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getWorkflowPlan(plan);
    },
    enabled: !!actor && !isFetching,
  });
}

/** Execute a resolved workflow plan, with or without confirmation. */
export function useExecuteWorkflowPlan() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      plan,
      confirmed,
    }: {
      plan: WorkflowPlanId;
      confirmed: boolean;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.executeWorkflowPlan(plan, confirmed);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "workflowPlan"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "capabilityInvocations"],
      });
    },
  });
}

/** The caller's own capability invocations, newest first. */
export function useMyCapabilityInvocations() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "capabilityInvocations"],
    queryFn: async (): Promise<CapabilityInvocation[]> => {
      if (!actor) return [];
      return actor.listMyCapabilityInvocations();
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * The plain-language capability report: for every capability, whether it is
 * real, model-assisted, deterministic fallback or simulated, plus the model,
 * cost, memory and limitation notes. Reachable through Settings.
 */
export function useCapabilityReport() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "capabilityReport"],
    queryFn: async (): Promise<CapabilityReport | null> => {
      if (!actor) return null;
      return actor.getCapabilityReport();
    },
    enabled: !!actor && !isFetching,
  });
}

/* ------------------------------------------------------------------ */
/* Inference usage and quota                                           */
/* ------------------------------------------------------------------ */

/** The caller's own inference usage records, newest first. */
export function useMyInferenceUsage() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "inferenceUsage"],
    queryFn: async (): Promise<InferenceUsageRecord[]> => {
      if (!actor) return [];
      return actor.listMyInferenceUsage();
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * The caller's current inference quota: requests and tokens used and remaining
 * for the person and their Nation, plus the global spending cap state.
 */
export function useMyInferenceQuota() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "inferenceQuota"],
    queryFn: async (): Promise<InferenceQuotaStatus | null> => {
      if (!actor) return null;
      return actor.getMyInferenceQuota();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The current inference quota settings. */
export function useInferenceQuotaSettings() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "inferenceQuotaSettings"],
    queryFn: async (): Promise<InferenceQuotaSettings | null> => {
      if (!actor) return null;
      return actor.getInferenceQuotaSettings();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Update the inference quota settings. */
export function useUpdateInferenceQuotaSettings() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settings: InferenceQuotaSettings) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.updateInferenceQuotaSettings(settings);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "inferenceQuotaSettings"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "inferenceQuota"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "capabilityReport"],
      });
    },
  });
}

/** The caller's current onboarding session, or null when none is open. */
export function useOnboardingSession() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "onboardingSession"],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getOnboardingSession();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The caller's onboarding progress, or null when no session is open. */
export function useOnboardingProgress() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "onboardingProgress"],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getOnboardingProgress();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The selectable onboarding kinds. */
export function useOnboardingKinds() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "onboardingKinds"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listOnboardingKinds();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The selectable onboarding paths. */
export function useOnboardingPaths() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "onboardingPaths"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listOnboardingPaths();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Plain-language explanations of identity, membership, roles and permissions. */
export function useOnboardingExplanations() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "onboardingExplanations"],
    queryFn: async (): Promise<Explanation[]> => {
      if (!actor) return [];
      return actor.getOnboardingExplanations();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The editable suggested defaults for an organization kind. */
export function useOnboardingSuggestions(kind: OnboardingKind) {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "onboardingSuggestions", kind],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getOnboardingSuggestions(kind);
    },
    enabled: !!actor && !isFetching,
  });
}

/** Start a new onboarding session. */
export function useStartOnboarding() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      kind,
      path,
    }: {
      kind: OnboardingKind;
      path: OnboardingPath;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.startOnboarding(kind, path);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine"],
      });
    },
  });
}

/** Answer one onboarding step. */
export function useAnswerOnboardingStep() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      sessionId,
      stepKey,
      answerValue,
    }: {
      sessionId: OnboardingSessionId;
      stepKey: string;
      answerValue: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.answerOnboardingStep(sessionId, stepKey, answerValue);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine"],
      });
    },
  });
}

/** Apply a control word (next, skip, go back, stop…) to an onboarding session. */
export function useApplyOnboardingControl() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      sessionId,
      control,
    }: {
      sessionId: OnboardingSessionId;
      control: ControlWord;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.applyOnboardingControl(sessionId, control);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Memory                                                              */
/* ------------------------------------------------------------------ */

/** The caller's own memory entries. */
export function useMyMemory() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: ["engine", "memory", scope],
    queryFn: async (): Promise<MemoryEntry[]> => {
      if (!actor) return [];
      return actor.listMyMemory();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** Whether memory retention is currently enabled for the caller. */
export function useMemoryRetentionEnabled() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: ["engine", "memoryRetention", scope],
    queryFn: async () => {
      if (!actor) return false;
      return actor.isMemoryRetentionEnabled();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** Retain a new memory entry. */
export function useRetainMemory() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      scope,
      scopeId,
      kind,
      source,
      content,
    }: {
      scope: MemoryScope;
      scopeId: bigint;
      kind: MemoryKind;
      source: MemorySource;
      content: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.retainMemory(scope, scopeId, kind, source, content);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["engine", "memory"] });
    },
  });
}

/** Correct an existing memory entry. */
export function useCorrectMemory() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      entryId,
      content,
    }: {
      entryId: MemoryEntryId;
      content: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.correctMemory(entryId, content);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["engine", "memory"] });
    },
  });
}

/** Confirm a suggested memory entry so it becomes retained. */
export function useConfirmSuggestedMemory() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entryId: MemoryEntryId) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.confirmSuggestedMemory(entryId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["engine", "memory"] });
    },
  });
}

/** Export the caller's memory as a portable record. */
export function useExportMyMemory() {
  const { actor } = useSharedActor();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.exportMyMemory();
    },
  });
}

/** Clear the caller's memory. */
export function useClearMyMemory() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  const clearActiveConversation = useClearActiveConversation();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.clearMyMemory();
    },
    onSuccess: () => {
      clearActiveConversation();
      void queryClient.invalidateQueries({ queryKey: ["engine", "memory"] });
    },
  });
}

/** Enable memory retention for the caller. */
export function useEnableMemoryRetention() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.enableMemoryRetention();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "memoryRetention"],
      });
    },
  });
}

/** Disable memory retention for the caller. */
export function useDisableMemoryRetention() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.disableMemoryRetention();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "memoryRetention"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Authoritative retention consent                                     */
/* ------------------------------------------------------------------ */

const RETENTION_CONSENT_KEY = ["engine", "retentionConsent"] as const;

const RETENTION_DECISION_KEY = ["engine", "retentionDecision"] as const;

/** The RetentionConsent field each independent retention switch controls. */
export const RETENTION_SWITCH_FIELD: Record<
  RetentionSwitch,
  | "memoryRetention"
  | "transcriptRetention"
  | "knowledgeExtraction"
  | "relationshipMemory"
> = {
  [RetentionSwitch.personalMemory]: "memoryRetention",
  [RetentionSwitch.transcripts]: "transcriptRetention",
  [RetentionSwitch.knowledgeExtraction]: "knowledgeExtraction",
  [RetentionSwitch.relationshipMemory]: "relationshipMemory",
};

/** Whether one switch is on in a retention consent read; missing reads are off. */
export function retentionSwitchEnabled(
  result: RetentionConsentResult | null | undefined,
  kind: RetentionSwitch,
): boolean {
  if (!result || result.__kind__ !== "success") return false;
  return result.success[RETENTION_SWITCH_FIELD[kind]];
}

/** Refresh every cache that depends on retention consent. */
function invalidateRetention(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: RETENTION_CONSENT_KEY });
  void queryClient.invalidateQueries({ queryKey: RETENTION_DECISION_KEY });
  void queryClient.invalidateQueries({ queryKey: ["knowledge"] });
  void queryClient.invalidateQueries({
    queryKey: ["engine", "memoryRetention"],
  });
}

/**
 * The caller's one authoritative retention consent: personal memory,
 * transcripts, knowledge extraction and relationship memory, each an
 * independent switch. Memory and knowledge both read this single state, so the
 * two can never disagree. A missing or failed read is treated as off.
 */
export function useRetentionConsent() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: [...RETENTION_CONSENT_KEY, scope],
    queryFn: async (): Promise<RetentionConsentResult | null> => {
      if (!actor) return null;
      return actor.getRetentionConsent();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/**
 * What the backend will actually do with the next turn given the current
 * switches (save turns, build a summary, learn profile, learn people, …).
 */
export function useRetentionDecision() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: [...RETENTION_DECISION_KEY, scope],
    queryFn: async (): Promise<RetentionDecisionResult | null> => {
      if (!actor) return null;
      return actor.getRetentionDecision();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** The mutation key every retention switch save carries. */
export const RETENTION_SWITCH_MUTATION_KEY = [
  "engine",
  "setRetentionSwitch",
] as const;

/**
 * Turn one retention switch on or off without touching the others. The cached
 * switch flips immediately and rolls back if the backend refuses or fails.
 * Saves of different switches may overlap: each one only writes its own field
 * into the cache, and the authoritative consent is re-read once the last
 * pending save settles, so one save never overwrites another's state.
 */
export function useSetRetentionSwitch() {
  const context = usePersonalContext();
  const scope = usePrincipalScope();
  const queryClient = useQueryClient();
  const queryKey = [...RETENTION_CONSENT_KEY, scope];
  const writeField = (kind: RetentionSwitch, enabled: boolean) => {
    const current = queryClient.getQueryData<RetentionConsentResult | null>(
      queryKey,
    );
    if (!current || current.__kind__ !== "success") return;
    queryClient.setQueryData<RetentionConsentResult>(queryKey, {
      __kind__: "success",
      success: { ...current.success, [RETENTION_SWITCH_FIELD[kind]]: enabled },
    });
  };
  return useMutation({
    mutationKey: RETENTION_SWITCH_MUTATION_KEY,
    mutationFn: async ({
      kind,
      enabled,
    }: {
      kind: RetentionSwitch;
      enabled: boolean;
    }): Promise<RetentionConsentResult> => {
      const actor = await context.readyActor();
      return actor.setRetentionSwitch(kind, enabled);
    },
    onMutate: async ({ kind, enabled }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = retentionSwitchEnabled(
        queryClient.getQueryData<RetentionConsentResult | null>(queryKey),
        kind,
      );
      writeField(kind, enabled);
      return { previous };
    },
    onSuccess: (result, { kind }, ctx) => {
      if (result.__kind__ === "success") {
        writeField(kind, result.success[RETENTION_SWITCH_FIELD[kind]]);
      } else if (ctx) {
        writeField(kind, ctx.previous);
      }
    },
    onError: (_error, { kind }, ctx) => {
      if (ctx) writeField(kind, ctx.previous);
    },
    onSettled: () => {
      // This save still counts as pending here; re-read only after the last.
      if (
        queryClient.isMutating({ mutationKey: RETENTION_SWITCH_MUTATION_KEY }) >
        1
      )
        return;
      invalidateRetention(queryClient);
    },
  });
}

/**
 * Update the caller's authoritative retention consent. Every retention flag is
 * written together, so enabling or disabling one never leaves the others stale.
 * The knowledge and memory query caches are refreshed so every surface agrees.
 */
export function useSetRetentionConsent() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      memoryRetention: boolean;
      transcriptRetention: boolean;
      knowledgeExtraction: boolean;
    }): Promise<RetentionConsentResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.setRetentionConsent(
        input.memoryRetention,
        input.transcriptRetention,
        input.knowledgeExtraction,
      );
    },
    onSuccess: () => {
      invalidateRetention(queryClient);
    },
  });
}

/**
 * Clear the caller's memory while leaving retention off. The backend returns the
 * resulting retention state, so clearing memory never silently re-enables it;
 * the member must explicitly turn retention back on.
 */
export function useClearMyMemoryWithRetention() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  const clearActiveConversation = useClearActiveConversation();
  return useMutation({
    mutationFn: async (): Promise<ClearMemoryResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.clearMyMemoryWithRetention();
    },
    onSuccess: () => {
      clearActiveConversation();
      void queryClient.invalidateQueries({ queryKey: ["engine", "memory"] });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "realtimeContinuity"],
      });
      invalidateRetention(queryClient);
    },
  });
}

/* ------------------------------------------------------------------ */
/* Active Nation switching                                             */
/* ------------------------------------------------------------------ */

const ACTIVE_NATION_KEY = ["engine", "activeNation"] as const;

/**
 * The Nation the backend records as the caller's active Nation, or null when
 * none is set. This is the persisted selection, so a reload restores the same
 * Nation the member last switched to.
 */
export function useActiveNation() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ACTIVE_NATION_KEY,
    queryFn: async (): Promise<Nation | null> => {
      if (!actor) return null;
      return actor.getActiveNation();
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * Switch the caller's active Nation through the backend-authorized method. The
 * backend revalidates membership and returns the Nation it persisted, or a
 * plain refusal reason. The active Nation and the caller's Nation list are
 * refreshed so every surface agrees on the switch.
 */
export function useSwitchActiveNation() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (nation: NationId): Promise<NationSwitchResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.switchActiveNation(nation);
    },
    onSuccess: (result) => {
      if (result.__kind__ !== "success") return;
      queryClient.setQueryData(ACTIVE_NATION_KEY, result.success.nation);
      void queryClient.invalidateQueries({ queryKey: ["myNations"] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Backend build identity                                              */
/* ------------------------------------------------------------------ */

/**
 * The frontend build identity. It matches the backend `buildId` of the build
 * it was released with, so Diagnostics can compare the two directly.
 */
export const FRONTEND_BUILD_ID = "sov-backend-2026.12.03-kin";

/**
 * The backend's build identity: the deployed version and build timestamp. The
 * Diagnostics surface shows it beside the frontend build so a version mismatch
 * is visible rather than silent.
 */
export function useBackendBuildIdentity() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "backendBuildIdentity"],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getBackendBuildIdentity();
    },
    enabled: !!actor && !isFetching,
  });
}

/* ------------------------------------------------------------------ */
/* Connections                                                         */
/* ------------------------------------------------------------------ */

/** The caller's external connections. */
export function useConnections() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "connections"],
    queryFn: async (): Promise<ExternalConnection[]> => {
      if (!actor) return [];
      return actor.listConnections();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Begin a secure connection to a provider. */
export function useBeginConnection() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      providerKey,
      displayName,
    }: {
      providerKey: string;
      displayName: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.beginConnection(providerKey, displayName);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "connections"],
      });
    },
  });
}

/** Record the scopes granted to a connection. */
export function useRecordConnectionScopes() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      connection,
      grantedScopes,
    }: {
      connection: ExternalConnectionId;
      grantedScopes: string[];
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.recordConnectionScopes(connection, grantedScopes);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "connections"],
      });
    },
  });
}

/** Update the scopes granted to a connection. */
export function useUpdateConnectionScopes() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      connection,
      grantedScopes,
    }: {
      connection: ExternalConnectionId;
      grantedScopes: string[];
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.updateConnectionScopes(connection, grantedScopes);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "connections"],
      });
    },
  });
}

/** Revoke a connection. */
export function useRevokeConnection() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (connection: ExternalConnectionId) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.revokeConnection(connection);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "connections"],
      });
    },
  });
}

/** Check whether a connection still holds the required scopes. */
export function useCheckConnectionScope() {
  const { actor } = useSharedActor();
  return useMutation({
    mutationFn: async ({
      connection,
      requiredScopes,
    }: {
      connection: ExternalConnectionId;
      requiredScopes: string[];
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.checkConnectionScope(connection, requiredScopes);
    },
  });
}

/* ------------------------------------------------------------------ */
/* Living Profile — profession, interests, goals, preferences          */
/* ------------------------------------------------------------------ */

/**
 * The caller's Living Profile: every active fact the Sidekick has learned,
 * each carrying its source (verified, user-provided or suggested) and its
 * correction history. This is the shared record the conversation, onboarding
 * and memory screens all read, so a correction made in one place is the same
 * fact the next turn continues from.
 */
export function useMyLivingProfile() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: ["engine", "livingProfile", "current", scope],
    queryFn: async (): Promise<LivingProfileFactView[]> => {
      if (!actor) return [];
      return actor.getMyLivingProfile();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** The caller's Living Profile facts in one category. */
export function useLivingProfileByCategory(category: LivingProfileCategory) {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: ["engine", "livingProfile", "category", category, scope],
    queryFn: async (): Promise<LivingProfileFactView[]> => {
      if (!actor) return [];
      return actor.listMyProfileFactsByCategory(category);
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** Every Living Profile category in display order, including the newer six. */
export const LIVING_PROFILE_CATEGORIES: readonly LivingProfileCategory[] = [
  LivingProfileCategory.identity,
  LivingProfileCategory.profession,
  LivingProfileCategory.organization,
  LivingProfileCategory.mission,
  LivingProfileCategory.values,
  LivingProfileCategory.objective,
  LivingProfileCategory.ambition,
  LivingProfileCategory.project,
  LivingProfileCategory.expertise,
  LivingProfileCategory.interest,
  LivingProfileCategory.challenge,
  LivingProfileCategory.decision,
  LivingProfileCategory.preference,
  LivingProfileCategory.relationship,
];

/** Plain labels for every Living Profile category. */
export const LIVING_PROFILE_CATEGORY_LABELS: Record<
  LivingProfileCategory,
  string
> = {
  [LivingProfileCategory.identity]: "Identity & background",
  [LivingProfileCategory.profession]: "Profession",
  [LivingProfileCategory.organization]: "Organizations",
  [LivingProfileCategory.mission]: "Mission",
  [LivingProfileCategory.values]: "Values",
  [LivingProfileCategory.objective]: "Objectives",
  [LivingProfileCategory.ambition]: "Ambitions",
  [LivingProfileCategory.project]: "Projects",
  [LivingProfileCategory.expertise]: "Expertise",
  [LivingProfileCategory.interest]: "Interests",
  [LivingProfileCategory.challenge]: "Challenges",
  [LivingProfileCategory.decision]: "Decisions",
  [LivingProfileCategory.preference]: "Preferences",
  [LivingProfileCategory.relationship]: "Relationships",
};

/** The four visible states of a Living Profile fact. */
export type ProfileFactStatusLabel =
  | "Confirmed"
  | "You said"
  | "Suggested"
  | "Replaced";

/** Whether a fact has been replaced by a newer one. */
export function isReplacedProfileFact(fact: LivingProfileFactView): boolean {
  return fact.status.__kind__ === "replaced";
}

/** The ID of the fact that replaced this one, or null. */
export function profileFactReplacedBy(
  fact: LivingProfileFactView,
): MemoryEntryId | null {
  return fact.status.__kind__ === "replaced"
    ? (fact.status.replaced.replacedBy ?? null)
    : null;
}

/** The status label shown beside a fact: replacement wins over its source. */
export function profileFactStatusLabel(
  fact: LivingProfileFactView,
): ProfileFactStatusLabel {
  if (fact.status.__kind__ === "replaced") return "Replaced";
  if (fact.source === MemorySource.verified) return "Confirmed";
  if (fact.source === MemorySource.userProvided) return "You said";
  return "Suggested";
}

/** Group facts by category in display order, skipping empty categories. */
export function groupProfileFacts(
  facts: LivingProfileFactView[],
): { category: LivingProfileCategory; facts: LivingProfileFactView[] }[] {
  return LIVING_PROFILE_CATEGORIES.map((category) => ({
    category,
    facts: facts.filter((fact) => fact.category === category),
  })).filter((group) => group.facts.length > 0);
}

/** Add a fact to the caller's Living Profile. */
export function useAddProfileFact() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      category,
      value,
      source,
    }: {
      category: LivingProfileCategory;
      value: string;
      source: MemorySource;
    }): Promise<MemoryResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.addProfileFact(category, value, source);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "livingProfile"],
      });
    },
  });
}

/** Correct a Living Profile fact so the Sidekick continues from the update. */
export function useCorrectLivingProfileFact() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      factId,
      value,
    }: {
      factId: MemoryEntryId;
      value: string;
    }): Promise<MemoryResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.correctLivingProfileFact(factId, value);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "livingProfile"],
      });
    },
  });
}

/** Confirm a suggested Living Profile fact so it becomes retained. */
export function useConfirmSuggestedProfileFact() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (factId: MemoryEntryId): Promise<MemoryResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.confirmSuggestedProfileFact(factId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "livingProfile"],
      });
    },
  });
}

/** Delete a Living Profile fact. */
export function useDeleteProfileFact() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (factId: MemoryEntryId): Promise<MemoryResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.deleteProfileFact(factId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "livingProfile"],
      });
    },
  });
}

/** Clear the caller's entire Living Profile. */
export function useClearMyLivingProfile() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<MemoryResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.clearMyLivingProfile();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "livingProfile"],
      });
    },
  });
}

/** Export the caller's Living Profile as a portable record. */
export function useExportMyLivingProfile() {
  const { actor } = useSharedActor();
  return useMutation({
    mutationFn: async (): Promise<LivingProfileExport> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.exportMyLivingProfile();
    },
  });
}

/**
 * Every Living Profile fact the caller has, including replaced ones, so the
 * profile can show what changed and when.
 */
export function useMyProfileFactHistory() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const scope = usePrincipalScope();
  return useQuery({
    queryKey: ["engine", "livingProfile", "history", scope],
    queryFn: async (): Promise<LivingProfileFactView[]> => {
      if (!actor) return [];
      return actor.listMyProfileFactHistory();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** Mark a fact as replaced, optionally by the newer fact that supersedes it. */
export function useMarkProfileFactReplaced() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      factId,
      replacedBy,
    }: {
      factId: MemoryEntryId;
      replacedBy?: MemoryEntryId | null;
    }): Promise<MemoryResult> => {
      const actor = await context.readyActor();
      return actor.markProfileFactReplaced(factId, replacedBy ?? null);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "livingProfile"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "realtimeContinuity"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Conversation summaries — returning-member context restoration       */
/* ------------------------------------------------------------------ */

/** The caller's stored conversation summaries, newest first. */
export function useConversationSummaries() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  return useQuery({
    queryKey: ["engine", "conversationSummaries"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMyConversationSummaries();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** Record a conversation summary so a returning member resumes context. */
export function useRecordConversationSummary() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (summary: string): Promise<MemoryResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.recordConversationSummary(summary);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "conversationSummaries"],
      });
    },
  });
}

/** Clear the caller's stored conversation summaries. */
export function useClearConversationSummaries() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<MemoryResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.clearMyConversationSummaries();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "conversationSummaries"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Realtime voice session — short-lived token, never a provider key    */
/* ------------------------------------------------------------------ */

/**
 * Request a short-lived realtime voice session from the backend. The backend
 * mints an ephemeral token with an expiry and remaining allowance, or refuses
 * with a plain reason (shutdown, no provider, allowance exhausted). The browser
 * never holds a long-lived provider key: only this short-lived token ever
 * leaves the canister, and the surface falls back to browser-native voice when
 * the session is refused.
 */
export function useCreateRealtimeVoiceSession() {
  const context = usePersonalContext();
  return useMutation({
    mutationFn: async (): Promise<RealtimeVoiceResult> => {
      const actor = await context.readyActor();
      return actor.createRealtimeVoiceSession();
    },
  });
}

/** The plain-language reason a realtime voice session was refused, or null. */
export function realtimeVoiceRefusalMessage(
  result: RealtimeVoiceResult,
): string | null {
  if (result.__kind__ === "granted") return null;
  return result.refused.message;
}

/**
 * Report that a realtime voice session ended, so the backend records the
 * outcome and stops counting it as active. Called when the member stops, mutes
 * or the connection closes, so a session is never left open server-side.
 */
export function useReportVoiceSessionEnded() {
  const { actor } = useSharedActor();
  return useMutation({
    mutationFn: async (
      sessionId: string,
    ): Promise<VoiceSessionReportResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.reportVoiceSessionEnded(sessionId);
    },
  });
}

/**
 * Poll one tracked realtime voice session's status. The backend returns the
 * current state and, when the session must stop, the reason — so an active
 * session is closed with the reason the backend signals instead of streaming
 * audio the provider has already revoked.
 */
export function useVoiceSessionStatus(sessionId: string | null) {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "voiceSessionStatus", sessionId ?? ""],
    queryFn: async (): Promise<VoiceSessionStatus | null> => {
      if (!actor || !sessionId) return null;
      return actor.getVoiceSessionStatus(sessionId);
    },
    enabled: !!actor && !isFetching && !!sessionId,
    refetchInterval: 15_000,
  });
}

/* ------------------------------------------------------------------ */
/* Realtime conversation — session, tools, continuity, exchange        */
/* ------------------------------------------------------------------ */

/** Which conversation a realtime session continues and the visit's context. */
export interface RealtimeSessionArgs {
  conversationId?: SidekickConversationId | null;
  visitContext?: VisitContext | null;
  audioRoute?: AudioRoute | null;
}

/** Session args, omittable so existing `mutateAsync()` callers keep working. */
// biome-ignore lint/suspicious/noConfusingVoidType: lets mutateAsync() be called with no arguments
type OptionalSessionArgs = RealtimeSessionArgs | void;

function sessionArgs(input: OptionalSessionArgs): RealtimeSessionArgs {
  return input ? input : {};
}

/**
 * Request a realtime conversation session from the backend. The backend mints
 * the ephemeral client secret and returns the exact calls URL the browser posts
 * its SDP offer to, or a structured failure carrying the provider's HTTP status,
 * error code and error message verbatim. The browser never holds a long-lived
 * provider key: only the short-lived client secret ever leaves the canister.
 */
export function useCreateRealtimeSession() {
  const context = usePersonalContext();
  return useMutation({
    mutationFn: async (
      input: OptionalSessionArgs,
    ): Promise<RealtimeSessionResult> => {
      const args = sessionArgs(input);
      const actor = await context.readyActor();
      return actor.createRealtimeSession(
        args.conversationId ?? null,
        args.visitContext ?? null,
        args.audioRoute ?? null,
      );
    },
  });
}

/**
 * Request a realtime conversation session through the consent-gated path. The
 * backend refuses to mint a session until the member has acknowledged external
 * AI processing, so the surface never opens a microphone before that consent is
 * recorded. The grant, failure and refusal shapes match the plain session.
 */
export function useCreateRealtimeSessionWithConsent() {
  const context = usePersonalContext();
  return useMutation({
    mutationFn: async (
      input: OptionalSessionArgs,
    ): Promise<RealtimeSessionConsentResult> => {
      const args = sessionArgs(input);
      const actor = await context.readyActor();
      return actor.createRealtimeSessionWithConsent(
        args.conversationId ?? null,
        args.visitContext ?? null,
        args.audioRoute ?? null,
      );
    },
  });
}

/**
 * Mint an Exhibition realtime session for the signed-in operator through the
 * isolated Exhibition endpoint: visitor turns only, never personal history.
 */
export function useCreateExhibitionRealtimeSession() {
  const context = usePersonalContext();
  return useMutation({
    mutationFn: async (input: {
      audioRoute?: AudioRoute | null;
      context?: ExhibitionTurnContext | null;
    }): Promise<RealtimeSessionConsentResult> => {
      const actor = await context.readyActor();
      return actor.createExhibitionRealtimeSession(
        input.audioRoute ?? null,
        input.context ?? null,
      );
    },
  });
}

/** Whether the configured realtime model accepts image input. */
export function useRealtimeImageSupport() {
  const { actor, isFetching } = useSharedActor();
  const { identity } = useInternetIdentity();
  return useQuery({
    queryKey: [
      "engine",
      "realtimeImageSupport",
      identity?.getPrincipal().toText() ?? "visitor",
    ],
    queryFn: async (): Promise<RealtimeImageSupport | null> => {
      if (!actor) return null;
      return actor.getRealtimeImageSupport();
    },
    enabled: !!actor && !isFetching,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/**
 * Execute a realtime function call through the backend tool endpoint. The
 * backend revalidates authorization and returns the plain result text to hand
 * back to the session, plus any proposed action that still needs a human
 * confirmation. The model never executes a consequential action itself.
 */
export function useExecuteRealtimeTool() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      name,
      argumentsJson,
    }: {
      name: string;
      argumentsJson: string;
    }): Promise<RealtimeToolResult> => {
      const actor = await context.readyActor();
      return actor.executeRealtimeTool(name, argumentsJson);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickTurns"],
      });
    },
  });
}

/**
 * The caller's realtime continuity: recent turns, memory facts, summaries and
 * memory entries the session is seeded with, so a spoken conversation continues
 * from the same authorized context as the typed one. Pass the active
 * conversation and visit context when known; both default to null.
 */
export function useRealtimeContinuity(
  conversationId: SidekickConversationId | null = null,
  visitContext: VisitContext | null = null,
) {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const { identity } = useInternetIdentity();
  return useQuery({
    queryKey: [
      "engine",
      "realtimeContinuity",
      identity?.getPrincipal().toText() ?? "visitor",
      conversationId?.toString() ?? "",
      visitContext?.visitSummary ?? "",
      visitContext?.recentExchanges ?? "",
    ],
    queryFn: async (): Promise<RealtimeContinuity | null> => {
      if (!actor) return null;
      return actor.getRealtimeContinuity(conversationId, visitContext);
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/**
 * Read continuity on demand (for example right before minting a session), after
 * personal setup has completed.
 */
export function useLoadRealtimeContinuity() {
  const context = usePersonalContext();
  const readyActor = context.readyActor;
  return useCallback(
    async (
      conversationId: SidekickConversationId | null,
      visitContext: VisitContext | null,
    ): Promise<RealtimeContinuity> => {
      const actor = await readyActor();
      return actor.getRealtimeContinuity(conversationId, visitContext);
    },
    [readyActor],
  );
}

/**
 * Ask the backend to rebuild a conversation's rolling summary from its recent
 * turns and the visit context. Saved only when retention allows it.
 */
export function useRefreshRollingSummary() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      conversationId,
      visitContext,
    }: {
      conversationId: SidekickConversationId;
      visitContext?: VisitContext | null;
    }): Promise<RollingSummaryResult> => {
      const actor = await context.readyActor();
      return actor.refreshRollingSummary(conversationId, visitContext ?? null);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "realtimeContinuity"],
      });
      void queryClient.invalidateQueries({
        queryKey: [...CONVERSATIONS_KEY, "summary"],
      });
    },
  });
}

/**
 * Append one completed realtime exchange to the caller's conversation, so a
 * spoken turn is stored exactly like a typed one and appears in the thread.
 */
export function useAppendRealtimeExchange() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      exchange: RealtimeExchange;
      turnId?: string | null;
      conversationContext?: ConversationContext | null;
      conversationId?: SidekickConversationId | null;
    }): Promise<RealtimeExchangeResult> => {
      const actor = await context.readyActor();
      return actor.appendRealtimeExchange(
        input.exchange,
        input.turnId ?? null,
        input.conversationContext ?? null,
        input.conversationId ?? null,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickTurns"],
      });
      void queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
    },
  });
}

/* ------------------------------------------------------------------ */
/* External AI processing disclosure                                   */
/* ------------------------------------------------------------------ */

/**
 * The caller's external AI processing disclosure: the plain text and whether
 * the member has acknowledged it. Before any authorized context is transmitted
 * to an external provider the member must acknowledge it, so the surface shows
 * the disclosure and records the acknowledgement first.
 */
export function useExternalAiDisclosure() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  return useQuery({
    queryKey: ["engine", "externalAiDisclosure"],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getExternalAiDisclosure();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** Record the member's acknowledgement of external AI processing. */
export function useAcknowledgeExternalAiProcessing() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.acknowledgeExternalAiProcessing();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "externalAiDisclosure"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Realtime voice status and error clearing                            */
/* ------------------------------------------------------------------ */

/**
 * The caller's realtime voice status: the provider, model, voice, connection
 * state, remaining sessions and minutes, and the exact last error. The surface
 * reads this to show the real provider and model and to clear a stale error
 * once a connection succeeds.
 */
export function useRealtimeVoiceStatus() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const { identity } = useInternetIdentity();
  return useQuery({
    queryKey: [
      "engine",
      "realtimeVoiceStatus",
      identity?.getPrincipal().toText() ?? "visitor",
    ],
    queryFn: async (): Promise<RealtimeVoiceStatus | null> => {
      if (!actor) return null;
      return actor.getRealtimeVoiceStatus();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/**
 * Clear a stale realtime voice error after a successful connection, so an old
 * failure is never shown beside a working session.
 */
export function useClearRealtimeVoiceError() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<RealtimeErrorClearResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.clearRealtimeVoiceError();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "realtimeVoiceStatus"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Multiple conversations and the one shared active conversation ID    */
/* ------------------------------------------------------------------ */

const CONVERSATIONS_KEY = ["engine", "conversations"] as const;

/** The caller's own conversations. */
export function useConversations() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const { identity } = useInternetIdentity();
  return useQuery({
    queryKey: [
      ...CONVERSATIONS_KEY,
      identity?.getPrincipal().toText() ?? "visitor",
    ],
    queryFn: async (): Promise<ConversationListResult | null> => {
      if (!actor) return null;
      return actor.listConversations();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/** The turns of one conversation, oldest first. */
export function useConversationTurns(
  conversationId: SidekickConversationId | null,
) {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  return useQuery({
    queryKey: [...CONVERSATIONS_KEY, "turns", conversationId?.toString() ?? ""],
    queryFn: async (): Promise<ConversationTurnsResult | null> => {
      if (!actor || conversationId === null) return null;
      return actor.getConversationTurns(conversationId);
    },
    enabled: !!actor && !isFetching && context.gate && conversationId !== null,
  });
}

/** The saved rolling summary of one conversation, when retention allows it. */
export function useConversationSummary(
  conversationId: SidekickConversationId | null,
) {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  return useQuery({
    queryKey: [
      ...CONVERSATIONS_KEY,
      "summary",
      conversationId?.toString() ?? "",
    ],
    queryFn: async (): Promise<ConversationSummaryResult | null> => {
      if (!actor || conversationId === null) return null;
      return actor.getConversationSummary(conversationId);
    },
    enabled: !!actor && !isFetching && context.gate && conversationId !== null,
  });
}

/** Start a new conversation with an optional title. */
export function useStartConversation() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (title?: string | null): Promise<ConversationResult> => {
      const actor = await context.readyActor();
      return actor.startConversation(title ?? null);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
    },
  });
}

/** Resume one conversation: its record, recent turns and saved summary. */
export function useResumeConversation() {
  const context = usePersonalContext();
  return useMutation({
    mutationFn: async (
      conversationId: SidekickConversationId,
    ): Promise<ResumeConversationResult> => {
      const actor = await context.readyActor();
      return actor.resumeConversation(conversationId);
    },
  });
}

/** In-flight conversation starts per principal, so concurrent callers share one. */
const pendingConversationStarts = new Map<
  string,
  Promise<SidekickConversationId>
>();

const ACTIVE_CONVERSATION_STORAGE_PREFIX = "sov.activeConversationId.";

/** The active conversation ID saved on this device for a principal, or null. */
function readStoredConversationId(
  principalKey: string,
): SidekickConversationId | null {
  if (principalKey === "visitor" || principalKey === "restoring") return null;
  try {
    const raw = window.localStorage.getItem(
      ACTIVE_CONVERSATION_STORAGE_PREFIX + principalKey,
    );
    return raw && /^\d+$/.test(raw) ? BigInt(raw) : null;
  } catch {
    return null;
  }
}

/** Save or forget a principal's active conversation ID on this device. */
function writeStoredConversationId(
  principalKey: string,
  id: SidekickConversationId | null,
) {
  if (principalKey === "visitor" || principalKey === "restoring") return;
  try {
    const key = ACTIVE_CONVERSATION_STORAGE_PREFIX + principalKey;
    if (id === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, id.toString());
  } catch {
    // Storage unavailable (private mode): the ID still lives in the cache.
  }
}

/** Conversation IDs the server confirmed this session, per principal. */
const verifiedConversationIds = new Map<string, string>();
/** In-flight verifications, so concurrent callers share one server check. */
const pendingConversationChecks = new Map<string, Promise<boolean>>();

/**
 * Whether a stored conversation ID still belongs to the caller, checked with
 * `checkConversationOwnership` before it is reused. A notFound or notOwned
 * answer forgets it silently (a fresh conversation starts, no error screen);
 * a network failure keeps it so a brief outage never discards the
 * conversation.
 */
async function conversationStillExists(
  principalKey: string,
  id: SidekickConversationId,
  readyActor: () => Promise<backendInterface>,
): Promise<boolean> {
  const idText = id.toString();
  if (verifiedConversationIds.get(principalKey) === idText) return true;
  const checkKey = `${principalKey}:${idText}`;
  const pending = pendingConversationChecks.get(checkKey);
  if (pending) return pending;
  const check = (async () => {
    try {
      const actor = await readyActor();
      const ownership = await actor.checkConversationOwnership(id);
      if (ownership !== ConversationOwnership.owned) return false;
      verifiedConversationIds.set(principalKey, idText);
      return true;
    } catch {
      return true;
    }
  })();
  pendingConversationChecks.set(checkKey, check);
  try {
    return await check;
  } finally {
    pendingConversationChecks.delete(checkKey);
  }
}

/**
 * Forget the caller's active conversation everywhere (cache and device), for
 * example after memory is cleared, so the next turn starts a new conversation.
 */
export function useClearActiveConversation() {
  const { identity } = useInternetIdentity();
  const queryClient = useQueryClient();
  const principalKey = identity?.getPrincipal().toText() ?? "visitor";
  return useCallback(() => {
    pendingConversationStarts.delete(principalKey);
    writeStoredConversationId(principalKey, null);
    queryClient.setQueryData(
      ["engine", "activeConversationId", principalKey],
      null,
    );
  }, [queryClient, principalKey]);
}

/**
 * The one active conversation ID shared by voice, typing, Quiet Work and
 * reconnects. It lives in the query cache per principal and is saved on the
 * device, so a reload restores the same conversation; `ensureConversationId`
 * returns it or starts exactly one new conversation when none is active yet.
 * Setting null (a new conversation) or clearing memory forgets it.
 */
export function useActiveConversationId() {
  const { identity } = useInternetIdentity();
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  const principalKey = identity?.getPrincipal().toText() ?? "visitor";
  const queryKey = ["engine", "activeConversationId", principalKey] as const;
  const active = useQuery<SidekickConversationId | null>({
    queryKey,
    queryFn: () => readStoredConversationId(principalKey),
    initialData: () => readStoredConversationId(principalKey),
    enabled: false,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });
  const readyActor = context.readyActor;
  const setConversationId = useCallback(
    (id: SidekickConversationId | null) => {
      writeStoredConversationId(principalKey, id);
      if (id !== null) verifiedConversationIds.set(principalKey, id.toString());
      queryClient.setQueryData(
        ["engine", "activeConversationId", principalKey],
        id,
      );
    },
    [queryClient, principalKey],
  );
  // A stored ID restored on this device is checked with the server once, so a
  // conversation that no longer exists is forgotten before anything uses it.
  const storedId = active.data ?? null;
  useEffect(() => {
    if (storedId === null || !context.gate) return;
    let cancelled = false;
    void conversationStillExists(principalKey, storedId, readyActor).then(
      (exists) => {
        if (exists || cancelled) return;
        const key = ["engine", "activeConversationId", principalKey];
        if (
          queryClient.getQueryData<SidekickConversationId | null>(key) !==
          storedId
        )
          return;
        writeStoredConversationId(principalKey, null);
        queryClient.setQueryData(key, null);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [storedId, context.gate, principalKey, readyActor, queryClient]);
  const ensureConversationId = async (
    title?: string | null,
  ): Promise<SidekickConversationId> => {
    const key = ["engine", "activeConversationId", principalKey];
    const cached = queryClient.getQueryData<SidekickConversationId | null>(key);
    const current =
      cached === undefined ? readStoredConversationId(principalKey) : cached;
    if (current !== null) {
      if (cached === undefined) queryClient.setQueryData(key, current);
      // A stored ID is reused only once the server confirms it is still the
      // caller's; a missing one is forgotten and a new conversation starts.
      if (await conversationStillExists(principalKey, current, readyActor))
        return current;
      writeStoredConversationId(principalKey, null);
      if (
        queryClient.getQueryData<SidekickConversationId | null>(key) === current
      )
        queryClient.setQueryData(key, null);
    }
    const pending = pendingConversationStarts.get(principalKey);
    if (pending) return pending;
    const start = (async () => {
      const actor = await readyActor();
      const result = await actor.startConversation(title ?? null);
      if (result.__kind__ !== "success")
        throw new Error(
          result.__kind__ === "permissionDenied"
            ? result.permissionDenied.message
            : result.notFound.message,
        );
      writeStoredConversationId(principalKey, result.success.id);
      verifiedConversationIds.set(principalKey, result.success.id.toString());
      queryClient.setQueryData(key, result.success.id);
      void queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
      return result.success.id;
    })();
    pendingConversationStarts.set(principalKey, start);
    try {
      return await start;
    } finally {
      pendingConversationStarts.delete(principalKey);
    }
  };
  return {
    /** The active conversation ID, or null before one is started or chosen. */
    conversationId: active.data ?? null,
    /** Make an existing conversation active (resume) or clear it (null). */
    setConversationId,
    /** The active ID, starting one shared conversation when none exists. */
    ensureConversationId,
  };
}

/** Every organization field the conversational launcher fills, from the backend. */
export function useOrganizationFieldSchema() {
  const { actor, isFetching } = useSharedActor();
  return useQuery({
    queryKey: ["engine", "organizationFieldSchema"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getOrganizationFieldSchema();
    },
    enabled: !!actor && !isFetching,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/* ------------------------------------------------------------------ */
/* General-purpose chat with visuals                                   */
/* ------------------------------------------------------------------ */

/**
 * Ask the general-purpose companion a question and receive its answer with any
 * trusted visual descriptors. This is the unrestricted path: it is not limited
 * to Nation records, so ordinary questions are answered like any other.
 */
export function useChatGeneral() {
  const context = usePersonalContext();
  return useMutation({
    mutationFn: async (input: {
      message: string;
      nation: NationId | null;
    }): Promise<ChatAnswerResult> => {
      const actor = await context.readyActor();
      return actor.chatGeneral(input.message, input.nation);
    },
  });
}

/**
 * Ask the companion a question and receive its answer with the visual
 * descriptors it chose to show — maps, charts, tables, diagrams and images.
 */
export function useChatWithVisuals() {
  const context = usePersonalContext();
  return useMutation({
    mutationFn: async (input: {
      message: string;
      nation: NationId | null;
      conversationId?: SidekickConversationId | null;
    }): Promise<KinChatResult> => {
      await context.ensureReady();
      const actor = await context.readyActor();
      return actor.chatWithVisuals(
        input.message,
        input.nation,
        input.conversationId ?? null,
      );
    },
  });
}

/**
 * Ask Kin with the bounded context of what is on the Living canvas — the
 * active visual or open app and whether the person edited it — so Kin
 * continues from what the person sees. Same result shape as chatWithVisuals.
 */
export function useChatWithCanvas() {
  const context = usePersonalContext();
  return useMutation({
    mutationFn: async (input: {
      message: string;
      nation: NationId | null;
      canvas?: CanvasContext | null;
      conversationId?: SidekickConversationId | null;
    }): Promise<KinChatResult> => {
      await context.ensureReady();
      const actor = await context.readyActor();
      return actor.chatWithCanvas(
        input.message,
        input.nation,
        input.canvas ?? null,
        input.conversationId ?? null,
      );
    },
  });
}

/**
 * One typed Exhibition turn through the isolated visitor endpoint. The
 * context carries only the visitor's own recent turns; nothing is stored in
 * the operator's personal history.
 */
export function useChatWithCanvasExhibition() {
  const context = usePersonalContext();
  return useMutation({
    mutationFn: async (input: {
      message: string;
      canvas?: CanvasContext | null;
      context?: ExhibitionTurnContext | null;
    }): Promise<KinChatResult> => {
      await context.ensureReady();
      const actor = await context.readyActor();
      return actor.chatWithCanvasExhibition(
        input.message,
        input.canvas ?? null,
        input.context ?? null,
      );
    },
  });
}

/* ------------------------------------------------------------------ */
/* System awareness and awareness tools                                */
/* ------------------------------------------------------------------ */

/**
 * The caller's system awareness report: every capability the companion can
 * reach, with its permission, route and whether it needs confirmation. The
 * surface uses it to make every displayed capability clickable.
 */
export function useSystemAwareness() {
  const { actor, isFetching } = useSharedActor();
  const context = usePersonalContext();
  const { identity } = useInternetIdentity();
  return useQuery({
    queryKey: [
      "engine",
      "systemAwareness",
      identity?.getPrincipal().toText() ?? "visitor",
    ],
    queryFn: async (): Promise<SystemAwarenessReport | null> => {
      if (!actor) return null;
      return actor.getSystemAwareness();
    },
    enabled: !!actor && !isFetching && context.gate,
  });
}

/**
 * Run one awareness tool by name with its JSON arguments. The backend
 * revalidates authorization and returns the plain result text, so the model
 * never executes a consequential action itself.
 */
export function useExecuteAwarenessTool() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      name: string;
      argumentsJson: string;
    }): Promise<AwarenessToolResult> => {
      await context.ensureReady();
      const actor = await context.readyActor();
      return actor.executeAwarenessTool(input.name, input.argumentsJson);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickTurns"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Living windows — open and sync an application inside Living Mode    */
/* ------------------------------------------------------------------ */

/**
 * Open an application inside Living Mode by its capability key. The backend
 * returns the window's real fields and route, so the surface renders the
 * existing application in place instead of redirecting to the desktop.
 */
export function useOpenLivingWindow() {
  const { actor } = useSharedActor();
  return useMutation({
    mutationFn: async (input: {
      capabilityKey: string;
      nation: NationId | null;
    }): Promise<OpenLivingWindowResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.openLivingWindow(input.capabilityKey, input.nation);
    },
  });
}

/**
 * Sync a living window's edited fields back to the backend, so a manual change
 * made inside Living Mode is written to the same record Work Mode reads.
 */
export function useSyncLivingWindow() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      capabilityKey: string;
      edits: WindowEdit[];
    }): Promise<WindowSyncResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.syncLivingWindow(input.capabilityKey, input.edits);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "sidekickTurns"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Save a visual to Files                                              */
/* ------------------------------------------------------------------ */

/**
 * Save a visual output to the Nation's Files under Conversational Files. The
 * bytes are stored through the object-storage client and the file record is
 * created by the backend, so the saved visual appears in the Files application.
 */
export function useSaveVisualToFiles() {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      nation: NationId;
      folder: bigint | null;
      title: string;
      contentType: string;
      content: Uint8Array;
    }): Promise<SaveVisualResult> => {
      if (!actor) throw new Error("Backend is not ready");
      const bytes = new Uint8Array(input.content);
      const blob = ExternalBlob.fromBytes(
        bytes,
        input.contentType,
        input.title,
      );
      return actor.saveVisualToFiles(
        input.nation,
        input.folder,
        input.title,
        input.contentType,
        blob,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["sovereign", "files"] });
    },
  });
}
