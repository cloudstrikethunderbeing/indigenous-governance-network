import { Loader2, Mail, Send, ShieldOff, UserPlus } from "lucide-react";
import { type ReactNode, useState } from "react";

import {
  DeliveryChannel,
  type InvitationDraft,
  type InvitationPreview,
  InvitationPurpose,
  type Nation,
} from "@/backend";
import { formatDate } from "@/components/os/discussions/discussionFormat";
import {
  type SentInvitation,
  buildInvitationLink,
  invitationErrorMessage,
  usePreviewInvitation,
  useSendInvitation,
} from "@/hooks/useInvitations";

import CollaboratorInviteForm, {
  type CollaboratorFormState,
  EMPTY_COLLABORATOR_FORM,
} from "./CollaboratorInviteForm";
import {
  CopyLinkField,
  PURPOSE_LABEL,
  describePermissions,
  invitePrimaryButtonClass,
  inviteQuietButtonClass,
} from "./inviteUi";

type Stage =
  | { step: "edit" }
  | { step: "review"; draft: InvitationDraft; preview: InvitationPreview }
  | { step: "sent"; sent: SentInvitation };

function toDraft(form: CollaboratorFormState): InvitationDraft {
  const email = form.recipientEmail.trim();
  const message = form.message.trim();
  return {
    purpose: InvitationPurpose.workspaceCollaborator,
    recipientLabel: form.recipientLabel.trim(),
    recipientEmail: email || undefined,
    workspace: form.workspace ? BigInt(form.workspace) : undefined,
    permissions: form.resources.map((r) => r.permission),
    expiresInDays: BigInt(form.expiresInDays),
    message: message || undefined,
    deliverByEmail: email !== "" && form.deliverByEmail,
  };
}

export function ReviewRow({
  term,
  children,
}: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 border-b border-border py-2.5 last:border-b-0 sm:grid-cols-[10rem_1fr] sm:gap-3">
      <dt className="text-xs font-medium text-muted-foreground">{term}</dt>
      <dd className="min-w-0 break-words text-sm text-foreground">
        {children}
      </dd>
    </div>
  );
}

