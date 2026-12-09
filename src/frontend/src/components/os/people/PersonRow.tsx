import {
  type PersonInput,
  type PersonRecord,
  peopleResultMessage,
  type useDeleteMyPerson,
  type useLinkInvitationToPerson,
  type useUpdateMyPerson,
} from "@/hooks/usePeople";
import { Link2, PencilLine, Target, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import LinkInvitation, { INVITATION_KIND_LABELS } from "./LinkInvitation";
import PersonEditor from "./PersonEditor";
import {
  PersonStatusChip,
  actionMessage,
  dangerButtonClass,
  noticeClass,
  quietButtonClass,
  recordToInput,
} from "./peopleUi";

type Mode = "view" | "edit" | "link" | "confirmDelete";

/**
 * One People record with edit, invitation linking and confirmed delete. The
 * mutations come from the list so a row never creates its own hooks.
 */
export default function PersonRow({
  person,
  position,
  update,
  remove,
  link,
}: {
  person: PersonRecord;
  position: number;
  update: ReturnType<typeof useUpdateMyPerson>;
  remove: ReturnType<typeof useDeleteMyPerson>;
  link: ReturnType<typeof useLinkInvitationToPerson>;
}) {
  const [mode, setMode] = useState<Mode>("view");
  const [retryInput, setRetryInput] = useState<PersonInput | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const objectives = useMemo(
    () => Array.from(new Set(person.linkedObjectives)),
    [person.linkedObjectives],
  );

  const handleSave = (input: PersonInput) => {
    setMode("view");
    setNotice(null);
    const reopen = (message: string) => {
      setRetryInput(input);
      setMode("edit");
      setNotice(message);
    };
    update.mutate(
      { personId: person.id, input },
      {
        onSuccess: (result) => {
          const message = peopleResultMessage(result);
          if (message) reopen(message);
          else {
            setRetryInput(null);
            setNotice("Saved.");
          }
        },
        onError: () => reopen("Those changes could not be saved. Try again."),
      },
    );
  };

  const handleDelete = () => {
    remove.mutate(person.id, {
      onSuccess: (result) => {
        if (result.__kind__ !== "success") setNotice(actionMessage(result));
        setMode("view");
      },
      onError: () => {
        setNotice("This person could not be deleted. Try again.");
        setMode("view");
      },
    });
  };

  const ocid = (token: string) => `people.${token}.${position}`;

  return (
    <li data-ocid={ocid("item")} className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 break-words font-display text-[0.95rem] font-medium text-[oklch(var(--living-foreground))]">
          {person.name}
        </p>
        <PersonStatusChip status={person.status} />
      </div>
      {person.context ? (
        <p className="mt-0.5 break-words text-sm text-[oklch(var(--living-muted))]">
          {person.context}
        </p>
      ) : null}
      {objectives.length > 0 ? (
        <ul
          className="mt-1.5 flex flex-wrap gap-1.5"
          aria-label="Linked objectives"
        >
          {objectives.map((objective) => (
            <li
              key={objective}
              className="inline-flex max-w-full items-center gap-1 rounded-lg bg-[oklch(var(--living-cyan-soft))] px-2 py-0.5 text-xs text-[oklch(var(--living-foreground))]"
            >
              <Target
                className="size-3 shrink-0 text-[oklch(var(--living-cyan))]"
                aria-hidden="true"
              />
              <span className="min-w-0 truncate">{objective}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {person.linkedInvitation ? (
        <p className="mt-1.5 font-mono text-[0.65rem] uppercase tracking-[0.08em] text-[oklch(var(--living-faint))]">
          {INVITATION_KIND_LABELS[person.linkedInvitation.kind]} invitation #
          {person.linkedInvitation.id.toString()}
          {person.linkedPrincipal
            ? " · account confirmed"
            : " · awaiting acceptance"}
        </p>
      ) : null}

      {mode === "edit" ? (
        <div className="mt-3">
          <PersonEditor
            initial={retryInput ?? recordToInput(person)}
            idPrefix={`person-${person.id.toString()}`}
            ocidPrefix={`people.editor.${position}`}
            submitLabel="Save changes"
            pending={update.isPending}
            onSubmit={handleSave}
            onCancel={() => {
              setRetryInput(null);
              setMode("view");
            }}
          />
        </div>
      ) : null}

      {mode === "link" ? (
        <LinkInvitation
          person={person}
          position={position}
          link={link}
          onDone={() => setMode("view")}
        />
      ) : null}

      {mode === "confirmDelete" ? (
        <div
          data-ocid={ocid("delete_confirm")}
          className="mt-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3"
        >
          <p className="text-sm text-[oklch(var(--living-foreground))]">
            Delete {person.name} from your People? Kin will forget this record.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              data-ocid={ocid("confirm_button")}
              onClick={handleDelete}
              disabled={remove.isPending}
              className={dangerButtonClass}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {remove.isPending ? "Deleting…" : "Delete"}
            </button>
            <button
              type="button"
              data-ocid={ocid("cancel_button")}
              onClick={() => setMode("view")}
              className={quietButtonClass}
            >
              Keep
            </button>
          </div>
        </div>
      ) : null}

      {mode === "view" ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            data-ocid={ocid("edit_button")}
            onClick={() => setMode("edit")}
            className={quietButtonClass}
          >
            <PencilLine className="size-4" aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            data-ocid={ocid("link_button")}
            onClick={() => setMode("link")}
            className={quietButtonClass}
          >
            <Link2 className="size-4" aria-hidden="true" />
            Link invitation
          </button>
          <button
            type="button"
            data-ocid={ocid("delete_button")}
            onClick={() => setMode("confirmDelete")}
            aria-label={`Delete ${person.name}`}
            className={quietButtonClass}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete
          </button>
        </div>
      ) : null}

      {notice ? (
        <p
          data-ocid={ocid("notice")}
          aria-live="polite"
          className={noticeClass}
        >
          {notice}
        </p>
      ) : null}
    </li>
  );
}
