import {
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { useState } from "react";

import { type Invitation, InvitationStatus, type Nation } from "@/backend";
import {
  formatAuthor,
  formatDate,
} from "@/components/os/discussions/discussionFormat";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  buildInvitationLink,
  invitationErrorMessage,
  useMyInvitations,
  useMyWorkspaceCollaborators,
  useResendInvitation,
  useRevokeInvitation,
} from "@/hooks/useInvitations";

import {
  CopyLinkField,
  InvitationStatusChip,
  PURPOSE_LABEL,
  describePermissions,
  inviteDangerButtonClass,
  inviteQuietButtonClass,
} from "./inviteUi";

function exhibitionStatus(status: InvitationStatus): string {
  if (status === InvitationStatus.accepted) return "Exhibition access active";
  if (status === InvitationStatus.revoked) return "Exhibition access revoked";
  return "Exhibition access included";
}

/** My sent invitations with Resend and confirmed Revoke, then collaborators. */
export default function MyInvitationsList({ nations }: { nations: Nation[] }) {
  const invitations = useMyInvitations();
  const collaborators = useMyWorkspaceCollaborators();
  const resend = useResendInvitation();
  const revoke = useRevokeInvitation();
  const [confirming, setConfirming] = useState<Invitation | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const nameOf = (id: bigint | undefined) =>
    id === undefined
      ? null
      : (nations.find((n) => n.id === id)?.name ?? "A workspace");

  function doResend(invitation: Invitation) {
    setNotice(null);
    resend.mutate(invitation.id, {
      onSuccess: ({ delivery }) =>
        setNotice(
          delivery.emailSent
            ? `Sent again to ${invitation.recipientEmail ?? invitation.recipientLabel}.`
            : delivery.emailError
              ? `The email couldn't be sent (${delivery.emailError}). Share the link instead.`
              : `Ready to share again with ${invitation.recipientLabel} — copy the link.`,
        ),
      onError: (failure) => setNotice(invitationErrorMessage(failure)),
    });
  }

  function doRevoke(invitation: Invitation) {
    setConfirming(null);
    setNotice(null);
    revoke.mutate(invitation.id, {
      onSuccess: () =>
        setNotice(`Invitation for ${invitation.recipientLabel} withdrawn.`),
      onError: (failure) => setNotice(invitationErrorMessage(failure)),
    });
  }

  const list = [...(invitations.data ?? [])].sort((a, b) =>
    a.createdAt === b.createdAt ? 0 : a.createdAt > b.createdAt ? -1 : 1,
  );
  const collaboratorList = collaborators.data ?? [];

  return (
    <div className="space-y-6">
      <section aria-labelledby="invite-mine-heading" className="space-y-3">
        <h4
          id="invite-mine-heading"
          className="font-display text-lg text-foreground"
        >
          Invitations you've sent
        </h4>
        {invitations.isLoading ? (
          <p
            data-ocid="invite.mine.loading_state"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading invitations…
          </p>
        ) : list.length === 0 ? (
          <p
            data-ocid="invite.mine.empty_state"
            className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground"
          >
            <Send className="mx-auto mb-1 size-5" aria-hidden="true" />
            No invitations yet. Invite a collaborator above.
          </p>
        ) : (
          <ul data-ocid="invite.mine.list" className="space-y-2">
            {list.map((invitation, index) => {
              const pending = invitation.status === InvitationStatus.pending;
              const revocable =
                pending ||
                (invitation.exhibitionAccess &&
                  invitation.status === InvitationStatus.accepted);
              const workspace = nameOf(invitation.workspace);
              return (
                <li
                  key={invitation.id.toString()}
                  data-ocid={`invite.mine.item.${index + 1}`}
                  className="space-y-3 rounded-lg border border-border p-3"
                >
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {invitation.recipientLabel}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {PURPOSE_LABEL[invitation.purpose]}
                        {workspace ? ` · ${workspace}` : ""} ·{" "}
                        {describePermissions(invitation.requestedPermissions)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {invitation.status === InvitationStatus.accepted &&
                        invitation.acceptedAt !== undefined
                          ? `Accepted ${formatDate(invitation.acceptedAt)}`
                          : `Expires ${formatDate(invitation.expiresAt)}`}
                      </p>
                    </div>
                    <InvitationStatusChip status={invitation.status} />
                  </div>
                  {invitation.exhibitionAccess ? (
                    <p
                      data-ocid={`invite.mine.exhibition.${index + 1}`}
                      className="flex items-center gap-1.5 text-xs text-foreground"
                    >
                      <Sparkles
                        className="size-3.5 text-primary"
                        aria-hidden="true"
                      />
                      {exhibitionStatus(invitation.status)}
                    </p>
                  ) : null}
                  {pending ? (
                    <CopyLinkField
                      value={buildInvitationLink(invitation.token)}
                      label="Invitation link"
                      ocid={`invite.mine.link.${index + 1}`}
                    />
                  ) : null}
                  {revocable ? (
                    <>
                      <div className="flex flex-wrap gap-2">
                        {pending ? (
                          <button
                            type="button"
                            data-ocid={`invite.mine.resend_button.${index + 1}`}
                            disabled={resend.isPending}
                            onClick={() => doResend(invitation)}
                            className={inviteQuietButtonClass}
                          >
                            <RefreshCw className="size-4" aria-hidden="true" />
                            Resend
                          </button>
                        ) : null}
                        <button
                          type="button"
                          data-ocid={`invite.mine.delete_button.${index + 1}`}
                          disabled={revoke.isPending}
                          onClick={() => setConfirming(invitation)}
                          className={inviteDangerButtonClass}
                        >
                          <XCircle className="size-4" aria-hidden="true" />
                          Revoke
                        </button>
                      </div>
                    </>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {notice ? (
          <p
            data-ocid="invite.mine.notice"
            aria-live="polite"
            className="text-sm text-muted-foreground"
          >
            {notice}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="invite-collab-heading" className="space-y-3">
        <h4
          id="invite-collab-heading"
          className="font-display text-lg text-foreground"
        >
          Workspace collaborators
        </h4>
        {collaborators.isLoading ? (
          <p
            data-ocid="invite.collaborators.loading_state"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading collaborators…
          </p>
        ) : collaboratorList.length === 0 ? (
          <p
            data-ocid="invite.collaborators.empty_state"
            className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground"
          >
            <Users className="mx-auto mb-1 size-5" aria-hidden="true" />
            Nobody has accepted a collaborator invitation yet.
          </p>
        ) : (
          <ul data-ocid="invite.collaborators.list" className="space-y-2">
            {collaboratorList.map((entry, index) => (
              <li
                key={`${entry.invitationId.toString()}-${entry.collaborator.toText()}`}
                data-ocid={`invite.collaborators.item.${index + 1}`}
                className="flex min-h-[44px] items-center gap-3 rounded-lg border border-border p-3"
              >
                <span className="avatar-chip shrink-0" aria-hidden="true">
                  <Users className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-sm text-foreground">
                    {formatAuthor(entry.collaborator)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {nameOf(entry.workspace)} ·{" "}
                    {describePermissions(entry.grants)} · joined{" "}
                    {formatDate(entry.acceptedAt)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AlertDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null);
        }}
      >
        <AlertDialogContent data-ocid="invite.revoke.dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke this invitation?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirming?.status === InvitationStatus.accepted
                ? `${confirming.recipientLabel}'s Exhibition access ends straight away, including any open Exhibition session.`
                : `The link for ${confirming?.recipientLabel ?? "this person"} will stop working straight away. Nothing they haven't accepted is shared.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              data-ocid="invite.revoke.cancel_button"
              className="min-h-[44px]"
            >
              Keep it
            </AlertDialogCancel>
            <AlertDialogAction
              data-ocid="invite.revoke.confirm_button"
              className="min-h-[44px] bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (confirming) doRevoke(confirming);
              }}
            >
              Revoke invitation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
