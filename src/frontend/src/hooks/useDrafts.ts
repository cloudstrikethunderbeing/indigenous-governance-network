import {
  type Draft,
  type DraftId,
  DraftLifecycle,
  type DraftResult,
  type NationId,
  createActor,
} from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/**
 * Synchronized drafts.
 *
 * A draft is one record the Sidekick fills from conversation and the member can
 * edit in place. Living Mode and Work Mode read and write the same backend
 * records through these hooks, so an edit made in one surface is the same
 * record the other surface sees. A draft is never confirmed or executed by the
 * model: confirmation is always an explicit human action.
 */

/** The caller's own drafts across every Nation, newest first. */
export function useMyDrafts() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["drafts", "mine"],
    queryFn: async (): Promise<Draft[]> => {
      if (!actor) return [];
      return actor.listMyDrafts();
    },
    enabled: !!actor && !isFetching,
  });
}

/** The caller's drafts within one Nation, newest first. */
export function useMyDraftsInNation(nation: NationId) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["drafts", "nation", nation.toString()],
    queryFn: async (): Promise<Draft[]> => {
      if (!actor) return [];
      return actor.listMyDraftsInNation(nation);
    },
    enabled: !!actor && !isFetching,
  });
}

/** A single draft by id, or null when it does not exist or is not visible. */
export function useDraft(draftId: DraftId | null) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["drafts", "one", draftId?.toString() ?? "none"],
    queryFn: async (): Promise<DraftResult | null> => {
      if (!actor || draftId === null) return null;
      return actor.getDraft(draftId);
    },
    enabled: !!actor && !isFetching && draftId !== null,
  });
}

/** Create a new draft for a capability with its starting fields. */
export function useCreateDraft() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      nation,
      capabilityKey,
      fields,
    }: {
      nation: NationId;
      capabilityKey: string;
      fields: Array<[string, string]>;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.createDraft(nation, capabilityKey, fields);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["drafts"] });
    },
  });
}

/** Replace a draft's fields. */
export function useUpdateDraft() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      draftId,
      fields,
    }: {
      draftId: DraftId;
      fields: Array<[string, string]>;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.updateDraft(draftId, fields);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["drafts"] });
    },
  });
}

/**
 * Record a manual edit the member made to a draft. This is distinct from an
 * update so the backend can keep the human edit in the draft's history and the
 * Sidekick continues from the corrected state.
 */
export function useRecordManualDraftEdit() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      draftId,
      fields,
    }: {
      draftId: DraftId;
      fields: Array<[string, string]>;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.recordManualDraftEdit(draftId, fields);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["drafts"] });
    },
  });
}

/** Confirm a draft. This is the explicit human step that moves it forward. */
export function useConfirmDraft() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (draftId: DraftId) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.confirmDraft(draftId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["drafts"] });
    },
  });
}

/** The plain-language label for a draft's lifecycle. */
export function draftLifecycleLabel(lifecycle: DraftLifecycle): string {
  switch (lifecycle) {
    case DraftLifecycle.confirmed:
      return "Confirmed";
    case DraftLifecycle.executed:
      return "Executed";
    default:
      return "Draft";
  }
}

/** The plain-language message of a draft result, or null on success. */
export function draftResultMessage(result: DraftResult): string | null {
  switch (result.__kind__) {
    case "invalid":
      return result.invalid.message;
    case "permissionDenied":
      return result.permissionDenied.message;
    case "notFound":
      return result.notFound.message;
    default:
      return null;
  }
}
