import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import {
  AlertCircle,
  CheckCircle2,
  History,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useMemo, useState } from "react";

import type {
  ComponentDescriptor,
  NationId,
  ProposedAction,
  VisualDescriptor,
} from "@/backend";
import FluidComponent from "@/components/os/living/FluidComponent";
import VisualView from "@/components/os/living/VisualView";
import { humanizeKey } from "@/components/os/living/payload";
import {
  type SidekickTurnView,
  actionResultMessage,
  isAwaitingConfirmation,
  isConfirmed,
  isDeclined,
} from "@/hooks/useEngine";
import { useMyNations } from "@/hooks/useSovereign";

/**
 * The Sidekick conversation surface: one persistent contextual surface.
 *
 * The latest response and its visual replace the active visual instead of
 * stacking another turn. The member's most recent message is shown as a small
 * prompt above the answer, and the answer's trusted fluid components render
 * beneath it. Earlier turns are kept separately and reachable on demand through
 * the history control — they are never appended into a growing column.
 *
 * There is no automatic page scrolling and no scroll-into-view: the surface
 * stays where the member left it. The model is the only conversational
 * responder, so no fallback or limit notice is shown — a genuine failure is
 * reported as a failure by the page. When a turn carries a proposed action, it
 * appears as an explicit gate that names exactly what will happen and offers
 * Confirm and Cancel; once decided it shows the plain result. No raw capability
 * key, boolean value or technical metadata is ever shown.
 */
