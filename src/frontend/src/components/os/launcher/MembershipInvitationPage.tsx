import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Principal } from "@icp-sdk/core/principal";
import { useSearch } from "@tanstack/react-router";
import {
  CheckCircle2,
  Clock3,
  Loader2,
  ShieldCheck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  type GovernanceError,
  InvitationLinkStatus,
  type NationId,
} from "@/backend";
import { SignInButton } from "@/components/InternetIdentity";
import {
  useAcceptGeneralInvitationLink,
  useGeneralInvitationOutcome,
  useMembershipApprovalStatus,
} from "@/hooks/useGovernanceEnforcement";
import { clearSignInReturn, readSignInReturn } from "@/lib/signInReturn";

/** Parse the Nation id from the invitation link, or null when it is invalid. */
function parseNationId(raw: string | undefined): NationId | null {
  if (!raw) return null;
  try {
    const value = BigInt(raw);
    return value >= 0n ? value : null;
  } catch {
    return null;
  }
}

/** A plain-language message for each refusal the backend can return. */
function refusalMessage(error: GovernanceError): string {
  switch (error.__kind__) {
    case "notAuthorized":
      return "This invitation is not for the account you are signed in with. Sign in with the account it was sent to.";
    case "unknownNation":
      return "This invitation's organization could not be found.";
    case "alreadyActivated":
      return "This invitation has already been used. Each link works only once.";
    case "setupExpired":
      return "This invitation has expired. Ask an administrator to send a new one.";
    case "nameTooLong":
      return `The name is too long. Keep it under ${error.nameTooLong.toString()} characters.`;
    case "textTooLong":
      return `The text is too long. Keep it under ${error.textTooLong.toString()} characters.`;
    case "titleTooLong":
      return `The title is too long. Keep it under ${error.titleTooLong.toString()} characters.`;
    default:
      return "This invitation could not be accepted. It may have been used already or expired.";
  }
}

/** The headline and next step for a link that can no longer start a request. */
function unavailableCopy(status: InvitationLinkStatus | undefined): {
  title: string;
  next: string;
} {
  switch (status) {
    case InvitationLinkStatus.expired:
      return {
        title: "This invitation has expired",
        next: "Ask the organization's administrators for a current link.",
      };
    case InvitationLinkStatus.revoked:
      return {
        title: "This invitation was cancelled",
        next: "The administrators cancelled this link. Ask them for a new invitation.",
      };
    case InvitationLinkStatus.accepted:
      return {
        title: "This invitation is no longer available",
        next: "Ask the organization's administrators for a current link.",
      };
    default:
      return {
        title: "This invitation is not available",
        next: "Ask the organization's administrators for a current link.",
      };
  }
}

/**
 * The page a person lands on after opening the Nation's general membership
 * invitation link. It reads the Nation and token from the URL, explains what the
 * link offers, asks the visitor to sign in with Internet Identity, then starts
 * the constitution-defined membership approval process as the signed-in
 * principal. The default three-authority approval requirement is preserved by
 * the backend. After a request is started the page shows its status and what
 * happens next, so the person is never left wondering.
 *
 * Sign-in keeps the visitor on this page: the URL carries the Nation and token,
 * and the shared sign-in return helper restores this destination if the router
 * ever lands elsewhere after authentication.
 */
