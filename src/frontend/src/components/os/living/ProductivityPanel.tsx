import {
  ActivityAction,
  type ActivityEntry,
  Cadence,
  type DeliveryStatus,
  type Note,
  ObjectiveState,
  type PersonalTask,
  type QuietHours,
  type RecurringObjective,
  type ScheduledItem,
  ScheduledKind,
} from "@/backend";
import { Switch } from "@/components/ui/switch";
import {
  dateToTimestamp,
  dateToZonedInputValue,
  displayTimeZone,
  formatWhenInZone,
  isQuietHoursActive,
  timestampToDate,
  useCancelRecurringObjective,
  useCancelScheduledItem,
  useCheckInRecurringObjective,
  useCompletePersonalTask,
  useCreateNote,
  useCreatePersonalTask,
  useCreateRecurringObjective,
  useCreateScheduledItem,
  useDeleteNote,
  useDeletePersonalTask,
  useDismissScheduledItem,
  useMyActivity,
  useMyEmailDeliveryAvailability,
  useMyNotes,
  useMyObjectiveCheckIns,
  useMyPersonalTasks,
  useMyQuietHours,
  useMyRecurringObjectives,
  useMyScheduledItems,
  useMyTimeZone,
  useRescheduleScheduledItem,
  useSetMyQuietHours,
  useSnoozeScheduledItem,
  useUpdateNote,
  useUpdatePersonalTask,
  zoneOffsetMinutes,
  zonedInputValueToDate,
} from "@/hooks/useProductivity";
import { Check, Circle, Loader2, X } from "lucide-react";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

/**
 * SOV — personal productivity panel: notes, tasks, reminders (reminders,
 * alarms, appointments), recurring objectives, activity and quiet hours.
 * One emergent surface; the view switches in place.
 */
export type ProductivityView =
  | "reminders"
  | "tasks"
  | "notes"
  | "objectives"
  | "quietHours"
  | "activity";

export interface ProductivityPanelProps {
  /** The view the panel opens on. */
  view: ProductivityView;
  /** Switch to another view inside the same panel. */
  onViewChange: (view: ProductivityView) => void;
  /** Close the panel and return to the calm canvas. */
  onClose: () => void;
}

const TITLES: Record<ProductivityView, string> = {
  reminders: "Reminders",
  tasks: "Tasks",
  notes: "Notes",
  objectives: "Objectives",
  quietHours: "Quiet hours",
  activity: "Activity",
};
const ORDER: ProductivityView[] = [
  "reminders",
  "tasks",
  "notes",
  "objectives",
  "activity",
  "quietHours",
];

/* ------------------------------------------------------------------ */
/* Shared pieces                                                        */
/* ------------------------------------------------------------------ */

const fieldClass =
  "min-h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-smooth hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const quietBtn =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-border px-3.5 text-sm font-medium text-foreground transition-smooth hover:bg-muted active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : "Something went wrong. Try again.";
}