export default function SidekickThread({
  turns,
  isPending,
  greeting,
  onConfirm,
  onCancel,
  onRestore,
  confirmingKey,
  onEditDraft,
  onOpenHistory,
  visuals,
  onOpenCapability,
  nation,
  onSyncWindow,
  syncingWindow,
  openWindowLabel,
}: {
  turns: SidekickTurnView[];
  isPending: boolean;
  greeting: string;
  onConfirm: (action: ProposedAction) => void;
  onCancel: (action: ProposedAction) => void;
  /**
   * Retained for host compatibility. The surface no longer offers an automatic
   * resume prompt, so this is not called by the surface itself.
   */
  onRestore: () => void;
  confirmingKey: string | null;
  /**
   * Record a manual edit to a synchronized draft shown inline. When supplied,
   * a draft component becomes editable in place and the edit is recorded so the
   * Sidekick continues from the updated state. Optional so every existing host
   * keeps working unchanged.
   */
  onEditDraft?: (draftId: bigint, fields: Array<[string, string]>) => void;
  /**
   * Open the conversation history. When supplied, a calm history control is
   * shown so earlier turns are reachable on demand. Optional so every existing
   * host keeps working unchanged.
   */
  onOpenHistory?: () => void;
  /**
   * Trusted visual descriptors for the active answer — maps, charts, tables,
   * diagrams and images. They render inside the same viewport beneath the
   * answer text, replacing the previous visual rather than stacking.
   */
  visuals?: VisualDescriptor[];
  /**
   * Open a capability inside Living Mode by its key. When supplied, a
   * capability list becomes clickable so a displayed capability opens the
   * relevant application in place instead of redirecting to the desktop.
   */
  onOpenCapability?: (capabilityKey: string) => void;
  /**
   * The Nation whose Files receive a saved visual. When supplied, each visual
   * offers a save control that writes it into the Nation's Conversational Files
   * folder. Optional so every existing host keeps working unchanged.
   */
  nation?: NationId | null;
  /**
   * Record a manual change made in the open application so the conversation
   * state reflects it. When supplied, the thread shows a small sync control
   * that writes the open window's edited fields back to the backend. Optional
   * so every existing host keeps working unchanged.
   */
  onSyncWindow?: () => void;
  /** Whether a window sync is in flight. */
  syncingWindow?: boolean;
  /** The label of the open application, shown beside the sync control. */
  openWindowLabel?: string | null;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);

  // The save target must be a real, writable member Nation — never the
  // read-only sample Nation. When the host supplies a Nation it is used as-is;
  // otherwise the member's own Nations are resolved and the first non-sample
  // one is chosen. With no writable Nation the save control stays hidden.
  const { isAuthenticated } = useInternetIdentity();
  const myNations = useMyNations();
  const resolvedNation = useMemo<NationId | null>(() => {
    if (nation !== undefined) return nation;
    if (!isAuthenticated) return null;
    const writable = (myNations.data ?? []).find((entry) => !entry.isSample);
    return writable?.id ?? null;
  }, [nation, isAuthenticated, myNations.data]);

  // The active surface is the latest Sidekick answer. The member's most recent
  // message is the prompt shown above it. Earlier turns are history only.
  const active = useMemo(() => {
    for (let i = turns.length - 1; i >= 0; i--) {
      if (turns[i].speaker === "sidekick") return turns[i];
    }
    return null;
  }, [turns]);

  const latestUser = useMemo(() => {
    for (let i = turns.length - 1; i >= 0; i--) {
      if (turns[i].speaker === "user") return turns[i];
    }
    return null;
  }, [turns]);

  const earlier = useMemo(() => {
    if (!active) return turns;
    return turns.filter((turn) => turn.id !== active.id);
  }, [turns, active]);

  const hasContent = active !== null || isPending;

  return (
    <div data-ocid="sidekick.thread" className="living-thread flex-1 py-4">
      {!hasContent && greeting ? (
        <p className="mx-auto max-w-md text-center text-sm leading-relaxed text-[oklch(var(--living-muted))]">
          {greeting}
        </p>
      ) : null}

      {latestUser ? (
        <div
          data-ocid="sidekick.prompt"
          className="living-turn living-turn-user"
        >
          <div className="living-bubble living-bubble-user living-bubble-prose">
            {latestUser.text}
          </div>
        </div>
      ) : null}

      {active ? (
        <div
          data-ocid="sidekick.surface"
          className="living-turn"
          aria-live="polite"
        >
          <div className="flex w-full min-w-0 flex-col gap-2">
            {active.text ? (
              <div className="living-bubble living-bubble-sidekick living-bubble-prose">
                {active.text}
              </div>
            ) : null}

            {active.components.map((descriptor, index) =>
              isDraftDescriptor(descriptor) ? (
                <InlineDraft
                  key={`${active.id.toString()}-${descriptor.componentKind}-${index}`}
                  descriptor={descriptor}
                  onEditDraft={onEditDraft}
                />
              ) : (
                <FluidComponent
                  key={`${active.id.toString()}-${descriptor.componentKind}-${index}`}
                  descriptor={descriptor}
                  onRestore={onRestore}
                  onOpenCapability={onOpenCapability}
                />
              ),
            )}

            {visuals && visuals.length > 0
              ? visuals.map((visual, index) => (
                  <VisualView
                    key={`${active.id.toString()}-visual-${visual.kind}-${index}`}
                    descriptor={visual}
                    nation={resolvedNation}
                  />
                ))
              : null}

            {active.proposedActions.map((action) => (
              <ActionGate
                key={`${active.id.toString()}-${action.capabilityKey}`}
                action={action}
                isConfirming={confirmingKey === action.capabilityKey}
                onConfirm={() => onConfirm(action)}
                onCancel={() => onCancel(action)}
              />
            ))}
          </div>
        </div>
      ) : null}

      {onSyncWindow && openWindowLabel ? (
        <div className="living-turn">
          <button
            type="button"
            data-ocid="sidekick.sync_window_button"
            onClick={onSyncWindow}
            disabled={syncingWindow}
            className="living-focus flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm font-semibold text-[oklch(var(--living-muted))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] hover:text-[oklch(var(--living-cyan))] disabled:opacity-50"
          >
            <RefreshCw
              className={`size-4 ${syncingWindow ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            {syncingWindow
              ? "Syncing…"
              : `Sync changes from ${openWindowLabel}`}
          </button>
        </div>
      ) : null}

      {isPending ? (
        <div
          data-ocid="sidekick.typing"
          aria-live="polite"
          className="living-turn"
        >
          {" "}
          <div className="living-bubble living-bubble-sidekick">
            <span className="living-typing" aria-label="Kin is thinking">
              <span className="living-typing-dot" />
              <span className="living-typing-dot" />
              <span className="living-typing-dot" />
            </span>
          </div>
        </div>
      ) : null}

      {earlier.length > 0 ? (
        <div className="living-turn">
          <button
            type="button"
            data-ocid="sidekick.history_button"
            aria-expanded={historyOpen}
            onClick={() => {
              setHistoryOpen((open) => !open);
              onOpenHistory?.();
            }}
            className="living-focus flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm font-semibold text-[oklch(var(--living-muted))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] hover:text-[oklch(var(--living-cyan))]"
          >
            <History className="size-4" aria-hidden="true" />
            {historyOpen ? "Hide earlier turns" : "Earlier turns"}
          </button>

          {historyOpen ? (
            <ol
              data-ocid="sidekick.history_list"
              className="mt-2 flex flex-col gap-2"
            >
              {earlier.map((turn) => (
                <li
                  key={turn.id.toString()}
                  data-ocid={`sidekick.history_item.${turn.speaker}`}
                  className="rounded-xl border border-[oklch(var(--living-border)/0.6)] bg-[oklch(var(--living-surface)/0.6)] px-3 py-2"
                >
                  <p className="text-[0.6rem] font-mono uppercase tracking-[0.1em] text-[oklch(var(--living-faint))]">
                    {turn.speaker === "user" ? "You" : "Kin"}
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
                    {turn.text}
                  </p>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * One proposed action. While awaiting a decision it names exactly what will
 * happen and offers Confirm and Cancel; once decided it shows the plain result
 * and no longer offers the controls. It never runs anything itself — the page
 * owns the capability call and only fires it on Confirm.
 */
function ActionGate({
  action,
  isConfirming,
  onConfirm,
  onCancel,
}: {
  action: ProposedAction;
  isConfirming: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const awaiting = isAwaitingConfirmation(action);
  const confirmed = isConfirmed(action);
  const declined = isDeclined(action);
  const resultMessage = actionResultMessage(action);

  if (!awaiting) {
    return (
      <section
        data-ocid="sidekick.action_result"
        aria-label={confirmed ? "Action completed" : "Action declined"}
        className="living-confirm p-3.5"
      >
        <p className="living-confirm-label flex items-center gap-1.5">
          {confirmed ? (
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="size-3.5" aria-hidden="true" />
          )}
          {confirmed ? "Done" : "Not done"}
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
          {resultMessage ??
            (declined
              ? "You chose not to go ahead with this."
              : action.description)}
        </p>
      </section>
    );
  }

  return (
    <section
      data-ocid="sidekick.confirmation"
      aria-label="Confirmation required"
      className="living-confirm p-3.5"
    >
      <p className="living-confirm-label flex items-center gap-1.5">
        <ShieldCheck className="size-3.5" aria-hidden="true" />
        Confirmation required
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
        {action.description}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          data-ocid="sidekick.confirmation.cancel_button"
          onClick={onCancel}
          disabled={isConfirming}
          className="living-focus flex min-h-[44px] items-center justify-center rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-semibold text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))] disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          data-ocid="sidekick.confirmation.confirm_button"
          onClick={onConfirm}
          disabled={isConfirming}
          className="living-focus flex min-h-[44px] items-center justify-center rounded-xl bg-[oklch(var(--living-gold))] px-3 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:brightness-105 disabled:opacity-60"
        >
          {isConfirming ? "Working…" : "Confirm"}
        </button>
      </div>
    </section>
  );
}

/**
 * A plain-language refusal with a recovery path. The Sidekick never surfaces a
 * raw error code: it explains what happened and offers a way forward.
 */
export function SidekickNotice({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div
      data-ocid="sidekick.notice"
      aria-live="polite"
      className="living-confirm flex items-start gap-2.5 p-3.5"
    >
      <AlertCircle
        className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-gold))]"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
          {message}
        </p>
        <button
          type="button"
          data-ocid="sidekick.notice.dismiss_button"
          onClick={onDismiss}
          className="living-focus mt-2 inline-flex min-h-[44px] items-center rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-semibold text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

/** Whether a descriptor is a synchronized draft the thread can edit in place. */
function isDraftDescriptor(descriptor: ComponentDescriptor): boolean {
  return (
    descriptor.componentKind === "draft" ||
    descriptor.componentKind === "draftPanel" ||
    descriptor.componentKind === "synchronizedDraft"
  );
}

/**
 * A synchronized draft shown inline in the conversation. Its fields are
 * editable in place; saving records a manual edit so the Sidekick continues
 * from the updated state. When no edit handler is supplied it renders the
 * fields read-only, so every host keeps working unchanged.
 */
function InlineDraft({
  descriptor,
  onEditDraft,
}: {
  descriptor: ComponentDescriptor;
  onEditDraft?: (draftId: bigint, fields: Array<[string, string]>) => void;
}) {
  const draftIdRaw = descriptor.dataPayload.find(
    ([key]) => key === "draftId",
  )?.[1];
  const draftId = draftIdRaw ? BigInt(draftIdRaw) : null;
  const lifecycle =
    descriptor.dataPayload.find(([key]) => key === "lifecycle")?.[1] ?? "draft";
  const editable =
    onEditDraft !== undefined && draftId !== null && lifecycle === "draft";

  const initialFields = useMemo(
    () =>
      descriptor.dataPayload.filter(
        ([key]) =>
          key !== "draftId" && key !== "lifecycle" && key !== "capabilityKey",
      ),
    [descriptor.dataPayload],
  );
  const [fields, setFields] = useState<Array<[string, string]>>(initialFields);
  const [saved, setSaved] = useState(false);

  const badgeClass =
    lifecycle === "confirmed"
      ? "living-draft-badge living-draft-badge-confirmed"
      : lifecycle === "executed"
        ? "living-draft-badge living-draft-badge-executed"
        : "living-draft-badge living-draft-badge-draft";

  function save() {
    if (!editable || draftId === null || !onEditDraft) return;
    onEditDraft(draftId, fields);
    setSaved(true);
  }

  return (
    <section
      data-ocid="sidekick.draft"
      aria-label="Synchronized draft"
      className={`living-draft-panel ${
        lifecycle === "confirmed"
          ? "living-draft-panel-confirmed"
          : lifecycle === "executed"
            ? "living-draft-panel-executed"
            : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3">
        <span className="living-intel-label">Draft</span>
        <span className={badgeClass}>{lifecycle}</span>
      </div>
      <div className="space-y-2 px-3.5 pb-3.5 pt-2">
        {fields.map(([key, value], index) => (
          <div key={key} className="block">
            <span className="living-intel-label">{humanizeKey(key)}</span>
            {editable ? (
              <input
                type="text"
                data-ocid={`sidekick.draft.field.${index + 1}`}
                aria-label={humanizeKey(key)}
                value={value}
                onChange={(event) => {
                  const next = event.target.value;
                  setSaved(false);
                  setFields((current) =>
                    current.map((entry, i) =>
                      i === index ? [entry[0], next] : entry,
                    ),
                  );
                }}
                className="living-sync-field mt-1"
              />
            ) : (
              <p className="mt-1 text-sm text-[oklch(var(--living-foreground))]">
                {value}
              </p>
            )}
          </div>
        ))}
        {editable ? (
          <button
            type="button"
            data-ocid="sidekick.draft.save_button"
            onClick={save}
            className="living-focus mt-1 flex min-h-[44px] w-full items-center justify-center rounded-xl border border-[oklch(var(--living-intel-draft))] px-3 text-sm font-semibold text-[oklch(var(--living-intel-draft))] transition-smooth hover:bg-[oklch(var(--living-intel-draft-soft))]"
          >
            {saved ? "Edit recorded" : "Save edit"}
          </button>
        ) : null}
      </div>
    </section>
  );
}