export default function MembershipInvitationPage() {
  const search = useSearch({ strict: false }) as {
    nation?: string;
    token?: string;
  };
  const nation = useMemo(() => parseNationId(search.nation), [search.nation]);
  const token = typeof search.token === "string" ? search.token : "";

  const { identity, isAuthenticated, isInitializing, isLoggingIn } =
    useInternetIdentity();
  const accept = useAcceptGeneralInvitationLink();
  const [error, setError] = useState<string | null>(null);

  // Once the visitor is signed in and back on this page, the stored return
  // destination has served its purpose.
  useEffect(() => {
    if (isAuthenticated && readSignInReturn() !== null) {
      clearSignInReturn();
    }
  }, [isAuthenticated]);

  const accepted = accept.data?.__kind__ === "ok";
  const outcome = useGeneralInvitationOutcome(nation, token);

  const linkStatus = outcome.data?.status;
  const linkUsable = linkStatus === InvitationLinkStatus.active;
  const linkMessage = outcome.data?.message ?? "";
  const canAccept = outcome.data?.canAccept ?? false;

  // The signed-in caller's own membership approval progress, shown once a
  // request has been started so they can see where it stands.
  const principal =
    identity && !identity.getPrincipal().isAnonymous()
      ? identity.getPrincipal()
      : null;
  const approval = useMembershipApprovalStatus(
    nation ?? 0n,
    principal ?? Principal.anonymous(),
  );

  const approvals = Number(approval.data?.approvals ?? 0n);
  const required = Number(approval.data?.required ?? 3n);

  const unavailable = unavailableCopy(linkStatus);

  function handleAccept() {
    if (!nation || token.length === 0) return;
    setError(null);
    accept.mutate(
      { nation, token },
      {
        onSuccess: (result) => {
          if (result.__kind__ === "err") {
            setError(refusalMessage(result.err));
          }
        },
        onError: () =>
          setError(
            "The invitation could not be accepted. Please check your connection and try again.",
          ),
      },
    );
  }

  return (
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-lg flex-col justify-center px-4 py-10">
      <section
        data-ocid="os.membership_invitation.panel"
        aria-label="Membership invitation"
        className="shell-panel space-y-5 p-5 md:p-6"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <Users className="size-5" />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-stamp text-accent">Membership</p>
            <h1 className="font-display text-xl font-medium tracking-tight text-foreground">
              Join this organization
            </h1>
          </div>
        </div>

        {!nation || token.length === 0 ? (
          <p
            data-ocid="os.membership_invitation.invalid_state"
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            This invitation link is incomplete. Ask an administrator to send it
            again.
          </p>
        ) : accepted ? (
          <div
            data-ocid="os.membership_invitation.success_state"
            className="space-y-3 rounded-lg border border-success/40 bg-success/10 px-3 py-3 text-sm text-success"
          >
            <p className="flex items-start gap-2 font-medium">
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>Your membership request has been started</span>
            </p>
            <p className="pl-6 leading-relaxed">
              {accept.data?.__kind__ === "ok"
                ? accept.data.ok.message
                : "The organization's authorities will review your request."}
            </p>
            <div
              data-ocid="os.membership_invitation.approval_status"
              className="ml-6 space-y-2 rounded-lg border border-border bg-card px-3 py-2.5 text-foreground"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Approvals received
                </span>
                <span className="text-tabular font-mono text-sm font-semibold">
                  {approvals}/{required}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {approvals >= required
                  ? "You have the approvals you need. Your membership will be confirmed shortly."
                  : `The organization's authorities review requests. You need ${required} approvals to become a member.`}
              </p>
            </div>
            <p className="pl-6 text-xs leading-relaxed text-muted-foreground">
              You can close this page. Your request stays on file, and you will
              be able to open the organization&apos;s workspace once it is
              approved.
            </p>
          </div>
        ) : outcome.isLoading ? (
          <p
            data-ocid="os.membership_invitation.loading_state"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2
              className="size-4 motion-safe:animate-spin"
              aria-hidden="true"
            />
            Checking this invitation…
          </p>
        ) : !linkUsable ? (
          <div
            data-ocid="os.membership_invitation.unavailable_state"
            role="alert"
            className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-3 text-sm text-destructive"
          >
            <p className="flex items-start gap-2 font-medium">
              <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{unavailable.title}</span>
            </p>
            <p className="pl-6 leading-relaxed">
              {linkMessage || unavailable.next}
            </p>
          </div>
        ) : (
          <>
            {outcome.data?.nationName ? (
              <div
                data-ocid="os.membership_invitation.nation"
                className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5"
              >
                <Users
                  className="size-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span className="min-w-0 truncate text-sm font-medium text-foreground">
                  {outcome.data.nationName}
                </span>
              </div>
            ) : null}

            {!canAccept ? (
              <div
                data-ocid="os.membership_invitation.status_state"
                className="flex items-start gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-3 text-sm text-foreground"
              >
                <ShieldCheck
                  className="mt-0.5 size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>
                  {linkMessage ||
                    "There is nothing to do here right now. You may already be a member or have a request under review."}
                </span>
              </div>
            ) : (
              <>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Sign in with Internet Identity to request membership. The
                  organization&apos;s authorities review every request before
                  anyone becomes a member.
                </p>

                {isInitializing || isLoggingIn ? (
                  <p
                    data-ocid="os.membership_invitation.loading_state"
                    className="flex items-center gap-2 text-sm text-muted-foreground"
                  >
                    <Loader2
                      className="size-4 motion-safe:animate-spin"
                      aria-hidden="true"
                    />
                    Loading your session…
                  </p>
                ) : isAuthenticated ? (
                  <button
                    type="button"
                    data-ocid="os.membership_invitation.accept_button"
                    disabled={accept.isPending}
                    onClick={handleAccept}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                  >
                    {accept.isPending ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <UserPlus className="size-4" aria-hidden="true" />
                    )}
                    {accept.isPending
                      ? "Sending request…"
                      : "Request membership"}
                  </button>
                ) : (
                  <SignInButton className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50" />
                )}
              </>
            )}

            {error ? (
              <p
                data-ocid="os.membership_invitation.error_state"
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                <XCircle
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </p>
            ) : null}
          </>
        )}

        <p className="flex items-start gap-2 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
          <Clock3 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>
            You never need to type or paste an account ID. Signing in with
            Internet Identity is all it takes.
          </span>
        </p>
      </section>
    </div>
  );
}
