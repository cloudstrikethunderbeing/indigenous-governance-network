import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import type { Principal } from "@icp-sdk/core/principal";
import {
  Check,
  Circle,
  Clock,
  Copy,
  History,
  Link2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useState } from "react";

import {
  type Constitution,
  FoundingAppointmentStatus,
  type FoundingInvitationLink,
  type FoundingSeatSummary,
  InvitationLinkStatus,
  type NationId,
  NationLifecycleState,
} from "@/backend";
import {
  useConfirmFoundingSeat,
  useCreateFoundingInvitationLink,
  useFoundingInvitationLinks,
  useFoundingStatus,
  useLaunchStatus,
  useRatifyConstitution,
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

/** One founding authority seat and who holds it, if known. */
export interface FoundingAuthorityRow {
  label: string;
  principal: Principal | null;
}

/** The distinct authorities that ratified a constitution's current version. */
export function currentVersionRatifiers(
  constitution: Constitution | null,
): string[] {
  if (!constitution) return [];
  const ratifiers = new Set<string>();
  for (const ratification of constitution.ratifications ?? []) {
    if (ratification.constitutionVersion === constitution.version) {
      ratifiers.add(ratification.authority.toText());
    }
  }
  return [...ratifiers];
}

/** The founding authority rows for seat #1 and the two invited seats. */
export function foundingAuthorityRows(
  callerSeat: FoundingSeatSummary | null,
  seats: Array<{
    label: string;
    link: FoundingInvitationLink | null;
    seat: FoundingSeatSummary | null;
  }>,
): FoundingAuthorityRow[] {
  return [
    {
      label: "Founding Authority #1",
      principal: callerSeat?.authority ?? null,
    },
    ...seats.map((entry) => ({
      label: entry.label,
      principal:
        entry.link?.acceptedBy ??
        (entry.seat?.status === FoundingAppointmentStatus.accepted
          ? entry.seat.authority
          : null),
    })),
  ];
}

/**
 * Whether each founding authority ratified the current constitution version.
 * Activation needs all three to ratify the same version, so a ratification of
 * an earlier version is shown as needing a fresh confirmation.
 */
export function AuthorityRatifications({
  authorities,
  constitution,
  markerPrefix,
}: {
  authorities: FoundingAuthorityRow[];
  constitution: Constitution | null;
  markerPrefix: string;
}) {
  const version = constitution?.version ?? null;
  const ratifications = constitution?.ratifications ?? [];

  return (
    <div className="min-w-0 space-y-2">
      <p className="text-xs leading-relaxed text-muted-foreground">
        {version === null
          ? "Once the constitution is saved, all three authorities ratify the same version before your organization activates."
          : `Activation needs all three authorities to ratify the same version — currently version ${version.toString()}. If the constitution changes, everyone confirms the new version.`}
      </p>
      <ul className="divide-y divide-border/60 rounded-lg border border-border">
        {authorities.map((authority, index) => {
          const text = authority.principal?.toText() ?? null;
          const own = text
            ? ratifications.filter((r) => r.authority.toText() === text)
            : [];
          const current =
            version !== null &&
            own.some((r) => r.constitutionVersion === version);
          const earlier = !current && own.length > 0;
          const state =
            text === null
              ? "Seat not filled yet"
              : current
                ? `Ratified version ${version?.toString() ?? ""}`
                : earlier
                  ? "Ratified an earlier version — needs to confirm again"
                  : "Not ratified yet";
          return (
            <li
              key={authority.label}
              data-ocid={`${markerPrefix}.ratification_row.${index + 1}`}
              className="flex min-h-[44px] min-w-0 items-center gap-3 px-3 py-2"
            >
              <span
                aria-hidden="true"
                className={`flex size-6 shrink-0 items-center justify-center rounded-full ${
                  current
                    ? "bg-success text-success-foreground"
                    : earlier
                      ? "bg-warning/15 text-warning"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {current ? (
                  <Check className="size-3.5" />
                ) : earlier ? (
                  <History className="size-3.5" />
                ) : (
                  <Circle className="size-3" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">
                  {authority.label}
                </p>
                <p
                  data-ocid={`${markerPrefix}.ratification_state.${index + 1}`}
                  className={`text-xs ${
                    current
                      ? "text-success"
                      : earlier
                        ? "text-warning"
                        : "text-muted-foreground"
                  }`}
                >
                  {state}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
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
      data-ocid={`os.launcher.council.seat.${index}`}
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
                data-ocid={`os.launcher.council.seat_you.${index}`}
                className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground"
              >
                You
              </span>
            ) : null}
          </div>
          <p
            data-ocid={`os.launcher.council.seat_state.${index}`}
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
              data-ocid={`os.launcher.council.link_input.${index}`}
              onFocus={(event) => event.currentTarget.select()}
              className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-input bg-muted/40 px-3 py-2 font-mono text-xs text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
            <button
              type="button"
              data-ocid={`os.launcher.council.copy_button.${index}`}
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
                  data-ocid={`os.launcher.council.revoke_cancel_button.${index}`}
                  onClick={() => setConfirmingRevoke(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-smooth hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Keep link
                </button>
                <button
                  type="button"
                  data-ocid={`os.launcher.council.revoke_confirm_button.${index}`}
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
              data-ocid={`os.launcher.council.revoke_button.${index}`}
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
          data-ocid={`os.launcher.council.create_link_button.${index}`}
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
 * The founding council dashboard shown after a Nation is created. It shows the
 * live count toward 3 of 3, each seat's state, and two separate single-use
 * invitation links — one for Founding Authority #2 and one for #3 — that the
 * creator can copy, share and revoke. Activation is automatic once three
 * distinct authorities accept and the constitution is confirmed; there is no
 * manual bypass.
 */
export default function FoundingCouncilPanel({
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
  const ratify = useRatifyConstitution();
  const resume = useResumeLaunch();
  const { identity } = useInternetIdentity();

  const [actionError, setActionError] = useState<string | null>(null);
  const [ratifyError, setRatifyError] = useState<string | null>(null);
  const [confirmingRatify, setConfirmingRatify] = useState(false);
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
  const callerSeatAccepted =
    callerSeat?.status === FoundingAppointmentStatus.accepted;
  const canResume = progressData?.canResume ?? launch.data?.canResume ?? false;
  const blockedReason =
    progressData?.blockedReason ?? launch.data?.blockedReason ?? "";

  const callerPrincipal =
    identity && !identity.getPrincipal().isAnonymous()
      ? identity.getPrincipal()
      : null;
  const activeConstitution = constitution.data ?? null;
  // Only ratifications of the current version count toward activation.
  const ratifiedAuthorities = currentVersionRatifiers(activeConstitution);
  const ratifiedCount = ratifiedAuthorities.length;
  const constitutionSaved = activeConstitution !== null;
  const constitutionRatifiedByAll =
    constitutionSaved && ratifiedCount >= requiredCount;
  const callerHasRatified =
    callerPrincipal !== null &&
    ratifiedAuthorities.includes(callerPrincipal.toText());
  const canRatify =
    !activated &&
    constitutionSaved &&
    !constitutionRatifiedByAll &&
    callerPrincipal !== null &&
    !callerHasRatified;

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

  function ratifyConstitution() {
    setRatifyError(null);
    ratify.mutate(nation, {
      onSuccess: (result) => {
        if (result.__kind__ !== "ok") {
          setRatifyError(
            "Your ratification could not be recorded. Please try again.",
          );
        }
      },
      onError: () => {
        setRatifyError(
          "Your ratification could not be recorded. Please check your connection and try again.",
        );
      },
    });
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

  const outstanding: string[] = [];
  if (acceptedCount < requiredCount) {
    outstanding.push(
      `${requiredCount - acceptedCount} more founding ${
        requiredCount - acceptedCount === 1 ? "authority" : "authorities"
      } must accept their invitation.`,
    );
  }
  if (!constitutionSaved) {
    outstanding.push(
      "The constitution must be saved before the authorities can confirm it.",
    );
  } else if (!constitutionRatifiedByAll) {
    const remaining = requiredCount - ratifiedCount;
    outstanding.push(
      `The constitution must be confirmed by all ${requiredCount} authorities — ${remaining} ${
        remaining === 1 ? "confirmation" : "confirmations"
      } still needed.`,
    );
  }

  return (
    <section
      data-ocid="os.launcher.council_panel"
      className="shell-panel min-w-0 space-y-5 p-4 md:p-6"
    >
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="text-stamp text-accent">Founding council</p>
          <p
            data-ocid="os.launcher.council.nation_name"
            className="break-words text-xs font-medium uppercase tracking-wider text-muted-foreground"
          >
            {nationName}
          </p>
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
          data-ocid="os.launcher.council.progress"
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
        data-ocid="os.launcher.council.progress_bar"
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

      {callerSeat ? (
        <div
          data-ocid="os.launcher.council.you_state"
          className="flex min-w-0 flex-col gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="flex items-start gap-2 text-sm leading-relaxed text-foreground">
            <Check
              className="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              {callerSeatAccepted
                ? "You hold Founding Authority #1 and your seat is confirmed. The other two seats are waiting for people you invite."
                : "You hold Founding Authority #1. Confirm your seat, then invite the other two authorities."}
            </span>
          </p>
          {!activated && !callerSeatAccepted ? (
            <button
              type="button"
              data-ocid="os.launcher.council.confirm_button.1"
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

      {!activated ? (
        <div
          data-ocid="os.launcher.council.ratification"
          className="min-w-0 space-y-3 rounded-lg border border-border bg-card p-3"
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Constitution confirmation
            </p>
            <span
              data-ocid="os.launcher.council.ratification_count"
              className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${
                constitutionRatifiedByAll
                  ? "border-success/40 bg-success/10 text-success"
                  : "border-warning/40 bg-warning/10 text-warning"
              }`}
            >
              {ratifiedCount} of {requiredCount} confirmed
            </span>
          </div>
          <p
            data-ocid="os.launcher.council.ratification_state"
            className="text-sm leading-relaxed text-foreground"
          >
            {!constitutionSaved
              ? "No constitution has been saved yet. Save it first, then each authority confirms it."
              : constitutionRatifiedByAll
                ? "All three authorities have confirmed the constitution."
                : callerHasRatified
                  ? "You have confirmed the constitution. The other authorities still need to confirm it."
                  : "The constitution is saved. Each authority confirms it independently."}
          </p>
          <AuthorityRatifications
            authorities={foundingAuthorityRows(callerSeat, seats)}
            constitution={activeConstitution}
            markerPrefix="os.launcher.council"
          />

          {canRatify ? (
            confirmingRatify ? (
              <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-primary/40 bg-primary/5 p-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-foreground">
                  Confirm the saved constitution? This records your ratification
                  and cannot be undone.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    data-ocid="os.launcher.council.ratify_cancel_button"
                    onClick={() => setConfirmingRatify(false)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-smooth hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-ocid="os.launcher.council.ratify_confirm_button"
                    disabled={ratify.isPending}
                    onClick={() => {
                      ratifyConstitution();
                      setConfirmingRatify(false);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                  >
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    {ratify.isPending ? "Confirming…" : "Yes, confirm"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                data-ocid="os.launcher.council.ratify_button"
                onClick={() => setConfirmingRatify(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
              >
                <ShieldCheck className="size-4" aria-hidden="true" />
                Confirm the constitution
              </button>
            )
          ) : null}

          {ratifyError ? (
            <p
              role="alert"
              data-ocid="os.launcher.council.ratify_error_state"
              className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive"
            >
              {ratifyError}
            </p>
          ) : null}
        </div>
      ) : null}

      {links.isLoading ? (
        <p
          data-ocid="os.launcher.council.loading_state"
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
          data-ocid="os.launcher.council.action_error_state"
          className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive"
        >
          {actionError}
        </p>
      ) : null}

      {!activated ? (
        <div
          data-ocid="os.launcher.council.outstanding"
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
              data-ocid="os.launcher.council.resume_error_state"
              className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive"
            >
              {resumeError}
            </p>
          ) : null}
          <button
            type="button"
            data-ocid="os.launcher.council.resume_button"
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
