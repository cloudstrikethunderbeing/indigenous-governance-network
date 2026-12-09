import {
  KnowledgePrivacy,
  type LivingProfileCategory,
  LivingProfileCategory as LivingProfileCategoryEnum,
  type LivingProfileFactView,
  type MemorySource,
  MemorySource as MemorySourceEnum,
} from "@/backend";
import { formatDate } from "@/components/os/governance/activity/activityLabels";
import FluidFrame from "@/components/os/living/FluidFrame";
import {
  PRIVACY_OPTIONS,
  privacyErrorMessage,
  useSetProfileFactVisibility,
} from "@/hooks/useKnowledgeVisibility";
import {
  BadgeCheck,
  Check,
  Pencil,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";

/**
 * The Living Profile panel: every fact the Sidekick holds about the caller,
 * grouped by category, with each entry labelled by its source. The three
 * sources — verified, provided by you and suggested — are rendered with
 * distinct colour, icon and wording and are never merged into one list.
 *
 * The panel is presentational: it renders the facts it is given and reports
 * corrections, confirmations and deletions upward, so the same component
 * serves both the full profile page and the inline Living surface.
 */

/** A profile fact as either read path returns it. */
type ProfileFact = LivingProfileFactView;

const CATEGORY_ORDER: LivingProfileCategory[] = [
  LivingProfileCategoryEnum.profession,
  LivingProfileCategoryEnum.interest,
  LivingProfileCategoryEnum.expertise,
  LivingProfileCategoryEnum.ambition,
  LivingProfileCategoryEnum.preference,
  LivingProfileCategoryEnum.relationship,
  LivingProfileCategoryEnum.project,
  LivingProfileCategoryEnum.challenge,
  LivingProfileCategoryEnum.identity,
  LivingProfileCategoryEnum.mission,
  LivingProfileCategoryEnum.objective,
  LivingProfileCategoryEnum.values,
  LivingProfileCategoryEnum.decision,
  LivingProfileCategoryEnum.organization,
];

const CATEGORY_LABEL: Record<LivingProfileCategory, string> = {
  [LivingProfileCategoryEnum.profession]: "Profession",
  [LivingProfileCategoryEnum.interest]: "Interests",
  [LivingProfileCategoryEnum.expertise]: "Expertise",
  [LivingProfileCategoryEnum.ambition]: "Ambitions",
  [LivingProfileCategoryEnum.preference]: "Preferences",
  [LivingProfileCategoryEnum.relationship]: "Relationships",
  [LivingProfileCategoryEnum.project]: "Projects",
  [LivingProfileCategoryEnum.challenge]: "Challenges",
  [LivingProfileCategoryEnum.identity]: "Identity",
  [LivingProfileCategoryEnum.mission]: "Mission",
  [LivingProfileCategoryEnum.objective]: "Objectives",
  [LivingProfileCategoryEnum.values]: "Values",
  [LivingProfileCategoryEnum.decision]: "Decisions",
  [LivingProfileCategoryEnum.organization]: "Organizations",
};

const SOURCE_META: Record<
  MemorySource,
  { label: string; className: string; Icon: typeof BadgeCheck }
> = {
  [MemorySourceEnum.verified]: {
    label: "Verified",
    className:
      "border-[oklch(var(--living-live)/0.5)] bg-[oklch(var(--living-live)/0.12)] text-[oklch(var(--living-live))]",
    Icon: BadgeCheck,
  },
  [MemorySourceEnum.userProvided]: {
    label: "Provided by you",
    className:
      "border-[oklch(var(--living-cyan)/0.5)] bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]",
    Icon: UserRound,
  },
  [MemorySourceEnum.suggested]: {
    label: "Suggested",
    className:
      "border-[oklch(var(--living-gold)/0.55)] bg-[oklch(var(--living-gold-soft))] text-[oklch(var(--living-gold))]",
    Icon: Sparkles,
  },
};

function SourceBadge({ source }: { source: MemorySource }) {
  const meta = SOURCE_META[source];
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] ${meta.className}`}
    >
      <Icon className="size-3" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

/**
 * The compact privacy setting shared by profile facts and knowledge packets:
 * three choices, a one-line plain explanation, and any save error.
 */
export function PrivacySetting({
  value,
  onChange,
  pending,
  error,
  ocid,
}: {
  value: KnowledgePrivacy;
  onChange: (next: KnowledgePrivacy) => void;
  pending: boolean;
  error: string | null;
  /** The data-ocid prefix, e.g. `memory.privacy` with an index suffix. */
  ocid: string;
}) {
  const current =
    PRIVACY_OPTIONS.find((option) => option.value === value) ??
    PRIVACY_OPTIONS[0];
  return (
    <fieldset data-ocid={`${ocid}.toggle`} className="mt-2 min-w-0">
      <legend className="sr-only">Who can use this</legend>
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-[oklch(var(--living-border))] p-1">
        {PRIVACY_OPTIONS.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              data-ocid={`${ocid}.${option.value}`}
              aria-pressed={selected}
              disabled={pending}
              onClick={() => {
                if (!selected) onChange(option.value);
              }}
              className={`living-focus min-h-[44px] min-w-0 truncate rounded-lg px-1 text-xs font-semibold transition-smooth disabled:opacity-60 ${
                selected
                  ? "bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
                  : "text-[oklch(var(--living-muted))] hover:text-[oklch(var(--living-foreground))]"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-[oklch(var(--living-muted))]">
        {pending ? "Saving…" : current.explanation}
      </p>
      {error ? (
        <p
          data-ocid={`${ocid}.error_state`}
          aria-live="polite"
          className="mt-1 text-xs font-medium text-[oklch(var(--living-gold))]"
        >
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** The privacy of a fact; profile views carry it, older shapes default. */
function factPrivacy(fact: ProfileFact): KnowledgePrivacy {
  return "privacy" in fact ? fact.privacy : KnowledgePrivacy.private;
}

function FactPrivacy({ fact, index }: { fact: ProfileFact; index: number }) {
  const setVisibility = useSetProfileFactVisibility();
  const [error, setError] = useState<string | null>(null);
  return (
    <PrivacySetting
      value={factPrivacy(fact)}
      pending={setVisibility.isPending}
      error={error}
      ocid={`memory.privacy.${index}`}
      onChange={(visibility) => {
        setError(null);
        setVisibility.mutate(
          { factId: fact.id, visibility },
          { onError: (err) => setError(privacyErrorMessage(err)) },
        );
      }}
    />
  );
}

function FactRow({
  fact,
  index,
  onCorrect,
  onConfirm,
  onDelete,
  correcting,
  confirming,
  deleting,
}: {
  fact: ProfileFact;
  index: number;
  onCorrect: (factId: bigint, value: string) => void;
  onConfirm: (factId: bigint) => void;
  onDelete: (factId: bigint) => void;
  correcting: boolean;
  confirming: boolean;
  deleting: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(fact.value);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const startEdit = () => {
    setDraft(fact.value);
    setEditing(true);
  };

  const save = () => {
    const next = draft.trim();
    if (next.length === 0 || next === fact.value) {
      setEditing(false);
      return;
    }
    onCorrect(fact.id, next);
    setEditing(false);
  };

  return (
    <li
      data-ocid={`memory.item.${index}`}
      className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.6)] p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <SourceBadge source={fact.source} />
        <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-faint))]">
          {formatDate(fact.createdAt)}
        </span>
      </div>

      {editing ? (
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
              onClick={save}
              disabled={correcting || draft.trim().length === 0}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[oklch(var(--living-cyan))] px-3 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-40"
            >
              <Check className="size-4" aria-hidden="true" />
              Save correction
            </button>
            <button
              type="button"
              data-ocid={`memory.cancel_button.${index}`}
              onClick={() => setEditing(false)}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
            >
              <X className="size-4" aria-hidden="true" />
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-2 break-words text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
            {fact.value}
          </p>
          <FactPrivacy fact={fact} index={index} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid={`memory.edit_button.${index}`}
              onClick={startEdit}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
            >
              <Pencil className="size-4" aria-hidden="true" />
              Correct
            </button>
            {fact.source === MemorySourceEnum.suggested ? (
              <button
                type="button"
                data-ocid={`memory.confirm_button.${index}`}
                onClick={() => onConfirm(fact.id)}
                disabled={confirming}
                className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[oklch(var(--living-gold)/0.55)] bg-[oklch(var(--living-gold-soft))] px-3 text-sm font-semibold text-[oklch(var(--living-gold))] transition-smooth disabled:opacity-40"
              >
                <BadgeCheck className="size-4" aria-hidden="true" />
                Confirm as verified
              </button>
            ) : null}
            <button
              type="button"
              data-ocid={`memory.delete_button.${index}`}
              onClick={() => setConfirmingDelete(true)}
              disabled={deleting}
              className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:border-[oklch(var(--living-gold)/0.5)] hover:text-[oklch(var(--living-gold))] disabled:opacity-40"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete
            </button>
          </div>

          {confirmingDelete ? (
            <div
              data-ocid={`memory.delete_confirm.${index}`}
              className="living-confirm mt-2 p-3"
            >
              <p className="living-confirm-label">Please confirm</p>
              <p className="mt-1 text-sm text-[oklch(var(--living-foreground))]">
                This removes the fact from your profile. It cannot be undone.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  data-ocid={`memory.delete_confirm_button.${index}`}
                  onClick={() => {
                    onDelete(fact.id);
                    setConfirmingDelete(false);
                  }}
                  disabled={deleting}
                  className="living-focus inline-flex min-h-[44px] items-center rounded-lg bg-[oklch(var(--living-gold))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-40"
                >
                  {deleting ? "Deleting…" : "Yes, delete it"}
                </button>
                <button
                  type="button"
                  data-ocid={`memory.delete_cancel_button.${index}`}
                  onClick={() => setConfirmingDelete(false)}
                  className="living-focus inline-flex min-h-[44px] items-center rounded-lg border border-[oklch(var(--living-border))] px-4 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
                >
                  Keep it
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </li>
  );
}

export default function MemoryPanel({
  facts,
  retentionEnabled,
  onCorrect,
  onConfirm,
  onDelete,
  correcting,
  confirming,
  deleting,
  title = "What Kin knows about you",
}: {
  facts: ProfileFact[];
  retentionEnabled: boolean;
  onCorrect: (factId: bigint, value: string) => void;
  onConfirm: (factId: bigint) => void;
  onDelete: (factId: bigint) => void;
  correcting: boolean;
  confirming: boolean;
  deleting: boolean;
  /** The frame heading; the Living surface passes a shorter label. */
  title?: string;
}) {
  const active = facts.filter((fact) => fact.active);

  if (active.length === 0) {
    return (
      <FluidFrame title={title} tone="live">
        <div
          data-ocid="memory.empty_state"
          className="rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-8 text-center"
        >
          <p className="text-sm font-medium text-[oklch(var(--living-foreground))]">
            Nothing is remembered yet.
          </p>
          <p className="mt-1 text-sm text-[oklch(var(--living-muted))]">
            {retentionEnabled
              ? "As you talk with Kin, the facts you share — your work, interests and goals — appear here, and you stay in control of every one."
              : "Retention is off, so nothing new is being kept. Turn it on above to start remembering."}
          </p>
        </div>
      </FluidFrame>
    );
  }

  let rowIndex = 0;

  return (
    <FluidFrame title={title} tone="live">
      <div className="space-y-5">
        {CATEGORY_ORDER.map((category) => {
          const grouped = active.filter((fact) => fact.category === category);
          if (grouped.length === 0) return null;
          return (
            <section
              key={category}
              data-ocid={`memory.category.${category}`}
              aria-label={`${CATEGORY_LABEL[category]} facts`}
            >
              <p className="mb-1.5 font-mono text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]">
                {CATEGORY_LABEL[category]}
              </p>
              <ul className="space-y-2">
                {grouped.map((fact) => {
                  rowIndex += 1;
                  return (
                    <FactRow
                      key={fact.id.toString()}
                      fact={fact}
                      index={rowIndex}
                      onCorrect={onCorrect}
                      onConfirm={onConfirm}
                      onDelete={onDelete}
                      correcting={correcting}
                      confirming={confirming}
                      deleting={deleting}
                    />
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </FluidFrame>
  );
}
