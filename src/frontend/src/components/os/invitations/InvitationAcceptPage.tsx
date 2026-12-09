import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  CheckCircle2,
  Clock,
  HeartHandshake,
  KeyRound,
  Loader2,
  ShieldOff,
  XCircle,
} from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";

import {
  InvitationErrorKind,
  type InvitationPublicView,
  InvitationStatus,
} from "@/backend";
import { formatDate } from "@/components/os/discussions/discussionFormat";
import {
  PURPOSE_LABEL,
  describePermissions,
  inviteFieldClass,
  inviteLabelClass,
  invitePrimaryButtonClass,
  inviteQuietButtonClass,
} from "@/components/os/members/inviteUi";
import {
  InvitationFailure,
  invitationErrorMessage,
  useAcceptInvitation,
  useAcceptReferral,
  useInvitationByToken,
  useLookupReferralCode,
} from "@/hooks/useInvitations";

type OutcomeTone = "done" | "stopped" | "waiting";

const OUTCOME_BY_KIND: Partial<
  Record<
    InvitationErrorKind,
    { title: string; body: string; tone: OutcomeTone }
  >
> = {
  [InvitationErrorKind.expired]: {
    title: "This invitation has expired",
    body: "Ask the person who invited you to send a new one.",
    tone: "waiting",
  },
  [InvitationErrorKind.revoked]: {
    title: "This invitation was withdrawn",
    body: "The sender cancelled it. Nothing was shared with you.",
    tone: "stopped",
  },
  [InvitationErrorKind.alreadyAccepted]: {
    title: "Already accepted",
    body: "This invitation has been used. If that was you, you're all set.",
    tone: "done",
  },
  [InvitationErrorKind.selfInvitation]: {
    title: "This is your own invitation",
    body: "Send the link to the person it's for — they accept it themselves.",
    tone: "stopped",
  },
  [InvitationErrorKind.invalidCode]: {
    title: "That code isn't valid",
    body: "Check the code and try again, or ask for a new link.",
    tone: "stopped",
  },
  [InvitationErrorKind.notFound]: {
    title: "That code isn't valid",
    body: "Check the code and try again, or ask for a new link.",
    tone: "stopped",
  },
};

const STATUS_KIND: Partial<Record<InvitationStatus, InvitationErrorKind>> = {
  [InvitationStatus.expired]: InvitationErrorKind.expired,
  [InvitationStatus.revoked]: InvitationErrorKind.revoked,
  [InvitationStatus.accepted]: InvitationErrorKind.alreadyAccepted,
};

function OutcomeCard({
  kind,
  children,
}: {
  kind: InvitationErrorKind;
  children?: ReactNode;
}) {
  const outcome =
    OUTCOME_BY_KIND[kind] ?? OUTCOME_BY_KIND[InvitationErrorKind.invalidCode];
  if (!outcome) return null;
  const Icon =
    outcome.tone === "done"
      ? CheckCircle2
      : outcome.tone === "waiting"
        ? Clock
        : XCircle;
  return (
    <div
      data-ocid="invite.error_state"
      className="rounded-xl border border-border bg-card p-4"
    >
      <p className="flex items-center gap-2 font-display text-lg text-foreground">
        <Icon
          className="size-5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        {outcome.title}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{outcome.body}</p>
      {children}
    </div>
  );
}

