import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Check, Loader2, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";

import type { Principal } from "@icp-sdk/core/principal";

import {
  type NationId,
  type NationMember,
  type Relationship,
  RelationshipKind,
} from "@/backend";
import { memberInitials } from "@/components/os/governance/members/membersCopy";
import {
  useConfirmRelationship,
  useEditRelationship,
  useMemberRelationships,
  useProposeRelationship,
  useRemoveRelationship,
} from "@/hooks/useCollective";

/** Plain-language names for the three relationship kinds. */
const kindLabels: Record<RelationshipKind, string> = {
  [RelationshipKind.colleague]: "Colleague",
  [RelationshipKind.mentor]: "Mentor",
  [RelationshipKind.collaborator]: "Collaborator",
};

const kindOptions: RelationshipKind[] = [
  RelationshipKind.colleague,
  RelationshipKind.mentor,
  RelationshipKind.collaborator,
];

/**
 * The relationships of one member: colleagues, mentors and collaborators.
 *
 * A relationship is shown as a relationship only once both sides confirm it.
 * Until then it is clearly marked as waiting for the other person. A member can
 * propose a new relationship, confirm one they are part of, edit its kind and
 * note, or remove it.
 */
export default function RelationshipPanel({
  nationId,
  member,
  isSelf,
  readOnly,
  members,
}: {
  nationId: NationId;
  member: Principal;
  isSelf: boolean;
  readOnly: boolean;
  members: NationMember[];
}) {
  const { identity } = useInternetIdentity();
  const relationshipsQuery = useMemberRelationships(nationId, member);

  const proposeRelationship = useProposeRelationship();
  const confirmRelationship = useConfirmRelationship();
  const editRelationship = useEditRelationship();
  const removeRelationship = useRemoveRelationship();

  const [otherText, setOtherText] = useState("");
  const [kind, setKind] = useState<RelationshipKind>(
    RelationshipKind.colleague,
  );
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editKind, setEditKind] = useState<RelationshipKind>(
    RelationshipKind.colleague,
  );
  const [editNote, setEditNote] = useState("");

  const relationships = useMemo(
    () => relationshipsQuery.data ?? [],
    [relationshipsQuery.data],
  );

  const caller = useMemo<Principal | null>(() => {
    if (!identity) return null;
    const principal = identity.getPrincipal();
    return principal.isAnonymous() ? null : principal;
  }, [identity]);

  const memberText = member.toText();
  const callerText = caller?.toText() ?? null;
  const canEdit = isSelf && !readOnly && caller !== null;

  const nameByPrincipal = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of members) {
      map.set(entry.member.toText(), entry.displayName);
    }
    return map;
  }, [members]);

  const nameFor = (principal: Principal): string =>
    nameByPrincipal.get(principal.toText()) ?? "A member";

  const otherParty = (relationship: Relationship): Principal =>
    relationship.memberA.toText() === memberText
      ? relationship.memberB
      : relationship.memberA;

  const isConfirmed = (relationship: Relationship): boolean =>
    relationship.confirmedByA && relationship.confirmedByB;

  const callerConfirmed = (relationship: Relationship): boolean => {
    if (callerText === null) return false;
    if (relationship.memberA.toText() === callerText) {
      return relationship.confirmedByA;
    }
    if (relationship.memberB.toText() === callerText) {
      return relationship.confirmedByB;
    }
    return false;
  };

  const isParty = (relationship: Relationship): boolean =>
    callerText !== null &&
    (relationship.memberA.toText() === callerText ||
      relationship.memberB.toText() === callerText);

  const candidates = useMemo(
    () =>
      members.filter(
        (entry) =>
          entry.member.toText() !== memberText &&
          entry.member.toText() !== callerText,
      ),
    [members, memberText, callerText],
  );

  const handlePropose = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = candidates.find(
      (entry) => entry.member.toText() === otherText,
    );
    if (!target) {
      setError("Choose a member to connect with.");
      return;
    }
    setError(null);
    proposeRelationship.mutate(
      {
        nation: nationId,
        otherMember: target.member,
        kind,
        contextNote: note.trim(),
      },
      {
        onSuccess: () => {
          setOtherText("");
          setNote("");
        },
        onError: () =>
          setError(
            "That relationship could not be proposed. It may already exist.",
          ),
      },
    );
  };

  const startEdit = (relationship: Relationship) => {
    setEditingId(relationship.id.toString());
    setEditKind(relationship.kind);
    setEditNote(relationship.contextNote);
  };

  const handleEdit = (relationship: Relationship) => {
    setError(null);
    editRelationship.mutate(
      {
        relationshipId: relationship.id,
        kind: editKind,
        contextNote: editNote.trim(),
      },
      {
        onSuccess: () => setEditingId(null),
        onError: () => setError("That relationship could not be updated."),
      },
    );
  };

  return (
    <section className="space-y-3" aria-label="Relationships">
      <div className="flex items-center justify-between gap-2">
        <p className="text-stamp text-accent">Relationships</p>
        <span className="text-xs text-muted-foreground">
          {relationships.length}{" "}
          {relationships.length === 1 ? "connection" : "connections"}
        </span>
      </div>

      {relationshipsQuery.isLoading ? (
        <p
          data-ocid="os.members.relationships.loading_state"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Loading relationships…
        </p>
      ) : relationships.length === 0 ? (
        <p
          data-ocid="os.members.relationships.empty_state"
          className="rounded-md border border-dashed border-border bg-muted/30 p-3 text-sm text-muted-foreground"
        >
          {isSelf
            ? "No colleagues, mentors or collaborators yet. Propose one below."
            : "This member has no confirmed relationships yet."}
        </p>
      ) : (
        <ul data-ocid="os.members.relationships.list" className="space-y-2">
          {relationships.map((relationship, index) => {
            const confirmed = isConfirmed(relationship);
            const other = otherParty(relationship);
            const isEditing = editingId === relationship.id.toString();
            const canConfirm =
              canEdit &&
              isParty(relationship) &&
              !callerConfirmed(relationship);
            return (
              <li
                key={relationship.id.toString()}
                data-ocid={`os.members.relationships.item.${index + 1}`}
                className="rounded-md border border-border bg-muted/30 p-3"
              >
                <div className="flex items-center gap-3">
                  <span className="avatar-chip shrink-0" aria-hidden="true">
                    {memberInitials(nameFor(other))}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {nameFor(other)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {kindLabels[relationship.kind]}
                    </p>
                  </div>
                  <span
                    data-ocid={`os.members.relationships.status.${index + 1}`}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[0.7rem] font-medium ${
                      confirmed
                        ? "border-[oklch(var(--os2-live)/0.4)] bg-[oklch(var(--os2-live)/0.12)] text-[oklch(var(--os2-live))]"
                        : "border-[oklch(var(--os2-preview)/0.4)] bg-[oklch(var(--os2-preview)/0.12)] text-[oklch(var(--os2-preview))]"
                    }`}
                  >
                    {confirmed ? (
                      <Check className="size-3.5" aria-hidden="true" />
                    ) : (
                      <Users className="size-3.5" aria-hidden="true" />
                    )}
                    {confirmed ? "Confirmed" : "Waiting for both sides"}
                  </span>
                </div>

                {relationship.contextNote ? (
                  <p className="mt-2 break-words text-xs leading-relaxed text-muted-foreground">
                    {relationship.contextNote}
                  </p>
                ) : null}

                {isEditing ? (
                  <div className="mt-3 space-y-2 rounded-md border border-border bg-background p-2">
                    <label
                      htmlFor={`rel-kind-${relationship.id.toString()}`}
                      className="block text-xs font-medium text-muted-foreground"
                    >
                      Relationship type
                    </label>
                    <select
                      id={`rel-kind-${relationship.id.toString()}`}
                      data-ocid={`os.members.relationships.edit_select.${index + 1}`}
                      value={editKind}
                      onChange={(event) =>
                        setEditKind(event.target.value as RelationshipKind)
                      }
                      className="os-focus-ring min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                    >
                      {kindOptions.map((option) => (
                        <option key={option} value={option}>
                          {kindLabels[option]}
                        </option>
                      ))}
                    </select>
                    <label
                      htmlFor={`rel-note-${relationship.id.toString()}`}
                      className="block text-xs font-medium text-muted-foreground"
                    >
                      Context note
                    </label>
                    <input
                      id={`rel-note-${relationship.id.toString()}`}
                      data-ocid={`os.members.relationships.edit_input.${index + 1}`}
                      value={editNote}
                      onChange={(event) => setEditNote(event.target.value)}
                      placeholder="How you work together"
                      className="os-focus-ring min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        data-ocid={`os.members.relationships.edit_save_button.${index + 1}`}
                        disabled={editRelationship.isPending}
                        onClick={() => handleEdit(relationship)}
                        className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-smooth hover:bg-primary/90 disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        data-ocid={`os.members.relationships.edit_cancel_button.${index + 1}`}
                        onClick={() => setEditingId(null)}
                        className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-foreground transition-smooth hover:bg-muted"
                      >
                        <X className="size-4" aria-hidden="true" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : canEdit && isParty(relationship) ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {canConfirm ? (
                      <button
                        type="button"
                        data-ocid={`os.members.relationships.confirm_button.${index + 1}`}
                        disabled={confirmRelationship.isPending}
                        onClick={() =>
                          confirmRelationship.mutate(relationship.id, {
                            onError: () =>
                              setError(
                                "That relationship could not be confirmed.",
                              ),
                          })
                        }
                        className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[oklch(var(--os2-live)/0.4)] bg-[oklch(var(--os2-live)/0.12)] px-3 text-sm font-medium text-[oklch(var(--os2-live))] transition-smooth hover:bg-[oklch(var(--os2-live)/0.2)] disabled:opacity-50"
                      >
                        <Check className="size-4" aria-hidden="true" />
                        Confirm
                      </button>
                    ) : null}
                    <button
                      type="button"
                      data-ocid={`os.members.relationships.edit_button.${index + 1}`}
                      onClick={() => startEdit(relationship)}
                      className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-foreground transition-smooth hover:bg-muted"
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      data-ocid={`os.members.relationships.remove_button.${index + 1}`}
                      disabled={removeRelationship.isPending}
                      onClick={() =>
                        removeRelationship.mutate(relationship.id, {
                          onError: () =>
                            setError("That relationship could not be removed."),
                        })
                      }
                      className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground transition-smooth hover:bg-muted hover:text-foreground disabled:opacity-50"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && candidates.length > 0 ? (
        <form
          data-ocid="os.members.relationships.form"
          onSubmit={handlePropose}
          className="space-y-3 rounded-md border border-border bg-background p-3"
        >
          <p className="text-xs font-medium text-muted-foreground">
            Propose a relationship
          </p>
          <div className="space-y-1">
            <label
              htmlFor="relationship-member"
              className="block text-xs font-medium text-muted-foreground"
            >
              Member
            </label>
            <select
              id="relationship-member"
              data-ocid="os.members.relationships.member_select"
              value={otherText}
              onChange={(event) => setOtherText(event.target.value)}
              className="os-focus-ring min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
            >
              <option value="">Choose a member</option>
              {candidates.map((entry) => (
                <option key={entry.id.toString()} value={entry.member.toText()}>
                  {entry.displayName}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label
              htmlFor="relationship-kind"
              className="block text-xs font-medium text-muted-foreground"
            >
              Relationship type
            </label>
            <select
              id="relationship-kind"
              data-ocid="os.members.relationships.kind_select"
              value={kind}
              onChange={(event) =>
                setKind(event.target.value as RelationshipKind)
              }
              className="os-focus-ring min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
            >
              {kindOptions.map((option) => (
                <option key={option} value={option}>
                  {kindLabels[option]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label
              htmlFor="relationship-note"
              className="block text-xs font-medium text-muted-foreground"
            >
              Context note (optional)
            </label>
            <input
              id="relationship-note"
              data-ocid="os.members.relationships.note_input"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="How you work together"
              className="os-focus-ring min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
            />
          </div>
          <button
            type="submit"
            data-ocid="os.members.relationships.propose_button"
            disabled={proposeRelationship.isPending}
            className="os-focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-smooth hover:bg-primary/90 disabled:opacity-50"
          >
            {proposeRelationship.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="size-4" aria-hidden="true" />
            )}
            Propose
          </button>
        </form>
      ) : null}

      {error ? (
        <p
          data-ocid="os.members.relationships.error_state"
          aria-live="polite"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      <p className="text-xs leading-relaxed text-muted-foreground">
        A relationship appears here only once both people confirm it. A
        relationship never grants permissions — those come from the Nation's own
        governance roles.
      </p>
    </section>
  );
}
