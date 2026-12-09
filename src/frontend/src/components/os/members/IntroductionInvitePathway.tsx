import { Loader2, Send, Sparkles } from "lucide-react";
import { useState } from "react";

import {
  DeliveryChannel,
  type InvitationDraft,
  type InvitationPreview,
  InvitationPurpose,
} from "@/backend";
import { formatDate } from "@/components/os/discussions/discussionFormat";
import {
  type SentInvitation,
  invitationErrorMessage,
  usePreviewInvitation,
  useSendInvitation,
} from "@/hooks/useInvitations";
import { useIsCallerAdmin } from "@/hooks/useQueries";

import { ReviewRow, SentOutcome } from "./CollaboratorPathway";
import {
  inviteFieldClass,
  inviteLabelClass,
  invitePrimaryButtonClass,
  inviteQuietButtonClass,
} from "./inviteUi";

type IntroStage =
  | { step: "edit" }
  | { step: "review"; draft: InvitationDraft; preview: InvitationPreview }
  | { step: "sent"; sent: SentInvitation };

interface IntroForm {
  recipientLabel: string;
  recipientEmail: string;
  message: string;
  exhibitionAccess: boolean;
}

const EMPTY_INTRO_FORM: IntroForm = {
  recipientLabel: "",
  recipientEmail: "",
  message: "",
  exhibitionAccess: false,
};

function exhibitionText(included: boolean): string {
  return included
    ? "Included — exclusive Exhibition access once they accept"
    : "Not included";
}

/**
 * An individual Introduction invitation: edit, review what the server will
 * send, then send after an explicit tap. Only administrators may include
 * exclusive Exhibition access; the server checks this too.
 */
export default function IntroductionInvitePathway() {
  const admin = useIsCallerAdmin();
  const isAdmin = admin.data === true;
  const [form, setForm] = useState<IntroForm>(EMPTY_INTRO_FORM);
  const [stage, setStage] = useState<IntroStage>({ step: "edit" });
  const [error, setError] = useState<string | null>(null);
  const preview = usePreviewInvitation();
  const send = useSendInvitation();

  const set = (patch: Partial<IntroForm>) => setForm({ ...form, ...patch });
  const missing = form.recipientLabel.trim()
    ? null
    : "Add who this invitation is for.";

  function toDraft(): InvitationDraft {
    const email = form.recipientEmail.trim();
    const message = form.message.trim();
    return {
      purpose: InvitationPurpose.introduction,
      recipientLabel: form.recipientLabel.trim(),
      recipientEmail: email || undefined,
      permissions: [],
      message: message || undefined,
      deliverByEmail: email !== "",
      exhibitionAccess: isAdmin ? form.exhibitionAccess : undefined,
    };
  }

  function review() {
    setError(null);
    const draft = toDraft();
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
        setForm(EMPTY_INTRO_FORM);
      },
      onError: (failure) => setError(invitationErrorMessage(failure)),
    });
  }

  return (
    <div className="space-y-4" data-ocid="invite.introduction.panel">
      <div className="min-w-0">
        <h4 className="font-display text-lg text-foreground">
          Invite someone by name
        </h4>
        <p className="text-sm leading-relaxed text-muted-foreground">
          A single-use invitation for one person. You'll review it before it's
          sent.
        </p>
      </div>

      {stage.step === "edit" ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="intro-recipient" className={inviteLabelClass}>
                Who is this for?
              </label>
              <input
                id="intro-recipient"
                data-ocid="invite.introduction.recipient.input"
                value={form.recipientLabel}
                onChange={(e) => set({ recipientLabel: e.target.value })}
                placeholder="Their name"
                autoComplete="off"
                className={inviteFieldClass}
              />
            </div>
            <div>
              <label htmlFor="intro-email" className={inviteLabelClass}>
                Email (optional)
              </label>
              <input
                id="intro-email"
                type="email"
                inputMode="email"
                data-ocid="invite.introduction.email.input"
                value={form.recipientEmail}
                onChange={(e) => set({ recipientEmail: e.target.value })}
                placeholder="name@example.com"
                autoComplete="off"
                className={inviteFieldClass}
              />
            </div>
          </div>
          <div>
            <label htmlFor="intro-message" className={inviteLabelClass}>
              Message (optional)
            </label>
            <textarea
              id="intro-message"
              data-ocid="invite.introduction.message.textarea"
              value={form.message}
              onChange={(e) => set({ message: e.target.value })}
              rows={3}
              placeholder="A short personal note"
              className={`${inviteFieldClass} py-2.5 leading-relaxed`}
            />
          </div>
          {isAdmin ? (
            <label className="flex min-h-[44px] items-center gap-3 text-sm text-foreground">
              <input
                type="checkbox"
                data-ocid="invite.introduction.exhibition.checkbox"
                checked={form.exhibitionAccess}
                onChange={(e) => set({ exhibitionAccess: e.target.checked })}
                className="size-4 accent-[oklch(var(--primary))]"
              />
              Include exclusive Exhibition access
            </label>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              data-ocid="invite.introduction.review_button"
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
        </div>
      ) : stage.step === "review" ? (
        <section
          aria-label="Review invitation"
          data-ocid="invite.introduction.review.panel"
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
            <ReviewRow term="Exhibition access">
              <span data-ocid="invite.introduction.review.exhibition">
                {exhibitionText(stage.preview.exhibitionAccess)}
              </span>
            </ReviewRow>
            <ReviewRow term="Governance authority">
              None. No vote, role or authority is granted.
            </ReviewRow>
            <ReviewRow term="Delivery">
              {stage.preview.deliveryChannel === DeliveryChannel.email &&
              stage.preview.emailAvailable
                ? `Email to ${stage.preview.recipientEmail ?? "recipient"}, plus a link you can share`
                : "A link you share yourself"}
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
              data-ocid="invite.introduction.confirm_button"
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
              data-ocid="invite.introduction.cancel_button"
              disabled={send.isPending}
              onClick={() => setStage({ step: "edit" })}
              className={inviteQuietButtonClass}
            >
              Back to edit
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-3 rounded-xl border border-border bg-card p-4">
          <SentOutcome sent={stage.sent} />
          <p
            data-ocid="invite.introduction.sent.exhibition"
            className="flex items-center gap-2 text-sm text-foreground"
          >
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
            Exhibition access:{" "}
            {exhibitionText(stage.sent.invitation.exhibitionAccess)}
          </p>
          <button
            type="button"
            data-ocid="invite.introduction.another_button"
            onClick={() => setStage({ step: "edit" })}
            className={inviteQuietButtonClass}
          >
            Invite someone else
          </button>
        </div>
      )}

      {error ? (
        <p
          role="alert"
          data-ocid="invite.introduction.error_state"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