function formatWhen(ts: bigint | undefined): string {
  if (ts === undefined) return "";
  const d = timestampToDate(ts);
  if (!d) return "Unknown time";
  return formatWhenInZone(d);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Date and time inputs for `d`, read in the saved zone. */
function toInputs(d: Date): { date: string; time: string } {
  const [date, time] = dateToZonedInputValue(d, displayTimeZone()).split("T");
  return { date, time };
}
/** The instant named by date and time inputs in the saved zone. */
function fromInputs(date: string, time: string): Date | null {
  if (!date || !time) return null;
  return zonedInputValueToDate(`${date}T${time}`, displayTimeZone());
}
function inOneHour(): { date: string; time: string } {
  const { date, time } = toInputs(new Date(Date.now() + 60 * 60 * 1000));
  return { date, time: `${time.slice(0, 2)}:00` };
}

function ErrorLine({
  message,
  ocid,
}: { message: string | null; ocid: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-destructive" data-ocid={ocid}>
      {message}
    </p>
  );
}

function ListState({
  isLoading,
  isError,
  isEmpty,
  empty,
  ocid,
  onRetry,
}: {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  empty: string;
  ocid: string;
  onRetry: () => void;
}) {
  if (isLoading)
    return (
      <p
        className="flex min-h-11 items-center gap-2 px-1 text-sm text-muted-foreground"
        data-ocid={`${ocid}.loading_state`}
      >
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading…
      </p>
    );
  if (isError)
    return (
      <div
        className="flex flex-wrap items-center gap-2 px-1"
        data-ocid={`${ocid}.error_state`}
      >
        <p className="text-sm text-destructive">Couldn't load this list.</p>
        <button
          type="button"
          className={quietBtn}
          onClick={onRetry}
          data-ocid={`${ocid}.retry_button`}
        >
          Try again
        </button>
      </div>
    );
  if (isEmpty)
    return (
      <p
        className="px-1 py-3 text-sm text-muted-foreground"
        data-ocid={`${ocid}.empty_state`}
      >
        {empty}
      </p>
    );
  return null;
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  ocid,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  ocid: string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-xs font-medium text-muted-foreground">
        {label}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            data-ocid={`${ocid}.${o.value}.toggle`}
            className={`min-h-11 rounded-full px-3.5 text-sm transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              value === o.value
                ? "bg-secondary font-medium text-secondary-foreground"
                : "border border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function DateTimeFields({
  idPrefix,
  date,
  time,
  onDate,
  onTime,
  ocid,
}: {
  idPrefix: string;
  date: string;
  time: string;
  onDate: (v: string) => void;
  onTime: (v: string) => void;
  ocid: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <label
        htmlFor={`${idPrefix}-date`}
        className="min-w-0 text-xs font-medium text-muted-foreground"
      >
        Date
        <input
          id={`${idPrefix}-date`}
          type="date"
          value={date}
          onChange={(e) => onDate(e.target.value)}
          className={`${fieldClass} mt-1`}
          data-ocid={`${ocid}.date.input`}
        />
      </label>
      <label
        htmlFor={`${idPrefix}-time`}
        className="min-w-0 text-xs font-medium text-muted-foreground"
      >
        Time
        <input
          id={`${idPrefix}-time`}
          type="time"
          value={time}
          onChange={(e) => onTime(e.target.value)}
          className={`${fieldClass} mt-1`}
          data-ocid={`${ocid}.time.input`}
        />
      </label>
    </div>
  );
}

function EmailToggle({
  id,
  checked,
  onChange,
  ocid,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  ocid: string;
}) {
  const { data: available } = useMyEmailDeliveryAvailability();
  if (available !== true) return null;
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <label htmlFor={id} className="text-sm text-foreground">
        Also send me an email
      </label>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        data-ocid={ocid}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Notes                                                                */
/* ------------------------------------------------------------------ */

function NotesView() {
  const notes = useMyNotes();
  const create = useCreateNote();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = { title: title.trim(), body: body.trim() };
    if (!input.title && !input.body) return;
    setError(null);
    setTitle("");
    setBody("");
    create.mutate(
      { title: input.title || input.body.slice(0, 60), body: input.body },
      {
        onError: (err) => {
          setError(errorText(err));
          setTitle((c) => (c === "" ? input.title : c));
          setBody((c) => (c === "" ? input.body : c));
        },
      },
    );
  };

  const list = [...(notes.data ?? [])].sort((a, b) =>
    Number(b.updatedAt - a.updatedAt),
  );
  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-2" data-ocid="notes.form">
        <label htmlFor="note-title" className="sr-only">
          Note title
        </label>
        <input
          id="note-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          className={fieldClass}
          data-ocid="notes.title.input"
        />
        <label htmlFor="note-body" className="sr-only">
          Note
        </label>
        <textarea
          id="note-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a note…"
          rows={3}
          className={`${fieldClass} py-2.5`}
          data-ocid="notes.body.textarea"
        />
        <ErrorLine message={error} ocid="notes.form.error_state" />
        <button
          type="submit"
          className={primaryBtn}
          disabled={create.isPending || (!title.trim() && !body.trim())}
          data-ocid="notes.add_button"
        >
          Save note
        </button>
      </form>
      <ListState
        isLoading={notes.isLoading}
        isError={notes.isError}
        isEmpty={list.length === 0}
        empty="No notes yet. Write one above, or ask Kin to note something."
        ocid="notes"
        onRetry={() => void notes.refetch()}
      />
      <ul className="space-y-1" data-ocid="notes.list">
        {list.map((n, i) => (
          <NoteRow key={n.id.toString()} note={n} index={i + 1} />
        ))}
      </ul>
    </div>
  );
}

function NoteRow({ note, index }: { note: Note; index: number }) {
  const update = useUpdateNote();
  const remove = useDeleteNote();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [error, setError] = useState<string | null>(null);

  const save = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    update.mutate(
      { id: note.id, update: { title: title.trim(), body: body.trim() } },
      {
        onSuccess: () => setEditing(false),
        onError: (err) => setError(errorText(err)),
      },
    );
  };

  return (
    <li
      className="rounded-xl border border-border/60 p-3"
      data-ocid={`notes.item.${index}`}
    >
      {editing ? (
        <form onSubmit={save} className="space-y-2">
          <label htmlFor={`note-edit-title-${index}`} className="sr-only">
            Title
          </label>
          <input
            id={`note-edit-title-${index}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={fieldClass}
            data-ocid={`notes.edit_title.input.${index}`}
          />
          <label htmlFor={`note-edit-body-${index}`} className="sr-only">
            Note
          </label>
          <textarea
            id={`note-edit-body-${index}`}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            className={`${fieldClass} py-2.5`}
            data-ocid={`notes.edit_body.textarea.${index}`}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className={primaryBtn}
              disabled={update.isPending || !title.trim()}
              data-ocid={`notes.save_button.${index}`}
            >
              Save
            </button>
            <button
              type="button"
              className={quietBtn}
              onClick={() => {
                setEditing(false);
                setTitle(note.title);
                setBody(note.body);
              }}
              data-ocid={`notes.cancel_button.${index}`}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="break-words font-medium text-foreground">
            {note.title}
          </p>
          {note.body && (
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">
              {note.body}
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Updated {formatWhen(note.updatedAt)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={quietBtn}
              onClick={() => setEditing(true)}
              data-ocid={`notes.edit_button.${index}`}
            >
              Edit
            </button>
            <button
              type="button"
              className={quietBtn}
              disabled={remove.isPending}
              onClick={() => {
                setError(null);
                remove.mutate(note.id, {
                  onError: (err) => setError(errorText(err)),
                });
              }}
              data-ocid={`notes.delete_button.${index}`}
            >
              Delete
            </button>
          </div>
        </>
      )}
      <ErrorLine message={error} ocid={`notes.item_error.${index}`} />
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Tasks                                                                */
/* ------------------------------------------------------------------ */

function TasksView() {
  const tasks = useMyPersonalTasks();
  const create = useCreatePersonalTask();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const captured = title.trim();
    if (!captured) return;
    const dueDate = due ? fromInputs(due, "09:00") : null;
    const capturedDue = due;
    setError(null);
    setTitle("");
    setDue("");
    create.mutate(
      {
        title: captured,
        notes: "",
        dueAt: dueDate ? dateToTimestamp(dueDate) : undefined,
      },
      {
        onError: (err) => {
          setError(errorText(err));
          setTitle((c) => (c === "" ? captured : c));
          setDue((c) => (c === "" ? capturedDue : c));
        },
      },
    );
  };

  const list = [...(tasks.data ?? [])].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) || Number(b.createdAt - a.createdAt),
  );
  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-2" data-ocid="tasks.form">
        <label htmlFor="task-title" className="sr-only">
          Task
        </label>
        <input
          id="task-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task"
          className={fieldClass}
          data-ocid="tasks.input"
        />
        <label
          htmlFor="task-due"
          className="block text-xs font-medium text-muted-foreground"
        >
          Due date (optional)
          <input
            id="task-due"
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            className={`${fieldClass} mt-1`}
            data-ocid="tasks.due.input"
          />
        </label>
        <ErrorLine message={error} ocid="tasks.form.error_state" />
        <button
          type="submit"
          className={primaryBtn}
          disabled={create.isPending || !title.trim()}
          data-ocid="tasks.add_button"
        >
          Add task
        </button>
      </form>
      <ListState
        isLoading={tasks.isLoading}
        isError={tasks.isError}
        isEmpty={list.length === 0}
        empty="Nothing on your list. Add a task, or tell Kin what you need to do."
        ocid="tasks"
        onRetry={() => void tasks.refetch()}
      />
      <ul className="space-y-1" data-ocid="tasks.list">
        {list.map((t, i) => (
          <TaskRow key={t.id.toString()} task={t} index={i + 1} />
        ))}
      </ul>
    </div>
  );
}

