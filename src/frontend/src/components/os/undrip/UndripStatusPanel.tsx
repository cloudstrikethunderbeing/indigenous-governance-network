import {
  UndripFrameworkStatus as Status,
  type UndripFrameworkStatus,
} from "@/backend";
import { Loader2, ScrollText } from "lucide-react";

import {
  frameworkResultMessage,
  useActivateUndripFramework,
  useDeactivateUndripFramework,
  useLoadUndripFramework,
} from "@/hooks/useLivingIntelligence";

import { frameworkStatusLabel } from "./undripMeta";

/**
 * The framework status card: shows whether the administrator's private UNDRIP
 * framework is loaded or active, and offers the matching action.
 */
export default function UndripStatusPanel({
  status,
  articleCount,
  isLoading,
}: {
  status: UndripFrameworkStatus | null;
  articleCount: number;
  isLoading: boolean;
}) {
  const load = useLoadUndripFramework();
  const activate = useActivateUndripFramework();
  const deactivate = useDeactivateUndripFramework();

  const current = status ?? Status.notLoaded;
  const isActive = current === Status.active;
  const isLoaded = current === Status.loaded;
  const pending = load.isPending || activate.isPending || deactivate.isPending;
  const result = load.data ?? activate.data ?? deactivate.data;

  return (
    <section
      data-ocid="undrip.status.section"
      className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 items-center justify-center rounded-xl bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
          >
            <ScrollText className="size-5" />
          </span>
          <div>
            <p className="text-xs uppercase tracking-wider text-[oklch(var(--living-muted))]">
              Framework status
            </p>
            <p
              data-ocid="undrip.status.value"
              className="font-display text-base font-medium text-[oklch(var(--living-foreground))]"
            >
              {isLoading ? "Checking…" : frameworkStatusLabel(current)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {current === Status.notLoaded ? (
            <button
              type="button"
              data-ocid="undrip.status.load_button"
              disabled={pending}
              onClick={() => load.mutate()}
              className="flex min-h-11 items-center gap-1.5 rounded-full bg-[oklch(var(--living-foreground))] px-5 text-sm font-medium text-[oklch(var(--living-surface))] transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))]"
            >
              {load.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              Load framework
            </button>
          ) : null}
          {isLoaded ? (
            <button
              type="button"
              data-ocid="undrip.status.activate_button"
              disabled={pending}
              onClick={() => activate.mutate()}
              className="flex min-h-11 items-center gap-1.5 rounded-full bg-[oklch(var(--living-cyan))] px-5 text-sm font-medium text-[oklch(var(--living-surface))] transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))]"
            >
              {activate.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              Activate
            </button>
          ) : null}
          {isActive ? (
            <button
              type="button"
              data-ocid="undrip.status.deactivate_button"
              disabled={pending}
              onClick={() => deactivate.mutate()}
              className="flex min-h-11 items-center gap-1.5 rounded-full border border-[oklch(var(--living-border-strong))] px-5 text-sm font-medium text-[oklch(var(--living-muted))] transition-colors hover:bg-[oklch(var(--living-surface))] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(var(--living-focus))]"
            >
              {deactivate.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              Deactivate
            </button>
          ) : null}
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
        {articleCount > 0
          ? `${articleCount} articles are indexed in your private framework.`
          : "The framework has not been loaded yet."}
      </p>

      {result && result.__kind__ !== "success" ? (
        <p
          data-ocid="undrip.status.error_state"
          role="alert"
          className="mt-2 text-sm text-[oklch(var(--living-intel-health-error))]"
        >
          {frameworkResultMessage(result)}
        </p>
      ) : null}
    </section>
  );
}
