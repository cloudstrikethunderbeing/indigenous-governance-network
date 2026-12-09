import {
  PERSON_STATUS_LABELS,
  type PersonInput,
  PersonStatus,
} from "@/hooks/usePeople";
import { type FormEvent, useState } from "react";

import {
  fieldClass,
  labelClass,
  primaryButtonClass,
  quietButtonClass,
  textareaClass,
} from "./peopleUi";

const STATUS_OPTIONS = Object.values(PersonStatus);

const EMPTY: PersonInput = {
  name: "",
  context: "",
  notes: "",
  linkedObjectives: [],
  status: PersonStatus.mentioned,
};

/**
 * The form for adding or editing one person: name, context, notes, linked
 * objectives (one per line) and status. The draft lives here; the parent
 * decides what happens on submit and reopens the editor if a save fails.
 */
export default function PersonEditor({
  initial,
  idPrefix,
  ocidPrefix,
  submitLabel,
  pending = false,
  onSubmit,
  onCancel,
}: {
  initial?: PersonInput;
  idPrefix: string;
  ocidPrefix: string;
  submitLabel: string;
  pending?: boolean;
  onSubmit: (input: PersonInput) => void;
  onCancel: () => void;
}) {
  const start = initial ?? EMPTY;
  const [name, setName] = useState(start.name);
  const [context, setContext] = useState(start.context);
  const [notes, setNotes] = useState(start.notes);
  const [objectives, setObjectives] = useState(
    start.linkedObjectives.join("\n"),
  );
  const [status, setStatus] = useState<PersonStatus>(
    start.status ?? PersonStatus.mentioned,
  );

  const trimmedName = name.trim();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (trimmedName.length === 0) return;
    onSubmit({
      name: trimmedName,
      context: context.trim(),
      notes: notes.trim(),
      linkedObjectives: objectives
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
      status,
    });
  };

  return (
    <form
      data-ocid={`${ocidPrefix}.form`}
      onSubmit={handleSubmit}
      className="space-y-2.5 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.5)] p-3"
    >
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={`${idPrefix}-name`} className={labelClass}>
            Name
          </label>
          <input
            id={`${idPrefix}-name`}
            data-ocid={`${ocidPrefix}.name_input`}
            type="text"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Maya Thompson"
            className={fieldClass}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={`${idPrefix}-status`} className={labelClass}>
            Status
          </label>
          <select
            id={`${idPrefix}-status`}
            data-ocid={`${ocidPrefix}.status_select`}
            value={status}
            onChange={(event) => setStatus(event.target.value as PersonStatus)}
            className={fieldClass}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {PERSON_STATUS_LABELS[option]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-context`} className={labelClass}>
          Context
        </label>
        <input
          id={`${idPrefix}-context`}
          data-ocid={`${ocidPrefix}.context_input`}
          type="text"
          value={context}
          onChange={(event) => setContext(event.target.value)}
          placeholder="e.g. Watershed planner I met in Nanaimo"
          className={fieldClass}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-objectives`} className={labelClass}>
          Linked objectives — one per line
        </label>
        <textarea
          id={`${idPrefix}-objectives`}
          data-ocid={`${ocidPrefix}.objectives_textarea`}
          value={objectives}
          onChange={(event) => setObjectives(event.target.value)}
          rows={2}
          placeholder="e.g. Restore the salmon creek"
          className={textareaClass}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-notes`} className={labelClass}>
          Private notes
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          data-ocid={`${ocidPrefix}.notes_textarea`}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={2}
          placeholder="Only you and your Kin see these."
          className={textareaClass}
        />
      </div>
      <div className="flex flex-wrap gap-2 pt-0.5">
        <button
          type="submit"
          data-ocid={`${ocidPrefix}.save_button`}
          disabled={pending || trimmedName.length === 0}
          className={primaryButtonClass}
        >
          {pending ? "Saving…" : submitLabel}
        </button>
        <button
          type="button"
          data-ocid={`${ocidPrefix}.cancel_button`}
          onClick={onCancel}
          className={quietButtonClass}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
