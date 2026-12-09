import { Skeleton } from "@/components/ui/skeleton";

import type { LanguageEntryId } from "@/backend";
import { errorText, formatWhen } from "@/components/os/languages/languageUi";
import { useLanguageEntryHistory } from "@/hooks/useLanguages";

/** The correction and review history of one entry, newest first. */
export function EntryHistory({
  id,
  ocid,
}: {
  id: LanguageEntryId;
  ocid: string;
}) {
  const history = useLanguageEntryHistory(id);

  if (history.isLoading) {
    return (
      <div data-ocid={`${ocid}.loading_state`} className="w-full space-y-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    );
  }
  if (history.isError) {
    return (
      <p data-ocid={`${ocid}.error_state`} className="text-sm text-destructive">
        {errorText(history.error, "The history could not be loaded.")}
      </p>
    );
  }
  const events = [...(history.data ?? [])].reverse();
  if (events.length === 0) {
    return (
      <p data-ocid={`${ocid}.empty_state`} className="sov-glass-muted text-sm">
        No changes yet — this entry is as it was first shared.
      </p>
    );
  }
  return (
    <ol data-ocid={`${ocid}.list`} className="w-full space-y-3 text-left">
      {events.map((event, i) => (
        <li
          key={`${event.at.toString()}-${event.by.toString()}`}
          data-ocid={`${ocid}.item.${i + 1}`}
          className="border-l-2 border-border pl-3 text-sm"
        >
          <p className="sov-glass-muted text-xs">{formatWhen(event.at)}</p>
          <p className="break-words">
            Before: <span className="font-medium">{event.previousTerm}</span>
            {event.previousTranslation ? ` — ${event.previousTranslation}` : ""}
          </p>
          {event.note ? (
            <p className="sov-glass-muted break-words">“{event.note}”</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
