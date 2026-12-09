import { InvitationKind } from "@/backend";
import {
  type PersonRecord,
  peopleResultMessage,
  type useLinkInvitationToPerson,
} from "@/hooks/usePeople";
import { Link2 } from "lucide-react";
import { type FormEvent, useState } from "react";

import {
  LINK_SHARES_NOTHING,
  fieldClass,
  labelClass,
  noticeClass,
  primaryButtonClass,
  quietButtonClass,
} from "./peopleUi";

/** Plain labels for the invitation kinds a person can issue. */
export const INVITATION_KIND_LABELS: Record<InvitationKind, string> = {
  [InvitationKind.membership]: "Membership",
  [InvitationKind.founding]: "Founding",
  [InvitationKind.general]: "General",
};

const KIND_OPTIONS = Object.values(InvitationKind);

/**
 * Link one People record to an invitation the person issued, by kind and ID.
 * The backend checks the invitation belongs to the caller; its result message
 * is shown as returned. Linking never grants authority or shares anything.
 */
export default function LinkInvitation({
  person,
  position,
  link,
  onDone,
}: {
  person: PersonRecord;
  position: number;
  link: ReturnType<typeof useLinkInvitationToPerson>;
  onDone: () => void;
}) {
  const [kind, setKind] = useState<InvitationKind>(
    person.linkedInvitation?.kind ?? InvitationKind.membership,
  );
  const [idText, setIdText] = useState(
    person.linkedInvitation?.id.toString() ?? "",
  );
  const [notice, setNotice] = useState<string | null>(null);

  const trimmed = idText.trim();
  const validId = /^\d+$/.test(trimmed);
  const idPrefix = `person-${person.id.toString()}-invite`;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validId) return;
    setNotice(null);
    link.mutate(
      { personId: person.id, invitation: { kind, id: BigInt(trimmed) } },
      {
        onSuccess: (result) => {
          const message = peopleResultMessage(result);
          setNotice(
            message ??
              `Linked to ${INVITATION_KIND_LABELS[kind].toLowerCase()} invitation #${trimmed}. When it is accepted, Kin will ask you to confirm the account.`,
          );
        },
        onError: () =>
          setNotice("That invitation could not be linked. Try again."),
      },
    );
  };

  return (
    <form
      data-ocid={`people.link.form.${position}`}
      onSubmit={handleSubmit}
      className="mt-3 space-y-2.5 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.5)] p-3"
    >
      <div className="grid gap-2.5 sm:grid-cols-[10rem_1fr]">
        <div className="min-w-0">
          <label htmlFor={`${idPrefix}-kind`} className={labelClass}>
            Invitation kind
          </label>
          <select
            id={`${idPrefix}-kind`}
            data-ocid={`people.link.kind_select.${position}`}
            value={kind}
            onChange={(event) => setKind(event.target.value as InvitationKind)}
            className={fieldClass}
          >
            {KIND_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {INVITATION_KIND_LABELS[option]}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor={`${idPrefix}-id`} className={labelClass}>
            Invitation ID
          </label>
          <input
            id={`${idPrefix}-id`}
            data-ocid={`people.link.id_input.${position}`}
            type="text"
            inputMode="numeric"
            value={idText}
            onChange={(event) => setIdText(event.target.value)}
            placeholder="e.g. 12"
            aria-invalid={trimmed.length > 0 && !validId}
            className={fieldClass}
          />
          {trimmed.length > 0 && !validId ? (
            <p
              data-ocid={`people.link.id_error.${position}`}
              className="mt-1 text-xs text-destructive"
            >
              Use the invitation's number, digits only.
            </p>
          ) : null}
        </div>
      </div>
      <p className="text-xs leading-relaxed text-[oklch(var(--living-muted))]">
        {LINK_SHARES_NOTHING}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          data-ocid={`people.link.submit_button.${position}`}
          disabled={link.isPending || !validId}
          className={primaryButtonClass}
        >
          <Link2 className="size-4" aria-hidden="true" />
          {link.isPending ? "Linking…" : "Link invitation"}
        </button>
        <button
          type="button"
          data-ocid={`people.link.close_button.${position}`}
          onClick={onDone}
          className={quietButtonClass}
        >
          Close
        </button>
      </div>
      {notice ? (
        <p
          data-ocid={`people.link.notice.${position}`}
          aria-live="polite"
          className={noticeClass}
        >
          {notice}
        </p>
      ) : null}
    </form>
  );
}
