import {
  type ActionOutcome,
  type AttachImageAnalysisResult,
  type CapabilityStatusReport,
  type CapturedImage,
  type CapturedImageMetadata,
  type ConnectionTestOutcome,
  type ConnectionTestResult,
  type ImageUnderstandingAvailability,
  type ImageUnderstandingResult,
  type IntelligenceConfigResult,
  type IntelligenceConfigView,
  type IntelligenceConnectionStatus,
  type IntelligenceConnectionTests,
  type IntelligenceDiagnostics,
  type IntelligenceSurface,
  type MeteringSummary,
  type ProviderId,
  type RealtimeErrorClearResult,
  type RealtimeVoiceModelOption,
  type RealtimeVoiceSelection,
  type SidekickConversationId,
  type UsageAllowance,
  type UsageLimitsUpdate,
  type UsageOverview,
  type VoiceMetering,
  createActor,
} from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import { ExternalBlob } from "@caffeineai/object-storage";
import type { Principal } from "@icp-sdk/core/principal";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePersonalContext } from "./useEngine";

/**
 * Administrator intelligence configuration and metering.
 *
 * These hooks read the shared, provider-independent intelligence endpoints. The
 * backend enforces administrator authorization on every write; the UI only
 * hides the controls. Credentials are never returned to the frontend — the
 * config view carries only a masked hint and whether a secret is stored.
 */

/** The current intelligence configuration: providers, assignments, shutdown. */
export function useIntelligenceConfig() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["intelligence", "config"],
    queryFn: async (): Promise<IntelligenceConfigView | null> => {
      if (!actor) return null;
      return actor.getIntelligenceConfig();
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * The current native intelligence connection status: whether a provider is
 * connected, which model answers, and the plain reason when it is unavailable.
 * The Living surface reads this to show one concise status line with a retry
 * action, and never starts another conversational engine in its place.
 */
export function useIntelligenceConnectionStatus() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["intelligence", "connectionStatus"],
    queryFn: async (): Promise<IntelligenceConnectionStatus | null> => {
      if (!actor) return null;
      return actor.getIntelligenceConnectionStatus();
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * The technical diagnostics for the intelligence gateway: provider, model,
 * spending caps, remaining voice allowance and the last failure. Reachable from
 * the diagnostics page so an administrator can see exactly what is wrong.
 */
export function useIntelligenceDiagnostics() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["intelligence", "diagnostics"],
    queryFn: async (): Promise<IntelligenceDiagnostics | null> => {
      if (!actor) return null;
      return actor.getIntelligenceDiagnostics();
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * The curated realtime voice models the backend offers for native speech. The
 * list is read from the backend so the administrator picks from the models the
 * platform actually supports, never a hardcoded catalogue.
 */
export function useRealtimeVoiceModels() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["intelligence", "realtimeVoiceModels"],
    queryFn: async (): Promise<RealtimeVoiceModelOption[]> => {
      if (!actor) return [];
      return actor.getRealtimeVoiceModels();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The persisted realtime voice selection: the model and voice in use. */
export function useRealtimeVoiceSelection() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["intelligence", "realtimeVoiceSelection"],
    queryFn: async (): Promise<RealtimeVoiceSelection | null> => {
      if (!actor) return null;
      return actor.getRealtimeVoiceSelection();
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * Change the realtime voice model and voice. The backend enforces administrator
 * authorization; the UI only hides the control from non-administrators.
 */
export function useSetRealtimeVoiceSelection() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      model,
      voice,
    }: {
      model: string;
      voice: string;
    }): Promise<IntelligenceConfigResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.setRealtimeVoiceSelection(model, voice);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "realtimeVoiceSelection"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "diagnostics"],
      });
    },
  });
}

/** Store or replace a provider credential. The secret is never echoed back. */
export function useSetProviderCredential() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      provider,
      secret,
    }: {
      provider: ProviderId;
      secret: string;
    }): Promise<IntelligenceConfigResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.setProviderCredential(provider, secret);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "config"],
      });
    },
  });
}

/** Revoke a provider credential so the provider becomes inactive. */
export function useRevokeProviderCredential() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      provider: ProviderId,
    ): Promise<IntelligenceConfigResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.revokeProviderCredential(provider);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "config"],
      });
    },
  });
}

/** Assign a provider and model to a surface (Sidekick or Discovery). */
export function useSetSurfaceAssignment() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      surface,
      provider,
      model,
    }: {
      surface: IntelligenceSurface;
      provider: ProviderId;
      model: string;
    }): Promise<IntelligenceConfigResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.setSurfaceAssignment(surface, provider, model);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "config"],
      });
    },
  });
}

