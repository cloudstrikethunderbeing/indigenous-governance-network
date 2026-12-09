import { CheckCircle2, Info, RefreshCw, ShieldAlert } from "lucide-react";

import { EligibilityRestriction, type VotingEligibility } from "@/backend";
import { formatDate } from "@/components/os/governance/activity/activityLabels";

/**
 * The signed-in member's own voting eligibility, stated plainly before they
 * vote. When they cannot vote yet, the specific reason is shown — still in a
 * waiting period, not active long enough, or not yet admitted — along with the
 * date they become eligible when the backend provides one.
 *
 * The card always resolves to a meaningful state: eligible, restricted with a
 * plain-language reason, an explained error with a retry action, or a clear
 * explanation of why the status cannot be determined yet. It never sits on a
 * bare "could not be checked" message.
 */
export default function VotingEligibilityCard({
  eligibility,
  isLoading,
  isError = false,
  onRetry,
}: {
  eligibility: VotingEligibility | null;
  isLoading: boolean;
  isError?: boolean;
  onRetry?: () => void;
}) {
  if (isLoading) {
    return (
      <div
        data-ocid="os.governance.members.eligibility_loading"
        aria-busy="true"
        className="shell-panel h-20 animate-pulse bg-muted/40"
      />
    );
  }

  if (isError) {
    return (
      <section
        data-ocid="os.governance.members.eligibility_error"
        role="alert"
        className="shell-panel space-y-3 p-4"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 size-5 shrink-0 text-warning"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <p className="font-medium text-foreground">
              Your voting status could not be checked
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We could not reach your organization&rsquo;s records just now.
              Check your connection and try again — your ability to vote is not
              affected.
            </p>
          </div>
        </div>
        {onRetry ? (
          <button
            type="button"
            data-ocid="os.governance.members.eligibility_retry_button"
            onClick={onRetry}
            className="os-focus-ring inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-smooth hover:opacity-90"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Try again
          </button>
        ) : null}
      </section>
    );
  }

  if (!eligibility) {
    return (
      <div
        data-ocid="os.governance.members.eligibility_unavailable"
        className="shell-panel flex items-start gap-3 p-4 text-sm text-muted-foreground"
      >
        <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <p className="font-medium text-foreground">
            Your voting status is not ready yet
          </p>
          <p className="leading-relaxed">
            This appears once you are signed in and your organization&rsquo;s
            records are available. Nothing is wrong with your account.
          </p>
        </div>
      </div>
    );
  }

  if (eligibility.eligible) {
    return (
      <p
        data-ocid="os.governance.members.eligibility_eligible"
        className="shell-panel flex items-start gap-3 p-4 text-sm text-foreground"
      >
        <CheckCircle2
          className="mt-0.5 size-5 shrink-0 text-success"
          aria-hidden="true"
        />
        <span>
          You can vote on decisions in this organization.
          {eligibility.eligibleFrom
            ? ` You became eligible on ${formatDate(eligibility.eligibleFrom)}.`
            : ""}
        </span>
      </p>
    );
  }

  const reason = restrictionReason(eligibility.restriction);
  const from = eligibility.eligibleFrom
    ? ` You can vote from ${formatDate(eligibility.eligibleFrom)}.`
    : "";

  return (
    <div
      data-ocid="os.governance.members.eligibility_restricted"
      className="shell-panel flex items-start gap-3 border-warning/50 p-4 text-sm text-foreground"
    >
      <ShieldAlert
        className="mt-0.5 size-5 shrink-0 text-warning"
        aria-hidden="true"
      />
      <div className="min-w-0 space-y-1">
        <p className="font-medium">You cannot vote yet</p>
        <p className="leading-relaxed text-muted-foreground">
          {reason}
          {from}
        </p>
      </div>
    </div>
  );
}

/** A plain sentence explaining why a member cannot vote yet. */
function restrictionReason(
  restriction: EligibilityRestriction | undefined,
): string {
  switch (restriction) {
    case EligibilityRestriction.waitingPeriod:
      return "New members wait a short period after joining before they can vote.";
    case EligibilityRestriction.inactivity:
      return "You have not taken part recently enough to meet the organization's activity requirement.";
    case EligibilityRestriction.notAdmitted:
      return "You are not yet an active member of this organization.";
    default:
      return "You do not meet the organization's rules for voting right now.";
  }
}
