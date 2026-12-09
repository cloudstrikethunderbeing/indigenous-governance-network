import {
  type CapabilityContract,
  type Capture,
  type CaptureId,
  type CaptureKind,
  type CaptureLocation,
  type CompanionExpression,
  type CompanionState,
  type Finding,
  type FindingId,
  type LabelSuggestion,
  type NextAction,
  type PermissionContract,
  type VisualComponentContract,
  createActor,
} from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/* ------------------------------------------------------------------ */
/* Companion expression                                                */
/* ------------------------------------------------------------------ */

/**
 * The companion's expression for a conversational state. The backend resolves
 * the state into a caption, reduced-motion and silent flags so every surface
 * expresses the companion the same way. A visitor with no identity still gets
 * the same expression: it is a pure presentation read, not stored data.
 */
export function useCompanionExpression(
  state: CompanionState,
  caption: string | null,
  reducedMotion: boolean,
  silent: boolean,
) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: [
      "living",
      "companionExpression",
      state,
      caption ?? "",
      reducedMotion,
      silent,
    ],
    queryFn: async (): Promise<CompanionExpression | null> => {
      if (!actor) return null;
      return actor.getCompanionExpression(
        state,
        caption,
        reducedMotion,
        silent,
      );
    },
    enabled: !!actor && !isFetching,
  });
}

/* ------------------------------------------------------------------ */
/* Captures — photos, documents and field observations                 */
/* ------------------------------------------------------------------ */

/** The caller's own captures, newest first. */
export function useMyCaptures() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["living", "captures"],
    queryFn: async (): Promise<Capture[]> => {
      if (!actor) return [];
      return actor.listMyCaptures();
    },
    enabled: !!actor && !isFetching,
  });
}

/** A single capture by id, or null when it does not exist. */
export function useCapture(captureId: CaptureId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["living", "capture", captureId.toString()],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getCapture(captureId);
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * Record a capture. Consent is required by the backend: a capture without
 * explicit consent is refused, so the caller must pass the member's decision.
 */
export function useRecordCapture() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      kind,
      fileHash,
      metadata,
      location,
      consent,
    }: {
      kind: CaptureKind;
      fileHash: string;
      metadata: Array<[string, string]>;
      location: CaptureLocation | null;
      consent: boolean;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.recordCapture(kind, fileHash, metadata, location, consent);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["living", "captures"] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Findings — suggestions stay visibly distinct from verified labels   */
/* ------------------------------------------------------------------ */

/** The caller's own findings, newest first. */
export function useMyFindings() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["living", "findings"],
    queryFn: async (): Promise<Finding[]> => {
      if (!actor) return [];
      return actor.listMyFindings();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The findings filed against one capture. */
export function useFindingsForCapture(captureId: CaptureId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["living", "findings", "capture", captureId.toString()],
    queryFn: async (): Promise<Finding[]> => {
      if (!actor) return [];
      return actor.listFindingsForCapture(captureId);
    },
    enabled: !!actor && !isFetching,
  });
}

/** A single finding by id, or null when it does not exist. */
export function useFinding(findingId: FindingId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["living", "finding", findingId.toString()],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getFinding(findingId);
    },
    enabled: !!actor && !isFetching,
  });
}

/** File a finding against a capture, carrying its label suggestions. */
export function useRecordFinding() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      captureId,
      title,
      suggestions,
    }: {
      captureId: CaptureId;
      title: string;
      suggestions: LabelSuggestion[];
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.recordFinding(captureId, title, suggestions);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["living", "findings"] });
    },
  });
}

/** Accept one suggested label, promoting it to a verified label. */
export function useAcceptFindingSuggestion() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      findingId,
      index,
    }: {
      findingId: FindingId;
      index: bigint;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.acceptFindingSuggestion(findingId, index);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["living", "findings"] });
    },
  });
}

/** Correct one suggested label with the member's own wording. */
export function useCorrectFindingSuggestion() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      findingId,
      index,
      correctedLabel,
    }: {
      findingId: FindingId;
      index: bigint;
      correctedLabel: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.correctFindingSuggestion(findingId, index, correctedLabel);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["living", "findings"] });
    },
  });
}

/** Reject one suggested label so it is never treated as verified. */
export function useRejectFindingSuggestion() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      findingId,
      index,
    }: {
      findingId: FindingId;
      index: bigint;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.rejectFindingSuggestion(findingId, index);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["living", "findings"] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Contracts — capability, permission and visual-component standards   */
/* ------------------------------------------------------------------ */

/** The standardized capability contracts new capabilities plug into. */
export function useCapabilityContracts() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["living", "capabilityContracts"],
    queryFn: async (): Promise<CapabilityContract[]> => {
      if (!actor) return [];
      return actor.listCapabilityContracts();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The standardized permission contracts. */
export function usePermissionContracts() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["living", "permissionContracts"],
    queryFn: async (): Promise<PermissionContract[]> => {
      if (!actor) return [];
      return actor.listPermissionContracts();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The standardized visual-component contracts. */
export function useVisualComponentContracts() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["living", "visualComponentContracts"],
    queryFn: async (): Promise<VisualComponentContract[]> => {
      if (!actor) return [];
      return actor.listVisualComponentContracts();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The relevant next actions the companion can offer without forcing a flow. */
export function useNextActions() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["living", "nextActions"],
    queryFn: async (): Promise<NextAction[]> => {
      if (!actor) return [];
      return actor.listNextActions();
    },
    enabled: !!actor && !isFetching,
  });
}
