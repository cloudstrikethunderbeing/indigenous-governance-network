import { Link } from "@tanstack/react-router";
import {
  Check,
  Copy,
  Link2,
  Loader2,
  Share2,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { useState } from "react";

import {
  type FoundingInvitationLink,
  InvitationLinkStatus,
  type NationId,
} from "@/backend";
import {
  useCreateFoundingInvitationLink,
  useCreateGeneralInvitationLink,
  useFoundingInvitationLinks,
  useGeneralInvitationLink,
  useRevokeFoundingInvitationLink,
  useRevokeGeneralInvitationLink,
} from "@/hooks/useGovernanceEnforcement";

/** Which kind of invitation link the companion was asked to show. */
export type InvitationCardFocus = "founding" | "general";

/**
 * The founding seats the panel offers a link for. The creator holds seat #1,
 * so the panel covers the two seats a founding authority appoints.
 */
const FOUNDING_SEATS = [
  { seat: 2, label: "Founding Authority #2" },
  { seat: 3, label: "Founding Authority #3" },
] as const;

/** The absolute link a person opens to accept a founding invitation. */
function foundingLink(nation: NationId, token: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/os/founding?nation=${nation.toString()}&token=${encodeURIComponent(token)}`;
}

/** The absolute link a person opens to accept the general membership link. */
function generalLink(nation: NationId, token: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/os/membership-invitation?nation=${nation.toString()}&token=${encodeURIComponent(token)}`;
}

/** A plain-language label for a link's state. */
function statusLabel(status: InvitationLinkStatus): string {
  switch (status) {
    case InvitationLinkStatus.active:
      return "Ready to share";
    case InvitationLinkStatus.accepted:
      return "Already accepted";
    case InvitationLinkStatus.revoked:
      return "Revoked";
    case InvitationLinkStatus.expired:
      return "Expired";
    default:
      return "Ready to share";
  }
}

/** Whether a link can still be copied and shared. */
function isShareable(status: InvitationLinkStatus): boolean {
  return status === InvitationLinkStatus.active;
}

/**
 * Copy a link to the clipboard and, where the device supports it, offer the
 * native share sheet. Returns which action succeeded so the card can confirm it
 * plainly. Nothing here changes any permission — it only shares a link the
 * person is already entitled to.
 */
async function copyOrShare(
  link: string,
  mode: "copy" | "share",
): Promise<"copied" | "shared" | "failed"> {
  try {
    if (
      mode === "share" &&
      typeof navigator !== "undefined" &&
      navigator.share
    ) {
      await navigator.share({ url: link });
      return "shared";
    }
    await navigator.clipboard.writeText(link);
    return "copied";
  } catch {
    return "failed";
  }
}

/** One read-only link row with copy, share and revoke actions. */
function LinkRow({
  link,
  label,
  status,
  onRevoke,
  revoking,
  index,
}: {
  link: string;
  label: string;
  status: InvitationLinkStatus;
  onRevoke: () => void;
  revoking: boolean;
  index: number;
}) {
  const [feedback, setFeedback] = useState<
    "copied" | "shared" | "failed" | null
  >(null);
  const shareable = isShareable(status);

  async function act(mode: "copy" | "share") {
    const result = await copyOrShare(link, mode);
    setFeedback(result);
    window.setTimeout(() => setFeedback(null), 2400);
  }

  return (
    <li
      data-ocid={`living.invitation.link.${index}`}
      className="min-w-0 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.6)] p-3"
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-medium text-[oklch(var(--living-foreground))]">
          {label}
        </p>
        <span
          data-ocid={`living.invitation.link_state.${index}`}
          className={`shrink-0 rounded-full px-2 py-0.5 text-[0.62rem] font-semibold uppercase tracking-wider ${
            shareable
              ? "bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
              : "bg-[oklch(var(--living-surface))] text-[oklch(var(--living-muted))]"
          }`}
        >
          {statusLabel(status)}
        </span>
      </div>

      <input
        readOnly
        value={link}
        aria-label={`${label} invitation link`}
        data-ocid={`living.invitation.link_input.${index}`}
        onFocus={(event) => event.currentTarget.select()}
        className="mt-2 min-h-[44px] w-full min-w-0 rounded-lg border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 py-2 font-mono text-xs text-[oklch(var(--living-foreground))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(var(--living-focus))]"
      />

      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          data-ocid={`living.invitation.copy_button.${index}`}
          disabled={!shareable}
          onClick={() => {
            void act("copy");
          }}
          className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--living-border))] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] disabled:opacity-40"
        >
          {feedback === "copied" ? (
            <Check className="size-3.5" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5" aria-hidden="true" />
          )}
          {feedback === "copied" ? "Copied" : "Copy"}
        </button>
        <button
          type="button"
          data-ocid={`living.invitation.share_button.${index}`}
          disabled={!shareable}
          onClick={() => {
            void act("share");
          }}
          className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--living-border))] px-3 text-xs font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)] disabled:opacity-40"
        >
          <Share2 className="size-3.5" aria-hidden="true" />
          {feedback === "shared" ? "Shared" : "Share"}
        </button>
        {shareable ? (
          <button
            type="button"
            data-ocid={`living.invitation.revoke_button.${index}`}
            disabled={revoking}
            onClick={onRevoke}
            className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[oklch(var(--living-element-fire)/0.4)] px-3 text-xs font-semibold text-[oklch(var(--living-element-fire))] transition-smooth hover:bg-[oklch(var(--living-element-fire)/0.1)] disabled:opacity-40"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            {revoking ? "Revoking…" : "Revoke"}
          </button>
        ) : null}
      </div>

      {feedback === "failed" ? (
        <p
          data-ocid={`living.invitation.copy_error.${index}`}
          className="mt-1.5 text-xs text-[oklch(var(--living-element-fire))]"
        >
          Could not copy automatically. Select the link above and copy it.
        </p>
      ) : null}
    </li>
  );
}

