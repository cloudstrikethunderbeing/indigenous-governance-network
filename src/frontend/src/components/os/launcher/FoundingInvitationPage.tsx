import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useSearch } from "@tanstack/react-router";
import {
  CheckCircle2,
  Clock3,
  Loader2,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  FoundingSetupStatus,
  type GovernanceError,
  InvitationLinkStatus,
  type NationId,
} from "@/backend";
import { SignInButton } from "@/components/InternetIdentity";
import { useFoundingSetup } from "@/hooks/useGovernanceActivity";
import {
  useAcceptFoundingInvitationLink,
  useFoundingInvitationLinks,
  useFoundingInvitationOutcome,
  useFoundingStatus,
  useLaunchStatus,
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
      return "This invitation has expired. Ask the founding council to send a new one.";
    case "notInFoundingSetup":
      return "This organization is no longer accepting founding authorities.";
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

/** The headline and next step for a link that can no longer be accepted. */
function unavailableCopy(status: InvitationLinkStatus | undefined): {
  title: string;
  next: string;
} {
  switch (status) {
    case InvitationLinkStatus.accepted:
      return {
        title: "This invitation has already been used",
        next: "Each invitation works only once. If you still need a founding seat, ask the founding council to send you a new invitation.",
      };
    case InvitationLinkStatus.expired:
      return {
        title: "This invitation has expired",
        next: "Ask the founding council to send you a fresh invitation.",
      };
    case InvitationLinkStatus.revoked:
      return {
        title: "This invitation was cancelled",
        next: "The founding council cancelled this link. Ask them for a new invitation if you still need a seat.",
      };
    default:
      return {
        title: "This invitation is not available",
        next: "Ask the founding council to send you a new invitation.",
      };
  }
}

/**
 * The page a founding authority lands on after opening their secure invitation
 * link. It reads the Nation and single-use token from the URL, explains what the
 * link offers, asks the visitor to sign in with Internet Identity, then accepts
 * the invitation as the signed-in principal. The backend binds the link to the
 * first principal that accepts it, so a link opened by a different account is
 * refused and cannot be reused. A link that was already used, expired, revoked
 * or belongs to another account gets a plain-language explanation and a next
 * step instead of an accept button.
 *
 * Sign-in keeps the visitor on this page: the URL carries the Nation and token,
 * and the shared sign-in return helper restores this destination if the router
 * ever lands elsewhere after authentication.
 */
export default function FoundingInvitationPage() {
  const search = useSearch({ strict: false }) as {
    nation?: string;
    token?: string;
  };
  const nation = useMemo(() => parseNationId(search.nation), [search.nation]);
  const token = typeof search.token === "string" ? search.token : "";

  const { isAuthenticated, isInitializing, isLoggingIn } =
    useInternetIdentity();
  const accept = useAcceptFoundingInvitationLink();
  const [error, setError] = useState<string | null>(null);

  // Once the visitor is signed in and back on this page, the stored return
  // destination has served its purpose.
  useEffect(() => {
    if (isAuthenticated && readSignInReturn() !== null) {
      clearSignInReturn();
    }
  }, [isAuthenticated]);

  const accepted = accept.data?.__kind__ === "ok";

  // What the link offers right now, the live acceptance count, whether the
  // signed-in account already holds a founding seat, and the seat label.
  const outcome = useFoundingInvitationOutcome(nation, token);
  const status = useFoundingStatus(nation ?? 0n);
  const launch = useLaunchStatus(nation ?? 0n);
  const setup = useFoundingSetup(nation ?? 0n);
  const links = useFoundingInvitationLinks(nation ?? 0n);

  const linkStatus = outcome.data?.status;
  const linkUsable = linkStatus === InvitationLinkStatus.active;
  const linkMessage = outcome.data?.message ?? "";

  const acceptedCount = Number(status.data?.accepted ?? 0n);
  const requiredCount = Number(status.data?.required ?? 3n);

  const callerSeats = launch.data?.callerSeats ?? [];
  const alreadySeated = isAuthenticated && callerSeats.length > 0;
  const heldSeatLabel = callerSeats[0]?.appointmentLabel ?? "a founding seat";

  const seatLabel =
    links.data?.find((link) => link.token === token)?.appointmentLabel ?? "";
  const setupClosed =
    setup.data !== null &&
    setup.data !== undefined &&
    setup.data.status !== FoundingSetupStatus.foundingSetup;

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
        data-ocid="os.founding_invitation.panel"
        aria-label="Founding authority invitation"
        className="shell-panel space-y-5 p-5 md:p-6"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            <ShieldCheck className="size-5" />
          </span>
          <div className="min-w-0 space-y-1">
            <p className="text-stamp text-accent">Founding authority</p>
            <h1 className="font-display text-xl font-medium tracking-tight text-foreground">
              Accept your invitation
            </h1>
          </div>
        </div>

        {!nation || token.length === 0 ? (
          <p
            data-ocid="os.founding_invitation.invalid_state"
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            This invitation link is incomplete. Ask the founding council to send
            it again.
          </p>
        ) : accepted || linkStatus === InvitationLinkStatus.accepted ? (
          <div
            data-ocid="os.founding_invitation.success_state"
            className="flex items-start gap-2 rounded-lg border border-success/40 bg-success/10 px-3 py-3 text-sm text-success"
          >
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              You are now a founding authority. Your acceptance has been
              recorded and counts toward the organization&apos;s activation.
            </span>
          </div>
        ) : alreadySeated ? (
          <div
            data-ocid="os.founding_invitation.already_seated_state"
            className="flex items-start gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-3 text-sm text-foreground"
          >
            <UserCheck
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              You already hold {heldSeatLabel} in this organization, so there is
              nothing more to accept. Your seat is recorded and counts toward
              activation.
            </span>
          </div>
        ) : outcome.isLoading ? (
          <p
            data-ocid="os.founding_invitation.loading_state"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2
              className="size-4 motion-safe:animate-spin"
              aria-hidden="true"
            />
            Checking this invitation…
          </p>
        ) : !linkUsable || setupClosed ? (
          <div
            data-ocid="os.founding_invitation.unavailable_state"
            role="alert"
            className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-3 text-sm text-destructive"
          >
            <p className="flex items-start gap-2 font-medium">
              <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                {setupClosed
                  ? "This organization is no longer accepting founding authorities"
                  : unavailable.title}
              </span>
            </p>
            <p className="pl-6 leading-relaxed">
              {setupClosed
                ? "Founding setup has closed, so this invitation can no longer be accepted. Ask the organization's administrators for help."
                : linkMessage || unavailable.next}
            </p>
          </div>
        ) : (
          <>
            {outcome.data?.nationName ? (
              <div
                data-ocid="os.founding_invitation.seat"
                className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5"
              >
                <UserCheck
                  className="size-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <span className="min-w-0 truncate text-sm font-medium text-foreground">
                  {outcome.data.nationName}
                  {seatLabel ? ` · ${seatLabel}` : ""}
                </span>
              </div>
            ) : null}

            <p className="text-sm leading-relaxed text-muted-foreground">
              Sign in with Internet Identity to accept. This link works once and
              is bound to the first account that accepts it.
            </p>

            <div
              data-ocid="os.founding_invitation.progress"
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2"
            >
              <span className="text-xs font-medium text-muted-foreground">
                Founding authorities accepted
              </span>
              <span className="text-tabular font-mono text-sm font-semibold text-foreground">
                {acceptedCount}/{requiredCount}
              </span>
            </div>

            {isInitializing || isLoggingIn ? (
              <p
                data-ocid="os.founding_invitation.loading_state"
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
                data-ocid="os.founding_invitation.accept_button"
                disabled={accept.isPending}
                onClick={handleAccept}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
              >
                {accept.isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                )}
                {accept.isPending ? "Accepting…" : "Accept invitation"}
              </button>
            ) : (
              <SignInButton className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50" />
            )}

            {error ? (
              <p
                data-ocid="os.founding_invitation.error_state"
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
