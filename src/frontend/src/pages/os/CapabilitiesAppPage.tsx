import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ShieldCheck } from "lucide-react";

import { CapabilityAvailability } from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import { osApps } from "@/components/os/appRegistry";
import { useCapabilities } from "@/hooks/useCollective";

/** Plain-language label and tone for each availability state. */
const availabilityMeta: Record<
  CapabilityAvailability,
  { label: string; tone: string }
> = {
  [CapabilityAvailability.available]: {
    label: "Available now",
    tone: "border-[oklch(var(--os2-live)/0.4)] bg-[oklch(var(--os2-live)/0.12)] text-[oklch(var(--os2-live))]",
  },
  [CapabilityAvailability.preview]: {
    label: "Preview",
    tone: "border-[oklch(var(--os2-preview)/0.4)] bg-[oklch(var(--os2-preview)/0.12)] text-[oklch(var(--os2-preview))]",
  },
  [CapabilityAvailability.unavailable]: {
    label: "Not available yet",
    tone: "border-border bg-muted text-muted-foreground",
  },
};

/** Turn a permission key such as "governance.vote" into readable words. */
function readablePermission(permission: string): string {
  const words = permission.replace(/[._-]+/g, " ").trim();
  if (words.length === 0) return "No special permission";
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Resolve the app a capability describes, so the card can link to it. */
function routeForCapability(route: string, capabilityKey: string) {
  const byRoute = osApps.find((app) => app.to === route);
  if (byRoute) return byRoute;
  return osApps.find((app) => app.key === capabilityKey);
}

export default function CapabilitiesAppPage() {
  const { data: capabilities, isLoading, isError, refetch } = useCapabilities();

  const entries = capabilities ?? [];
  const availableCount = entries.filter(
    (entry) => entry.availability === CapabilityAvailability.available,
  ).length;

  return (
    <OsAppPage appKey="capabilities">
      <header className="space-y-2">
        <p className="text-stamp text-accent">Capabilities</p>
        <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
          What the workspace can do
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Every capability, what it needs, and whether it is available today.
        </p>
        <div className="rule-accent" />
      </header>

      {isLoading ? (
        <div
          data-ocid="os.capabilities.loading_state"
          className="mt-6 grid gap-3 sm:grid-cols-2"
        >
          {Array.from({ length: 4 }, (_, i) => `capability-skeleton-${i}`).map(
            (id) => (
              <div
                key={id}
                className="h-32 animate-pulse rounded-xl border border-border bg-card"
              />
            ),
          )}
        </div>
      ) : isError ? (
        <div
          data-ocid="os.capabilities.error_state"
          className="mt-6 rounded-xl border border-border bg-card p-6 text-center"
        >
          <p className="text-sm font-medium text-foreground">
            The capability list could not be loaded.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            data-ocid="os.capabilities.retry_button"
            className="os-focus-ring mt-4 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-smooth hover:opacity-90"
          >
            Try again
          </button>
        </div>
      ) : entries.length === 0 ? (
        <div
          data-ocid="os.capabilities.empty_state"
          className="mt-6 rounded-xl border border-dashed border-border bg-card p-8 text-center"
        >
          <p className="text-sm font-medium text-foreground">
            No capabilities are registered yet.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            As the workspace grows, each app and action will appear here.
          </p>
        </div>
      ) : (
        <>
          <p
            data-ocid="os.capabilities.summary"
            className="mt-6 text-sm text-muted-foreground"
          >
            <span className="font-medium text-foreground">
              {entries.length}
            </span>{" "}
            {entries.length === 1 ? "capability" : "capabilities"} ·{" "}
            <span className="font-medium text-foreground">
              {availableCount}
            </span>{" "}
            available today
          </p>

          <ul
            data-ocid="os.capabilities.list"
            className="mt-4 grid gap-3 sm:grid-cols-2"
          >
            {entries.map((entry, index) => {
              const app = routeForCapability(entry.route, entry.capabilityKey);
              const meta = availabilityMeta[entry.availability];
              const Icon = app?.icon;
              return (
                <li
                  key={entry.capabilityKey}
                  data-ocid={`os.capabilities.item.${index + 1}`}
                  className="group flex flex-col rounded-xl border border-border bg-card p-4 transition-smooth hover:border-[oklch(var(--os2-border-strong))]"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[oklch(var(--os2-cyan-soft))] text-[oklch(var(--os2-cyan))]">
                      {Icon ? (
                        <Icon aria-hidden="true" className="size-5" />
                      ) : (
                        <ShieldCheck aria-hidden="true" className="size-5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-base font-medium text-foreground">
                        {entry.displayName}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                        {entry.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${meta.tone}`}
                    >
                      {meta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                      <ShieldCheck aria-hidden="true" className="size-3.5" />
                      {readablePermission(entry.requiredPermission)}
                    </span>
                  </div>

                  {app ? (
                    <Link
                      to={app.to}
                      data-ocid={`os.capabilities.open_link.${index + 1}`}
                      className="os-focus-ring mt-4 inline-flex min-h-[44px] items-center gap-1 self-start rounded-lg px-1 text-sm font-medium text-[oklch(var(--os2-cyan))] transition-smooth hover:underline"
                    >
                      Open {app.label}
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </OsAppPage>
  );
}
