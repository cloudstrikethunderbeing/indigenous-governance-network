import { useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import {
  launcherHrefFromPayload,
  launcherWording,
  parseLauncherSearch,
} from "@/components/os/launcher/launcherPrefill";
import { humanizeKey } from "@/components/os/living/payload";

/** The payload keys shown as a short summary of what will be prefilled. */
const summaryKeys = ["name", "mission", "governance", "membership", "voting"];

/**
 * The `launcherWizard` fluid component. It summarises the details shared in
 * conversation and opens the existing launcher with them as search params, so
 * the launcher wording fits the type and the fields arrive prefilled for
 * review. Opening the launcher creates nothing; the person still completes and
 * confirms the launcher themselves.
 */
export default function LauncherWizardCard({
  payload,
}: {
  payload: Array<[string, string]>;
  onSave?: () => void;
}) {
  const navigate = useNavigate();
  const href = launcherHrefFromPayload(payload);
  const prefill = parseLauncherSearch(href.split("?")[1] ?? "");
  const { isNation, noun } = launcherWording(prefill.orgType);
  const rows = summaryKeys
    .map((key) => [key, payload.find(([k]) => k === key)?.[1]?.trim() ?? ""])
    .filter(([, value]) => value.length > 0);
  const title = isNation ? "Launch your Nation" : `Set up your ${noun}`;

  return (
    <section
      data-ocid="living.component.launcher_wizard"
      aria-label={title}
      className="living-component"
    >
      <div className="living-component-header">
        <h3 className="living-component-title min-w-0 flex-1 truncate">
          {title}
        </h3>
      </div>
      <div className="living-component-body space-y-3">
        {rows.length > 0 ? (
          <dl className="space-y-1.5 text-sm">
            {rows.map(([key, value]) => (
              <div
                key={key}
                className="flex items-start justify-between gap-3 border-b border-[oklch(var(--living-border)/0.5)] pb-1.5 last:border-b-0 last:pb-0"
              >
                <dt className="min-w-0 shrink text-[oklch(var(--living-muted))]">
                  {humanizeKey(key)}
                </dt>
                <dd className="min-w-0 break-words text-right font-medium text-[oklch(var(--living-foreground))]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        <p className="text-xs leading-relaxed text-[oklch(var(--living-muted))]">
          A few simple steps. You review and edit everything, and nothing is
          created until you confirm at the end.
        </p>
        <button
          type="button"
          data-ocid="living.component.launcher_wizard.open_button"
          onClick={() => {
            void navigate({ href });
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Open the launcher
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
