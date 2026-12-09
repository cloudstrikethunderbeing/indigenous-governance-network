import { type ReactNode, useCallback, useMemo, useState } from "react";

import {
  type ComponentDescriptor,
  WorkflowKind,
  WorkflowStatus,
} from "@/backend";
import {
  type WorkflowBridge,
  WorkflowProvider,
} from "@/components/os/living/components/WorkflowContext";
import {
  useBeginWorkflow,
  useSetWorkflowStatus,
  useUpdateWorkflowState,
} from "@/hooks/useWorkflowState";

/**
 * Mounts the shared workflow bridge around one inline component so every edit
 * it makes is written to a single workflow record. A signed-in member's edits
 * are written to the backend workflow (the single source of truth for voice,
 * typing, touch and manual edits); a visitor with no identity keeps the same
 * fields in local state and is never told they were saved.
 *
 * The bridge also owns the conversational hand-offs — continue, switch topic
 * and restore — so a component never needs to know how the thread works. When
 * the surface does not supply them they are inert, so a component still renders
 * and edits safely on its own.
 */

/** Map a component kind to the workflow kind it belongs to. */
function workflowKindFor(componentKind: string): WorkflowKind {
  switch (componentKind) {
    case "ballot":
    case "voteOptions":
      return WorkflowKind.vote;
    case "messageDraft":
    case "messagePreview":
      return WorkflowKind.message;
    case "shareCheck":
      return WorkflowKind.share;
    case "proposalCard":
    case "proposalList":
    case "proposalDraft":
      return WorkflowKind.proposal;
    default:
      return WorkflowKind.custom;
  }
}

export default function WorkflowBridgeProvider({
  descriptor,
  persisted = false,
  onContinue,
  onSwitchTopic,
  onRestore,
  children,
}: {
  descriptor: ComponentDescriptor;
  persisted?: boolean;
  onContinue?: (message: string) => void;
  onSwitchTopic?: () => void;
  onRestore?: () => void;
  children: ReactNode;
}) {
  const begin = useBeginWorkflow();
  const update = useUpdateWorkflowState();
  const setStatus = useSetWorkflowStatus();

  const { componentKind, dataPayload } = descriptor;
  const workflowKey = `${componentKind}:${dataPayload
    .slice(0, 2)
    .map(([key, value]) => `${key}=${value}`)
    .join("|")}`;
  const kind = workflowKindFor(componentKind);
  const capabilityKey = componentKind;

  const [fields, setFields] = useState<Array<[string, string]>>(dataPayload);
  // The step tracks how many fields the member has filled, so a resumed
  // workflow opens where they left off. It is derived, never a draft reset.
  const currentStep = BigInt(fields.length);

  const updateField = useCallback(
    (fieldKey: string, fieldValue: string) => {
      setFields((current) => {
        const index = current.findIndex(([key]) => key === fieldKey);
        if (index === -1) return [...current, [fieldKey, fieldValue]];
        const next = current.slice();
        next[index] = [fieldKey, fieldValue];
        return next;
      });
      if (!persisted) return;
      update.mutate({ workflowKey, currentStep, fieldKey, fieldValue });
    },
    [persisted, update, workflowKey, currentStep],
  );

  const save = useCallback(() => {
    if (!persisted) return;
    begin.mutate(
      { workflowKey, kind, capabilityKey },
      {
        onSuccess: () =>
          setStatus.mutate({ workflowKey, status: WorkflowStatus.saved }),
      },
    );
  }, [persisted, begin, setStatus, workflowKey, kind, capabilityKey]);

  const pause = useCallback(() => {
    if (!persisted) return;
    setStatus.mutate({ workflowKey, status: WorkflowStatus.paused });
  }, [persisted, setStatus, workflowKey]);

  const dismiss = useCallback(() => {
    if (!persisted) return;
    setStatus.mutate({ workflowKey, status: WorkflowStatus.dismissed });
  }, [persisted, setStatus, workflowKey]);

  const resume = useCallback(() => {
    if (!persisted) return;
    setStatus.mutate({ workflowKey, status: WorkflowStatus.active });
  }, [persisted, setStatus, workflowKey]);

  const bridge = useMemo<WorkflowBridge>(
    () => ({
      workflowKey,
      kind,
      capabilityKey,
      currentStep,
      fields,
      persisted,
      updateField,
      save,
      pause,
      dismiss,
      resume,
      continueWith: onContinue ?? (() => undefined),
      switchTopic: onSwitchTopic ?? (() => undefined),
      restoreInterrupted: onRestore ?? (() => undefined),
    }),
    [
      workflowKey,
      kind,
      capabilityKey,
      currentStep,
      fields,
      persisted,
      updateField,
      save,
      pause,
      dismiss,
      resume,
      onContinue,
      onSwitchTopic,
      onRestore,
    ],
  );

  return <WorkflowProvider value={bridge}>{children}</WorkflowProvider>;
}
