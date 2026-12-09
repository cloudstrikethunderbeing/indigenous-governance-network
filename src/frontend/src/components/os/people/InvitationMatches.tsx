import {
  INVITATION_MATCH_KIND_LABELS,
  type InvitationMatch,
  InvitationMatchKind,
  PERSON_STATUS_LABELS,
  peopleResultMessage,
  useConfirmInvitationPrincipalLink,
  useRejectInvitationMatch,
} from "@/hooks/usePeople";
import { Check, ShieldCheck, UserX } from "lucide-react";
import { useState } from "react";

import { INVITATION_KIND_LABELS } from "./LinkInvitation";
import {
  LINK_SHARES_NOTHING,
  actionMessage,
  eyebrowClass,
  noticeClass,
  primaryButtonClass,
  quietButtonClass,
} from "./peopleUi";

function matchKey(match: InvitationMatch): string {
  return `${match.personId.toString()}-${match.invitation.kind}-${match.invitation.id.toString()}`;
}

function shortPrincipal(text: string): string {
  return text.length > 17 ? `${text.slice(0, 8)}…${text.slice(-5)}` : text;
}

/**
 * Accepted invitations awaiting the person's confirmation. Each appears once:
 * Confirm links the accepting account to the record, Not this person rejects
 * the match so it is not offered again. Possible name matches need the same
 * explicit confirmation. Nothing is linked automatically.
 */
export default function InvitationMatches({
  matches,
}: {
  matches: InvitationMatch[];
}) {
  const confirm = useConfirmInvitationPrincipalLink();
  const reject = useRejectInvitationMatch();
  const [notice, setNotice] = useState<string | null>(null);
  const busy = confirm.isPending || reject.isPending;

  const noticeLine = notice ? (
    <p
      data-ocid="people.matches.notice"
      aria-live="polite"
      className={`${noticeClass} mb-3`}
    >
      {notice}
    </p>
  ) : null;

  if (matches.length === 0) return noticeLine;

  const handleConfirm = (match: InvitationMatch) => {
    confirm.mutate(
      { personId: match.personId, invitation: match.invitation },
      {
        onSuccess: (result) => {
          const message = peopleResultMessage(result);
          if (message) setNotice(message);
          else if (result.__kind__ === "success")
            setNotice(
              `Confirmed. ${result.success.name} is now ${PERSON_STATUS_LABELS[result.success.status]}.`,
            );
        },
        onError: () =>
          setNotice("That match could not be confirmed. Try again."),
      },
    );
  };

  const handleReject = (match: InvitationMatch) => {
    reject.mutate(
      { personId: match.personId, invitation: match.invitation },
      {
        onSuccess: (result) => setNotice(actionMessage(result)),
        onError: () => setNotice("That match could not be updated. Try again."),
      },
    );
  };

  return (
    <div data-ocid="people.matches.section" className="mb-4">
      <p className={`${eyebrowClass} flex items-center gap-1.5`}>
        <ShieldCheck
          className="size-3 text-[oklch(var(--sov-prov-draft))]"
          aria-hidden="true"
        />
        Invitation matches
      </p>
      <ul className="mt-2 divide-y divide-[oklch(var(--living-border))] overflow-hidden rounded-xl border border-[oklch(var(--sov-prov-draft)/0.5)]">
        {matches.map((match, index) => {
          const position = index + 1;
          const accepted =
            match.matchKind === InvitationMatchKind.acceptedInvitation;
          const account = match.acceptedBy
            ? shortPrincipal(match.acceptedBy.toText())
            : null;
          return (
            <li
              key={matchKey(match)}
              data-ocid={`people.matches.item.${position}`}
              className="p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-0 flex-1 break-words font-display text-sm font-medium text-[oklch(var(--living-foreground))]">
                  {match.personName}
                </p>
                <span
                  className="sov-provenance"
                  data-kind={accepted ? "draft" : "illustration"}
                >
                  {INVITATION_MATCH_KIND_LABELS[match.matchKind]}
                </span>
              </div>
              <p className="mt-1 break-words text-sm leading-relaxed text-[oklch(var(--living-muted))]">
                {accepted
                  ? `This account accepted your ${INVITATION_KIND_LABELS[match.invitation.kind].toLowerCase()} invitation #${match.invitation.id.toString()}. Is it the right person?`
                  : `Someone with the same name accepted your ${INVITATION_KIND_LABELS[match.invitation.kind].toLowerCase()} invitation #${match.invitation.id.toString()}. Is it ${match.personName}?`}
              </p>
              {account ? (
                <p className="mt-1 font-mono text-[0.65rem] text-[oklch(var(--living-faint))]">
                  Account {account}
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  data-ocid={`people.matches.confirm_button.${position}`}
                  onClick={() => handleConfirm(match)}
                  disabled={busy}
                  className={primaryButtonClass}
                >
                  <Check className="size-4" aria-hidden="true" />
                  Confirm
                </button>
                <button
                  type="button"
                  data-ocid={`people.matches.reject_button.${position}`}
                  onClick={() => handleReject(match)}
                  disabled={busy}
                  className={quietButtonClass}
                >
                  <UserX className="size-4" aria-hidden="true" />
                  Not this person
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
        {LINK_SHARES_NOTHING}
      </p>
      {noticeLine}
    </div>
  );
}
