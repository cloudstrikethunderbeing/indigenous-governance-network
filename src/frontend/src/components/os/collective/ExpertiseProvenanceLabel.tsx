import { BadgeCheck, Bot, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { ExpertiseProvenance } from "@/backend";
import { cn } from "@/lib/utils";

interface ProvenanceMeta {
  label: string;
  /** Plain-language explanation of what the label means. */
  hint: string;
  icon: LucideIcon;
  /** Token classes for the pill surface and text. */
  className: string;
}

const provenanceMeta: Record<ExpertiseProvenance, ProvenanceMeta> = {
  [ExpertiseProvenance.verified]: {
    label: "Verified",
    hint: "Confirmed by a partner institution.",
    icon: BadgeCheck,
    className:
      "border-[oklch(var(--os2-live)/0.4)] bg-[oklch(var(--os2-live)/0.12)] text-[oklch(var(--os2-live))]",
  },
  [ExpertiseProvenance.selfReported]: {
    label: "Self-reported",
    hint: "Added by the member, not independently checked.",
    icon: UserRound,
    className:
      "border-[oklch(var(--os2-border-strong))] bg-[oklch(var(--os2-surface-raised))] text-[oklch(var(--os2-muted))]",
  },
  [ExpertiseProvenance.aiSuggested]: {
    label: "AI-suggested",
    hint: "Suggested by the assistant and awaiting a person's confirmation.",
    icon: Bot,
    className:
      "border-[oklch(var(--os2-violet)/0.4)] bg-[oklch(var(--os2-violet)/0.12)] text-[oklch(var(--os2-violet))]",
  },
};

/**
 * The provenance label for one expertise entry. Verified, self-reported and
 * AI-suggested expertise are always shown as distinct, so a reader can tell
 * how much to trust a claim at a glance.
 */
export default function ExpertiseProvenanceLabel({
  provenance,
  className,
}: {
  provenance: ExpertiseProvenance;
  className?: string;
}) {
  const meta = provenanceMeta[provenance];
  const Icon = meta.icon;
  return (
    <span
      data-ocid={`collective.provenance.${provenance}`}
      title={meta.hint}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.7rem] font-medium",
        meta.className,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
