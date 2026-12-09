import { useActor, useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import {
  KinAvatarStyle,
  KinConversationalStyle,
  KinEnvironment,
  KinMicSensitivity,
  KinOnboardingStatus,
  type KinPendingAction,
  type KinPendingActionId,
  type KinPendingDecision,
  KinPersonality,
  type KinResult,
  type KinSettings,
  type KinSettingsUpdate,
  KinVoice,
  type KinVoiceOption,
  createActor,
} from "@/backend";
import { usePersonalReady, useSharedActor } from "@/hooks/useEngine";

/**
 * SOV — Kin, the person's own Companion.
 *
 * Settings are keyed per principal so one identity never sees another's Kin.
 * A signed-out visitor always receives the default Kin (the backend returns the
 * same defaults for an anonymous caller and refuses every write).
 */

/** The default Kin, identical to the backend's defaults. */
export const DEFAULT_KIN_SETTINGS: KinSettings = {
  name: "Kin",
  voice: KinVoice.marin,
  personality: KinPersonality.warm,
  avatar: KinAvatarStyle.earth,
  environment: KinEnvironment.riverbank,
  onboarding: KinOnboardingStatus.notStarted,
  micSensitivity: KinMicSensitivity.natural,
  pushToTalk: false,
  firstPerson: true,
  conversationalStyle: KinConversationalStyle.balanced,
  relationshipContext: "",
};

/** The longest relationship context the backend accepts. */
export const KIN_RELATIONSHIP_CONTEXT_MAX = 280;

/** The OpenAI Realtime voice identifier for a Kin voice (same as its value). */
export function kinVoiceId(voice: KinVoice): string {
  return voice;
}

/** The plain-language reason a Kin write was refused. */
export function kinErrorMessage(result: KinResult): string | null {
  if (result.__kind__ === "ok") return null;
  if (result.err.__kind__ === "anonymous")
    return "Sign in to personalize your Kin.";
  if (result.err.__kind__ === "invalidRelationshipContext")
    return (
      result.err.invalidRelationshipContext ||
      `Keep the relationship note to ${KIN_RELATIONSHIP_CONTEXT_MAX} characters.`
    );
  return result.err.invalidName;
}

/** The query-key root for the signed-in identity, or "visitor". */
function useKinPrincipalKey(): string {
  const { identity, isAuthenticated } = useInternetIdentity();
  return isAuthenticated && identity
    ? identity.getPrincipal().toText()
    : "visitor";
}

export function kinSettingsKey(principal: string) {
  return ["kin", "settings", principal] as const;
}

/** The caller's Kin settings; defaults while signed out or loading. */
export function useMyKinSettings() {
  const { actor, isFetching } = useActor(createActor);
  const { isAuthenticated } = useInternetIdentity();
  const principal = useKinPrincipalKey();
  const ready = usePersonalReady();
  const query = useQuery<KinSettings>({
    queryKey: kinSettingsKey(principal),
    queryFn: async () => {
      if (!actor || !isAuthenticated) return DEFAULT_KIN_SETTINGS;
      return actor.getMyKinSettings();
    },
    enabled: !!actor && !isFetching && ready,
    staleTime: 60_000,
  });
  return {
    ...query,
    settings: query.data ?? DEFAULT_KIN_SETTINGS,
    signedIn: isAuthenticated,
    /**
     * True only once the personal-ready query has returned the caller's real
     * settings. While the query is disabled `isLoading` is false and the
     * defaults are shown, so onboarding must wait for this flag instead.
     */
    loaded:
      isAuthenticated && ready && query.isSuccess && query.data !== undefined,
  };
}

/** Save a partial Kin update. Resolves with the saved settings. */
export function useUpdateMyKinSettings() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  const principal = useKinPrincipalKey();
  return useMutation({
    mutationFn: async (update: KinSettingsUpdate): Promise<KinSettings> => {
      if (!actor) throw new Error("Backend is not ready");
      const result = await actor.updateMyKinSettings(update);
      if (result.__kind__ === "err")
        throw new Error(kinErrorMessage(result) ?? "Kin could not be saved.");
      return result.ok;
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(kinSettingsKey(principal), saved);
    },
  });
}

