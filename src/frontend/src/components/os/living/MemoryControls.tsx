import {
  type LivingProfileCategory,
  LivingProfileCategory as LivingProfileCategoryEnum,
  type LivingProfileFactView,
  type MemoryExport,
  type MemoryResult,
  MemorySource as MemorySourceEnum,
  type RetentionConsentResult,
  RetentionSwitch,
} from "@/backend";
import { formatDate } from "@/components/os/governance/activity/activityLabels";
import FluidFrame from "@/components/os/living/FluidFrame";
import { PrivacySetting } from "@/components/os/living/MemoryPanel";
import PeoplePanel from "@/components/os/people/PeoplePanel";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  LIVING_PROFILE_CATEGORIES,
  LIVING_PROFILE_CATEGORY_LABELS,
  type LivingProfileExport,
  type ProfileFactStatusLabel,
  RETENTION_SWITCH_MUTATION_KEY,
  groupProfileFacts,
  isReplacedProfileFact,
  profileFactReplacedBy,
  profileFactStatusLabel,
  retentionSwitchEnabled,
  useAddProfileFact,
  useClearMyLivingProfile,
  useClearMyMemoryWithRetention,
  useConfirmSuggestedProfileFact,
  useCorrectLivingProfileFact,
  useDeleteProfileFact,
  useExportMyLivingProfile,
  useExportMyMemory,
  useMarkProfileFactReplaced,
  useMyLivingProfile,
  useMyMemory,
  useMyProfileFactHistory,
  useRetentionConsent,
  useSetRetentionSwitch,
} from "@/hooks/useEngine";
import {
  privacyErrorMessage,
  useSetProfileFactVisibility,
} from "@/hooks/useKnowledgeVisibility";
import { useMutationState } from "@tanstack/react-query";
import {
  BadgeCheck,
  Check,
  ChevronDown,
  Download,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

/**
 * Memory settings and the evolving Living Profile. Four independent retention
 * switches (transcripts, personal memory, knowledge, relationship memory) sit
 * apart from the profile itself, where each fact shows its source label, when
 * it was learned and updated, and can be corrected, confirmed, replaced or
 * deleted. Replaced facts move to a collapsed Earlier section that stays
 * inspectable, deletable and part of the export.
 */

type ProfileFact = LivingProfileFactView;

/** Categories that hold one current fact; older ones show under Earlier. */
const SINGLE_VALUED_CATEGORIES: ReadonlySet<LivingProfileCategory> = new Set([
  LivingProfileCategoryEnum.mission,
]);

/** Most recently changed wins; ties fall back to creation time, then id. */
function isNewerFact(a: ProfileFact, b: ProfileFact): boolean {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt;
  if (a.createdAt !== b.createdAt) return a.createdAt > b.createdAt;
  return a.id > b.id;
}

const BTN_QUIET =
  "living-focus inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))] disabled:opacity-40";
const BTN_PRIMARY =
  "living-focus inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-40";
const BTN_DANGER =
  "living-focus inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[oklch(var(--living-gold))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-40";
const BTN_OUTLINE =
  "living-focus inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-smooth disabled:opacity-40";

/* ------------------------------------------------------------------ */
/* Retention switches                                                  */
/* ------------------------------------------------------------------ */

const SWITCH_META: Record<
  RetentionSwitch,
  { label: string; explanation: string; token: string }
> = {
  [RetentionSwitch.transcripts]: {
    label: "Transcripts",
    explanation: "Keep a written record of your conversations.",
    token: "transcripts",
  },
  [RetentionSwitch.personalMemory]: {
    label: "Personal memory",
    explanation: "Remember context about you from one session to the next.",
    token: "personal_memory",
  },
  [RetentionSwitch.knowledgeExtraction]: {
    label: "Knowledge",
    explanation: "Learn useful knowledge from what you talk about.",
    token: "knowledge",
  },
  [RetentionSwitch.relationshipMemory]: {
    label: "Relationship memory",
    explanation: "Remember the people you mention and how you know them.",
    token: "relationship_memory",
  },
};

const ALL_SWITCHES: RetentionSwitch[] = [
  RetentionSwitch.transcripts,
  RetentionSwitch.personalMemory,
  RetentionSwitch.knowledgeExtraction,
  RetentionSwitch.relationshipMemory,
];

/** Calm status line for transcript retention (a state, never an error). */
export function transcriptStatusText(on: boolean): string {
  return on
    ? "Transcripts on: conversations are saved so you can find them later."
    : "Transcripts off: conversations are kept for this visit only.";
}

function consentMessage(result: RetentionConsentResult): string | null {
  if (result.__kind__ === "failure") return result.failure.message;
  if (result.__kind__ === "permissionDenied")
    return result.permissionDenied.message;
  return null;
}

/**
 * Independent retention switches over the one authoritative consent state.
 * Memory settings show all four; the Knowledge app shows transcripts and
 * knowledge — both read and write the same record, so they always match.
 */
export function RetentionSwitches({
  kinds = ALL_SWITCHES,
  ocidPrefix = "memory.retention",
}: {
  kinds?: RetentionSwitch[];
  ocidPrefix?: string;
}) {
  const consent = useRetentionConsent();
  const setSwitch = useSetRetentionSwitch();
  const [error, setError] = useState<string | null>(null);
  // Every switch's own pending save, so one save never disables another.
  const pendingKinds = useMutationState({
    filters: { mutationKey: RETENTION_SWITCH_MUTATION_KEY, status: "pending" },
    select: (mutation) =>
      (mutation.state.variables as { kind: RetentionSwitch } | undefined)
        ?.kind ?? null,
  });
  const isSaving = (kind: RetentionSwitch) => pendingKinds.includes(kind);
  const result = consent.data;

  const toggle = (kind: RetentionSwitch, enabled: boolean) => {
    setError(null);
    setSwitch.mutate(
      { kind, enabled },
      {
        onSuccess: (next) => {
          const message = consentMessage(next);
          if (message) setError(message);
        },
        onError: () =>
          setError("That setting could not be saved. Please try again."),
      },
    );
  };

  if (consent.isLoading || (!result && !consent.isError)) {
    return (
      <div
        data-ocid={`${ocidPrefix}.loading_state`}
        aria-live="polite"
        className="divide-y divide-[oklch(var(--living-border)/0.6)]"
      >
        {kinds.map((kind) => (
          <div key={kind} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-56 max-w-full" />
            </div>
            <Skeleton className="h-5 w-9 rounded-full" />
          </div>
        ))}
        <span className="sr-only">Loading your memory settings…</span>
      </div>
    );
  }

  if (consent.isError || !result || result.__kind__ !== "success") {
    return (
      <div
        data-ocid={`${ocidPrefix}.error_state`}
        aria-live="polite"
        className="rounded-xl border border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] p-3 text-sm text-[oklch(var(--living-gold))]"
      >
        <p>
          {(result && consentMessage(result)) ??
            "Your memory settings could not be loaded."}
        </p>
        <button
          type="button"
          data-ocid={`${ocidPrefix}.retry_button`}
          onClick={() => void consent.refetch()}
          className={`${BTN_QUIET} mt-2`}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Try again
        </button>
      </div>
    );
  }

  return (
    <div data-ocid={`${ocidPrefix}.panel`}>
      <ul className="divide-y divide-[oklch(var(--living-border)/0.6)]">
        {kinds.map((kind) => {
          const meta = SWITCH_META[kind];
          const on = retentionSwitchEnabled(result, kind);
          const id = `${ocidPrefix.replace(/\./g, "-")}-${meta.token}`;
          return (
            <li key={kind}>
              <label
                htmlFor={id}
                className="flex min-h-[56px] cursor-pointer items-center gap-3 py-2.5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-[oklch(var(--living-foreground))]">
                    {meta.label}
                  </span>
                  <span className="block text-xs text-[oklch(var(--living-muted))]">
                    {isSaving(kind) ? "Saving…" : meta.explanation}
                  </span>
                </span>
                <span className="flex min-h-[44px] min-w-[44px] items-center justify-end">
                  <Switch
                    id={id}
                    data-ocid={`${ocidPrefix}.${meta.token}.switch`}
                    checked={on}
                    disabled={isSaving(kind)}
                    onCheckedChange={(next) => toggle(kind, next)}
                    aria-label={`${meta.label}: ${on ? "on" : "off"}`}
                    className="living-focus h-6 w-11 data-[state=checked]:bg-[oklch(var(--living-cyan))] data-[state=unchecked]:bg-[oklch(var(--living-border))] [&>span]:size-5"
                  />
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {kinds.includes(RetentionSwitch.transcripts) ? (
        <output
          data-ocid={`${ocidPrefix}.transcript_status`}
          aria-live="polite"
          className="mt-2 block rounded-lg bg-[oklch(var(--living-surface))] px-3 py-2 text-xs leading-relaxed text-[oklch(var(--living-muted))]"
        >
          {transcriptStatusText(
            retentionSwitchEnabled(result, RetentionSwitch.transcripts),
          )}
        </output>
      ) : null}
      <p className="mt-2 text-xs leading-relaxed text-[oklch(var(--living-faint))]">
        Saved notes, documents and Files are never affected. Turning a switch
        off stops new retention without interrupting the conversation you are
        in, and clearing memory never turns a switch back on.
      </p>
      {error ? (
        <p
          data-ocid={`${ocidPrefix}.switch_error_state`}
          aria-live="polite"
          className="mt-2 text-xs font-medium text-[oklch(var(--living-gold))]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Exports                                                             */
/* ------------------------------------------------------------------ */

function serializeFact(fact: ProfileFact) {
  const replacedBy = profileFactReplacedBy(fact);
  return {
    id: fact.id.toString(),
    category: fact.category,
    value: fact.value,
    source: fact.source,
    status: profileFactStatusLabel(fact),
    replacedAt:
      fact.status.__kind__ === "replaced"
        ? fact.status.replaced.replacedAt.toString()
        : null,
    replacedBy: replacedBy === null ? null : replacedBy.toString(),
    active: fact.active,
    consent: fact.consent,
    privacy: fact.privacy,
    createdAt: fact.createdAt.toString(),
    updatedAt: fact.updatedAt.toString(),
    corrections: fact.corrections.map((correction) => ({
      id: correction.id.toString(),
      previousValue: correction.previousValue,
      newValue: correction.newValue,
      timestamp: correction.timestamp.toString(),
    })),
  };
}

/** Download the Living Profile, including replaced facts from history. */
function downloadProfileExport(
  payload: LivingProfileExport,
  history: ProfileFact[],
) {
  const ids = new Set(payload.facts.map((fact) => fact.id.toString()));
  const facts = [
    ...payload.facts,
    ...history.filter((fact) => !ids.has(fact.id.toString())),
  ];
  saveJson(
    {
      owner: payload.owner.toText(),
      exportedAt: payload.exportedAt.toString(),
      facts: facts.map(serializeFact),
      summaries: payload.summaries.map((summary) => ({
        id: summary.id.toString(),
        summary: summary.summary,
        createdAt: summary.createdAt.toString(),
        updatedAt: summary.updatedAt.toString(),
      })),
    },
    "sovereign-living-profile",
  );
}

function downloadMemoryExport(payload: MemoryExport) {
  saveJson(
    {
      owner: payload.owner.toText(),
      exportedAt: payload.exportedAt.toString(),
      entries: payload.entries.map((entry) => ({
        id: entry.id.toString(),
        content: entry.content,
        kind: entry.kind,
        scope: entry.scope,
        scopeId: entry.scopeId.toString(),
        source: entry.source,
        active: entry.active,
        createdAt: entry.createdAt.toString(),
        updatedAt: entry.updatedAt.toString(),
      })),
    },
    "sovereign-memory",
  );
}

function saveJson(value: unknown, prefix: string) {
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${prefix}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function memoryMessage(result: MemoryResult): string | null {
  switch (result.__kind__) {
    case "failure":
      return result.failure.message;
    case "needsClarification":
      return result.needsClarification.message;
    case "permissionDenied":
      return result.permissionDenied.message;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Fact rows                                                           */
/* ------------------------------------------------------------------ */

const STATUS_STYLE: Record<
  ProfileFactStatusLabel,
  { className: string; Icon: typeof BadgeCheck }
> = {
  Confirmed: {
    className:
      "border-[oklch(var(--sov-prov-record)/0.5)] bg-[oklch(var(--sov-prov-record)/0.12)] text-[oklch(var(--sov-prov-record))]",
    Icon: BadgeCheck,
  },
  "You said": {
    className:
      "border-[oklch(var(--sov-prov-draft)/0.5)] bg-[oklch(var(--sov-prov-draft)/0.12)] text-[oklch(var(--sov-prov-draft))]",
    Icon: UserRound,
  },
  Suggested: {
    className:
      "border-dashed border-[oklch(var(--sov-prov-illustration)/0.6)] bg-[oklch(var(--sov-prov-illustration)/0.1)] text-[oklch(var(--sov-prov-illustration))]",
    Icon: Sparkles,
  },
  Replaced: {
    className:
      "border-[oklch(var(--living-border))] text-[oklch(var(--living-muted))]",
    Icon: History,
  },
};

function StatusBadge({ fact }: { fact: ProfileFact }) {
  const label = profileFactStatusLabel(fact);
  const { className, Icon } = STATUS_STYLE[label];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] ${className}`}
    >
      <Icon className="size-3" aria-hidden="true" />
      {label}
    </span>
  );
}

function FactDates({ fact }: { fact: ProfileFact }) {
  return (
    <span className="font-mono text-[0.6rem] uppercase tracking-[0.08em] text-[oklch(var(--living-faint))]">
      Learned {formatDate(fact.createdAt)} · Updated{" "}
      {formatDate(fact.updatedAt)}
    </span>
  );
}

function DeleteConfirm({
  ocid,
  pending,
  onConfirm,
  onCancel,
}: {
  ocid: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div data-ocid={ocid} className="living-confirm mt-2 p-3">
      <p className="living-confirm-label">Please confirm</p>
      <p className="mt-1 text-sm text-[oklch(var(--living-foreground))]">
        This removes the fact from your profile. It cannot be undone.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          data-ocid={`${ocid}_button`}
          onClick={onConfirm}
          disabled={pending}
          className={BTN_DANGER}
        >
          {pending ? "Deleting…" : "Yes, delete it"}
        </button>
        <button
          type="button"
          data-ocid={`${ocid}_cancel_button`}
          onClick={onCancel}
          className={BTN_QUIET}
        >
          Keep it
        </button>
      </div>
    </div>
  );
}

type RowPanel = "none" | "edit" | "replace" | "delete";

/**
 * The fact mutations, created once by MemoryControls and shared by every row.
 * Each mutation hook mounts its own backend actor observer, and every actor
 * observer that mounts refreshes every cached query; creating them per row
 * multiplied that refresh by the number of facts and exhausted the tab.
 */
type FactActions = {
  correct: ReturnType<typeof useCorrectLivingProfileFact>;
  confirm: ReturnType<typeof useConfirmSuggestedProfileFact>;
  markReplaced: ReturnType<typeof useMarkProfileFactReplaced>;
  remove: ReturnType<typeof useDeleteProfileFact>;
  setVisibility: ReturnType<typeof useSetProfileFactVisibility>;
};

/** Run a shared mutation for one row, reporting its own outcome. */
async function runForRow(
  call: () => Promise<MemoryResult>,
  setError: (message: string | null) => void,
  fallback: string,
): Promise<boolean> {
  try {
    const message = memoryMessage(await call());
    if (message) setError(message);
    return true;
  } catch {
    setError(fallback);
    return false;
  }
}

function CurrentFactRow({
  fact,
  index,
  replacements,
  actions,
}: {
  fact: ProfileFact;
  index: number;
  /** Other current facts in the same category that could replace this one. */
  replacements: ProfileFact[];
  actions: FactActions;
}) {
  const { correct, confirm, markReplaced, remove, setVisibility } = actions;
  const [panel, setPanel] = useState<RowPanel>("none");
  const [draft, setDraft] = useState(fact.value);
  const [replacedBy, setReplacedBy] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [privacyError, setPrivacyError] = useState<string | null>(null);

  const isMine = (factId: bigint | undefined) => factId === fact.id;
  const correcting = correct.isPending && isMine(correct.variables?.factId);
  const confirming = confirm.isPending && isMine(confirm.variables);
  const replacing =
    markReplaced.isPending && isMine(markReplaced.variables?.factId);
  const deleting = remove.isPending && isMine(remove.variables);
  const privacyPending =
    setVisibility.isPending && isMine(setVisibility.variables?.factId);

  const saveCorrection = () => {
    const value = draft.trim();
    setPanel("none");
    if (value.length === 0 || value === fact.value) return;
    setError(null);
    void runForRow(
      () => correct.mutateAsync({ factId: fact.id, value }),
      setError,
      "The correction could not be saved. Please try again.",
    ).then((ok) => {
      if (!ok) {
        setDraft(value);
        setPanel("edit");
      }
    });
  };

  const confirmReplace = () => {
    setError(null);
    void runForRow(
      () =>
        markReplaced.mutateAsync({
          factId: fact.id,
          replacedBy: replacedBy === "" ? null : BigInt(replacedBy),
        }),
      setError,
      "That fact could not be marked replaced. Please try again.",
    ).then(() => setPanel("none"));
  };

  return (
    <li data-ocid={`memory.item.${index}`} className="py-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge fact={fact} />
        <FactDates fact={fact} />
      </div>

      {panel === "edit" ? (
        <div className="mt-2">
          <label
            htmlFor={`memory-edit-${index}`}
            className="mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]"
          >
            Correct this fact
          </label>
          <textarea
            id={`memory-edit-${index}`}
            data-ocid={`memory.edit_input.${index}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={3}
            className="living-input w-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))]"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid={`memory.save_button.${index}`}
              onClick={saveCorrection}
              disabled={correcting || draft.trim().length === 0}
              className={BTN_PRIMARY}
            >
              <Check className="size-4" aria-hidden="true" />
              Save correction
            </button>
            <button
              type="button"
              data-ocid={`memory.cancel_button.${index}`}
              onClick={() => setPanel("none")}
              className={BTN_QUIET}
            >
              <X className="size-4" aria-hidden="true" />
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-1.5 break-words text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
          {correcting ? (correct.variables?.value ?? fact.value) : fact.value}
        </p>
      )}

      {panel !== "edit" ? (
        <>
          <PrivacySetting
            value={fact.privacy}
            pending={privacyPending}
            error={privacyError}
            ocid={`memory.privacy.${index}`}
            onChange={(visibility) => {
              setPrivacyError(null);
              setVisibility
                .mutateAsync({ factId: fact.id, visibility })
                .catch((err: unknown) =>
                  setPrivacyError(privacyErrorMessage(err)),
                );
            }}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid={`memory.edit_button.${index}`}
              onClick={() => {
                setDraft(fact.value);
                setPanel("edit");
              }}
              className={BTN_QUIET}
            >
              <Pencil className="size-4" aria-hidden="true" />
              Correct
            </button>
            {fact.source === MemorySourceEnum.suggested ? (
              <button
                type="button"
                data-ocid={`memory.confirm_button.${index}`}
                onClick={() => {
                  setError(null);
                  void runForRow(
                    () => confirm.mutateAsync(fact.id),
                    setError,
                    "That fact could not be confirmed. Please try again.",
                  );
                }}
                disabled={confirming}
                className={BTN_QUIET}
              >
                <BadgeCheck className="size-4" aria-hidden="true" />
                {confirming ? "Confirming…" : "Confirm"}
              </button>
            ) : null}
            <button
              type="button"
              data-ocid={`memory.replace_button.${index}`}
              onClick={() => setPanel(panel === "replace" ? "none" : "replace")}
              disabled={replacing}
              className={BTN_QUIET}
            >
              <History className="size-4" aria-hidden="true" />
              Mark replaced
            </button>
            <button
              type="button"
              data-ocid={`memory.delete_button.${index}`}
              onClick={() => setPanel("delete")}
              disabled={deleting}
              className={BTN_QUIET}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete
            </button>
          </div>
        </>
      ) : null}

      {panel === "replace" ? (
        <div
          data-ocid={`memory.replace_confirm.${index}`}
          className="living-confirm mt-2 p-3"
        >
          <p className="living-confirm-label">Mark as replaced</p>
          <p className="mt-1 text-sm text-[oklch(var(--living-foreground))]">
            It moves to Earlier, where you can still read, export or delete it.
          </p>
          {replacements.length > 0 ? (
            <div className="mt-2">
              <label
                htmlFor={`memory-replaced-by-${index}`}
                className="mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]"
              >
                Replaced by (optional)
              </label>
              <select
                id={`memory-replaced-by-${index}`}
                data-ocid={`memory.replace_select.${index}`}
                value={replacedBy}
                onChange={(event) => setReplacedBy(event.target.value)}
                className="living-focus min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm text-[oklch(var(--living-foreground))]"
              >
                <option value="">Nothing specific</option>
                {replacements.map((option) => (
                  <option
                    key={option.id.toString()}
                    value={option.id.toString()}
                  >
                    {option.value}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid={`memory.replace_confirm_button.${index}`}
              onClick={confirmReplace}
              disabled={replacing}
              className={BTN_PRIMARY}
            >
              {replacing ? "Saving…" : "Mark replaced"}
            </button>
            <button
              type="button"
              data-ocid={`memory.replace_cancel_button.${index}`}
              onClick={() => setPanel("none")}
              className={BTN_QUIET}
            >
              Keep current
            </button>
          </div>
        </div>
      ) : null}

      {panel === "delete" ? (
        <DeleteConfirm
          ocid={`memory.delete_confirm.${index}`}
          pending={deleting}
          onCancel={() => setPanel("none")}
          onConfirm={() => {
            setError(null);
            void runForRow(
              () => remove.mutateAsync(fact.id),
              setError,
              "That fact could not be deleted. Please try again.",
            ).then(() => setPanel("none"));
          }}
        />
      ) : null}

      {error ? (
        <p
          data-ocid={`memory.item_error_state.${index}`}
          aria-live="polite"
          className="mt-2 text-xs font-medium text-[oklch(var(--living-gold))]"
        >
          {error}
        </p>
      ) : null}
    </li>
  );
}

function EarlierFactRow({
  fact,
  index,
  replacedByValue,
  remove,
}: {
  fact: ProfileFact;
  index: number;
  replacedByValue: string | null;
  remove: FactActions["remove"];
}) {
  const [confirming, setConfirming] = useState(false);
  const deleting = remove.isPending && remove.variables === fact.id;
  const [error, setError] = useState<string | null>(null);
  const replacedAt =
    fact.status.__kind__ === "replaced"
      ? fact.status.replaced.replacedAt
      : null;

  return (
    <li data-ocid={`memory.earlier.item.${index}`} className="py-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge fact={fact} />
        <span className="font-mono text-[0.6rem] uppercase tracking-[0.08em] text-[oklch(var(--living-faint))]">
          {LIVING_PROFILE_CATEGORY_LABELS[fact.category]}
        </span>
      </div>
      <p className="mt-1.5 break-words text-sm leading-relaxed text-[oklch(var(--living-muted))]">
        {fact.value}
      </p>
      <p className="mt-1">
        <FactDates fact={fact} />
        {replacedAt !== null ? (
          <span className="font-mono text-[0.6rem] uppercase tracking-[0.08em] text-[oklch(var(--living-faint))]">
            {" "}
            · Replaced {formatDate(replacedAt)}
          </span>
        ) : null}
      </p>
      {replacedByValue ? (
        <p className="mt-1 break-words text-xs text-[oklch(var(--living-muted))]">
          Now: {replacedByValue}
        </p>
      ) : null}
      {confirming ? (
        <DeleteConfirm
          ocid={`memory.earlier.delete_confirm.${index}`}
          pending={deleting}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setError(null);
            void runForRow(
              () => remove.mutateAsync(fact.id),
              setError,
              "That fact could not be deleted. Please try again.",
            ).then(() => setConfirming(false));
          }}
        />
      ) : (
        <button
          type="button"
          data-ocid={`memory.earlier.delete_button.${index}`}
          onClick={() => setConfirming(true)}
          className={`${BTN_QUIET} mt-2`}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          Delete
        </button>
      )}
      {error ? (
        <p
          aria-live="polite"
          className="mt-2 text-xs font-medium text-[oklch(var(--living-gold))]"
        >
          {error}
        </p>
      ) : null}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Memory controls                                                     */
/* ------------------------------------------------------------------ */

export default function MemoryControls({
  signedIn,
}: {
  /** Whether the caller has a real identity; a visitor has no stored profile. */
  signedIn: boolean;
}) {
  const profile = useMyLivingProfile();
  const history = useMyProfileFactHistory();
  const memory = useMyMemory();
  const consent = useRetentionConsent();
  const addFact = useAddProfileFact();
  const exportProfile = useExportMyLivingProfile();
  const exportMemory = useExportMyMemory();
  const clearProfile = useClearMyLivingProfile();
  const clearMemory = useClearMyMemoryWithRetention();

  const [confirmingClear, setConfirmingClear] = useState(false);
  const [earlierOpen, setEarlierOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState<LivingProfileCategory>(
    LivingProfileCategoryEnum.identity,
  );
  const [newValue, setNewValue] = useState("");

  // One instance of each fact mutation for the whole profile (see FactActions).
  const correct = useCorrectLivingProfileFact();
  const confirm = useConfirmSuggestedProfileFact();
  const markReplaced = useMarkProfileFactReplaced();
  const remove = useDeleteProfileFact();
  const setVisibility = useSetProfileFactVisibility();
  const actions: FactActions = {
    correct,
    confirm,
    markReplaced,
    remove,
    setVisibility,
  };

  // Derived lists depend only on the query data references, so a re-render
  // never rebuilds or re-merges them.
  const profileData = profile.data;
  const historyData = history.data;
  const memoryData = memory.data;
  // Active facts split per category: a single-valued category keeps only its
  // most recently changed fact as current; older ones are superseded.
  const { current, superseded } = useMemo(() => {
    const active = (profileData ?? []).filter(
      (fact) => fact.active && !isReplacedProfileFact(fact),
    );
    const newest = new Map<LivingProfileCategory, ProfileFact>();
    for (const fact of active) {
      if (!SINGLE_VALUED_CATEGORIES.has(fact.category)) continue;
      const best = newest.get(fact.category);
      if (best === undefined || isNewerFact(fact, best)) {
        newest.set(fact.category, fact);
      }
    }
    const kept: ProfileFact[] = [];
    const older: { fact: ProfileFact; by: ProfileFact }[] = [];
    for (const fact of active) {
      const best = newest.get(fact.category);
      if (best === undefined || best.id === fact.id) kept.push(fact);
      else older.push({ fact, by: best });
    }
    return { current: kept, superseded: older };
  }, [profileData]);
  const historyFacts = useMemo(() => historyData ?? [], [historyData]);
  // Replaced facts from both sources (learned ones carry ids >= 1e12), plus
  // superseded single-valued facts, keyed by their full bigint text so no two
  // ids ever collide.
  const earlier = useMemo(() => {
    const seen = new Set<string>();
    const out: { fact: ProfileFact; byValue: string | null }[] = [];
    for (const fact of [...historyFacts, ...(profileData ?? [])]) {
      if (!isReplacedProfileFact(fact)) continue;
      const id = fact.id.toString();
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ fact, byValue: null });
    }
    for (const { fact, by } of superseded) {
      const id = fact.id.toString();
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ fact, byValue: by.value });
    }
    return out;
  }, [historyFacts, profileData, superseded]);
  const memoryEntryCount = useMemo(
    () => (memoryData ?? []).filter((entry) => entry.active).length,
    [memoryData],
  );
  const personalMemoryOn = retentionSwitchEnabled(
    consent.data,
    RetentionSwitch.personalMemory,
  );

  const groups = useMemo(() => {
    let rowIndex = 0;
    return groupProfileFacts(current).map((group) => ({
      ...group,
      rows: group.facts.map((fact) => {
        rowIndex += 1;
        return {
          fact,
          index: rowIndex,
          replacements: group.facts.filter((other) => other.id !== fact.id),
        };
      }),
    }));
  }, [current]);
  const valueById = useMemo(() => {
    const map = new Map<string, string>();
    for (const fact of historyFacts) map.set(fact.id.toString(), fact.value);
    for (const fact of current) map.set(fact.id.toString(), fact.value);
    return map;
  }, [historyFacts, current]);

  const handleAdd = () => {
    const value = newValue.trim();
    if (value.length === 0) return;
    setNewValue("");
    addFact.mutate(
      { category: newCategory, value, source: MemorySourceEnum.userProvided },
      {
        onSuccess: (result) =>
          setNotice(memoryMessage(result) ?? "Added to your profile."),
        onError: () => {
          setNewValue((existing) => (existing === "" ? value : existing));
          setNotice("That fact could not be added. Please try again.");
        },
      },
    );
  };

  const handleExportProfile = () => {
    exportProfile.mutate(undefined, {
      onSuccess: (payload) => {
        downloadProfileExport(payload, historyFacts);
        setNotice("A portable copy of your profile was downloaded.");
      },
      onError: () =>
        setNotice("The export could not be prepared. Please try again."),
    });
  };

  const handleExportMemory = () => {
    exportMemory.mutate(undefined, {
      onSuccess: (payload) => {
        downloadMemoryExport(payload);
        setNotice("A portable copy of your memory was downloaded.");
      },
      onError: () =>
        setNotice("The memory export could not be prepared. Please try again."),
    });
  };

  const handleClearProfile = () => {
    clearProfile.mutate(undefined, {
      onSuccess: (result) => {
        setConfirmingClear(false);
        setNotice(memoryMessage(result) ?? "Your profile was cleared.");
      },
      onError: () =>
        setNotice("Your profile could not be cleared. Please try again."),
    });
  };

  const handleClearMemory = () => {
    clearMemory.mutate(undefined, {
      onSuccess: (result) => {
        setConfirmingClear(false);
        if (result.__kind__ === "success") {
          setNotice(
            `${result.success.message} Your switches stay exactly as they were.`,
          );
          return;
        }
        setNotice(
          result.__kind__ === "failure"
            ? result.failure.message
            : result.permissionDenied.message,
        );
      },
      onError: () =>
        setNotice("Your memory could not be cleared. Please try again."),
    });
  };

  if (!signedIn) {
    return (
      <FluidFrame title="Living Profile" tone="live">
        <div
          data-ocid="memory.inline.signed_out"
          className="rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-6 text-center"
        >
          <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
            Nothing is remembered for a visitor.
          </p>
          <p className="mt-1 text-sm text-[oklch(var(--living-muted))]">
            Your profile is bound to your identity. Sign in to keep, inspect and
            manage what Kin knows about you.
          </p>
        </div>
      </FluidFrame>
    );
  }

  return (
    <div data-ocid="memory.inline.panel" className="space-y-3">
      {/* What is kept — four independent switches */}
      <FluidFrame title="What is kept" tone="live">
        <RetentionSwitches ocidPrefix="memory.retention" />

        <div className="mt-3 flex flex-col gap-2 border-t border-[oklch(var(--living-border)/0.6)] pt-3 sm:flex-row">
          <button
            type="button"
            data-ocid="memory.inline.export_button"
            onClick={handleExportProfile}
            disabled={exportProfile.isPending}
            className={`${BTN_OUTLINE} border-[oklch(var(--living-border))] text-[oklch(var(--living-foreground))] hover:border-[oklch(var(--living-cyan)/0.6)]`}
          >
            <Download className="size-4" aria-hidden="true" />
            {exportProfile.isPending ? "Preparing…" : "Export profile"}
          </button>
          <button
            type="button"
            data-ocid="memory.inline.export_memory_button"
            onClick={handleExportMemory}
            disabled={exportMemory.isPending}
            className={`${BTN_OUTLINE} border-[oklch(var(--living-border))] text-[oklch(var(--living-foreground))] hover:border-[oklch(var(--living-cyan)/0.6)]`}
          >
            <Download className="size-4" aria-hidden="true" />
            {exportMemory.isPending ? "Preparing…" : "Export memory"}
          </button>
          <button
            type="button"
            data-ocid="memory.inline.clear_button"
            onClick={() => setConfirmingClear(true)}
            disabled={
              (current.length === 0 &&
                earlier.length === 0 &&
                memoryEntryCount === 0) ||
              clearProfile.isPending ||
              clearMemory.isPending
            }
            className={`${BTN_OUTLINE} border-[oklch(var(--living-gold)/0.5)] text-[oklch(var(--living-gold))] hover:bg-[oklch(var(--living-gold-soft))]`}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Clear…
          </button>
        </div>

        {confirmingClear ? (
          <div
            data-ocid="memory.inline.clear_confirm"
            className="living-confirm mt-3 p-3"
          >
            <p className="living-confirm-label">Please confirm</p>
            <p className="mt-1 text-sm text-[oklch(var(--living-foreground))]">
              Choose what to remove. This cannot be undone, and no switch is
              turned back on.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                data-ocid="memory.inline.clear_confirm_button"
                onClick={handleClearProfile}
                disabled={
                  clearProfile.isPending ||
                  (current.length === 0 && earlier.length === 0)
                }
                className={BTN_DANGER}
              >
                {clearProfile.isPending ? "Clearing…" : "Clear my profile"}
              </button>
              <button
                type="button"
                data-ocid="memory.inline.clear_memory_confirm_button"
                onClick={handleClearMemory}
                disabled={clearMemory.isPending || memoryEntryCount === 0}
                className={BTN_DANGER}
              >
                {clearMemory.isPending ? "Clearing…" : "Clear my memory"}
              </button>
              <button
                type="button"
                data-ocid="memory.inline.clear_cancel_button"
                onClick={() => setConfirmingClear(false)}
                className={BTN_QUIET}
              >
                Keep everything
              </button>
            </div>
          </div>
        ) : null}

        {notice ? (
          <p
            data-ocid="memory.inline.notice"
            aria-live="polite"
            className="mt-3 text-xs text-[oklch(var(--living-muted))]"
          >
            {notice}
          </p>
        ) : null}
      </FluidFrame>

      {/* Add a fact */}
      <FluidFrame title="Add something yourself" tone="assembled">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 sm:w-48">
            <label
              htmlFor="memory-add-category"
              className="mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]"
            >
              Category
            </label>
            <select
              id="memory-add-category"
              data-ocid="memory.inline.add_category"
              value={newCategory}
              onChange={(event) =>
                setNewCategory(event.target.value as LivingProfileCategory)
              }
              className="living-focus min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm text-[oklch(var(--living-foreground))]"
            >
              {LIVING_PROFILE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {LIVING_PROFILE_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0 flex-1">
            <label
              htmlFor="memory-add-value"
              className="mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]"
            >
              What should Kin remember?
            </label>
            <input
              id="memory-add-value"
              data-ocid="memory.inline.add_input"
              type="text"
              value={newValue}
              onChange={(event) => setNewValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") handleAdd();
              }}
              placeholder="e.g. I grew up on the coast"
              className="living-focus min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-faint))]"
            />
          </div>
          <button
            type="button"
            data-ocid="memory.inline.add_button"
            onClick={handleAdd}
            disabled={addFact.isPending || newValue.trim().length === 0}
            className={`${BTN_PRIMARY} rounded-xl`}
          >
            <Plus className="size-4" aria-hidden="true" />
            {addFact.isPending ? "Adding…" : "Add"}
          </button>
        </div>
      </FluidFrame>

      {/* The evolving Living Profile */}
      <FluidFrame title="What Kin knows about you" tone="live">
        {profile.isLoading ? (
          <div
            data-ocid="memory.inline.loading_state"
            aria-live="polite"
            className="space-y-3 py-1"
          >
            {["fact-skeleton-1", "fact-skeleton-2", "fact-skeleton-3"].map(
              (id) => (
                <div key={id} className="space-y-1.5">
                  <Skeleton className="h-3 w-40" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ),
            )}
            <span className="sr-only">Loading what Kin knows…</span>
          </div>
        ) : profile.isError ? (
          <div
            data-ocid="memory.inline.error_state"
            aria-live="polite"
            className="rounded-xl border border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] p-3 text-sm text-[oklch(var(--living-gold))]"
          >
            <p>Your profile could not be loaded.</p>
            <button
              type="button"
              data-ocid="memory.inline.retry_button"
              onClick={() => void profile.refetch()}
              className={`${BTN_QUIET} mt-2`}
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : groups.length === 0 ? (
          <div
            data-ocid="memory.empty_state"
            className="rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-6 text-center"
          >
            <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
              Nothing is remembered yet.
            </p>
            <p className="mt-1 text-sm text-[oklch(var(--living-muted))]">
              {personalMemoryOn
                ? "As you talk, what you share appears here. You can also add something yourself above."
                : "Personal memory is off, so nothing new is learned. You can still add something yourself above."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <section
                key={group.category}
                data-ocid={`memory.category.${group.category}`}
                aria-label={`${LIVING_PROFILE_CATEGORY_LABELS[group.category]} facts`}
              >
                <p className="font-mono text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]">
                  {LIVING_PROFILE_CATEGORY_LABELS[group.category]}
                </p>
                <ul className="divide-y divide-[oklch(var(--living-border)/0.6)]">
                  {group.rows.map(({ fact, index, replacements }) => (
                    <CurrentFactRow
                      key={fact.id.toString()}
                      fact={fact}
                      index={index}
                      replacements={replacements}
                      actions={actions}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {/* Earlier — replaced facts, collapsed by default */}
        {history.isError ? (
          <p
            data-ocid="memory.earlier.error_state"
            className="mt-3 text-xs text-[oklch(var(--living-gold))]"
          >
            Earlier facts could not be loaded.
          </p>
        ) : earlier.length > 0 ? (
          <div className="mt-3 border-t border-[oklch(var(--living-border)/0.6)] pt-2">
            <button
              type="button"
              data-ocid="memory.earlier.toggle"
              aria-expanded={earlierOpen}
              aria-controls="memory-earlier-list"
              onClick={() => setEarlierOpen((open) => !open)}
              className="living-focus flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg text-left text-sm font-semibold text-[oklch(var(--living-foreground))]"
            >
              <span>
                Earlier{" "}
                <span className="font-normal text-[oklch(var(--living-muted))]">
                  · {earlier.length} replaced
                </span>
              </span>
              <ChevronDown
                className={`size-4 transition-transform ${earlierOpen ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
            {earlierOpen ? (
              <ul
                id="memory-earlier-list"
                data-ocid="memory.earlier.list"
                className="divide-y divide-[oklch(var(--living-border)/0.6)]"
              >
                {earlier.map(({ fact, byValue }, position) => {
                  const by = profileFactReplacedBy(fact);
                  return (
                    <EarlierFactRow
                      key={fact.id.toString()}
                      fact={fact}
                      index={position + 1}
                      replacedByValue={
                        byValue ??
                        (by === null
                          ? null
                          : (valueById.get(by.toString()) ?? null))
                      }
                      remove={remove}
                    />
                  );
                })}
              </ul>
            ) : null}
          </div>
        ) : null}

        {groups.length > 0 ? (
          <p className="mt-3 text-[0.68rem] text-[oklch(var(--living-faint))]">
            Confirmed, You said and Suggested facts are always labelled
            separately. Each fact stays Private unless you change it.
          </p>
        ) : null}
      </FluidFrame>

      {/* Private People records, reachable from the Living Memory sheet */}
      <section
        data-ocid="memory.people.section"
        aria-labelledby="memory-people-heading"
        className="space-y-2 pt-1"
      >
        <h3
          id="memory-people-heading"
          className="px-1 font-display text-base font-medium text-[oklch(var(--living-foreground))]"
        >
          People
        </h3>
        <PeoplePanel signedIn={signedIn} />
      </section>
    </div>
  );
}