/** The sent outcome: the link to share and any email problem in plain words. */
export function SentOutcome({ sent }: { sent: SentInvitation }) {
  const { delivery, invitation } = sent;
  return (
    <div className="space-y-3" data-ocid="invite.collaborator.success_state">
      <p className="text-sm text-foreground">
        Invitation for <strong>{invitation.recipientLabel}</strong> is ready.
        Nothing is shared until they accept.
      </p>
      <CopyLinkField
        value={buildInvitationLink(delivery.shareToken)}
        label="Invitation link"
        ocid="invite.collaborator.sent_link"
      />
      <p className="text-xs text-muted-foreground">
        They can also enter this code under “Accept an invitation”:{" "}
        <span className="font-mono text-foreground">{delivery.shareToken}</span>
      </p>
      {delivery.emailSent ? (
        <p className="flex items-center gap-2 text-sm text-foreground">
          <Mail className="size-4 text-primary" aria-hidden="true" />
          Email sent to {invitation.recipientEmail ?? "them"}.
        </p>
      ) : delivery.emailError ? (
        <p
          role="alert"
          data-ocid="invite.collaborator.email_error"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground"
        >
          The email couldn't be sent ({delivery.emailError}). Copy the link
          above and share it yourself.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Workspace collaborator invitation: edit a draft, review exactly what the
 * server will send and grant, then send only after an explicit tap.
 */
export default function CollaboratorPathway({
  nations,
}: { nations: Nation[] }) {
  const [form, setForm] = useState<CollaboratorFormState>(
    EMPTY_COLLABORATOR_FORM,
  );
  const [stage, setStage] = useState<Stage>({ step: "edit" });
  const [error, setError] = useState<string | null>(null);
  const preview = usePreviewInvitation();
  const send = useSendInvitation();

  const missing = !form.recipientLabel.trim()
    ? "Add who this invitation is for."
    : !form.workspace
      ? "Choose a workspace."
      : null;

  function review() {
    setError(null);
    const draft = toDraft(form);
    preview.mutate(draft, {
      onSuccess: (result) =>
        setStage({ step: "review", draft, preview: result }),
      onError: (failure) => setError(invitationErrorMessage(failure)),
    });
  }

  function confirmSend(draft: InvitationDraft) {
    setError(null);
    send.mutate(draft, {
      onSuccess: (sent) => {
        setStage({ step: "sent", sent });
        setForm(EMPTY_COLLABORATOR_FORM);
      },
      onError: (failure) => setError(invitationErrorMessage(failure)),
    });
  }

  return (
    <div className="space-y-4" data-ocid="invite.collaborator.panel">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-primary"
        >
          <UserPlus className="size-5" />
        </span>
        <div className="min-w-0">
          <h4 className="font-display text-lg text-foreground">
            Invite a workspace collaborator
          </h4>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Bring someone into one workspace and, if you choose, specific items.
            You'll review everything before anything is sent.
          </p>
        </div>
      </div>

      {stage.step === "edit" ? (
        <>
          <CollaboratorInviteForm
            form={form}
            nations={nations}
            onChange={setForm}
          />
          {nations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              You don't have a workspace you can invite people into yet.
            </p>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              data-ocid="invite.collaborator.review_button"
              disabled={missing !== null || preview.isPending}
              onClick={review}
              className={invitePrimaryButtonClass}
            >
              {preview.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              {preview.isPending ? "Checking…" : "Review invitation"}
            </button>
            {missing ? (
              <p className="text-xs text-muted-foreground">{missing}</p>
            ) : null}
          </div>
        </>
      ) : stage.step === "review" ? (
        <section
          aria-label="Review invitation"
          data-ocid="invite.collaborator.review.panel"
          className="rounded-xl border border-border bg-card p-4"
        >
          <p className="text-stamp text-accent">Review before sending</p>
          <dl className="mt-2">
            <ReviewRow term="Recipient">
              {stage.preview.recipientLabel}
              {stage.preview.recipientEmail
                ? ` · ${stage.preview.recipientEmail}`
                : ""}
            </ReviewRow>
            <ReviewRow term="Purpose">
              {PURPOSE_LABEL[stage.preview.purpose]}
            </ReviewRow>
            <ReviewRow term="Workspace">
              {stage.preview.workspaceName ?? "None"}
            </ReviewRow>
            <ReviewRow term="On acceptance">
              {describePermissions(stage.preview.permissions)}
              {form.resources.length > 0 ? (
                <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">
                  {form.resources.map((r) => (
                    <li
                      key={`${r.permission.resourceKind}-${r.permission.resourceId.toString()}`}
                    >
                      {r.name}
                    </li>
                  ))}
                </ul>
              ) : null}
            </ReviewRow>
            <ReviewRow term="Governance authority">
              <span className="inline-flex items-center gap-1.5">
                <ShieldOff
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                {stage.preview.grantsAuthority
                  ? "Grants authority — check with your governance process"
                  : "None. No vote, role or authority is granted."}
              </span>
            </ReviewRow>
            <ReviewRow term="Private data shared">
              {stage.preview.sharesPrivateData
                ? "Yes — only the items listed above"
                : "No"}
            </ReviewRow>
            <ReviewRow term="Delivery">
              {stage.preview.deliveryChannel === DeliveryChannel.email &&
              stage.preview.emailAvailable
                ? `Email to ${stage.preview.recipientEmail ?? "recipient"}, plus a link you can share`
                : "A link you share yourself"}
              {stage.draft.deliverByEmail && !stage.preview.emailAvailable
                ? " (email isn't available right now)"
                : ""}
            </ReviewRow>
            <ReviewRow term="Expires">
              {formatDate(stage.preview.expiresAt)}
            </ReviewRow>
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">
            {stage.preview.summary}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              data-ocid="invite.collaborator.confirm_button"
              disabled={send.isPending}
              onClick={() => confirmSend(stage.draft)}
              className={invitePrimaryButtonClass}
            >
              {send.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-4" aria-hidden="true" />
              )}
              {send.isPending ? "Sending…" : "Send invitation"}
            </button>
            <button
              type="button"
              data-ocid="invite.collaborator.cancel_button"
              disabled={send.isPending}
              onClick={() => setStage({ step: "edit" })}
              className={inviteQuietButtonClass}
            >
              Back to edit
            </button>
          </div>
        </section>
      ) : (
        <div className="rounded-xl border border-border bg-card p-4">
          <SentOutcome sent={stage.sent} />
          <button
            type="button"
            data-ocid="invite.collaborator.another_button"
            onClick={() => setStage({ step: "edit" })}
            className={`${inviteQuietButtonClass} mt-4`}
          >
            Invite someone else
          </button>
        </div>
      )}

      {error ? (
        <p
          role="alert"
          data-ocid="invite.collaborator.error_state"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
