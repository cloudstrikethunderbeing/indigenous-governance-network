import {
  LegislativeInitiativeActivation,
  type UndripAuthorizationRecord,
  type UndripAuthorizationStage,
  UndripAuthorizationStageState,
} from "@/backend";
import { Check, Circle, Loader2, Plus } from "lucide-react";
import { useState } from "react";

import {
  frameworkResultMessage,
  useRecordUndripAuthorizationStage,
  useRecordUndripInitiative,
} from "@/hooks/useLivingIntelligence";

import {
  STAGE_ORDER,
  stageDescription,
  stageLabel,
  stageStateLabel,
} from "./undripMeta";

/** One stage row with its state and a control to record it. */
function StageRow({
  initiativeId,
  stage,
  state,
  note,
  disabled,
}: {
  initiativeId: bigint;
  stage: UndripAuthorizationStage;
  state: UndripAuthorizationStageState;
  note?: string;
  disabled: boolean;
}) {
  const record = useRecordUndripAuthorizationStage();
  const complete = state === UndripAuthorizationStageState.complete;

  return (
    <li className="flex flex-col gap-2 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${
            complete
              ? "bg-[oklch(var(--living-live))] text-[oklch(var(--living-surface))]"
              : "border border-[oklch(var(--living-border-strong))] text-[oklch(var(--living-faint))]"
          }`}
        >
          {complete ? (
            <Check className="size-3.5" />
          ) : (
            <Circle className="size-2.5" />
          )}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
            {stageLabel(stage)}
          </p>
          <p className="text-xs leading-relaxed text-[oklch(var(--living-muted))]">
            {stageDescription(stage)}
          </p>
          {note ? (
            <p className="mt-1 break-words text-xs italic text-[oklch(var(--living-faint))]">
              “{note}”
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:pl-3">
        <span className="text-xs font-medium text-[oklch(var(--living-muted))]">
          {stageStateLabel(state)}
        </span>
        {!complete ? (
          <button
            type="button"
            disabled={disabled || record.isPending}
            onClick={() => record.mutate({ initiativeId, stage, note: null })}
            className="flex min-h-11 items-center gap-1.5 rounded-full bg-[oklch(var(--living-cyan))] px-4 text-xs font-medium text-[oklch(var(--living-surface))] transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))]"
          >
            {record.isPending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            Record
          </button>
        ) : null}
      </div>
    </li>
  );
}

/** One initiative card: its title, activation state and three stages. */
function InitiativeCard({
  initiative,
  index,
}: {
  initiative: UndripAuthorizationRecord;
  index: number;
}) {
  const activated =
    initiative.activation === LegislativeInitiativeActivation.activated;
  const completeCount = STAGE_ORDER.filter((stage) =>
    initiative.stages.some(
      (record) =>
        record.stage === stage &&
        record.state === UndripAuthorizationStageState.complete,
    ),
  ).length;
  const allComplete = completeCount === STAGE_ORDER.length;

  return (
    <li
      data-ocid={`undrip.initiative.${index + 1}`}
      className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 break-words font-display text-base font-medium text-[oklch(var(--living-foreground))]">
          {initiative.initiativeTitle}
        </h3>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
            activated
              ? "bg-[oklch(var(--living-live)/0.14)] text-[oklch(var(--living-live))]"
              : "bg-[oklch(var(--living-gold-soft))] text-[oklch(var(--living-gold))]"
          }`}
        >
          {activated ? "Activated" : "Not activated"}
        </span>
      </div>

      <p className="mt-1 text-xs text-[oklch(var(--living-muted))]">
        {completeCount} of {STAGE_ORDER.length} authorization stages complete
      </p>

      <ul className="mt-3 space-y-2">
        {STAGE_ORDER.map((stage) => {
          const record = initiative.stages.find((s) => s.stage === stage);
          return (
            <StageRow
              key={stage}
              initiativeId={initiative.id}
              stage={stage}
              state={record?.state ?? UndripAuthorizationStageState.pending}
              note={record?.note}
              disabled={activated}
            />
          );
        })}
      </ul>

      <p className="mt-3 text-xs leading-relaxed text-[oklch(var(--living-faint))]">
        {allComplete
          ? "All three stages are complete. This initiative may now be activated."
          : "An initiative can only be activated after all three stages are complete."}
      </p>
    </li>
  );
}

/**
 * The administrator's formal legislative initiatives and their three distinct
 * authorization stages. Each stage is recorded separately; activation is only
 * possible once all three are complete.
 */
export default function UndripInitiativesPanel({
  initiatives,
  isLoading,
}: {
  initiatives: UndripAuthorizationRecord[];
  isLoading: boolean;
}) {
  const [title, setTitle] = useState("");
  const create = useRecordUndripInitiative();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const captured = title.trim();
    if (captured.length === 0) return;
    setTitle("");
    create.mutate(captured, {
      onError: () =>
        setTitle((current) => (current === "" ? captured : current)),
    });
  }

  return (
    <section
      data-ocid="undrip.initiatives.section"
      className="flex flex-col gap-4"
    >
      <div>
        <h2 className="font-display text-lg font-medium text-[oklch(var(--living-foreground))]">
          Legislative initiatives
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
          Each initiative moves through three separate collective-authorization
          stages. Record each stage as it is completed.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="undrip-initiative-title" className="sr-only">
          New initiative title
        </label>
        <input
          id="undrip-initiative-title"
          data-ocid="undrip.initiative.input"
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Name a new legislative initiative"
          className="min-h-11 flex-1 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-4 text-sm text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-faint))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))]"
        />
        <button
          type="submit"
          data-ocid="undrip.initiative.add_button"
          disabled={create.isPending || title.trim().length === 0}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[oklch(var(--living-foreground))] px-5 text-sm font-medium text-[oklch(var(--living-surface))] transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))]"
        >
          {create.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="size-4" aria-hidden="true" />
          )}
          Add initiative
        </button>
      </form>

      {create.isError ? (
        <p
          data-ocid="undrip.initiative.error_state"
          role="alert"
          className="text-sm text-[oklch(var(--living-intel-health-error))]"
        >
          That initiative could not be saved. Please try again.
        </p>
      ) : null}
      {create.data && create.data.__kind__ !== "success" ? (
        <p
          data-ocid="undrip.initiative.error_state"
          role="alert"
          className="text-sm text-[oklch(var(--living-intel-health-error))]"
        >
          {frameworkResultMessage(create.data)}
        </p>
      ) : null}

      {isLoading ? (
        <p
          data-ocid="undrip.initiatives.loading_state"
          className="text-sm text-[oklch(var(--living-muted))]"
        >
          Loading initiatives…
        </p>
      ) : initiatives.length === 0 ? (
        <p
          data-ocid="undrip.initiatives.empty_state"
          className="rounded-2xl border border-dashed border-[oklch(var(--living-border))] p-5 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
        >
          No initiatives yet. Name one above to begin recording its
          authorization stages.
        </p>
      ) : (
        <ul className="space-y-3">
          {initiatives.map((initiative, index) => (
            <InitiativeCard
              key={initiative.id.toString()}
              initiative={initiative}
              index={index}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
