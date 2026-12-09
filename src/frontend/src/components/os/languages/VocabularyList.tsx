import { BookmarkPlus, Plus, Trash2 } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";

import type { SavedVocabularyInput } from "@/backend";
import {
  FIELD_CLASS,
  errorText,
  formatWhen,
} from "@/components/os/languages/languageUi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useMyVocabulary,
  useRemoveVocabularyItem,
  useSaveVocabularyItem,
} from "@/hooks/useLanguages";

const SKELETONS = ["v-1", "v-2", "v-3"];
const EMPTY = { term: "", translation: "", language: "" };

/** Add a word to the caller's own list. Personal only; never shared. */
function AddWordForm() {
  const save = useSaveVocabularyItem();
  const [draft, setDraft] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const ready = draft.term.trim() !== "" && draft.language.trim() !== "";

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!ready) return;
    const captured = draft;
    const input: SavedVocabularyInput = {
      term: captured.term.trim(),
      translation: captured.translation.trim(),
      language: captured.language.trim(),
    };
    setError(null);
    setDraft({ ...EMPTY, language: captured.language });
    save.mutate(input, {
      onError: (err) => {
        setError(errorText(err, "That word could not be saved."));
        setDraft((current) =>
          current.term === "" && current.translation === ""
            ? captured
            : current,
        );
      },
    });
  };

  return (
    <form
      onSubmit={onSubmit}
      data-ocid="languages.words.add.panel"
      className="sov-glass-panel space-y-3"
    >
      <p className="font-medium">Add a word</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="vocab-term">Word</Label>
          <Input
            id="vocab-term"
            value={draft.term}
            onChange={(e) => setDraft((d) => ({ ...d, term: e.target.value }))}
            className={FIELD_CLASS}
            data-ocid="languages.words.term.input"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="vocab-translation">Meaning (optional)</Label>
          <Input
            id="vocab-translation"
            value={draft.translation}
            onChange={(e) =>
              setDraft((d) => ({ ...d, translation: e.target.value }))
            }
            className={FIELD_CLASS}
            data-ocid="languages.words.translation.input"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="vocab-language">Language</Label>
          <Input
            id="vocab-language"
            value={draft.language}
            onChange={(e) =>
              setDraft((d) => ({ ...d, language: e.target.value }))
            }
            className={FIELD_CLASS}
            data-ocid="languages.words.language.input"
          />
        </div>
      </div>
      {error ? (
        <p
          role="alert"
          data-ocid="languages.words.add.error_state"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={save.isPending || !ready}
        className="min-h-11 w-full rounded-full sm:w-auto"
        data-ocid="languages.words.add_button"
      >
        <Plus aria-hidden="true" /> Save to My words
      </Button>
    </form>
  );
}

/** The caller's own saved words: add, view and remove. */
export function VocabularyList() {
  const vocabulary = useMyVocabulary();
  const remove = useRemoveVocabularyItem();
  const [error, setError] = useState<string | null>(null);

  let list: ReactNode;
  if (vocabulary.isLoading) {
    list = (
      <div data-ocid="languages.words.loading_state" className="space-y-2">
        {SKELETONS.map((id) => (
          <Skeleton key={id} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    );
  } else if (vocabulary.isError) {
    list = (
      <p
        data-ocid="languages.words.error_state"
        className="text-sm text-destructive"
      >
        {errorText(vocabulary.error, "Your words could not be loaded.")}
      </p>
    );
  } else if ((vocabulary.data ?? []).length === 0) {
    list = (
      <div
        data-ocid="languages.words.empty_state"
        className="sov-glass-panel flex flex-col items-center gap-2 py-8 text-center"
      >
        <BookmarkPlus aria-hidden="true" className="size-6 sov-glass-muted" />
        <p className="font-display text-lg">No saved words yet</p>
        <p className="sov-glass-muted text-sm">
          Add a word above, or tap the bookmark on any word to keep it here.
        </p>
      </div>
    );
  } else {
    list = (
      <div className="sov-glass-panel space-y-2">
        {error ? (
          <p
            role="alert"
            data-ocid="languages.words.remove.error_state"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}
        <ul data-ocid="languages.words.list" className="divide-y divide-border">
          {(vocabulary.data ?? []).map((item, i) => (
            <li
              key={item.id.toString()}
              data-ocid={`languages.words.item.${i + 1}`}
              className="flex items-center gap-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-lg">{item.term}</p>
                <p className="sov-glass-muted truncate text-sm">
                  {item.translation || "No translation"} · {item.language} ·{" "}
                  {formatWhen(item.savedAt)}
                </p>
              </div>
              <button
                type="button"
                className="sov-lex-action"
                aria-label={`Remove ${item.term} from My words`}
                disabled={remove.isPending && remove.variables === item.id}
                data-ocid={`languages.words.delete_button.${i + 1}`}
                onClick={() => {
                  setError(null);
                  remove.mutate(item.id, {
                    onError: (e) =>
                      setError(errorText(e, "That word could not be removed.")),
                  });
                }}
              >
                <Trash2 />
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <AddWordForm />
      {list}
    </div>
  );
}
