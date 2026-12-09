import {
  type PeopleSuggestion,
  type PersonInput,
  PersonStatus,
  peopleResultMessage,
  useConfirmPeopleSuggestion,
  useDismissPeopleSuggestion,
} from "@/hooks/usePeople";
import { Check, PencilLine, Sparkles, X } from "lucide-react";
import { useState } from "react";

import PersonEditor from "./PersonEditor";
import {
  actionMessage,
  eyebrowClass,
  noticeClass,
  primaryButtonClass,
  quietButtonClass,
} from "./peopleUi";

/**
 * Kin's pending People suggestions. Nothing is saved until the person presses
 * Save (optionally after editing); Dismiss discards the suggestion.
 */
export default function PeopleSuggestions({
  suggestions,
}: {
  suggestions: PeopleSuggestion[];
}) {
  const confirm = useConfirmPeopleSuggestion();
  const dismiss = useDismissPeopleSuggestion();
  const [editingId, setEditingId] = useState<bigint | null>(null);
  const [retryInput, setRetryInput] = useState<PersonInput | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (suggestions.length === 0) {
    return notice ? (
      <p
        data-ocid="people.suggestions.notice"
        aria-live="polite"
        className={`${noticeClass} mb-3`}
      >
        {notice}
      </p>
    ) : null;
  }

  const save = (suggestion: PeopleSuggestion, edits: PersonInput | null) => {
    setEditingId(null);
    setRetryInput(null);
    const reopen = (message: string) => {
      setNotice(message);
      if (edits) {
        setRetryInput(edits);
        setEditingId(suggestion.id);
      }
    };
    confirm.mutate(
      { suggestionId: suggestion.id, edits },
      {
        onSuccess: (result) => {
          const message = peopleResultMessage(result);
          if (message) reopen(message);
          else setNotice(`${suggestion.name} saved to your People.`);
        },
        onError: () => reopen("That suggestion could not be saved. Try again."),
      },
    );
  };

  const handleDismiss = (suggestion: PeopleSuggestion) => {
    dismiss.mutate(suggestion.id, {
      onSuccess: (result) => setNotice(actionMessage(result)),
      onError: () =>
        setNotice("That suggestion could not be dismissed. Try again."),
    });
  };

  return (
    <div data-ocid="people.suggestions.section" className="mb-4">
      <p className={`${eyebrowClass} flex items-center gap-1.5`}>
        <Sparkles
          className="size-3 text-[oklch(var(--sov-prov-illustration))]"
          aria-hidden="true"
        />
        Kin suggests — nothing is saved until you choose
      </p>
      <ul className="mt-2 divide-y divide-[oklch(var(--living-border))] overflow-hidden rounded-xl border border-dashed border-[oklch(var(--sov-prov-illustration)/0.5)]">
        {suggestions.map((suggestion, index) => {
          const position = index + 1;
          const editing = editingId === suggestion.id;
          return (
            <li
              key={suggestion.id.toString()}
              data-ocid={`people.suggestions.item.${position}`}
              className="p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="min-w-0 flex-1 break-words font-display text-sm font-medium text-[oklch(var(--living-foreground))]">
                  {suggestion.name}
                </p>
                <span className="sov-provenance" data-kind="illustration">
                  Suggestion
                </span>
              </div>
              {suggestion.context ? (
                <p className="mt-1 break-words text-sm text-[oklch(var(--living-muted))]">
                  {suggestion.context}
                </p>
              ) : null}
              {suggestion.reason ? (
                <p className="mt-1 break-words text-xs italic text-[oklch(var(--living-faint))]">
                  Why: {suggestion.reason}
                </p>
              ) : null}

              {editing ? (
                <div className="mt-3">
                  <PersonEditor
                    initial={
                      retryInput ?? {
                        name: suggestion.name,
                        context: suggestion.context,
                        notes: "",
                        linkedObjectives: [],
                        status: PersonStatus.mentioned,
                      }
                    }
                    idPrefix={`suggestion-${suggestion.id.toString()}`}
                    ocidPrefix={`people.suggestions.editor.${position}`}
                    submitLabel="Save person"
                    pending={confirm.isPending}
                    onSubmit={(input) => save(suggestion, input)}
                    onCancel={() => {
                      setEditingId(null);
                      setRetryInput(null);
                    }}
                  />
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-ocid={`people.suggestions.save_button.${position}`}
                    onClick={() => save(suggestion, null)}
                    disabled={confirm.isPending}
                    className={primaryButtonClass}
                  >
                    <Check className="size-4" aria-hidden="true" />
                    Save
                  </button>
                  <button
                    type="button"
                    data-ocid={`people.suggestions.edit_button.${position}`}
                    onClick={() => {
                      setRetryInput(null);
                      setEditingId(suggestion.id);
                    }}
                    className={quietButtonClass}
                  >
                    <PencilLine className="size-4" aria-hidden="true" />
                    Edit first
                  </button>
                  <button
                    type="button"
                    data-ocid={`people.suggestions.dismiss_button.${position}`}
                    onClick={() => handleDismiss(suggestion)}
                    disabled={dismiss.isPending}
                    className={quietButtonClass}
                  >
                    <X className="size-4" aria-hidden="true" />
                    Dismiss
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {notice ? (
        <p
          data-ocid="people.suggestions.notice"
          aria-live="polite"
          className={noticeClass}
        >
          {notice}
        </p>
      ) : null}
    </div>
  );
}
