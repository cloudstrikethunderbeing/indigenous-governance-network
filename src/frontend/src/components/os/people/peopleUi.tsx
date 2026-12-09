import {
  PERSON_STATUS_LABELS,
  PERSON_STATUS_TONE,
  type PeopleActionResult,
  type PersonInput,
  type PersonRecord,
  type PersonStatus,
} from "@/hooks/usePeople";

/**
 * Shared styling and small helpers for the private People section. Every
 * colour comes from the existing living and provenance tokens; no new tokens.
 */

export const fieldClass =
  "living-focus min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-faint))]";

export const textareaClass =
  "living-focus w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 py-2.5 text-sm leading-relaxed text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-faint))]";

export const labelClass =
  "mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]";

export const primaryButtonClass =
  "living-focus inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth hover:opacity-90 active:scale-[0.98] disabled:opacity-40";

export const quietButtonClass =
  "living-focus inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))] active:scale-[0.98] disabled:opacity-40";

export const dangerButtonClass =
  "living-focus inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-destructive/50 px-3 text-sm font-semibold text-destructive transition-smooth hover:bg-destructive/10 active:scale-[0.98] disabled:opacity-40";

export const eyebrowClass =
  "font-mono text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]";

export const noticeClass = "mt-2 text-xs text-[oklch(var(--living-muted))]";

/** A status chip: shape and colour both carry the status. */
export function PersonStatusChip({ status }: { status: PersonStatus }) {
  const tone = PERSON_STATUS_TONE[status];
  if (tone === "muted") {
    return (
      <span className="inline-flex min-h-[22px] items-center whitespace-nowrap rounded-full border border-[oklch(var(--living-border-strong))] px-2 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
        {PERSON_STATUS_LABELS[status]}
      </span>
    );
  }
  return (
    <span className="sov-provenance" data-kind={tone}>
      {PERSON_STATUS_LABELS[status]}
    </span>
  );
}

/** The editable fields of a saved record. */
export function recordToInput(record: PersonRecord): PersonInput {
  return {
    name: record.name,
    context: record.context,
    notes: record.notes,
    linkedObjectives: record.linkedObjectives,
    status: record.status,
  };
}

/** The plain message of any People action result, success included. */
export function actionMessage(result: PeopleActionResult): string {
  switch (result.__kind__) {
    case "success":
      return result.success.message;
    case "permissionDenied":
      return result.permissionDenied.message;
    case "notFound":
      return result.notFound.message;
    case "needsClarification":
      return result.needsClarification.message;
  }
}

/** The plain statement every linking surface repeats. */
export const LINK_SHARES_NOTHING =
  "Linking only tells Kin who this person is. It shares no memory, records or permissions with them.";
