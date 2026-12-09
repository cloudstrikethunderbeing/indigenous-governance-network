import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import {
  BadgeCheck,
  Bot,
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";

import type { Principal } from "@icp-sdk/core/principal";

import {
  ExpertiseCorrectionKind,
  type ExpertiseEntry,
  ExpertiseProvenance,
  type MemberAffiliation,
  type MemberAvailability,
  type NationId,
} from "@/backend";
import ExpertiseProvenanceLabel from "@/components/os/collective/ExpertiseProvenanceLabel";
import { labelSlug } from "@/components/os/governance/members/membersCopy";
import {
  useConfirmAiSuggestion,
  useCorrectAiSuggestion,
  useMemberExpertise,
  useMyCorrections,
  useRemoveExpertise,
  useSaveExpertise,
} from "@/hooks/useCollective";

/** Plain-language names for the three provenance kinds. */
const provenanceOptions: { value: ExpertiseProvenance; label: string }[] = [
  { value: ExpertiseProvenance.selfReported, label: "Self-reported" },
  { value: ExpertiseProvenance.verified, label: "Verified" },
];

/**
 * The expertise, availability and affiliations of one member.
 *
 * A member sees their own entries with a Verified, Self-reported or
 * AI-suggested label on each one. They can add and remove their own entries,
 * and confirm, correct or remove an AI suggestion — a correction is remembered
 * by the backend so the same label is never suggested again.
 */
export default function MemberExpertisePanel({
  nationId,
  member,
  isSelf,
  readOnly,
  availability,
  affiliations,
}: {
  nationId: NationId;
  member: Principal;
  isSelf: boolean;
  readOnly: boolean;
  availability: MemberAvailability[];
  affiliations: MemberAffiliation[];
}) {
  const { identity } = useInternetIdentity();
  const expertiseQuery = useMemberExpertise(nationId, member);
  const correctionsQuery = useMyCorrections(nationId);

  const saveExpertise = useSaveExpertise();
  const removeExpertise = useRemoveExpertise();
  const confirmSuggestion = useConfirmAiSuggestion();
  const correctSuggestion = useCorrectAiSuggestion();

  const [label, setLabel] = useState("");
  const [provenance, setProvenance] = useState<ExpertiseProvenance>(
    ExpertiseProvenance.selfReported,
  );
  const [credential, setCredential] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [correctingId, setCorrectingId] = useState<string | null>(null);
  const [correctionNote, setCorrectionNote] = useState("");

  const entries = useMemo(
    () => expertiseQuery.data ?? [],
    [expertiseQuery.data],
  );
  const corrections = useMemo(
    () => correctionsQuery.data ?? [],
    [correctionsQuery.data],
  );

  const caller = useMemo<Principal | null>(() => {
    if (!identity) return null;
    const principal = identity.getPrincipal();
    return principal.isAnonymous() ? null : principal;
  }, [identity]);

  const canEdit = isSelf && !readOnly && caller !== null;

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = label.trim();
    if (trimmed.length === 0) {
      setError("Add a short label for this skill or interest.");
      return;
    }
    if (
      provenance === ExpertiseProvenance.verified &&
      credential.trim() === ""
    ) {
      setError("A verified entry needs a credential reference.");
      return;
    }
    setError(null);
    const captured = trimmed;
    const capturedCredential = credential.trim();
    setLabel("");
    setCredential("");
    saveExpertise.mutate(
      {
        nation: nationId,
        labelText: captured,
        provenance,
        credentialReference:
          provenance === ExpertiseProvenance.verified
            ? capturedCredential
            : null,
      },
      {
        onError: () => {
          setError("That entry could not be saved. Please try again.");
          setLabel((current) => (current === "" ? captured : current));
        },
      },
    );
  };

  const handleCorrect = (entry: ExpertiseEntry) => {
    setError(null);
    correctSuggestion.mutate(
      {
        entryId: entry.id,
        kind: ExpertiseCorrectionKind.corrected,
        note: correctionNote.trim() === "" ? null : correctionNote.trim(),
      },
      {
        onSuccess: () => {
          setCorrectingId(null);
          setCorrectionNote("");
        },
        onError: () => setError("That correction could not be saved."),
      },
    );
  };

  return (
    <div className="space-y-5">
      <section className="space-y-3" aria-label="Expertise">
        <div className="flex items-center justify-between gap-2">
          <p className="text-stamp text-accent">Expertise</p>
          <span className="text-xs text-muted-foreground">
            {entries.length} {entries.length === 1 ? "entry" : "entries"}
          </span>
        </div>

        {expertiseQuery.isLoading ? (
          <p
            data-ocid="os.members.expertise.loading_state"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading expertise…
          </p>
        ) : entries.length === 0 ? (
          <p
            data-ocid="os.members.expertise.empty_state"
            className="rounded-md border border-dashed border-border bg-muted/30 p-3 text-sm text-muted-foreground"
          >
            {isSelf
              ? "No skills or interests listed yet. Add your first one below."
              : "This member has not listed any skills or interests yet."}
          </p>
        ) : (
          <ul data-ocid="os.members.expertise.list" className="space-y-2">
            {entries.map((entry, index) => {
              const isAi = entry.provenance === ExpertiseProvenance.aiSuggested;
              const isCorrecting = correctingId === entry.id.toString();
              return (
                <li
                  key={entry.id.toString()}
                  data-ocid={`os.members.expertise.item.${index + 1}`}
                  className="rounded-md border border-border bg-muted/30 p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1 break-words text-sm font-medium text-foreground">
                      {entry.labelText}
                    </span>
                    <ExpertiseProvenanceLabel provenance={entry.provenance} />
                  </div>
                  {entry.credentialReference ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Credential: {entry.credentialReference}
                    </p>
                  ) : null}

                  {canEdit && isAi ? (
                    <div className="mt-3 space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          data-ocid={`os.members.expertise.confirm_button.${index + 1}`}
                          disabled={confirmSuggestion.isPending}
                          onClick={() =>
                            confirmSuggestion.mutate(entry.id, {
                              onError: () =>
                                setError(
                                  "That suggestion could not be confirmed.",
                                ),
                            })
                          }
                          className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[oklch(var(--os2-live)/0.4)] bg-[oklch(var(--os2-live)/0.12)] px-3 text-sm font-medium text-[oklch(var(--os2-live))] transition-smooth hover:bg-[oklch(var(--os2-live)/0.2)] disabled:opacity-50"
                        >
                          <Check className="size-4" aria-hidden="true" />
                          Confirm
                        </button>
                        <button
                          type="button"
                          data-ocid={`os.members.expertise.correct_button.${index + 1}`}
                          onClick={() => {
                            setCorrectingId(
                              isCorrecting ? null : entry.id.toString(),
                            );
                            setCorrectionNote("");
                          }}
                          className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-foreground transition-smooth hover:bg-muted"
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                          Correct
                        </button>
                        <button
                          type="button"
                          data-ocid={`os.members.expertise.remove_button.${index + 1}`}
                          disabled={correctSuggestion.isPending}
                          onClick={() =>
                            correctSuggestion.mutate(
                              {
                                entryId: entry.id,
                                kind: ExpertiseCorrectionKind.removed,
                                note: null,
                              },
                              {
                                onError: () =>
                                  setError(
                                    "That suggestion could not be removed.",
                                  ),
                              },
                            )
                          }
                          className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition-smooth hover:bg-muted hover:text-foreground disabled:opacity-50"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                      {isCorrecting ? (
                        <div className="space-y-2 rounded-md border border-border bg-background p-2">
                          <label
                            htmlFor={`correction-${entry.id.toString()}`}
                            className="block text-xs font-medium text-muted-foreground"
                          >
                            What should it say instead? (optional)
                          </label>
                          <input
                            id={`correction-${entry.id.toString()}`}
                            data-ocid={`os.members.expertise.correction_input.${index + 1}`}
                            value={correctionNote}
                            onChange={(event) =>
                              setCorrectionNote(event.target.value)
                            }
                            placeholder="e.g. Water policy, not water rights"
                            className="os-focus-ring min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              data-ocid={`os.members.expertise.correction_save_button.${index + 1}`}
                              disabled={correctSuggestion.isPending}
                              onClick={() => handleCorrect(entry)}
                              className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-smooth hover:bg-primary/90 disabled:opacity-50"
                            >
                              Save correction
                            </button>
                            <button
                              type="button"
                              data-ocid={`os.members.expertise.correction_cancel_button.${index + 1}`}
                              onClick={() => {
                                setCorrectingId(null);
                                setCorrectionNote("");
                              }}
                              className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-foreground transition-smooth hover:bg-muted"
                            >
                              <X className="size-4" aria-hidden="true" />
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {canEdit && !isAi ? (
                    <div className="mt-2">
                      <button
                        type="button"
                        data-ocid={`os.members.expertise.delete_button.${index + 1}`}
                        disabled={removeExpertise.isPending}
                        onClick={() =>
                          removeExpertise.mutate(entry.id, {
                            onError: () =>
                              setError("That entry could not be removed."),
                          })
                        }
                        className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-smooth hover:bg-muted hover:text-foreground disabled:opacity-50"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        {canEdit ? (
          <form
            data-ocid="os.members.expertise.form"
            onSubmit={handleAdd}
            className="space-y-3 rounded-md border border-border bg-background p-3"
          >
            <div className="space-y-1">
              <label
                htmlFor="expertise-label"
                className="block text-xs font-medium text-muted-foreground"
              >
                Add a skill or interest
              </label>
              <input
                id="expertise-label"
                data-ocid="os.members.expertise.input"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="e.g. Water-rights research"
                className="os-focus-ring min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="expertise-provenance"
                className="block text-xs font-medium text-muted-foreground"
              >
                How is this known?
              </label>
              <select
                id="expertise-provenance"
                data-ocid="os.members.expertise.select"
                value={provenance}
                onChange={(event) =>
                  setProvenance(event.target.value as ExpertiseProvenance)
                }
                className="os-focus-ring min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
              >
                {provenanceOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            {provenance === ExpertiseProvenance.verified ? (
              <div className="space-y-1">
                <label
                  htmlFor="expertise-credential"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Credential reference
                </label>
                <input
                  id="expertise-credential"
                  data-ocid="os.members.expertise.credential_input"
                  value={credential}
                  onChange={(event) => setCredential(event.target.value)}
                  placeholder="e.g. Partner institution reference"
                  className="os-focus-ring min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                />
              </div>
            ) : null}
            <button
              type="submit"
              data-ocid="os.members.expertise.add_button"
              disabled={saveExpertise.isPending}
              className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-smooth hover:bg-primary/90 disabled:opacity-50"
            >
              {saveExpertise.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="size-4" aria-hidden="true" />
              )}
              Add entry
            </button>
          </form>
        ) : null}

        {error ? (
          <p
            data-ocid="os.members.expertise.error_state"
            aria-live="polite"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}

        {canEdit && corrections.length > 0 ? (
          <div className="space-y-1 rounded-md border border-border bg-muted/30 p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Remembered corrections
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              These suggestions will not be offered again.
            </p>
            <ul className="flex flex-wrap gap-1.5 pt-1">
              {corrections.map((correction) => (
                <li
                  key={correction.id.toString()}
                  className="network-chip"
                  data-ocid={`os.members.expertise.correction.${labelSlug(correction.labelText)}`}
                >
                  {correction.labelText}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="space-y-2" aria-label="Availability">
        <p className="text-stamp text-accent">Availability</p>
        {availability.length === 0 ? (
          <p
            data-ocid="os.members.availability.empty_state"
            className="text-sm text-muted-foreground"
          >
            No availability listed.
          </p>
        ) : (
          <ul
            data-ocid="os.members.availability.list"
            className="flex flex-wrap gap-1.5"
          >
            {availability.map((record) => (
              <li
                key={record.id.toString()}
                data-ocid={`os.members.availability.item.${record.id.toString()}`}
                className="network-chip"
              >
                {record.availabilityLabel}
                {record.hoursPerWeek !== undefined
                  ? ` · ${record.hoursPerWeek.toString()}h/wk`
                  : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2" aria-label="Affiliations">
        <p className="text-stamp text-accent">Affiliations</p>
        {affiliations.length === 0 ? (
          <p
            data-ocid="os.members.affiliations.empty_state"
            className="text-sm text-muted-foreground"
          >
            No affiliations listed.
          </p>
        ) : (
          <ul data-ocid="os.members.affiliations.list" className="space-y-1.5">
            {affiliations.map((record) => (
              <li
                key={record.id.toString()}
                data-ocid={`os.members.affiliations.item.${record.id.toString()}`}
                className="flex items-start gap-2 text-sm text-foreground"
              >
                <BadgeCheck
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="font-medium">{record.organizationName}</span>
                  {record.roleLabel ? (
                    <span className="text-muted-foreground">
                      {" "}
                      · {record.roleLabel}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isSelf && readOnly ? (
        <p className="flex items-start gap-2 rounded-md border border-dashed border-[oklch(var(--os2-preview))] bg-[oklch(var(--os2-preview)/0.1)] p-3 text-xs leading-relaxed text-[oklch(var(--os2-preview))]">
          <Bot className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          This is the read-only sample Nation. Launch your own Nation to edit
          your expertise.
        </p>
      ) : null}
    </div>
  );
}