/** A single founding seat: its link when one exists, or a create action. */
function FoundingSeatBlock({
  seat,
  label,
  index,
  link,
  creating,
  revoking,
  onCreate,
  onRevoke,
}: {
  seat: number;
  label: string;
  index: number;
  link: FoundingInvitationLink | undefined;
  creating: boolean;
  revoking: boolean;
  onCreate: () => void;
  onRevoke: (link: FoundingInvitationLink) => void;
}) {
  return (
    <div
      data-ocid={`living.invitation.seat.${seat}`}
      className="min-w-0 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.4)] p-3"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-gold-soft))] text-[oklch(var(--living-gold))]"
        >
          <ShieldCheck className="size-3.5" />
        </span>
        <p className="min-w-0 truncate text-sm font-semibold text-[oklch(var(--living-foreground))]">
          {label}
        </p>
      </div>

      {link ? (
        <ul className="mt-2">
          <LinkRow
            link={foundingLink(link.nation, link.token)}
            label={label}
            status={link.status}
            onRevoke={() => onRevoke(link)}
            revoking={revoking}
            index={index}
          />
        </ul>
      ) : (
        <button
          type="button"
          data-ocid={`living.invitation.create_founding_button.${seat}`}
          disabled={creating}
          onClick={onCreate}
          className="living-focus mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[oklch(var(--living-cyan)/0.5)] px-4 text-sm font-semibold text-[oklch(var(--living-cyan))] transition-smooth hover:bg-[oklch(var(--living-cyan-soft))] disabled:opacity-50"
        >
          {creating ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Link2 className="size-4" aria-hidden="true" />
          )}
          {creating ? "Creating…" : `Create ${label} link`}
        </button>
      )}
    </div>
  );
}

/**
 * The inline invitation card the companion shows in Living Mode. It reads the
 * caller's own invitation links from the backend — the queries are caller-scoped,
 * so it only ever shows links the person is already entitled to see. It shows
 * every invitation link in one place: the two founding seats a founding
 * authority appoints and the general membership link. It can create, copy,
 * share and revoke those links, but it never grants a permission, infers
 * authority or writes governance state: every action is the same backend call
 * the Work Mode screens use, and the backend enforces who may act.
 */