/** Record whether personalized onboarding was skipped or completed. */
export function useSetKinOnboardingStatus() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  const principal = useKinPrincipalKey();
  return useMutation({
    mutationFn: async (status: KinOnboardingStatus): Promise<KinSettings> => {
      if (!actor) throw new Error("Backend is not ready");
      const result = await actor.setKinOnboardingStatus(status);
      if (result.__kind__ === "err")
        throw new Error(
          kinErrorMessage(result) ?? "Onboarding could not be saved.",
        );
      return result.ok;
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(kinSettingsKey(principal), saved);
    },
  });
}

/** Every voice a Kin can speak with. Public, the same for everyone. */
export function useKinVoiceOptions() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery<KinVoiceOption[]>({
    queryKey: ["kin", "voiceOptions"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listKinVoiceOptions();
    },
    enabled: !!actor && !isFetching,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/* ------------------------------------------------------------------ */
/* Kin human confirmation                                              */
/* ------------------------------------------------------------------ */

/** Reload the caller's Kin settings, e.g. after Kin changed them on approval. */
export function useRefreshKinSettings() {
  const queryClient = useQueryClient();
  const principal = useKinPrincipalKey();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: kinSettingsKey(principal) });
  }, [queryClient, principal]);
}

export function kinPendingKey(principal: string) {
  return ["kin", "pending", principal] as const;
}

/**
 * The consequential Kin actions waiting for the caller's on-screen approval.
 * Nothing in this list has run; it runs only through `useApproveKinAction`.
 */
export function useMyPendingKinActions(enabled = true) {
  const { actor, isFetching } = useSharedActor();
  const { isAuthenticated } = useInternetIdentity();
  const principal = useKinPrincipalKey();
  const ready = usePersonalReady();
  return useQuery<KinPendingAction[]>({
    queryKey: kinPendingKey(principal),
    queryFn: async () => {
      if (!actor || !isAuthenticated) return [];
      return actor.listMyPendingKinActions();
    },
    enabled: enabled && !!actor && !isFetching && isAuthenticated && ready,
    staleTime: 5_000,
  });
}

/** The plain-language result of an approval or decline. */
export function kinDecisionMessage(decision: KinPendingDecision): {
  completed: boolean;
  text: string;
} {
  switch (decision.__kind__) {
    case "approved":
      return {
        completed: true,
        text: decision.approved.message || "Done.",
      };
    case "declined":
      return { completed: false, text: "Declined. Nothing was changed." };
    case "expired":
      return {
        completed: false,
        text: "That request expired before it was approved. Nothing was changed.",
      };
    case "notFound":
      return {
        completed: false,
        text: "That request is no longer waiting. Nothing was changed.",
      };
    case "failed":
      return {
        completed: false,
        text: `Not completed: ${decision.failed}`,
      };
  }
}

function useKinDecision(kind: "approve" | "decline") {
  const { actor } = useSharedActor();
  const queryClient = useQueryClient();
  const principal = useKinPrincipalKey();
  return useMutation({
    mutationFn: async (id: KinPendingActionId): Promise<KinPendingDecision> => {
      if (!actor) throw new Error("Backend is not ready");
      return kind === "approve"
        ? actor.approveKinAction(id)
        : actor.declineKinAction(id);
    },
    onSuccess: (decision) => {
      void queryClient.invalidateQueries({
        queryKey: kinPendingKey(principal),
      });
      // An approved Kin action may have changed Kin's own settings.
      if (decision.__kind__ === "approved")
        void queryClient.invalidateQueries({
          queryKey: kinSettingsKey(principal),
        });
    },
  });
}

/** Approve one pending Kin action: only now does it run. */
export function useApproveKinAction() {
  return useKinDecision("approve");
}

/** Decline one pending Kin action: it never runs. */
export function useDeclineKinAction() {
  return useKinDecision("decline");
}
