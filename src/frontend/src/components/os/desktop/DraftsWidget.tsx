import { Link } from "@tanstack/react-router";
import { ArrowRight, FilePenLine, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";

import type { Draft, NationId } from "@/backend";
import { DraftLifecycle } from "@/backend";
import { formatDateTime } from "@/components/os/governance/activity/activityLabels";
import {
  draftLifecycleLabel,
  draftResultMessage,
  useMyDrafts,
  useRecordManualDraftEdit,
} from "@/hooks/useDrafts";

/** A short, human label for a draft's capability key. */
function capabilityLabel(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
  if (!spaced) return "Draft";
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** A short, human label for a field key. */
function fieldLabel(key: string): string {
  const spaced = key.replace(/[_-]+/g, " ").trim();
  if (!spaced) return key;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** The lifecycle badge styling: draft (gold), confirmed (green), executed (cyan). */
function badgeClass(lifecycle: DraftLifecycle): string {
  if (lifecycle === DraftLifecycle.confirmed) {
    return "border-[oklch(var(--living-intel-confirmed))] bg-[oklch(var(--living-intel-confirmed-soft))] text-[oklch(var(--living-intel-confirmed))]";
  }
  if (lifecycle === DraftLifecycle.executed) {
    return "border-[oklch(var(--living-intel-executed))] bg-[oklch(var(--living-intel-executed-soft))] text-[oklch(var(--living-intel-executed))]";
  }
  return "border-dashed border-[oklch(var(--os2-gold))] bg-[oklch(var(--os2-gold)/0.12)] text-[oklch(var(--os2-gold))]";
}

/**
 * One synchronized draft. A draft in progress is editable in place: saving
 * records a manual edit on the same backend record Living Mode reads, so the
 * next conversational turn continues from the edited state. Confirmed and
 * executed drafts are shown read-only with a distinct badge.
 */
function DraftCard({ draft }: { draft: Draft }) {
  const editable = draft.lifecycle === DraftLifecycle.draft;
  const recordEdit = useRecordManualDraftEdit();
  const [fields, setFields] = useState<Array<[string, string]>>(draft.fields);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function save() {
    setError(null);
    recordEdit.mutate(
      { draftId: draft.id, fields },
      {
        onSuccess: (result) => {
          const message = draftResultMessage(result);
          if (message) {
            setError(message);
            return;
          }
          setSaved(true);
        },
        onError: () => setError("Could not save the edit. Try again."),
      },
    );
  }

  return (
    <li
      data-ocid="os.drafts.item"
      className="rounded-xl border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface-raised))] p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-medium text-[oklch(var(--os2-foreground))]">
          {capabilityLabel(draft.capabilityKey)}
        </span>
        <span
          className={`shrink-0 rounded-sm border px-1.5 py-0.5 font-mono text-[0.55rem] font-semibold uppercase tracking-wider ${badgeClass(draft.lifecycle)}`}
        >
          {draftLifecycleLabel(draft.lifecycle)}
        </span>
      </div>
      <p className="mt-0.5 text-[0.65rem] text-[oklch(var(--os2-faint))]">
        Updated {formatDateTime(draft.updatedAt)}
      </p>

      <div className="mt-2 space-y-2">
        {fields.map(([key, value], index) => (
          <div key={key} className="block">
            <span className="text-[0.6rem] font-semibold uppercase tracking-wider text-[oklch(var(--os2-muted))]">
              {fieldLabel(key)}
            </span>
            {editable ? (
              <input
                type="text"
                data-ocid={`os.drafts.field.${index + 1}`}
                aria-label={fieldLabel(key)}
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
                className="mt-1 min-h-[44px] w-full rounded-lg border border-[oklch(var(--os2-border))] bg-[oklch(var(--os2-surface))] px-3 text-sm text-[oklch(var(--os2-foreground))] transition-smooth focus-visible:border-[oklch(var(--os2-cyan)/0.6)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--os2-cyan)/0.4)]"
              />
            ) : (
              <p className="mt-0.5 break-words text-sm text-[oklch(var(--os2-foreground))]">
                {value || "—"}
              </p>
            )}
          </div>
        ))}
      </div>

      {editable ? (
        <button
          type="button"
          data-ocid="os.drafts.save_button"
          onClick={save}
          disabled={recordEdit.isPending}
          className="os2-focus mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[oklch(var(--os2-gold)/0.6)] px-3 text-sm font-semibold text-[oklch(var(--os2-gold))] transition-smooth hover:bg-[oklch(var(--os2-gold)/0.12)] disabled:opacity-60"
        >
          {recordEdit.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {saved ? "Edit saved" : "Save edit"}
        </button>
      ) : null}

      {error ? (
        <p
          data-ocid="os.drafts.error_state"
          className="mt-2 text-xs text-[oklch(var(--os2-gold))]"
        >
          {error}
        </p>
      ) : null}
    </li>
  );
}

/**
 * The drafts widget: the same synchronized drafts Living Mode shows, read from
 * the shared backend records. A person can open a draft, edit its fields and
 * save, and the next conversational turn continues from the edited state.
 * Drafts, confirmed information and executed actions are visually distinct.
 */
export default function DraftsWidget({
  activeNationId,
}: {
  activeNationId: NationId;
}) {
  const draftsQuery = useMyDrafts();
  const drafts = useMemo(() => draftsQuery.data ?? [], [draftsQuery.data]);

  // Show the active Nation's drafts first, then any other Nation's.
  const ordered = useMemo(() => {
    const mine = drafts.filter((draft) => draft.nation === activeNationId);
    const others = drafts.filter((draft) => draft.nation !== activeNationId);
    return [...mine, ...others];
  }, [drafts, activeNationId]);

  const counts = useMemo(() => {
    let open = 0;
    let confirmed = 0;
    let executed = 0;
    for (const draft of drafts) {
      if (draft.lifecycle === DraftLifecycle.confirmed) confirmed += 1;
      else if (draft.lifecycle === DraftLifecycle.executed) executed += 1;
      else open += 1;
    }
    return { open, confirmed, executed };
  }, [drafts]);

  if (draftsQuery.isLoading) {
    return (
      <div
        data-ocid="os.drafts.loading_state"
        className="flex items-center gap-2 py-6 text-sm text-[oklch(var(--os2-muted))]"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading drafts…
      </div>
    );
  }

  if (ordered.length === 0) {
    return (
      <div
        data-ocid="os.drafts.empty_state"
        className="flex flex-col items-start gap-2 py-4"
      >
        <FilePenLine
          className="size-5 text-[oklch(var(--os2-faint))]"
          aria-hidden="true"
        />
        <p className="text-sm leading-relaxed text-[oklch(var(--os2-muted))]">
          No drafts yet. Start a conversation in Living Mode and anything the
          Sidekick prepares appears here, ready to edit and confirm.
        </p>
        <Link
          to="/os"
          data-ocid="os.drafts.living_link"
          className="os2-focus inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[oklch(var(--os2-cyan)/0.5)] bg-[oklch(var(--os2-cyan-soft))] px-4 text-xs font-semibold text-[oklch(var(--os2-cyan))] transition-smooth hover:opacity-90"
        >
          Open Living Mode
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-sm border border-dashed border-[oklch(var(--os2-gold))] bg-[oklch(var(--os2-gold)/0.12)] px-1.5 py-0.5 font-mono text-[0.55rem] font-semibold uppercase tracking-wider text-[oklch(var(--os2-gold))]">
          {counts.open} draft
        </span>
        <span className="rounded-sm border border-[oklch(var(--living-intel-confirmed))] bg-[oklch(var(--living-intel-confirmed-soft))] px-1.5 py-0.5 font-mono text-[0.55rem] font-semibold uppercase tracking-wider text-[oklch(var(--living-intel-confirmed))]">
          {counts.confirmed} confirmed
        </span>
        <span className="rounded-sm border border-[oklch(var(--living-intel-executed))] bg-[oklch(var(--living-intel-executed-soft))] px-1.5 py-0.5 font-mono text-[0.55rem] font-semibold uppercase tracking-wider text-[oklch(var(--living-intel-executed))]">
          {counts.executed} executed
        </span>
      </div>
      <ul data-ocid="os.drafts.list" className="space-y-2">
        {ordered.map((draft) => (
          <DraftCard key={draft.id.toString()} draft={draft} />
        ))}
      </ul>
    </div>
  );
}