export default function InvitationLinkCard({
  nation,
  nationName,
  kind,
  onClose,
}: {
  nation: NationId;
  nationName: string;
  kind: InvitationCardFocus;
  onClose: () => void;
}) {
  const foundingLinks = useFoundingInvitationLinks(nation);
  const generalLinkQuery = useGeneralInvitationLink(nation);
  const createFounding = useCreateFoundingInvitationLink();
  const createGeneral = useCreateGeneralInvitationLink();
  const revokeFounding = useRevokeFoundingInvitationLink();
  const revokeGeneral = useRevokeGeneralInvitationLink();

  const [error, setError] = useState<string | null>(null);

  const founding = (foundingLinks.data ?? []).filter(
    (link) => link.status !== InvitationLinkStatus.revoked,
  );
  const general = generalLinkQuery.data;

  /** The live link for a seat, matched by its seat label. */
  function linkForSeat(label: string): FoundingInvitationLink | undefined {
    return founding.find((link) => link.appointmentLabel === label);
  }

  function createFoundingSeat(label: string) {
    setError(null);
    createFounding.mutate(
      { nation, appointmentLabel: label },
      {
        onError: () =>
          setError(
            `The ${label} link could not be created. You may not have authority to invite founding members.`,
          ),
      },
    );
  }

  function createGeneralLink() {
    setError(null);
    createGeneral.mutate(nation, {
      onError: () =>
        setError(
          "The membership link could not be created. You may not have authority to invite members.",
        ),
    });
  }

  function revokeFoundingLink(link: FoundingInvitationLink) {
    setError(null);
    revokeFounding.mutate(
      { nation, linkId: link.id },
      {
        onError: () =>
          setError("That link could not be revoked. Please try again."),
      },
    );
  }

  function revokeGeneralLink() {
    setError(null);
    revokeGeneral.mutate(nation, {
      onError: () =>
        setError("The membership link could not be revoked. Please try again."),
    });
  }

  const isLoading = foundingLinks.isLoading || generalLinkQuery.isLoading;

  return (
    <section
      data-ocid="living.invitation_card"
      aria-label="Invitation links"
      className="living-component living-component-live"
    >
      <div className="living-component-header">
        <span
          aria-hidden="true"
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
        >
          {kind === "founding" ? (
            <ShieldCheck className="size-4" />
          ) : (
            <Users className="size-4" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="living-component-title truncate">Invitation links</h3>
          <p className="truncate text-xs text-[oklch(var(--living-muted))]">
            {nationName}
          </p>
        </div>
        <button
          type="button"
          data-ocid="living.invitation_card.close_button"
          aria-label="Close invitation links"
          onClick={onClose}
          className="living-component-control living-focus"
        >
          <span aria-hidden="true" className="text-lg leading-none">
            ×
          </span>
        </button>
      </div>

      <div className="living-component-body space-y-3">
        <p className="text-xs leading-relaxed text-[oklch(var(--living-muted))]">
          Each founding link fills one seat and works once, for the first person
          who signs in with Internet Identity. The membership link invites
          people to join.
        </p>

        {isLoading ? (
          <p
            data-ocid="living.invitation_card.loading_state"
            className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
          >
            <Loader2
              className="size-4 motion-safe:animate-spin"
              aria-hidden="true"
            />
            Loading your links…
          </p>
        ) : (
          <div className="space-y-2">
            {FOUNDING_SEATS.map((seat, position) => (
              <FoundingSeatBlock
                key={seat.seat}
                seat={seat.seat}
                label={seat.label}
                index={position + 1}
                link={linkForSeat(seat.label)}
                creating={createFounding.isPending}
                revoking={revokeFounding.isPending}
                onCreate={() => createFoundingSeat(seat.label)}
                onRevoke={revokeFoundingLink}
              />
            ))}

            <div
              data-ocid="living.invitation.general"
              className="min-w-0 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.4)] p-3"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
                >
                  <Users className="size-3.5" />
                </span>
                <p className="min-w-0 truncate text-sm font-semibold text-[oklch(var(--living-foreground))]">
                  General membership
                </p>
              </div>

              {general ? (
                <ul className="mt-2">
                  <LinkRow
                    link={generalLink(nation, general.token)}
                    label="General membership"
                    status={general.status}
                    onRevoke={revokeGeneralLink}
                    revoking={revokeGeneral.isPending}
                    index={FOUNDING_SEATS.length + 1}
                  />
                </ul>
              ) : (
                <button
                  type="button"
                  data-ocid="living.invitation.create_general_button"
                  disabled={createGeneral.isPending}
                  onClick={createGeneralLink}
                  className="living-focus mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[oklch(var(--living-cyan)/0.5)] px-4 text-sm font-semibold text-[oklch(var(--living-cyan))] transition-smooth hover:bg-[oklch(var(--living-cyan-soft))] disabled:opacity-50"
                >
                  {createGeneral.isPending ? (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Link2 className="size-4" aria-hidden="true" />
                  )}
                  {createGeneral.isPending
                    ? "Creating…"
                    : "Create membership link"}
                </button>
              )}
            </div>
          </div>
        )}

        {error ? (
          <p
            data-ocid="living.invitation_card.error_state"
            role="alert"
            className="rounded-lg border border-[oklch(var(--living-element-fire)/0.4)] bg-[oklch(var(--living-element-fire)/0.08)] px-3 py-2 text-xs text-[oklch(var(--living-element-fire))]"
          >
            {error}
          </p>
        ) : null}

        <Link
          to="/os/members"
          hash="invite"
          data-ocid="living.invitation_card.invite_section_link"
          className="living-focus inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[oklch(var(--living-cyan))] underline-offset-4 hover:underline"
        >
          Invite collaborators or introduce someone
        </Link>
      </div>
    </section>
  );
}
