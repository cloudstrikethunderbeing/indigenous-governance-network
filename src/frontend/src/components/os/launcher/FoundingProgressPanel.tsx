import { Check, Clock, Copy, Link2, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";

import {
  FoundingAppointmentStatus,
  type FoundingInvitationLink,
  type FoundingSeatSummary,
  InvitationLinkStatus,
  type NationId,
  NationLifecycleState,
} from "@/backend";
import {
  AuthorityRatifications,
  currentVersionRatifiers,
  foundingAuthorityRows,
} from "@/components/os/launcher/FoundingCouncilPanel";
import {
  useConfirmFoundingSeat,
  useCreateFoundingInvitationLink,
  useFoundingInvitationLinks,
  useFoundingStatus,
  useLaunchStatus,
  useResumeLaunch,
  useRevokeFoundingInvitationLink,
} from "@/hooks/useGovernanceEnforcement";
import { useActiveConstitution, useLaunchProgress } from "@/hooks/useSovereign";

/** The number of distinct founding authorities a Nation needs to activate. */
const REQUIRED_AUTHORITIES = 3;

/** The seat labels the founding council offers invitation links for. */
const SEAT_LABELS = ["Founding Authority #2", "Founding Authority #3"];

/** The absolute invitation link for a founding link's single-use token. */
function invitationLink(nation: NationId, token: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/os/founding?nation=${nation.toString()}&token=${encodeURIComponent(token)}`;
}

/** The most recent link created for a seat label, if any. */
function latestLinkFor(
  links: FoundingInvitationLink[],
  label: string,
): FoundingInvitationLink | null {
  let found: FoundingInvitationLink | null = null;
  for (const link of links) {
    if (link.appointmentLabel !== label) continue;
    if (found === null || link.id > found.id) found = link;
  }
  return found;
}

/** One seat card: its label, live state, and its single-use invitation link. */
function SeatCard({
  seatNumber,
  label,
  link,
  seat,
  nation,
  index,
  onCreate,
  onRevoke,
  creating,
  revoking,
}: {
  seatNumber: number;
  label: string;
  link: FoundingInvitationLink | null;
  seat: FoundingSeatSummary | null;
  nation: NationId;
  index: number;
  onCreate: (label: string) => void;
  onRevoke: (linkId: bigint) => void;
  creating: boolean;
  revoking: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [confirmingRevoke, setConfirmingRevoke] = useState(false);
  const status = link?.status ?? null;
  const active = status === InvitationLinkStatus.active;
  const accepted = status === InvitationLinkStatus.accepted;
  const heldByCaller = seat?.heldByCaller ?? false;
  const url = link ? invitationLink(nation, link.token) : "";

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  const stateText = accepted
    ? "Accepted — this seat is confirmed."
    : active
      ? "Waiting to accept — share the link below."
      : status === InvitationLinkStatus.revoked
        ? "Revoked — create a new link to invite someone."
        : status === InvitationLinkStatus.expired
          ? "Expired — create a new link to invite someone."
          : "No link yet — create one to invite someone.";

  return (
    <li
      data-ocid={`os.launcher.founding.seat.${index}`}
      className={`flex min-w-0 flex-col rounded-lg border p-3 ${
        accepted ? "border-success/40 bg-success/5" : "border-border bg-card"
      }`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
            accepted
              ? "bg-success text-success-foreground"
              : "bg-muted text-muted-foreground"
          }`}
        >
          {accepted ? <Check className="size-4" /> : seatNumber}
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <p className="min-w-0 truncate text-sm font-medium text-foreground">
              {label}
            </p>
            {heldByCaller ? (
              <span
                data-ocid={`os.launcher.founding.seat_you.${index}`}
                className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground"
              >
                You
              </span>
            ) : null}
          </div>
          <p
            data-ocid={`os.launcher.founding.seat_state.${index}`}
            className={`text-xs font-medium ${
              accepted
                ? "text-success"
                : active
                  ? "text-primary"
                  : "text-muted-foreground"
            }`}
          >
            {stateText}
          </p>
        </div>
      </div>

      {active && link ? (
        <div className="mt-3 space-y-2">
          <div className="flex min-w-0 items-center gap-2">
            <input
              readOnly
              value={url}
              aria-label={`Invitation link for ${label}`}
              data-ocid={`os.launcher.founding.link_input.${index}`}
              onFocus={(event) => event.currentTarget.select()}
              className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-input bg-muted/40 px-3 py-2 font-mono text-xs text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
            <button
              type="button"
              data-ocid={`os.launcher.founding.copy_button.${index}`}
              onClick={() => {
                void copyLink();
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-smooth hover:border-primary/50 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {copied ? (
                <Check className="size-3.5" aria-hidden="true" />
              ) : (
                <Copy className="size-3.5" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          {confirmingRevoke ? (
            <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-relaxed text-foreground">
                Revoke this link? It can no longer be accepted.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  data-ocid={`os.launcher.founding.revoke_cancel_button.${index}`}
                  onClick={() => setConfirmingRevoke(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-smooth hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Keep link
                </button>
                <button
                  type="button"
                  data-ocid={`os.launcher.founding.revoke_confirm_button.${index}`}
                  disabled={revoking}
                  onClick={() => {
                    if (link) onRevoke(link.id);
                    setConfirmingRevoke(false);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-destructive px-4 text-xs font-semibold text-destructive-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                >
                  {revoking ? "Revoking…" : "Revoke link"}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              data-ocid={`os.launcher.founding.revoke_button.${index}`}
              onClick={() => setConfirmingRevoke(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-semibold text-muted-foreground transition-smooth hover:border-destructive/50 hover:text-destructive focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Revoke link
            </button>
          )}
        </div>
      ) : null}

      {!active && !accepted ? (
        <button
          type="button"
          data-ocid={`os.launcher.founding.create_link_button.${index}`}
          disabled={creating}
          onClick={() => onCreate(label)}
          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
        >
          <Link2 className="size-4" aria-hidden="true" />
          {creating ? "Creating…" : "Create invitation link"}
        </button>
      ) : null}
    </li>
  );
}

/**
 * The founding acceptance panel shown after a Nation launches. It reports the
 * live count toward 3 of 3, each seat's state, and two separate single-use
 * invitation links — one for Founding Authority #2 and one for #3 — that the
 * creator can copy, share and revoke. Activation is automatic once three
 * distinct authorities accept and the constitution is confirmed; there is no
 * manual bypass.
 */
export default function FoundingProgressPanel({
  nation,
  nationName,
}: {
  nation: NationId;
  nationName: string;
}) {
  const status = useFoundingStatus(nation);
  const links = useFoundingInvitationLinks(nation);
  const launch = useLaunchStatus(nation);
  const progress = useLaunchProgress(nation);
  const constitution = useActiveConstitution(nation);
  const createLink = useCreateFoundingInvitationLink();
  const revokeLink = useRevokeFoundingInvitationLink();
  const confirmSeat = useConfirmFoundingSeat();
  const resume = useResumeLaunch();

  const [actionError, setActionError] = useState<string | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);

  const progressData =
    progress.data?.__kind__ === "ok" ? progress.data.ok : null;

  const acceptedCount = Number(
    progressData?.acceptedAuthorities ?? status.data?.accepted ?? 0n,
  );
  const requiredCount = Number(
    progressData?.requiredAuthorities ??
      status.data?.required ??
      REQUIRED_AUTHORITIES,
  );
  const activated =
    (status.data?.activated ?? false) ||
    progressData?.lifecycleState === NationLifecycleState.active;

  const allLinks = links.data ?? [];
  const callerSeats = launch.data?.callerSeats ?? [];
  const awaitingOtherSeats = launch.data?.awaitingOtherSeats ?? [];
  const seatByAppointment = new Map<string, FoundingSeatSummary>();
  for (const seat of [...callerSeats, ...awaitingOtherSeats]) {
    seatByAppointment.set(seat.appointmentId.toString(), seat);
  }
  const callerSeat = progressData?.callerSeat ?? callerSeats[0] ?? null;
  const canResume = progressData?.canResume ?? launch.data?.canResume ?? false;
  const blockedReason =
    progressData?.blockedReason ?? launch.data?.blockedReason ?? "";

  const seats = SEAT_LABELS.map((label, index) => {
    const link = latestLinkFor(allLinks, label);
    const seat = link
      ? (seatByAppointment.get(link.appointmentId.toString()) ?? null)
      : null;
    return { label, link, seat, seatNumber: index + 2 };
  });

  function createForSeat(label: string) {
    setActionError(null);
    createLink.mutate(
      { nation, appointmentLabel: label },
      {
        onSuccess: (result) => {
          if (result.__kind__ !== "ok") {
            setActionError(
              "That invitation link could not be created. Please try again.",
            );
          }
        },
        onError: () => {
          setActionError(
            "The invitation link could not be created. Please check your connection and try again.",
          );
        },
      },
    );
  }

  function revoke(linkId: bigint) {
    setActionError(null);
    revokeLink.mutate(
      { nation, linkId },
      {
        onSuccess: (result) => {
          if (result.__kind__ !== "ok") {
            setActionError(
              "That invitation link could not be revoked. Please try again.",
            );
          }
        },
        onError: () => {
          setActionError(
            "The invitation link could not be revoked. Please check your connection and try again.",
          );
        },
      },
    );
  }

  function confirmMySeat(appointmentId: bigint) {
    setActionError(null);
    confirmSeat.mutate(
      { nation, appointment: appointmentId },
      {
        onError: () => {
          setActionError(
            "Your seat could not be confirmed. Please check your connection and try again.",
          );
        },
      },
    );
  }

  function resumeLaunch() {
    setResumeError(null);
    resume.mutate(nation, {
      onSuccess: (result) => {
        if (result.__kind__ !== "ok") {
          setResumeError(
            "Your launch could not continue yet. Please try again in a moment.",
          );
        }
      },
      onError: () => {
        setResumeError(
          "Your launch could not continue. Please check your connection and try again.",
        );
      },
    });
  }

  const activeConstitution = constitution.data ?? null;
  // Only ratifications of the current version count toward activation.
  const ratifiedCount = currentVersionRatifiers(activeConstitution).length;

  const outstanding: string[] = [];
  if (acceptedCount < requiredCount) {
    outstanding.push(
      `${requiredCount - acceptedCount} more founding ${
        requiredCount - acceptedCount === 1 ? "authority" : "authorities"
      } must accept their invitation.`,
    );
  }
  if (activeConstitution === null) {
    outstanding.push(
      "The constitution must be saved, then ratified by all three authorities.",
    );
  } else if (ratifiedCount < requiredCount) {
    outstanding.push(
      `All three authorities must ratify the same version of the constitution — ${ratifiedCount} of ${requiredCount} have ratified version ${activeConstitution.version.toString()}.`,
    );
  }

  return (
    <section
      data-ocid="os.launcher.founding_panel"
      className="shell-panel min-w-0 space-y-5 p-4 md:p-6"
    >
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-stamp text-accent">Founding council</p>
          <h3 className="font-display text-xl font-medium tracking-tight text-foreground">
            {activated
              ? `${nationName} is active`
              : `${nationName} is pending activation`}
          </h3>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
            {activated
              ? "All three founding authorities have accepted and your constitution is in force."
              : "Your Nation activates automatically the moment three distinct founding authorities accept and your constitution is confirmed."}
          </p>
        </div>
        <div
          data-ocid="os.launcher.founding.progress"
          className={`flex shrink-0 items-center gap-2 self-start rounded-full border px-4 py-2 ${
            activated
              ? "border-success/40 bg-success/10 text-success"
              : "border-warning/40 bg-warning/10 text-warning"
          }`}
        >
          <ShieldCheck className="size-4" aria-hidden="true" />
          <span className="font-mono text-sm font-semibold">
            {acceptedCount} of {requiredCount}
          </span>
          <span className="text-xs font-medium">
            {activated ? "Active" : "Accepted"}
          </span>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="flex gap-1.5"
        data-ocid="os.launcher.founding.progress_bar"
      >
        {Array.from(
          { length: requiredCount },
          (_, index) => `slot-${index}`,
        ).map((slot, index) => (
          <span
            key={slot}
            className={`h-1.5 flex-1 rounded-full ${
              index < acceptedCount ? "bg-success" : "bg-muted"
            }`}
          />
        ))}
      </div>

      {!activated ? (
        <div
          data-ocid="os.launcher.founding.ratification"
          className="min-w-0 space-y-2 rounded-lg border border-border bg-card p-3"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Constitution ratification · {ratifiedCount} of {requiredCount}
          </p>
          <AuthorityRatifications
            authorities={foundingAuthorityRows(callerSeat, seats)}
            constitution={activeConstitution}
            markerPrefix="os.launcher.founding"
          />
        </div>
      ) : null}

      {callerSeat ? (
        <div
          data-ocid="os.launcher.founding.you_state"
          className="flex min-w-0 flex-col gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2 text-sm leading-relaxed text-foreground">
            <Check
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              You hold Founding Authority #1. The other two seats are waiting
              for people you invite.
            </span>
          </p>
          {!activated &&
          callerSeat.status !== FoundingAppointmentStatus.accepted ? (
            <button
              type="button"
              data-ocid="os.launcher.founding.confirm_button.1"
              disabled={confirmSeat.isPending}
              onClick={() => confirmMySeat(callerSeat.appointmentId)}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
            >
              <Check className="size-4" aria-hidden="true" />
              {confirmSeat.isPending ? "Confirming…" : "Confirm my seat"}
            </button>
          ) : null}
        </div>
      ) : null}

      {links.isLoading ? (
        <p
          data-ocid="os.launcher.founding.loading_state"
          className="text-sm text-muted-foreground"
        >
          Loading founding seats…
        </p>
      ) : (
        <ul className="grid min-w-0 gap-2 sm:grid-cols-2">
          {seats.map((seat, index) => (
            <SeatCard
              key={seat.label}
              seatNumber={seat.seatNumber}
              label={seat.label}
              link={seat.link}
              seat={seat.seat}
              nation={nation}
              index={index + 2}
              onCreate={createForSeat}
              onRevoke={revoke}
              creating={createLink.isPending}
              revoking={revokeLink.isPending}
            />
          ))}
        </ul>
      )}

      {actionError ? (
        <p
          role="alert"
          data-ocid="os.launcher.founding.action_error_state"
          className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive"
        >
          {actionError}
        </p>
      ) : null}

      {!activated ? (
        <div
          data-ocid="os.launcher.founding.outstanding"
          className="min-w-0 space-y-1 rounded-lg border border-border bg-muted/30 p-3"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Still outstanding before activation
          </p>
          <ul className="space-y-1">
            {outstanding.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-sm leading-relaxed text-foreground"
              >
                <Clock
                  className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="min-w-0">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {!activated && canResume ? (
        <div className="space-y-2 rounded-lg border border-warning/40 bg-warning/10 p-3">
          <p className="text-sm font-medium text-foreground">
            Your launch stopped part-way
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {blockedReason.length > 0
              ? blockedReason
              : "We saved what you already set up. Continue to finish the remaining steps."}
          </p>
          {resumeError ? (
            <p
              role="alert"
              data-ocid="os.launcher.founding.resume_error_state"
              className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive"
            >
              {resumeError}
            </p>
          ) : null}
          <button
            type="button"
            data-ocid="os.launcher.founding.resume_button"
            disabled={resume.isPending}
            onClick={resumeLaunch}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 sm:w-auto"
          >
            {resume.isPending ? "Continuing…" : "Continue my launch"}
          </button>
        </div>
      ) : null}

      {!activated ? (
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <Link2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Each invitation link is single-use and bound to the first person who
          accepts it. Revoking a link stops it from being accepted.
        </p>
      ) : null}
    </section>
  );
}
