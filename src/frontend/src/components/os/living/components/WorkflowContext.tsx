import { createContext, useContext } from "react";

import type { WorkflowKind } from "@/backend";

/**
 * The shared workflow state every inline component reads and writes.
 *
 * One workflow record is the single source of truth for voice, typing, touch
 * and manual edits: a change made any way is written here, and every surface
 * that reads the same workflow reflects it. The Living surface owns the
 * provider; a component only ever calls these functions.
 */
export interface WorkflowBridge {
  /** The stable key of the workflow this component edits. */
  workflowKey: string;
  /** The workflow kind, used when the workflow is first opened. */
  kind: WorkflowKind;
  /** The capability the workflow belongs to. */
  capabilityKey: string;
  /** The current step index of the workflow. */
  currentStep: bigint;
  /** The workflow's fields as an ordered list of key/value pairs. */
  fields: Array<[string, string]>;
  /** Whether the workflow is stored on the backend (a signed-in member). */
  persisted: boolean;
  /** Write one field from any input path. */
  updateField: (fieldKey: string, fieldValue: string) => void;
  /** Save the workflow so it can be resumed later. */
  save: () => void;
  /** Pause the workflow without losing its fields. */
  pause: () => void;
  /** Dismiss the workflow. */
  dismiss: () => void;
  /** Resume a paused or saved workflow. */
  resume: () => void;
  /** Ask the companion to continue the conversation with a message. */
  continueWith: (message: string) => void;
  /** Switch topic without losing the current workflow. */
  switchTopic: () => void;
  /** Restore the most recent interrupted workflow. */
  restoreInterrupted: () => void;
}

const WorkflowContext = createContext<WorkflowBridge | null>(null);

/** Provide the shared workflow bridge to every inline component. */
export const WorkflowProvider = WorkflowContext.Provider;

/** Read the shared workflow bridge, or null when no workflow is open. */
export function useWorkflowBridge(): WorkflowBridge | null {
  return useContext(WorkflowContext);
}