function PublicSummary({ view }: { view: InvitationPublicView }) {
  const rows: [string, string][] = [
    ["For", view.recipientLabel],
    ["Purpose", PURPOSE_LABEL[view.purpose]],
    ["Workspace", view.workspaceName ?? "None"],
    ["On acceptance", describePermissions(view.permissions)],
    ["Governance authority", "None — no vote, role or authority"],
    ...(view.exhibitionAccess
      ? ([
          [
            "Exhibition access",
            "Included — exclusive Exhibition access for your Internet Identity",
          ],
        ] as [string, string][])
      : []),
    ["Expires", formatDate(view.expiresAt)],
  ];
  return (
    <div
      data-ocid="invite.summary.card"
      className="rounded-xl border border-border bg-card p-4"
    >
      <dl>
        {rows.map(([term, value]) => (
          <div
            key={term}
            className="grid grid-cols-[8.5rem_1fr] gap-3 border-b border-border py-2 last:border-b-0"
          >
            <dt className="text-xs font-medium text-muted-foreground">
              {term}
            </dt>
            <dd className="min-w-0 break-words text-sm text-foreground">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {view.message ? (
        <blockquote className="mt-3 border-l-2 border-primary pl-3 text-sm italic text-foreground">
          {view.message}
        </blockquote>
      ) : null}
    </div>
  );
}

/** Accept (signed in) or sign in first; reports the backend outcome plainly. */
function AcceptAction({
  label,
  onAccept,
  pending,
}: {
  label: string;
  onAccept: () => void;
  pending: boolean;
}) {
  const { isAuthenticated, login, isInitializing, isLoggingIn } =
    useInternetIdentity();
  if (!isAuthenticated) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          data-ocid="invite.sign_in_button"
          disabled={isInitializing || isLoggingIn}
          onClick={() => login()}
          className={`${invitePrimaryButtonClass} w-full`}
        >
          {isLoggingIn ? "Signing in…" : "Sign in to accept"}
        </button>
        <p className="text-xs text-muted-foreground">
          Accepting links this invitation to your Internet Identity.
        </p>
      </div>
    );
  }
  return (
    <button
      type="button"
      data-ocid="invite.accept_button"
      disabled={pending}
      onClick={onAccept}
      className={`${invitePrimaryButtonClass} w-full`}
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : null}
      {pending ? "Accepting…" : label}
    </button>
  );
}

function failureKind(error: unknown): InvitationErrorKind | null {
  return error instanceof InvitationFailure ? error.kind : null;
}

function ErrorLine({ error }: { error: unknown }) {
  return (
    <p
      role="alert"
      data-ocid="invite.accept_error"
      className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-foreground"
    >
      {invitationErrorMessage(error)}
    </p>
  );
}

function ReferralFlow({ code }: { code: string }) {
  const valid = useLookupReferralCode(code);
  const accept = useAcceptReferral();

  if (valid.isLoading) return <Checking />;
  if (valid.data !== true)
    return <OutcomeCard kind={InvitationErrorKind.invalidCode} />;
  if (accept.isSuccess) {
    return (
      <div
        data-ocid="invite.success_state"
        className="rounded-xl border border-border bg-card p-4"
      >
        <p className="flex items-center gap-2 font-display text-lg text-foreground">
          <CheckCircle2 className="size-5 text-primary" aria-hidden="true" />
          Welcome to SOV
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Your space is private to you. Nothing was shared and no role was
          given.
        </p>
        <ContinueLinks shared={false} />
      </div>
    );
  }
  const kind = failureKind(accept.error);
  if (kind && OUTCOME_BY_KIND[kind]) return <OutcomeCard kind={kind} />;
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-4">
        <p className="flex items-center gap-2 font-display text-lg text-foreground">
          <HeartHandshake className="size-5 text-primary" aria-hidden="true" />
          Someone introduced you
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Accepting just records the introduction. You get your own private
          space; they see nothing of yours.
        </p>
      </div>
      <AcceptAction
        label="Accept introduction"
        pending={accept.isPending}
        onAccept={() => accept.mutate(code)}
      />
      {accept.error ? <ErrorLine error={accept.error} /> : null}
    </div>
  );
}

