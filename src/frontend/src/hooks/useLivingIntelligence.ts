import {
  type DiscoveryObservation,
  type ExhibitionResult,
  type ExhibitionSession,
  type ExhibitionSessionId,
  type IdentityPrinciples,
  type IntelligenceFrameworkResult,
  type LivingProfileSnapshot,
  type OrganizationFramework,
  type Reflection,
  type ReflectionId,
  type ReflectionKind,
  type UndripArticle,
  type UndripAuthorizationRecord,
  type UndripAuthorizationStage,
  type UndripAuthorizationStageId,
  type UndripFramework,
  type UndripFrameworkResult,
  type UndripFrameworkStatus,
  createActor,
} from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/**
 * SOVEREIGN OS — Living Intelligence hooks.
 *
 * These wrap the backend methods the administrator surfaces need: the six
 * foundational principles, organization knowledge frameworks, discovery
 * observations, reflections, the Living Profile snapshot, the UNDRIP knowledge
 * framework and Exhibition Mode sessions. They follow the same conventions as
 * `useEngine.ts`: every read is a `useQuery` over `useActor(createActor)`, every
 * write is a `useMutation` that invalidates the affected keys on success, and
 * the backend remains the only source of truth. Nothing here invents data.
 */

/* ------------------------------------------------------------------ */
/* Principles — the six foundational principles per identity           */
/* ------------------------------------------------------------------ */

/** The caller's foundational principles and any additional ones they added. */
export function useMyPrinciples() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "principles"],
    queryFn: async (): Promise<IdentityPrinciples | null> => {
      if (!actor) return null;
      return actor.getMyPrinciples();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Add one additional principle to the caller's identity. */
export function useAddMyPrinciple() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      principle: string,
    ): Promise<IntelligenceFrameworkResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.addMyPrinciple(principle);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "principles"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "profileSnapshot"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Organization knowledge frameworks                                   */
/* ------------------------------------------------------------------ */

/** The caller's organization knowledge frameworks, newest first. */
export function useListMyOrganizationFrameworks() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "organizationFrameworks"],
    queryFn: async (): Promise<OrganizationFramework[]> => {
      if (!actor) return [];
      return actor.listMyOrganizationFrameworks();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Create an organization knowledge framework bound to a scope. */
export function useCreateOrganizationFramework() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      scopeId,
      name,
      principles,
      knowledgeTopics,
    }: {
      scopeId: bigint;
      name: string;
      principles: string[];
      knowledgeTopics: string[];
    }): Promise<IntelligenceFrameworkResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.createOrganizationFramework(
        scopeId,
        name,
        principles,
        knowledgeTopics,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "organizationFrameworks"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Discovery observations                                              */
/* ------------------------------------------------------------------ */

/** The caller's recorded discovery observations, newest first. */
export function useListMyDiscoveryObservations() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "discoveryObservations"],
    queryFn: async (): Promise<DiscoveryObservation[]> => {
      if (!actor) return [];
      return actor.listMyDiscoveryObservations();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Record one discovery observation with a confidence level. */
export function useRecordDiscoveryObservation() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      observation,
      confidence,
    }: {
      observation: string;
      confidence: bigint;
    }): Promise<IntelligenceFrameworkResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.recordDiscoveryObservation(observation, confidence);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "discoveryObservations"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Reflections                                                         */
/* ------------------------------------------------------------------ */

/** The caller's reflections, newest first. */
export function useListMyReflections() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "reflections"],
    queryFn: async (): Promise<Reflection[]> => {
      if (!actor) return [];
      return actor.listMyReflections();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Record a reflection of a given kind. */
export function useRecordReflection() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      kind,
      text,
    }: {
      kind: ReflectionKind;
      text: string;
    }): Promise<IntelligenceFrameworkResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.recordReflection(kind, text);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "reflections"],
      });
    },
  });
}

/** Resolve a reflection, recording how it was settled. */
export function useResolveReflection() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      reflectionId,
      kind,
    }: {
      reflectionId: ReflectionId;
      kind: ReflectionKind;
    }): Promise<IntelligenceFrameworkResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.resolveReflection(reflectionId, kind);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "reflections"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Living Profile snapshot                                             */
/* ------------------------------------------------------------------ */

/** The caller's Living Profile snapshot: principles, memory and metadata. */
export function useMyLivingProfileSnapshot() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "profileSnapshot"],
    queryFn: async (): Promise<LivingProfileSnapshot | null> => {
      if (!actor) return null;
      return actor.getMyLivingProfileSnapshot();
    },
    enabled: !!actor && !isFetching,
  });
}

/* ------------------------------------------------------------------ */
/* UNDRIP knowledge framework                                          */
/* ------------------------------------------------------------------ */

