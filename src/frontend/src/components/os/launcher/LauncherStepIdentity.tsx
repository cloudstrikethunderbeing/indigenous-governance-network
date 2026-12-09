import { useEffect } from "react";

import {
  matchGovernance,
  prefillDraftPatch,
  useLauncherPrefill,
} from "@/components/os/launcher/launcherPrefill";
import type { LauncherDraft } from "@/components/os/launcher/launcherTypes";
import { useGovernanceModelOptions } from "@/hooks/useSovereign";

/**
 * Step one — name the organization. Captures the name, a short description and
 * the region. Every field is a plain text input with a visible label, so the
 * step is usable without any blockchain knowledge. The wording fits the type
 * the launcher was opened for, and any provided details prefill these fields
 * once for the person to review and edit.
 */
export default function LauncherStepIdentity({
  draft,
  onChange,
}: {
  draft: LauncherDraft;
  onChange: (patch: Partial<LauncherDraft>) => void;
}) {
  const { prefill, wording, applied } = useLauncherPrefill();
  const governance = useGovernanceModelOptions();
  const governanceOptions = governance.data;

  // Apply the provided details once; later edits are the person's own.
  useEffect(() => {
    if (applied.fields) return;
    applied.fields = true;
    const patch = prefillDraftPatch(prefill);
    if (Object.keys(patch).length > 0) onChange(patch);
  }, [applied, prefill, onChange]);

  // The governance model is matched once the available models are known.
  useEffect(() => {
    if (applied.governance || !governanceOptions) return;
    applied.governance = true;
    const modelKey = matchGovernance(prefill.governance, governanceOptions);
    if (modelKey) onChange({ governanceModelKey: modelKey });
  }, [applied, prefill.governance, governanceOptions, onChange]);

  const prefilled =
    prefill.name.length > 0 ||
    prefill.mission.length > 0 ||
    prefill.governance.length > 0 ||
    prefill.membership.length > 0 ||
    prefill.voting.length > 0;
  const { isNation, noun, nounTitle } = wording;

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h3 className="font-display text-xl font-medium tracking-tight text-foreground">
          {isNation
            ? "Name your Nation or organization"
            : `Set up your ${noun}`}
        </h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {isNation
            ? "This is how your community will see itself across the workspace. You can change it later in Nation Settings."
            : `Start with a name. This is how your ${noun} will see itself across the workspace, and you can change it later in Settings.`}
        </p>
      </div>

      {prefilled ? (
        <p
          data-ocid="os.launcher.prefill_notice"
          className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground"
        >
          We filled in what you shared. Review and edit anything before you
          continue — nothing is created until you launch.
        </p>
      ) : null}

      <div className="space-y-2">
        <label
          htmlFor="launcher-name"
          className="block text-sm font-medium text-foreground"
        >
          {isNation ? "Nation or organization name" : `${nounTitle} name`}
        </label>
        <input
          id="launcher-name"
          data-ocid="os.launcher.name_input"
          type="text"
          value={draft.name}
          maxLength={80}
          onChange={(event) => onChange({ name: event.target.value })}
          placeholder={wording.namePlaceholder}
          className="min-h-[44px] w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground transition-smooth placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="launcher-description"
          className="block text-sm font-medium text-foreground"
        >
          Short description
        </label>
        <textarea
          id="launcher-description"
          data-ocid="os.launcher.description_input"
          value={draft.shortDescription}
          maxLength={240}
          rows={3}
          onChange={(event) =>
            onChange({ shortDescription: event.target.value })
          }
          placeholder={
            isNation
              ? "One or two sentences about what your community does."
              : `One or two sentences about what your ${noun} does.`
          }
          className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground transition-smooth placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <p className="text-xs text-muted-foreground">
          {draft.shortDescription.length}/240 characters
        </p>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="launcher-region"
          className="block text-sm font-medium text-foreground"
        >
          Region
        </label>
        <input
          id="launcher-region"
          data-ocid="os.launcher.region_input"
          type="text"
          value={draft.region}
          maxLength={80}
          onChange={(event) => onChange({ region: event.target.value })}
          placeholder="e.g. Pacific Northwest"
          className="min-h-[44px] w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground transition-smooth placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <p className="text-xs text-muted-foreground">
          {isNation
            ? "Your region is used only to describe your Nation. It never selects a wallpaper or implies a cultural identity."
            : `Your region is used only to describe your ${noun}. It never selects a wallpaper or implies a cultural identity.`}
        </p>
      </div>
    </div>
  );
}