/** Test a provider connection without storing anything. */
export function useTestProviderConnection() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (provider: ProviderId): Promise<ConnectionTestResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.testProviderConnection(provider);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "config"],
      });
    },
  });
}

/**
 * Test the text intelligence connection on its own. The backend performs a real
 * text request against the active provider and returns the exact outcome — HTTP
 * status, provider error code, message and a short summary — so an administrator
 * can tell whether the text path works independently of voice.
 */
export function useTestTextConnection() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<ConnectionTestOutcome> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.testTextConnection();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "diagnostics"],
      });
    },
  });
}

/**
 * Test the realtime voice connection on its own. The backend mints a real
 * realtime session against the active provider and returns the exact outcome —
 * HTTP status, provider error code, message and a short summary — so an
 * administrator can tell whether native voice works independently of text.
 */
export function useTestRealtimeVoiceConnection() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<ConnectionTestOutcome> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.testRealtimeVoiceConnection();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "diagnostics"],
      });
    },
  });
}

/**
 * Test both the text and realtime voice connections in one call. The backend
 * returns each path's own outcome, so the two results are never conflated.
 */
export function useTestIntelligenceConnections() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<IntelligenceConnectionTests> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.testIntelligenceConnections();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "diagnostics"],
      });
    },
  });
}

/** Turn the global emergency shutdown on or off. */
export function useSetEmergencyShutdown() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (enabled: boolean): Promise<IntelligenceConfigResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.setEmergencyShutdown(enabled);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "config"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "metering"],
      });
    },
  });
}

/** The caller's own metering summary: requests, tokens, cost and voice. */
export function useMyMeteringSummary() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["intelligence", "metering", "mine"],
    queryFn: async (): Promise<MeteringSummary | null> => {
      if (!actor) return null;
      return actor.getMyMeteringSummary();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The metering summary for a specific person within a Nation (admin view). */
export function useMeteringSummaryFor(
  person: Principal | null,
  nation: bigint,
) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: [
      "intelligence",
      "metering",
      person?.toText() ?? "none",
      nation.toString(),
    ],
    queryFn: async (): Promise<MeteringSummary | null> => {
      if (!actor || !person) return null;
      return actor.getMeteringSummaryFor(person, nation);
    },
    enabled: !!actor && !isFetching && person !== null,
  });
}

/** Record a completed voice session's minutes for metering. */
export function useRecordVoiceSession() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (minutes: bigint): Promise<VoiceMetering> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.recordVoiceSession(minutes);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["intelligence", "metering"],
      });
    },
  });
}

/** The plain-language message of an intelligence config result, or null. */
export function intelligenceResultMessage(
  result: IntelligenceConfigResult,
): string | null {
  switch (result.__kind__) {
    case "failure":
      return result.failure.message;
    case "invalid":
      return result.invalid.message;
    case "permissionDenied":
      return result.permissionDenied.message;
    default:
      return null;
  }
}

/** The plain-language message of a connection test, or null on success. */
export function connectionTestMessage(
  result: ConnectionTestResult,
): string | null {
  return result.__kind__ === "failed" ? result.failed.message : null;
}

/* ------------------------------------------------------------------ */
/* Conversational documents, image understanding, status and usage     */
/* ------------------------------------------------------------------ */

/**
 * Save a conversational document to Files. The returned ActionOutcome is the
 * only source of a completion message: `saved` means it really was saved.
 */
export function useSaveConversationalDocument() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      title: string;
      body: string;
      contentType: string;
      content: Uint8Array;
      nation?: bigint;
      rows?: Array<Array<string>>;
    }): Promise<ActionOutcome> => {
      if (!actor) throw new Error("Backend is not ready");
      const content = ExternalBlob.fromBytes(
        new Uint8Array(input.content),
        input.contentType,
        input.title,
      );
      return actor.saveConversationalDocument({
        title: input.title,
        body: input.body,
        contentType: input.contentType,
        content,
        nation: input.nation,
        rows: input.rows,
      });
    },
    onSuccess: (outcome) => {
      if (outcome.__kind__ === "saved")
        void queryClient.invalidateQueries({
          queryKey: ["sovereign", "files"],
        });
    },
  });
}

