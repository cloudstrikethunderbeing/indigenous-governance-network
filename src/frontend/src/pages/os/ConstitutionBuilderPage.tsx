import { Link } from "@tanstack/react-router";
import { ArrowRight, FlaskConical, ScrollText } from "lucide-react";

import OsAppPage from "@/components/os/OsAppPage";
import GuidedConstitutionDemo from "@/components/os/constitution-demo/GuidedConstitutionDemo";

/**
 * The guided "Build Your DAO Constitution" demonstration, reachable from inside
 * Governance and conversationally from the Living surface. It is a
 * self-contained, clearly-labelled demo: a visitor walks through six fictional
 * scenarios that show how governance choices become permissions, voting and
 * membership workflows, then ends at Deploy Your Own DAO. Nothing is saved and
 * no real organization is affected.
 */
export default function ConstitutionBuilderPage() {
  return (
    <OsAppPage appKey="constitution">
      <div className="flex flex-col gap-4">
        <section
          data-ocid="constitution_demo.draft_banner"
          aria-label="Draft constitution for approval"
          className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] p-4"
        >
          <div className="flex items-start gap-3">
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[oklch(var(--living-gold-soft))] text-[oklch(var(--living-gold))]"
              aria-hidden="true"
            >
              <ScrollText className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-stamp text-[oklch(var(--living-gold))]">
                <FlaskConical className="size-3.5" aria-hidden="true" />
                Demonstration · draft for approval
              </p>
              <h2 className="mt-0.5 font-display text-lg font-medium tracking-tight text-foreground">
                Your draft constitution
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                The rules below are a draft you review and approve. Nothing is
                applied, saved or activated — this is a demonstration of how
                your choices would become real governance rules.
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              to="/os/governance"
              data-ocid="constitution_demo.approve_link"
              className="os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90"
            >
              Review in Governance
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              to="/os"
              data-ocid="constitution_demo.back_to_living_link"
              className="os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-smooth hover:bg-accent/10"
            >
              Back to the conversation
            </Link>
          </div>
        </section>

        <GuidedConstitutionDemo />
      </div>
    </OsAppPage>
  );
}
