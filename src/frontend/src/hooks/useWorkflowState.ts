import {
  type WorkflowKind,
  type WorkflowState,
  type WorkflowStatus,
  createActor,
} from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/**
 * SOVEREIGN OS — the shared workflow state.
 *
 * One record per workflow is the single source of truth for voice, typing,
 * touch and manual edits: every surface reads and writes the same backend
 * record, so a change made any way is reflected everywhere. A workflow can be
 * paused, saved, resumed, completed and dismissed, and its fields are updated
 * one key at a time so an in-progress draft survives a mode switch or reload.
 *
 * The backend is caller-scoped, so a visitor with no identity has no stored
 * workflow. The Living surface keeps that visitor's draft in local state and
 * never claims it is saved.
 */

const WORKFLOWS_KEY = ["living", "workflows"] as const;

/** The caller's own workflows, newest first. */
export function useMyWorkflows() {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: WORKFLOWS_KEY,
    queryFn: async (): Promise<WorkflowState[]> => {
      if (!actor) return [];
      return actor.listMyWorkflows();
    },
    enabled: !!actor && !isFetching,
  });
}

/** A single workflow by its stable key, or null when none is open. */
export function useWorkflowState(workflowKey: string) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["living", "workflow", workflowKey],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getWorkflowState(workflowKey);
    },
    enabled: !!actor && !isFetching && workflowKey.length > 0,
  });
}

/** Open a workflow, or return the existing one for the same key. */
export function useBeginWorkflow() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      workflowKey,
      kind,
      capabilityKey,
    }: {
      workflowKey: string;
      kind: WorkflowKind;
      capabilityKey: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.beginWorkflow(workflowKey, kind, capabilityKey);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: WORKFLOWS_KEY });
    },
  });
}

/** Write one field of a workflow, from any input path. */
export function useUpdateWorkflowState() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      workflowKey,
      currentStep,
      fieldKey,
      fieldValue,
    }: {
      workflowKey: string;
      currentStep: bigint;
      fieldKey: string;
      fieldValue: string;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.updateWorkflowState(
        workflowKey,
        currentStep,
        fieldKey,
        fieldValue,
      );
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["living", "workflow", variables.workflowKey],
      });
      void queryClient.invalidateQueries({ queryKey: WORKFLOWS_KEY });
    },
  });
}

/** Move a workflow between active, paused, saved, completed and dismissed. */
export function useSetWorkflowStatus() {
  const { actor } = useActor(createActor);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      workflowKey,
      status,
    }: {
      workflowKey: string;
      status: WorkflowStatus;
    }) => {
      if (!actor) throw new Error("Backend is not ready");
      return actor.setWorkflowStatus(workflowKey, status);
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ["living", "workflow", variables.workflowKey],
      });
      void queryClient.invalidateQueries({ queryKey: WORKFLOWS_KEY });
    },
  });
}