function TaskRow({ task, index }: { task: PersonalTask; index: number }) {
  const update = useUpdatePersonalTask();
  const complete = useCompletePersonalTask();
  const remove = useDeletePersonalTask();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [error, setError] = useState<string | null>(null);
  const onError = (err: Error) => setError(errorText(err));

  const save = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    update.mutate(
      {
        id: task.id,
        update: { title: title.trim(), notes: notes.trim(), clearDueAt: false },
      },
      { onSuccess: () => setEditing(false), onError },
    );
  };

  return (
    <li
      className="rounded-xl border border-border/60 p-2"
      data-ocid={`tasks.item.${index}`}
    >
      {editing ? (
        <form onSubmit={save} className="space-y-2 p-1">
          <label htmlFor={`task-edit-${index}`} className="sr-only">
            Task
          </label>
          <input
            id={`task-edit-${index}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={fieldClass}
            data-ocid={`tasks.edit.input.${index}`}
          />
          <label htmlFor={`task-notes-${index}`} className="sr-only">
            Notes
          </label>
          <textarea
            id={`task-notes-${index}`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Notes"
            className={`${fieldClass} py-2.5`}
            data-ocid={`tasks.notes.textarea.${index}`}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className={primaryBtn}
              disabled={update.isPending || !title.trim()}
              data-ocid={`tasks.save_button.${index}`}
            >
              Save
            </button>
            <button
              type="button"
              className={quietBtn}
              onClick={() => {
                setEditing(false);
                setTitle(task.title);
                setNotes(task.notes);
              }}
              data-ocid={`tasks.cancel_button.${index}`}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-start gap-1">
          <button
            type="button"
            className="sov-control"
            disabled={task.done || complete.isPending}
            aria-label={
              task.done ? `${task.title} is done` : `Mark ${task.title} done`
            }
            onClick={() => {
              setError(null);
              complete.mutate(task.id, { onError });
            }}
            data-ocid={`tasks.checkbox.${index}`}
          >
            {task.done ? (
              <Check className="h-5 w-5 text-primary" aria-hidden="true" />
            ) : (
              <Circle className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
          <div className="min-w-0 flex-1 py-2.5">
            <p
              className={`break-words text-foreground ${task.done ? "text-muted-foreground line-through" : ""}`}
            >
              {task.title}
            </p>
            {task.notes && (
              <p className="mt-0.5 break-words text-sm text-muted-foreground">
                {task.notes}
              </p>
            )}
            <p className="mt-0.5 text-xs text-muted-foreground">
              {task.done
                ? `Done ${formatWhen(task.completedAt)}`
                : task.dueAt !== undefined
                  ? `Due ${formatWhen(task.dueAt)}`
                  : "No due date"}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {!task.done && (
                <button
                  type="button"
                  className={quietBtn}
                  onClick={() => setEditing(true)}
                  data-ocid={`tasks.edit_button.${index}`}
                >
                  Edit
                </button>
              )}
              <button
                type="button"
                className={quietBtn}
                disabled={remove.isPending}
                onClick={() => {
                  setError(null);
                  remove.mutate(task.id, { onError });
                }}
                data-ocid={`tasks.delete_button.${index}`}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
      <ErrorLine message={error} ocid={`tasks.item_error.${index}`} />
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Reminders, alarms and appointments                                   */
/* ------------------------------------------------------------------ */

const KIND_OPTIONS = [
  { value: ScheduledKind.reminder, label: "Reminder" },
  { value: ScheduledKind.alarm, label: "Alarm" },
  { value: ScheduledKind.appointment, label: "Appointment" },
];
const KIND_LABEL: Record<ScheduledKind, string> = {
  [ScheduledKind.reminder]: "Reminder",
  [ScheduledKind.alarm]: "Alarm",
  [ScheduledKind.appointment]: "Appointment",
};

function statusChip(status: DeliveryStatus): { label: string; tone: string } {
  switch (status.__kind__) {
    case "scheduled":
      return { label: "Scheduled", tone: "scheduled" };
    case "deliveredInApp":
      return { label: "Delivered", tone: "delivered" };
    case "emailed":
      return { label: "Emailed", tone: "delivered" };
    case "snoozed":
      return { label: "Snoozed", tone: "snoozed" };
    case "dismissed":
      return { label: "Dismissed", tone: "cancelled" };
    case "cancelled":
      return { label: "Cancelled", tone: "cancelled" };
    case "heldForQuietHours":
      return { label: "Held for quiet hours", tone: "pending" };
    case "failed":
      return {
        label: status.failed ? `Failed: ${status.failed}` : "Failed",
        tone: "failed",
      };
  }
}

function StatusChip({
  status,
  ocid,
}: { status: DeliveryStatus; ocid: string }) {
  const chip = statusChip(status);
  return (
    <span
      className="sov-chip max-w-full truncate"
      data-status={chip.tone}
      title={chip.label}
      data-ocid={ocid}
    >
      {chip.label}
    </span>
  );
}

function RemindersView() {
  const items = useMyScheduledItems();
  const create = useCreateScheduledItem();
  const initial = inOneHour();
  const [kind, setKind] = useState<ScheduledKind>(ScheduledKind.reminder);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [email, setEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const captured = title.trim();
    const when = fromInputs(date, time);
    if (!captured) return;
    if (!when) {
      setError("Choose a date and time.");
      return;
    }
    setError(null);
    setTitle("");
    create.mutate(
      {
        title: captured,
        kind,
        emailOptIn: email,
        fireAt: dateToTimestamp(when),
        details: "",
      },
      {
        onError: (err) => {
          setError(errorText(err));
          setTitle((c) => (c === "" ? captured : c));
        },
      },
    );
  };

  const list = [...(items.data ?? [])].sort((a, b) =>
    Number(a.fireAt - b.fireAt),
  );
  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-3" data-ocid="reminders.form">
        <Segmented
          label="Kind"
          options={KIND_OPTIONS}
          value={kind}
          onChange={setKind}
          ocid="reminders.kind"
        />
        <label htmlFor="reminder-title" className="sr-only">
          Title
        </label>
        <input
          id="reminder-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What should Kin remind you about?"
          className={fieldClass}
          data-ocid="reminders.input"
        />
        <DateTimeFields
          idPrefix="reminder"
          date={date}
          time={time}
          onDate={setDate}
          onTime={setTime}
          ocid="reminders"
        />
        <EmailToggle
          id="reminder-email"
          checked={email}
          onChange={setEmail}
          ocid="reminders.email.switch"
        />
        <ErrorLine message={error} ocid="reminders.form.error_state" />
        <button
          type="submit"
          className={primaryBtn}
          disabled={create.isPending || !title.trim()}
          data-ocid="reminders.add_button"
        >
          Add {KIND_LABEL[kind].toLowerCase()}
        </button>
      </form>
      <ListState
        isLoading={items.isLoading}
        isError={items.isError}
        isEmpty={list.length === 0}
        empty="Nothing scheduled. Add one above, or say “remind me…”."
        ocid="reminders"
        onRetry={() => void items.refetch()}
      />
      <ul className="space-y-1" data-ocid="reminders.list">
        {list.map((item, i) => (
          <ScheduledRow key={item.id.toString()} item={item} index={i + 1} />
        ))}
      </ul>
    </div>
  );
}

const ENDED = new Set(["cancelled", "dismissed"]);

function ScheduledRow({ item, index }: { item: ScheduledItem; index: number }) {
  const snooze = useSnoozeScheduledItem();
  const reschedule = useRescheduleScheduledItem();
  const dismiss = useDismissScheduledItem();
  const cancel = useCancelScheduledItem();
  const [moving, setMoving] = useState(false);
  const start = toInputs(timestampToDate(item.fireAt) ?? new Date());
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState(start.time);
  const [error, setError] = useState<string | null>(null);
  const onError = (err: Error) => setError(errorText(err));
  const ended = ENDED.has(item.status.__kind__);
  const delivered = item.deliveredAt ?? item.firedAt;
  const busy =
    snooze.isPending ||
    reschedule.isPending ||
    dismiss.isPending ||
    cancel.isPending;

  const saveMove = (e: FormEvent) => {
    e.preventDefault();
    const when = fromInputs(date, time);
    if (!when) return setError("Choose a date and time.");
    setError(null);
    reschedule.mutate(
      { id: item.id, fireAt: dateToTimestamp(when) },
      { onSuccess: () => setMoving(false), onError },
    );
  };

  return (
    <li
      className="sov-sheet-row flex-col items-stretch border border-border/60"
      data-ocid={`reminders.item.${index}`}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-medium text-foreground">
            {item.title}
          </p>
          <p className="text-sm text-muted-foreground">
            {KIND_LABEL[item.kind]} · {formatWhen(item.fireAt)}
          </p>
          {delivered !== undefined && (
            <p className="text-xs text-muted-foreground">
              Delivered {formatWhen(delivered)}
            </p>
          )}
          {item.emailOptIn && (
            <p className="text-xs text-muted-foreground">Email copy on</p>
          )}
        </div>
        <StatusChip status={item.status} ocid={`reminders.status.${index}`} />
      </div>
      {!ended && !moving && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={quietBtn}
            disabled={busy}
            onClick={() => {
              setError(null);
              snooze.mutate({ id: item.id, minutes: 10 }, { onError });
            }}
            data-ocid={`reminders.snooze_button.${index}`}
          >
            Snooze 10 min
          </button>
          <button
            type="button"
            className={quietBtn}
            disabled={busy}
            onClick={() => setMoving(true)}
            data-ocid={`reminders.reschedule_button.${index}`}
          >
            Reschedule
          </button>
          <button
            type="button"
            className={quietBtn}
            disabled={busy}
            onClick={() => {
              setError(null);
              dismiss.mutate(item.id, { onError });
            }}
            data-ocid={`reminders.dismiss_button.${index}`}
          >
            Dismiss
          </button>
          <button
            type="button"
            className={quietBtn}
            disabled={busy}
            onClick={() => {
              setError(null);
              cancel.mutate(item.id, { onError });
            }}
            data-ocid={`reminders.delete_button.${index}`}
          >
            Cancel
          </button>
        </div>
      )}
      {moving && (
        <form onSubmit={saveMove} className="space-y-2">
          <DateTimeFields
            idPrefix={`move-${index}`}
            date={date}
            time={time}
            onDate={setDate}
            onTime={setTime}
            ocid={`reminders.reschedule.${index}`}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className={primaryBtn}
              disabled={reschedule.isPending}
              data-ocid={`reminders.save_button.${index}`}
            >
              Save new time
            </button>
            <button
              type="button"
              className={quietBtn}
              onClick={() => setMoving(false)}
              data-ocid={`reminders.cancel_button.${index}`}
            >
              Keep current time
            </button>
          </div>
        </form>
      )}
      <ErrorLine message={error} ocid={`reminders.item_error.${index}`} />
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Recurring objectives                                                 */
/* ------------------------------------------------------------------ */

const CADENCE_OPTIONS = [
  { value: Cadence.daily, label: "Daily" },
  { value: Cadence.weekly, label: "Weekly" },
  { value: Cadence.monthly, label: "Monthly" },
];
const CADENCE_LABEL: Record<Cadence, string> = {
  [Cadence.daily]: "Daily",
  [Cadence.weekly]: "Weekly",
  [Cadence.monthly]: "Monthly",
};

function ObjectivesView() {
  const objectives = useMyRecurringObjectives();
  const create = useCreateRecurringObjective();
  const initial = inOneHour();
  const [title, setTitle] = useState("");
  const [cadence, setCadence] = useState<Cadence>(Cadence.weekly);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [email, setEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const captured = title.trim();
    const when = fromInputs(date, time);
    if (!captured) return;
    if (!when) return setError("Choose when the first check-in happens.");
    setError(null);
    setTitle("");
    create.mutate(
      {
        title: captured,
        cadence,
        details: "",
        emailOptIn: email,
        firstCheckInAt: dateToTimestamp(when),
      },
      {
        onError: (err) => {
          setError(errorText(err));
          setTitle((c) => (c === "" ? captured : c));
        },
      },
    );
  };

  const list = [...(objectives.data ?? [])].sort(
    (a, b) =>
      Number(a.state === ObjectiveState.cancelled) -
        Number(b.state === ObjectiveState.cancelled) ||
      Number(a.nextCheckInAt - b.nextCheckInAt),
  );
  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-3" data-ocid="objectives.form">
        <label htmlFor="objective-title" className="sr-only">
          Objective
        </label>
        <input
          id="objective-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="An objective, like “Walk three times a week”"
          className={fieldClass}
          data-ocid="objectives.input"
        />
        <Segmented
          label="Check in"
          options={CADENCE_OPTIONS}
          value={cadence}
          onChange={setCadence}
          ocid="objectives.cadence"
        />
        <p className="text-xs font-medium text-muted-foreground">
          First check-in
        </p>
        <DateTimeFields
          idPrefix="objective"
          date={date}
          time={time}
          onDate={setDate}
          onTime={setTime}
          ocid="objectives"
        />
        <EmailToggle
          id="objective-email"
          checked={email}
          onChange={setEmail}
          ocid="objectives.email.switch"
        />
        <ErrorLine message={error} ocid="objectives.form.error_state" />
        <button
          type="submit"
          className={primaryBtn}
          disabled={create.isPending || !title.trim()}
          data-ocid="objectives.add_button"
        >
          Add objective
        </button>
      </form>
      <ListState
        isLoading={objectives.isLoading}
        isError={objectives.isError}
        isEmpty={list.length === 0}
        empty="No objectives yet. Set one and Kin will check in with you."
        ocid="objectives"
        onRetry={() => void objectives.refetch()}
      />
      <ul className="space-y-1" data-ocid="objectives.list">
        {list.map((o, i) => (
          <ObjectiveRow key={o.id.toString()} objective={o} index={i + 1} />
        ))}
      </ul>
    </div>
  );
}

function ObjectiveRow({
  objective,
  index,
}: { objective: RecurringObjective; index: number }) {
  const cancel = useCancelRecurringObjective();
  const checkIn = useCheckInRecurringObjective();
  const [mode, setMode] = useState<"idle" | "checkIn" | "history">("idle");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const active = objective.state === ObjectiveState.active;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const captured = note.trim();
    setError(null);
    setNote("");
    checkIn.mutate(
      { id: objective.id, checkIn: { note: captured } },
      {
        onSuccess: () => setMode("history"),
        onError: (err) => {
          setError(errorText(err));
          setNote((c) => (c === "" ? captured : c));
        },
      },
    );
  };

  return (
    <li
      className="sov-sheet-row flex-col items-stretch border border-border/60"
      data-ocid={`objectives.item.${index}`}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words font-medium text-foreground">
            {objective.title}
          </p>
          <p className="text-sm text-muted-foreground">
            {CADENCE_LABEL[objective.cadence]}
            {active
              ? ` · next ${formatWhen(objective.nextCheckInAt)}`
              : " · stopped"}
          </p>
          {objective.checkInPending && active && (
            <p className="text-xs text-muted-foreground">
              A check-in is waiting for you
            </p>
          )}
        </div>
        {active ? (
          <StatusChip
            status={objective.status}
            ocid={`objectives.status.${index}`}
          />
        ) : (
          <span
            className="sov-chip"
            data-status="cancelled"
            data-ocid={`objectives.status.${index}`}
          >
            Cancelled
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {active && (
          <button
            type="button"
            className={quietBtn}
            onClick={() => setMode(mode === "checkIn" ? "idle" : "checkIn")}
            data-ocid={`objectives.checkin_button.${index}`}
          >
            Check in
          </button>
        )}
        <button
          type="button"
          className={quietBtn}
          aria-expanded={mode === "history"}
          onClick={() => setMode(mode === "history" ? "idle" : "history")}
          data-ocid={`objectives.history_button.${index}`}
        >
          {mode === "history" ? "Hide check-ins" : "Check-ins"}
        </button>
        {active && (
          <button
            type="button"
            className={quietBtn}
            disabled={cancel.isPending}
            onClick={() => {
              setError(null);
              cancel.mutate(objective.id, {
                onError: (err) => setError(errorText(err)),
              });
            }}
            data-ocid={`objectives.delete_button.${index}`}
          >
            Stop objective
          </button>
        )}
      </div>
      {mode === "checkIn" && (
        <form onSubmit={submit} className="space-y-2">
          <label
            htmlFor={`checkin-${index}`}
            className="text-xs font-medium text-muted-foreground"
          >
            How did it go?
          </label>
          <textarea
            id={`checkin-${index}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            className={`${fieldClass} py-2.5`}
            data-ocid={`objectives.checkin.textarea.${index}`}
          />
          <button
            type="submit"
            className={primaryBtn}
            disabled={checkIn.isPending || !note.trim()}
            data-ocid={`objectives.submit_button.${index}`}
          >
            Save check-in
          </button>
        </form>
      )}
      {mode === "history" && (
        <CheckInList objective={objective} index={index} />
      )}
      <ErrorLine message={error} ocid={`objectives.item_error.${index}`} />
    </li>
  );
}