/** The caller's UNDRIP framework, or null when it has not been loaded. */
export function useMyUndripFramework() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "undripFramework"],
    queryFn: async (): Promise<UndripFramework | null> => {
      if (!actor) return null;
      return actor.getMyUndripFramework();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The caller's UNDRIP framework status. */
export function useMyUndripFrameworkStatus() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "undripStatus"],
    queryFn: async (): Promise<UndripFrameworkStatus | null> => {
      if (!actor) return null;
      return actor.getMyUndripFrameworkStatus();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Every UNDRIP article in the indexed framework. */
export function useUndripArticles() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "undripArticles"],
    queryFn: async (): Promise<UndripArticle[]> => {
      if (!actor) return [];
      return actor.listUndripArticles();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The caller's UNDRIP legislative initiatives and their authorization stages. */
export function useUndripInitiatives() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "undripInitiatives"],
    queryFn: async (): Promise<UndripAuthorizationRecord[]> => {
      if (!actor) return [];
      return actor.listUndripInitiatives();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Load the UNDRIP framework into the caller's identity. */
export function useLoadUndripFramework() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<UndripFrameworkResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.loadUndripFramework();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripFramework"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripStatus"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripArticles"],
      });
    },
  });
}

/** Activate the UNDRIP framework for the administrator. */
export function useActivateUndripFramework() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<UndripFrameworkResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.activateUndripFramework();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripFramework"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripStatus"],
      });
    },
  });
}

/** Deactivate the UNDRIP framework for the administrator. */
export function useDeactivateUndripFramework() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<UndripFrameworkResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.deactivateUndripFramework();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripFramework"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripStatus"],
      });
    },
  });
}

/** Search the indexed UNDRIP articles by text and theme. */
export function useSearchUndripArticles(queryText: string) {
  const { actor, isFetching } = useActor(createActor);
  const trimmed = queryText.trim();
  return useQuery({
    queryKey: ["livingIntelligence", "undripSearch", trimmed],
    queryFn: async (): Promise<UndripArticle[]> => {
      if (!actor) return [];
      return actor.searchUndripArticles(trimmed);
    },
    enabled: !!actor && !isFetching && trimmed.length > 0,
  });
}

/** Record a new formal legislative initiative for the administrator. */
export function useRecordUndripInitiative() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      initiativeTitle: string,
    ): Promise<UndripFrameworkResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.recordUndripInitiative(initiativeTitle);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripInitiatives"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripFramework"],
      });
    },
  });
}

/** Record one authorization stage of a UNDRIP legislative initiative. */
export function useRecordUndripAuthorizationStage() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      initiativeId,
      stage,
      note,
    }: {
      initiativeId: UndripAuthorizationStageId;
      stage: UndripAuthorizationStage;
      note: string | null;
    }): Promise<UndripFrameworkResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.recordUndripAuthorizationStage(initiativeId, stage, note);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripInitiatives"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "undripFramework"],
      });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Exhibition Mode sessions                                            */
/* ------------------------------------------------------------------ */

/** The caller's exhibition sessions, newest first. */
export function useMyExhibitionSessions() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["livingIntelligence", "exhibitionSessions"],
    queryFn: async (): Promise<ExhibitionSession[]> => {
      if (!actor) return [];
      return actor.listMyExhibitionSessions();
    },
    enabled: !!actor && !isFetching,
  });
}

/** Open a new exhibition session for a given context. */
export function useOpenExhibitionSession() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (context: string): Promise<ExhibitionResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.openExhibitionSession(context);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "exhibitionSessions"],
      });
    },
  });
}

/** Pause an open exhibition session. */
export function usePauseExhibitionSession() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      sessionId: ExhibitionSessionId,
    ): Promise<ExhibitionResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.pauseExhibitionSession(sessionId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "exhibitionSessions"],
      });
    },
  });
}

/** Resume a paused exhibition session. */
export function useResumeExhibitionSession() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      sessionId: ExhibitionSessionId,
    ): Promise<ExhibitionResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.resumeExhibitionSession(sessionId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "exhibitionSessions"],
      });
    },
  });
}

/** Close an exhibition session. */
export function useCloseExhibitionSession() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      sessionId: ExhibitionSessionId,
    ): Promise<ExhibitionResult> => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.closeExhibitionSession(sessionId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["livingIntelligence", "exhibitionSessions"],
      });
    },
  });
}

/** The plain-language message carried by an exhibition result. */
export function exhibitionResultMessage(result: ExhibitionResult): string {
  switch (result.__kind__) {
    case "success":
      return result.success.message;
    case "invalid":
      return result.invalid.message;
    case "permissionDenied":
      return result.permissionDenied.message;
    case "notFound":
      return result.notFound.message;
    default:
      return "The exhibition session could not be updated.";
  }
}

/** The plain-language message carried by an intelligence framework result. */
export function frameworkResultMessage(
  result: IntelligenceFrameworkResult,
): string {
  switch (result.__kind__) {
    case "success":
      return result.success.message;
    case "invalid":
      return result.invalid.message;
    case "permissionDenied":
      return result.permissionDenied.message;
    case "notFound":
      return result.notFound.message;
    default:
      return "That change could not be saved.";
  }
}
