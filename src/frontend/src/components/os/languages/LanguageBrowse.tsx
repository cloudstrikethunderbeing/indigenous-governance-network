import { BookOpen, Search } from "lucide-react";
import { useState } from "react";

import type { LanguageEntry, LanguageNationId } from "@/backend";
import { LanguageEntryCard } from "@/components/os/languages/LanguageEntryCard";
import { FIELD_CLASS, errorText } from "@/components/os/languages/languageUi";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useLanguageEntries,
  useMyVocabulary,
  useSaveVocabularyItem,
  useSearchLanguageEntries,
} from "@/hooks/useLanguages";

const SKELETONS = ["s-1", "s-2", "s-3"];

/** Browse and search one community's archive, filtered by language. */
export function LanguageBrowse({
  nationId,
  language,
  canReview,
}: {
  nationId: LanguageNationId;
  language: string | null;
  canReview: boolean;
}) {
  const [search, setSearch] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const searching = search.trim().length > 0;
  const all = useLanguageEntries(nationId, language ? { language } : {});
  const found = useSearchLanguageEntries(nationId, search);
  const vocabulary = useMyVocabulary();
  const save = useSaveVocabularyItem();

  const query = searching ? found : all;
  const entries: LanguageEntry[] = (query.data ?? []).filter(
    (e) => !language || e.language === language,
  );
  const savedIds = new Set(
    (vocabulary.data ?? []).map((v) => v.entryId?.toString() ?? ""),
  );

  const saveEntry = (entry: LanguageEntry) => {
    setSaveError(null);
    save.mutate(
      {
        term: entry.term,
        translation: entry.translation,
        language: entry.language,
        entryId: entry.id,
      },
      {
        onError: (e) =>
          setSaveError(errorText(e, "That word could not be saved.")),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Search words, translations and meanings"
          placeholder="Search words, translations, meanings"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${FIELD_CLASS} rounded-full pl-9`}
          data-ocid="languages.search_input"
        />
      </div>

      {saveError ? (
        <p
          role="alert"
          data-ocid="languages.save.error_state"
          className="text-sm text-destructive"
        >
          {saveError}
        </p>
      ) : null}

      {query.isLoading ? (
        <div data-ocid="languages.entries.loading_state" className="space-y-3">
          {SKELETONS.map((id) => (
            <Skeleton key={id} className="h-40 w-full rounded-[1.25rem]" />
          ))}
        </div>
      ) : query.isError ? (
        <p
          data-ocid="languages.entries.error_state"
          className="text-sm text-destructive"
        >
          {errorText(
            query.error,
            "The archive could not be loaded. Try again.",
          )}
        </p>
      ) : entries.length === 0 ? (
        <div
          data-ocid="languages.entries.empty_state"
          className="sov-glass-panel flex flex-col items-center gap-2 py-8 text-center"
        >
          <BookOpen aria-hidden="true" className="size-6 sov-glass-muted" />
          <p className="font-display text-lg">
            {searching ? "No matching words" : "No words shared yet"}
          </p>
          <p className="sov-glass-muted text-sm">
            {searching
              ? "Try another spelling or a word in English."
              : "Contribute the first word, with the speaker's consent."}
          </p>
        </div>
      ) : (
        <ul data-ocid="languages.entries.list" className="space-y-3">
          {entries.map((entry, i) => (
            <li key={entry.id.toString()}>
              <LanguageEntryCard
                entry={entry}
                ocid={`languages.entry.item.${i + 1}`}
                canReview={canReview}
                saved={savedIds.has(entry.id.toString())}
                onSave={() => saveEntry(entry)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
