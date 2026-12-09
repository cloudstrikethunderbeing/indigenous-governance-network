import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { nationWorkspaceExplanation, sampleNation } from "@/data/sampleNation";

/**
 * The workspace widget: a calm invitation to open the sample Nation workspace.
 * It is the desktop's single primary action and carries no statistics.
 */
export default function WorkspaceWidget() {
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <p className="text-stamp text-[oklch(var(--os2-cyan))]">
          Sample Nation
        </p>
        <h2 className="font-display text-xl font-medium tracking-tight text-[oklch(var(--os2-foreground))] md:text-2xl">
          Open the {sampleNation.name} workspace
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-[oklch(var(--os2-muted))]">
          {nationWorkspaceExplanation}
        </p>
      </div>
      <Link
        to="/os/nation"
        data-ocid="os.launch_workspace_button"
        className="os2-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[oklch(var(--os2-cyan))] px-5 py-2.5 text-sm font-semibold text-[oklch(var(--os2-ground-deep))] transition-smooth hover:opacity-90"
      >
        Open workspace
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
