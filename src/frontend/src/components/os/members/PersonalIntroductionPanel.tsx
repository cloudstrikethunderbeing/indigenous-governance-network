import { HeartHandshake, Loader2 } from "lucide-react";

import {
  buildReferralLink,
  invitationErrorMessage,
  useMyReferralCode,
  useMyReferralConversions,
} from "@/hooks/useInvitations";

import { CopyLinkField } from "./inviteUi";

/**
 * Personal introduction: the signed-in person's own referral link and code,
 * plus how many people joined through it. Joining through it grants nothing.
 */
export default function PersonalIntroductionPanel() {
  const code = useMyReferralCode();
  const conversions = useMyReferralConversions();
  const count = conversions.data ? Number(conversions.data.count) : 0;

  return (
    <div className="space-y-4" data-ocid="invite.personal.panel">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-primary"
        >
          <HeartHandshake className="size-5" />
        </span>
        <div className="min-w-0">
          <h4 className="font-display text-lg text-foreground">
            Introduce someone to SOV
          </h4>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Share your personal link. People who join through it get their own
            private space — they see nothing of yours, and receive no role or
            authority.
          </p>
        </div>
      </div>

      {code.isLoading ? (
        <p
          data-ocid="invite.personal.loading_state"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Getting your link…
        </p>
      ) : code.isError || !code.data ? (
        <div
          data-ocid="invite.personal.error_state"
          className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground"
        >
          <p>
            {code.error
              ? invitationErrorMessage(code.error)
              : "Your link isn't ready yet."}
          </p>
          <button
            type="button"
            data-ocid="invite.personal.retry_button"
            onClick={() => void code.refetch()}
            className="os-focus-ring mt-2 min-h-[44px] rounded-lg px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <CopyLinkField
            value={buildReferralLink(code.data)}
            label="Your personal link"
            ocid="invite.personal.link"
          />
          <CopyLinkField
            value={code.data}
            label="Your code"
            ocid="invite.personal.code"
          />
        </div>
      )}

      <p
        data-ocid="invite.personal.conversions"
        className="rounded-lg bg-muted px-4 py-3 text-sm text-foreground"
      >
        {conversions.isLoading ? (
          "Counting who joined…"
        ) : (
          <>
            <span className="font-display text-xl">{count}</span>{" "}
            {count === 1 ? "person has" : "people have"} joined through your
            link.
          </>
        )}
      </p>
    </div>
  );
}