function CheckInList({
  objective,
  index,
}: { objective: RecurringObjective; index: number }) {
  const checkIns = useMyObjectiveCheckIns(objective.id);
  const list = [...(checkIns.data ?? [])].sort((a, b) => Number(b.at - a.at));
  return (
    <div className="space-y-1" data-ocid={`objectives.checkins.list.${index}`}>
      <ListState
        isLoading={checkIns.isLoading}
        isError={checkIns.isError}
        isEmpty={list.length === 0}
        empty="No check-ins yet."
        ocid={`objectives.checkins.${index}`}
        onRetry={() => void checkIns.refetch()}
      />
      <ul className="space-y-1">
        {list.map((c) => (
          <li
            key={c.id.toString()}
            className="rounded-lg bg-muted/50 px-3 py-2"
          >
            <p className="whitespace-pre-wrap break-words text-sm text-foreground">
              {c.note || "Checked in"}
            </p>
            <p className="text-xs text-muted-foreground">{formatWhen(c.at)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Activity                                                             */
/* ------------------------------------------------------------------ */

const ACTION_LABEL: Record<ActivityAction, string> = {
  [ActivityAction.created]: "Created",
  [ActivityAction.edited]: "Edited",
  [ActivityAction.deleted]: "Deleted",
  [ActivityAction.completed]: "Completed",
  [ActivityAction.rescheduled]: "Rescheduled",
  [ActivityAction.snoozed]: "Snoozed",
  [ActivityAction.dismissed]: "Dismissed",
  [ActivityAction.cancelled]: "Cancelled",
  [ActivityAction.fired]: "Came due",
  [ActivityAction.delivered]: "Delivered",
  [ActivityAction.emailed]: "Emailed",
  [ActivityAction.checkedIn]: "Checked in",
};
const SUBJECT_LABEL: Record<ActivityEntry["subject"]["__kind__"], string> = {
  scheduledItem: "Reminder",
  objective: "Objective",
  quietHours: "Quiet hours",
  note: "Note",
  task: "Task",
};

function ActivityView() {
  const activity = useMyActivity();
  const list = [...(activity.data ?? [])].sort((a, b) => Number(b.at - a.at));
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        Everything you and Kin changed here, newest first.
      </p>
      <ListState
        isLoading={activity.isLoading}
        isError={activity.isError}
        isEmpty={list.length === 0}
        empty="No activity yet."
        ocid="activity"
        onRetry={() => void activity.refetch()}
      />
      <ol className="divide-y divide-border/60" data-ocid="activity.list">
        {list.map((entry, i) => (
          <li
            key={entry.id.toString()}
            className="py-2.5"
            data-ocid={`activity.item.${i + 1}`}
          >
            <p className="text-sm text-foreground">
              <span className="font-medium">{ACTION_LABEL[entry.action]}</span>{" "}
              <span className="text-muted-foreground">
                · {SUBJECT_LABEL[entry.subject.__kind__]}
              </span>
            </p>
            {entry.detail && (
              <p className="break-words text-sm text-muted-foreground">
                {entry.detail}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {formatWhen(entry.at)}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Quiet hours                                                          */
/* ------------------------------------------------------------------ */

const toHHMM = (m: bigint) =>
  `${pad(Math.floor(Number(m) / 60) % 24)}:${pad(Number(m) % 60)}`;
const fromHHMM = (v: string) => {
  const [h, m] = v.split(":").map(Number);
  return BigInt((h || 0) * 60 + (m || 0));
};
function offsetLabel(minutes: bigint): string {
  const n = Number(minutes);
  const sign = n >= 0 ? "+" : "−";
  const abs = Math.abs(n);
  return `UTC${sign}${Math.floor(abs / 60)}${abs % 60 ? `:${pad(abs % 60)}` : ""}`;
}

function QuietHoursView() {
  const quiet = useMyQuietHours();
  if (quiet.isLoading || quiet.isError || !quiet.data)
    return (
      <ListState
        isLoading={quiet.isLoading}
        isError={quiet.isError || !quiet.data}
        isEmpty={false}
        empty=""
        ocid="quiet"
        onRetry={() => void quiet.refetch()}
      />
    );
  return <QuietHoursForm initial={quiet.data} />;
}

function QuietHoursForm({ initial }: { initial: QuietHours }) {
  const save = useSetMyQuietHours();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [start, setStart] = useState(toHHMM(initial.startMinute));
  const [end, setEnd] = useState(toHHMM(initial.endMinute));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const { timeZone } = useMyTimeZone();
  const offset = BigInt(zoneOffsetMinutes(timeZone));
  const activeNow = isQuietHoursActive(initial, new Date(), timeZone);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    save.mutate(
      {
        enabled,
        startMinute: fromHHMM(start),
        endMinute: fromHHMM(end),
        timezoneOffsetMinutes: offset,
      },
      {
        onSuccess: () => setMessage({ ok: true, text: "Quiet hours saved." }),
        onError: (err) => setMessage({ ok: false, text: errorText(err) }),
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4" data-ocid="quiet.form">
      <p className="text-sm text-muted-foreground">
        During quiet hours Kin holds reminders and delivers them when the quiet
        ends.
      </p>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <label
          htmlFor="quiet-enabled"
          className="text-sm font-medium text-foreground"
        >
          Quiet hours
        </label>
        <Switch
          id="quiet-enabled"
          checked={enabled}
          onCheckedChange={setEnabled}
          data-ocid="quiet.enabled.switch"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label
          htmlFor="quiet-start"
          className="min-w-0 text-xs font-medium text-muted-foreground"
        >
          From
          <input
            id="quiet-start"
            type="time"
            value={start}
            disabled={!enabled}
            onChange={(e) => setStart(e.target.value)}
            className={`${fieldClass} mt-1 disabled:opacity-60`}
            data-ocid="quiet.start.input"
          />
        </label>
        <label
          htmlFor="quiet-end"
          className="min-w-0 text-xs font-medium text-muted-foreground"
        >
          Until
          <input
            id="quiet-end"
            type="time"
            value={end}
            disabled={!enabled}
            onChange={(e) => setEnd(e.target.value)}
            className={`${fieldClass} mt-1 disabled:opacity-60`}
            data-ocid="quiet.end.input"
          />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        Times use {timeZone.replaceAll("_", " ")} ({offsetLabel(offset)}).{" "}
        {initial.enabled
          ? activeNow
            ? "Quiet hours are on right now."
            : "Quiet hours are not in effect right now."
          : "Quiet hours are off."}
      </p>
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`text-sm ${message.ok ? "text-foreground" : "text-destructive"}`}
          data-ocid={message.ok ? "quiet.success_state" : "quiet.error_state"}
        >
          {message.text}
        </p>
      )}
      <button
        type="submit"
        className={primaryBtn}
        disabled={save.isPending || (enabled && start === end)}
        data-ocid="quiet.save_button"
      >
        {save.isPending && (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        )}
        Save quiet hours
      </button>
      {enabled && start === end && (
        <p className="text-xs text-muted-foreground">
          Choose different start and end times.
        </p>
      )}
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Panel                                                                */
/* ------------------------------------------------------------------ */

const VIEWS: Record<ProductivityView, () => ReactNode> = {
  notes: () => <NotesView />,
  tasks: () => <TasksView />,
  reminders: () => <RemindersView />,
  objectives: () => <ObjectivesView />,
  activity: () => <ActivityView />,
  quietHours: () => <QuietHoursView />,
};

export default function ProductivityPanel({
  view,
  onViewChange,
  onClose,
}: ProductivityPanelProps) {
  const [leaving, setLeaving] = useState(false);
  // Re-render every view when the saved zone loads or changes, so all dates
  // and times follow it.
  useMyTimeZone();
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  const close = () => {
    if (leaving) return;
    setLeaving(true);
    timer.current = window.setTimeout(onClose, 200);
  };

  return (
    <section
      className="sov-emerge shadow-sov-emerge"
      data-leaving={leaving ? "true" : undefined}
      aria-label={TITLES[view]}
      data-ocid="productivity.panel"
    >
      <div className="sov-emerge-bar">
        <h2 className="sov-emerge-title text-foreground">{TITLES[view]}</h2>
        <button
          type="button"
          onClick={close}
          aria-label={`Close ${TITLES[view]}`}
          className="sov-control"
          data-ocid="productivity.close_button"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <nav
        aria-label="Productivity views"
        className="flex flex-wrap gap-1.5 border-b border-border/60 px-3 py-2"
      >
        {ORDER.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={v === view}
            onClick={() => onViewChange(v)}
            data-ocid={`productivity.${v.toLowerCase()}.tab`}
            className={`min-h-11 rounded-full px-3.5 text-sm transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              v === view
                ? "bg-secondary font-medium text-secondary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {TITLES[v]}
          </button>
        ))}
      </nav>
      <div key={view} className="p-4 animate-living-context-in">
        {VIEWS[view]()}
      </div>
    </section>
  );
}
