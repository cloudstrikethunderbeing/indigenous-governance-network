import {
  Check,
  Copy,
  Link2,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

import { InvitationLinkStatus } from "@/backend";
import type { NationId } from "@/backend";
import { formatDate } from "@/components/os/governance/activity/activityLabels";
import {
  useCreateGeneralInvitationLink,
  useGeneralInvitationLink,
  useRevokeGeneralInvitationLink,
} from "@/components/os/governance/members/useJoinRequests";

/** Build the shareable URL for a general invitation token. */
function buildInviteUrl(nation: NationId, token: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/os/membership-invitation?nation=${nation.toString()}&token=${encodeURIComponent(token)}`;
}

/**
 * The organization's reusable general membership invitation link. An
 * authorized administrator can create one link, copy or share it with anyone,
 * and revoke it. The card states plainly that opening the link only starts a
 * request — the constitution's approvals still decide who joins. Revoking asks
 * for an explicit confirmation that describes what it does.
 */
export default function GeneralInvitationLinkCard({
  nationId,
  canManage,
  readOnly,
}: {
  nationId: NationId;
  canManage: boolean;
  readOnly: boolean;
}) {
  const linkQuery = useGeneralInvitationLink(nationId);
  const createLink = useCreateGeneralInvitationLink();
  const revokeLink = useRevokeGeneralInvitationLink();

  const [copied, setCopied] = useState(false);
  const [confirmingRevoke, setConfirmingRevoke] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const link = linkQuery.data ?? null;
  const isActive = link?.status === InvitationLinkStatus.active;
  const inviteUrl = useMemo(
    () => (link && isActive ? buildInviteUrl(nationId, link.token) : ""),
    [link, isActive, nationId],
  );

  async function handleCopy() {
    if (!inviteUrl) return;
    setError(null);
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Copying did not work. Select the link and copy it by hand.");
    }
  }

  async function handleShare() {
    if (!inviteUrl) return;
    setError(null);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Join our organization",
          text: "Use this link to ask to join us.",
          url: inviteUrl,
        });
        return;
      } catch {
        // The person dismissed the share sheet — fall back to copying.
      }
    }
    await handleCopy();
  }

  function handleCreate() {
    setError(null);
    createLink.mutate(nationId, {
      onError: () =>
        setError("The link could not be created. Please try again."),
    });
  }

  function handleRevoke() {
    setError(null);
    revokeLink.mutate(nationId, {
      onSuccess: () => setConfirmingRevoke(false),
      onError: () =>
        setError("The link could not be revoked. Please try again."),
    });
  }

  return (
    <section
      data-ocid="os.governance.members.invitation_link_panel"
      aria-label="General membership invitation link"
      className="shell-panel space-y-4 p-4"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent"
        >
          <Link2 className="size-4" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-semibold text-foreground">
            Invitation link
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            One link you can share with more than one person. Each person who
            opens it starts their own request to join.
          </p>
        </div>
      </div>

      <p
        data-ocid="os.governance.members.invitation_link_approval_notice"
        className="flex items-start gap-2 rounded-md border border-border bg-muted/40 px-3 py-2.5 text-xs leading-relaxed text-foreground"
      >
        <ShieldCheck
          className="mt-0.5 size-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <span>
          Opening the link only starts a request. Every person still goes
          through the same approval process your organization already uses
          before they become a member.
        </span>
      </p>

      {error ? (
        <p
          data-ocid="os.governance.members.invitation_link_error"
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      {linkQuery.isLoading ? (
        <p
          data-ocid="os.governance.members.invitation_link_loading"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2
            className="size-4 motion-safe:animate-spin"
            aria-hidden="true"
          />
          Checking the link…
        </p>
      ) : isActive && link ? (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="general-invite-url"
              className="block text-xs font-medium text-muted-foreground"
            >
              Your invitation link
            </label>
            <input
              id="general-invite-url"
              data-ocid="os.governance.members.invitation_link_input"
              type="text"
              readOnly
              value={inviteUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="os-focus-ring w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs text-foreground"
            />
            <p className="text-xs text-muted-foreground">
              Created {formatDate(link.timestamp)}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              data-ocid="os.governance.members.invitation_link_copy_button"
              onClick={() => void handleCopy()}
              className="os-focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90"
            >
              {copied ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy link"}
            </button>
            <button
              type="button"
              data-ocid="os.governance.members.invitation_link_share_button"
              onClick={() => void handleShare()}
              className="os-focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-input bg-card px-4 py-3 text-sm font-semibold text-foreground transition-smooth hover:border-accent hover:bg-accent/10"
            >
              <Link2 className="size-4" aria-hidden="true" />
              Share
            </button>
          </div>

          {canManage && !readOnly ? (
            confirmingRevoke ? (
              <div
                data-ocid="os.governance.members.invitation_link_confirm"
                className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3"
              >
                <p className="text-sm leading-relaxed text-foreground">
                  Revoking this link stops anyone new from using it to ask to
                  join. People who already asked are not affected, and you can
                  create a new link later.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    data-ocid="os.governance.members.invitation_link_confirm_button"
                    disabled={revokeLink.isPending}
                    onClick={handleRevoke}
                    className="os-focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-destructive px-4 py-3 text-sm font-semibold text-destructive-foreground transition-smooth hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {revokeLink.isPending ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Trash2 className="size-4" aria-hidden="true" />
                    )}
                    Yes, revoke the link
                  </button>
                  <button
                    type="button"
                    data-ocid="os.governance.members.invitation_link_cancel_button"
                    disabled={revokeLink.isPending}
                    onClick={() => setConfirmingRevoke(false)}
                    className="os-focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-input bg-card px-4 py-3 text-sm font-semibold text-foreground transition-smooth hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <X className="size-4" aria-hidden="true" />
                    Keep the link
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                data-ocid="os.governance.members.invitation_link_revoke_button"
                onClick={() => setConfirmingRevoke(true)}
                className="os-focus-ring inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-input bg-card px-4 py-3 text-sm font-semibold text-foreground transition-smooth hover:border-destructive/60 hover:bg-destructive/10"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Revoke link
              </button>
            )
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          <p
            data-ocid="os.governance.members.invitation_link_empty"
            className="text-sm leading-relaxed text-muted-foreground"
          >
            {link?.status === InvitationLinkStatus.revoked
              ? "The last link was revoked. Create a new one to invite people again."
              : "No invitation link yet. Create one to share with people you want to invite."}
          </p>
          {canManage && !readOnly ? (
            <button
              type="button"
              data-ocid="os.governance.members.invitation_link_create_button"
              disabled={createLink.isPending}
              onClick={handleCreate}
              className="os-focus-ring inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {createLink.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Link2 className="size-4" aria-hidden="true" />
              )}
              Create invitation link
            </button>
          ) : (
            <p className="text-xs text-muted-foreground">
              Only someone with permission to manage members can create an
              invitation link.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