/** Whether a capable image-understanding provider is configured. */
export function useImageUnderstandingAvailability() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery<ImageUnderstandingAvailability>({
    queryKey: ["intelligence", "imageUnderstanding"],
    queryFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.getImageUnderstandingAvailability();
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * Describe a captured image. A Blob from the camera is sent as bytes with its
 * MIME type; the result is described, unavailable, denied or failed.
 */
export function useDescribeImage() {
  const { actor } = useActor(createActor);
  return useMutation({
    mutationFn: async (input: {
      prompt: string;
      image: Blob | CapturedImage;
    }): Promise<ImageUnderstandingResult> => {
      if (!actor) throw new Error("Backend is not ready");
      const image: CapturedImage =
        input.image instanceof Blob
          ? {
              __kind__: "bytes",
              bytes: {
                data: new Uint8Array(await input.image.arrayBuffer()),
                mimeType: input.image.type || "image/jpeg",
              },
            }
          : input.image;
      return actor.describeImage({ prompt: input.prompt, image });
    },
  });
}

/**
 * Attach a captured photo's analysis to a conversation so Kin continues from
 * what the camera saw. Waits for personal setup before calling the actor.
 */
export function useAttachCapturedImageAnalysis() {
  const context = usePersonalContext();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      conversationId: SidekickConversationId | null;
      analysis: string;
      metadata: CapturedImageMetadata;
    }): Promise<AttachImageAnalysisResult> => {
      const actor = await context.readyActor();
      return actor.attachCapturedImageAnalysis(
        input.conversationId,
        input.analysis,
        input.metadata,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["engine", "conversations"],
      });
    },
  });
}

/**
 * The real reason a captured image's analysis was not attached to the
 * conversation, or null when it was attached.
 */
export function attachImageAnalysisFailure(
  result: AttachImageAnalysisResult,
): string | null {
  switch (result.__kind__) {
    case "success":
      return null;
    case "needsClarification":
      return result.needsClarification.message;
    case "permissionDenied":
      return result.permissionDenied.message;
    case "notFound":
      return result.notFound.message;
  }
}

/** The plain-language text of an image-understanding result. */
export function imageUnderstandingMessage(
  result: ImageUnderstandingResult,
): string {
  switch (result.__kind__) {
    case "described":
      return result.described.text;
    case "unavailable":
      return result.unavailable.reason;
    case "denied":
      return result.denied.reason;
    case "failed":
      return result.failed.reason;
  }
}

/** Working capabilities and pending integrations, from the backend. */
export function useCapabilityStatus() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery<CapabilityStatusReport>({
    queryKey: ["intelligence", "capabilityStatus"],
    queryFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.getCapabilityStatus();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Admin-only usage overview across people, with the global cap. */
export function useUsageOverview(enabled = true) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery<UsageOverview>({
    queryKey: ["intelligence", "usageOverview"],
    queryFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.getUsageOverview();
    },
    enabled: !!actor && !isFetching && enabled,
    retry: false,
  });
}

/** The caller's own usage allowance for the current window. */
export function useMyUsageAllowance() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery<UsageAllowance>({
    queryKey: ["intelligence", "myUsageAllowance"],
    queryFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.getMyUsageAllowance();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Admin: update usage limits. Throws the plain reason on refusal. */
export function useUpdateUsageLimits() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (update: UsageLimitsUpdate): Promise<UsageOverview> => {
      if (!actor) throw new Error("Backend is not ready");
      const result = await actor.updateUsageLimits(update);
      if (result.__kind__ === "ok") return result.ok;
      throw new Error(
        result.err.__kind__ === "notAuthorized"
          ? "Only an administrator can change usage limits."
          : `Invalid usage window: ${result.err.invalidWindow}`,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["intelligence"] });
    },
  });
}

/**
 * Admin: clear the shared provider error recorded for everyone. Resolves with
 * the backend's plain message; throws the plain reason on refusal or failure.
 */
export function useClearSharedProviderError() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<string> => {
      if (!actor) throw new Error("The service is not ready yet.");
      const result: RealtimeErrorClearResult =
        await actor.clearSharedProviderError();
      if (result.__kind__ === "success") return result.success.message;
      if (result.__kind__ === "permissionDenied") {
        throw new Error(result.permissionDenied.message);
      }
      throw new Error(result.failure.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["intelligence"] });
      void queryClient.invalidateQueries({
        queryKey: ["engine", "realtimeVoiceStatus"],
      });
    },
  });
}

/** Image model settings live with the Future Concepts hooks; re-exported here. */
export {
  imageErrorMessage,
  useCheckImageModelAvailability,
  useImageGenerationSettings,
  useImageUsageStatus,
  useSetImageGenerationSettings,
} from "./useFutureConcepts";
