import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { ScrollText } from "lucide-react";

import { useIsCallerAdmin } from "@/hooks/useQueries";

/**
 * The UNDRIP knowledge page at /os/undrip. This foundation registers the route
 * and its administrator-gated navigation entry; the page body is implemented by
 * a separate page task. Until then it states plainly what the surface is and
 * who may open it, so the route is never a dead end.
 */
export default function UndripPage() {
  const { isAuthenticated } = useInternetIdentity();
  const adminQuery = useIsCallerAdmin();
  const isAdmin = adminQuery.data === true;

  return (
    <div
      data-ocid="page.undrip"
      className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-8"
    >
      <header className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-11 items-center justify-center rounded-2xl bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
        >
          <ScrollText className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-xl font-medium tracking-tight text-[oklch(var(--living-foreground))]">
            UNDRIP Knowledge
          </h1>
          <p className="text-sm text-[oklch(var(--living-muted))]">
            The indexed framework of all 46 UNDRIP articles.
          </p>
        </div>
      </header>

      {!isAuthenticated ? (
        <p
          data-ocid="undrip.sign_in_required"
          className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
        >
          Sign in as an administrator to open the UNDRIP knowledge framework.
        </p>
      ) : !isAdmin ? (
        <p
          data-ocid="undrip.not_authorised"
          className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
        >
          The UNDRIP knowledge framework is available to administrators only.
        </p>
      ) : (
        <p
          data-ocid="undrip.placeholder"
          className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4 text-sm leading-relaxed text-[oklch(var(--living-muted))]"
        >
          The UNDRIP knowledge framework is being prepared.
        </p>
      )}
    </div>
  );
}