function TokenFlow({ token }: { token: string }) {
  const lookup = useInvitationByToken(token);
  const accept = useAcceptInvitation();

  if (lookup.isLoading) return <Checking />;
  // A typed code may be a personal introduction code rather than a token.
  if (!lookup.data) return <ReferralFlow code={token} />;

  const view = lookup.data;
  const statusKind = STATUS_KIND[view.status];
  if (accept.isSuccess) {
    const shared = accept.data.appliedShareIds.length;
    return (
      <div
        data-ocid="invite.success_state"
        className="rounded-xl border border-border bg-card p-4"
      >
        <p className="flex items-center gap-2 font-display text-lg text-foreground">
          <CheckCircle2 className="size-5 text-primary" aria-hidden="true" />
          Invitation accepted
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {view.workspaceName
            ? `You're now collaborating in ${view.workspaceName}. `
            : ""}
          {shared > 0
            ? `${shared} ${shared === 1 ? "item is" : "items are"} now shared with you.`
            : "No items were shared."}{" "}
          No governance authority was granted.
        </p>
        <ContinueLinks shared={shared > 0} />
      </div>
    );
  }
  const kind = failureKind(accept.error);
  return (
    <div className="space-y-4">
      <h2 className="font-display text-2xl text-foreground">
        An invitation for {view.recipientLabel}
      </h2>
      <PublicSummary view={view} />
      {kind && OUTCOME_BY_KIND[kind] ? (
        <OutcomeCard kind={kind} />
      ) : statusKind ? (
        <OutcomeCard kind={statusKind} />
      ) : (
        <>
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldOff
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            Only the items listed are shared, and only once you accept.
          </p>
          <AcceptAction
            label="Accept invitation"
            pending={accept.isPending}
            onAccept={() => accept.mutate(token)}
          />
          {accept.error ? <ErrorLine error={accept.error} /> : null}
        </>
      )}
    </div>
  );
}

function Checking() {
  return (
    <output
      data-ocid="invite.loading_state"
      className="flex items-center gap-2 text-sm text-muted-foreground"
    >
      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      Checking the invitation…
    </output>
  );
}

function ContinueLinks({ shared }: { shared: boolean }) {
  return (
    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
      <Link
        to="/os"
        data-ocid="invite.continue_button"
        className={invitePrimaryButtonClass}
      >
        Continue
      </Link>
      {shared ? (
        <Link
          to="/os/shared-with-me"
          data-ocid="invite.shared_link"
          className={inviteQuietButtonClass}
        >
          See what's shared with me
        </Link>
      ) : null}
    </div>
  );
}

function ManualCodeEntry() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = code.trim();
    if (!value) return;
    setCode("");
    void navigate({ to: "/os/invite", search: { token: value } });
  }

  return (
    <form
      onSubmit={submit}
      data-ocid="invite.code.panel"
      aria-labelledby="invite-code-heading"
      className="space-y-3 rounded-xl border border-dashed border-border p-4"
    >
      <h2
        id="invite-code-heading"
        className="flex items-center gap-2 font-display text-lg text-foreground"
      >
        <KeyRound className="size-4 text-primary" aria-hidden="true" />
        Accept an invitation
      </h2>
      <div>
        <label htmlFor="invite-code" className={inviteLabelClass}>
          Invitation code
        </label>
        <input
          id="invite-code"
          data-ocid="invite.code.input"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="Paste the code from your email"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className={`${inviteFieldClass} font-mono`}
        />
      </div>
      <button
        type="submit"
        data-ocid="invite.code.submit_button"
        disabled={!code.trim()}
        className={`${inviteQuietButtonClass} w-full`}
      >
        Check code
      </button>
    </form>
  );
}

/**
 * Accept an individual invitation (?token=), a personal introduction (?ref=)
 * or a code typed by hand. Accepting needs sign-in and grants only what the
 * inviter confirmed — never governance authority.
 */
export default function InvitationAcceptPage() {
  const search = useSearch({ strict: false });
  const token =
    typeof search.token === "string" && search.token ? search.token : null;
  const referral =
    typeof search.ref === "string" && search.ref ? search.ref : null;

  return (
    <section
      className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-10"
      data-ocid="invite.page"
    >
      <header className="space-y-1">
        <p className="text-stamp text-accent">Invitation</p>
        <p className="text-sm text-muted-foreground">
          Private by default. Nothing is shared until you accept.
        </p>
      </header>

      {token ? (
        <TokenFlow key={`t-${token}`} token={token} />
      ) : referral ? (
        <ReferralFlow key={`r-${referral}`} code={referral} />
      ) : (
        <h1 className="font-display text-2xl text-foreground">
          Have an invitation code?
        </h1>
      )}

      <ManualCodeEntry />
    </section>
  );
}
