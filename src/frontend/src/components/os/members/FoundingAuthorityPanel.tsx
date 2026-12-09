import { Link } from "@tanstack/react-router";
import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";

import type { FoundingInvitationSummary, Nation } from "@/backend";
import {
  invitationErrorMessage,
  useFoundingInvitationSummary,
} from "@/hooks/useInvitations";

import { inviteFieldClass, inviteLabelClass } from "./inviteUi";

const SUMMARY_ROWS: {
  key: keyof Omit<FoundingInvitationSummary, "nation">;
  label: string;
}[] = [
  { key: "acceptedAppointments", label: "Seats accepted" },
  { key: "pendingAppointments", label: "Seats waiting" },
  { key: "activeLinks", label: "Open links" },
  { key: "acceptedLinks", label: "Links used" },
  { key: "expiredLinks", label: "Links expired" },
  { key: "revokedLinks", label: "Links withdrawn" },
];

/**
 * Founding authority: a read-only view of founding invitation counts. Sending
 * and accepting founding seats stays in the existing founding council flow.
 */
export default function FoundingAuthorityPanel({
  nations,
}: {
  nations: Nation[];
}) {
  const own = useMemo(() => nations.filter((n) => !n.isSample), [nations]);
  const [selected, setSelected] = useState<string | null>(null);
  const nation =
    own.find((n) => n.id.toString() === selected) ?? own[0] ?? null;
  const summary = useFoundingInvitationSummary(nation?.id ?? null);
  const counts = summary.data ?? null;

  return (
    <div className="space-y-4" data-ocid="invite.founding.panel">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-primary"
        >
          <ShieldCheck className="size-5" />
        </span>
        <div className="min-w-0">
          <h4 className="font-display text-lg text-foreground">
            Founding authority
          </h4>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Founding seats carry governance authority, so they have their own
            careful process. Each person accepts independently with Internet
            Identity.
          </p>
        </div>
      </div>

      {own.length === 0 ? (
        <p
          data-ocid="invite.founding.empty_state"
          className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground"
        >
          You haven't started an organization. Founding invitations only apply
          once you launch one — you never need to, to invite people.
        </p>
      ) : (
        <>
          {own.length > 1 ? (
            <div>
              <label
                htmlFor="invite-founding-nation"
                className={inviteLabelClass}
              >
                Organization
              </label>
              <select
                id="invite-founding-nation"
                data-ocid="invite.founding.select"
                value={nation?.id.toString() ?? ""}
                onChange={(event) => setSelected(event.target.value)}
                className={inviteFieldClass}
              >
                {own.map((n) => (
                  <option key={n.id.toString()} value={n.id.toString()}>
                    {n.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {summary.isLoading ? (
            <p
              data-ocid="invite.founding.loading_state"
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Loading founding seats…
            </p>
          ) : summary.isError ? (
            <p
              data-ocid="invite.founding.error_state"
              className="text-sm text-muted-foreground"
            >
              {invitationErrorMessage(summary.error)}
            </p>
          ) : counts ? (
            <dl
              data-ocid="invite.founding.summary"
              aria-label={`Founding invitations for ${nation?.name ?? "organization"}`}
              className="grid grid-cols-2 gap-2 sm:grid-cols-3"
            >
              {SUMMARY_ROWS.map((row) => (
                <div key={row.key} className="rounded-lg bg-muted px-3 py-2">
                  <dt className="text-xs text-muted-foreground">{row.label}</dt>
                  <dd className="font-display text-xl text-foreground">
                    {counts[row.key].toString()}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </>
      )}

      <Link
        to="/os/launcher"
        data-ocid="invite.founding.open_link"
        className="os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-smooth hover:bg-muted"
      >
        Open founding invitations
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
