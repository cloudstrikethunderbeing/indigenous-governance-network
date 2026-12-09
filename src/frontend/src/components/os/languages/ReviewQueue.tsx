import { ShieldCheck } from "lucide-react";

import type { LanguageNationId } from "@/backend";
import { LanguageEntryCard } from "@/components/os/languages/LanguageEntryCard";
import { errorText } from "@/components/os/languages/languageUi";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguageReviewQueue } from "@/hooks/useLanguages";

const SKELETONS = ["r-1", "r-2"];

/** Entries awaiting custodian review, each with its review controls open. */
export function ReviewQueue({ nationId }: { nationId: LanguageNationId }) {
  const queue = useLanguageReviewQueue(nationId);

  if (queue.isLoading) {
    return (
      <div data-ocid="languages.review.loading_state" className="space-y-3">
        {SKELETONS.map((id) => (
          <Skeleton key={id} className="h-48 w-full rounded-[1.25rem]" />
        ))}
      </div>
    );
  }
  if (queue.isError) {
    return (
      <p
        data-ocid="languages.review.error_state"
        className="text-sm text-destructive"
      >
        {errorText(queue.error, "The review queue could not be loaded.")}
      </p>
    );
  }
  const entries = queue.data ?? [];
  if (entries.length === 0) {
    return (
      <div
        data-ocid="languages.review.empty_state"
        className="sov-glass-panel flex flex-col items-center gap-2 py-8 text-center"
      >
        <ShieldCheck aria-hidden="true" className="size-6 sov-glass-muted" />
        <p className="font-display text-lg">Nothing waiting for review</p>
        <p className="sov-glass-muted text-sm">
          New contributions will appear here before the community sees them.
        </p>
      </div>
    );
  }
  return (
    <ul data-ocid="languages.review.list" className="space-y-3">
      {entries.map((entry, i) => (
        <li key={entry.id.toString()}>
          <LanguageEntryCard
            entry={entry}
            ocid={`languages.review.item.${i + 1}`}
            canReview
            reviewOpen
          />
        </li>
      ))}
    </ul>
  );
}
