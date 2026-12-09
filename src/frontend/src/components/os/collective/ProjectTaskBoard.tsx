import { CalendarClock, Check, CircleDot, Loader, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import type {
  CollectiveError,
  NationMember,
  Task,
  TaskStatus,
} from "@/backend";
import { TaskStatus as TaskStatusEnum } from "@/backend";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAddTask, useUpdateTask } from "@/hooks/useCollective";
import { Principal } from "@icp-sdk/core/principal";

const STATUS_ORDER: TaskStatus[] = [
  TaskStatusEnum.open,
  TaskStatusEnum.inProgress,
  TaskStatusEnum.done,
];

const STATUS_META: Record<
  TaskStatus,
  { label: string; icon: typeof CircleDot; tone: string }
> = {
  [TaskStatusEnum.open]: {
    label: "Open",
    icon: CircleDot,
    tone: "text-[oklch(var(--os2-cyan))]",
  },
  [TaskStatusEnum.inProgress]: {
    label: "In progress",
    icon: Loader,
    tone: "text-[oklch(var(--os2-gold))]",
  },
  [TaskStatusEnum.done]: {
    label: "Done",
    icon: Check,
    tone: "text-[oklch(var(--os2-live))]",
  },
};

/** Convert a `YYYY-MM-DD` input value to a backend nanosecond timestamp. */
function dateInputToTimestamp(value: string): bigint {
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 0n;
  return BigInt(parsed.getTime()) * 1_000_000n;
}

function formatDueDate(timestamp: bigint): string {
  const date = new Date(Number(timestamp / 1_000_000n));
  if (Number.isNaN(date.getTime())) return "No due date";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Plain-language message for a task refusal from the backend. */
function taskRefusalMessage(error: CollectiveError): string {
  switch (error.__kind__) {
    case "titleTooLong":
      return `Task title is too long (${Number(error.titleTooLong).toLocaleString()} characters maximum).`;
    case "missingTitle":
      return "Give the task a title before adding it.";
    case "notAuthorized":
    case "permissionDenied":
    case "notProjectMember":
      return "Only members of this project can add tasks.";
    default:
      return "The task could not be added. Please try again.";
  }
}

function memberName(members: NationMember[], principal: string): string {
  const match = members.find((entry) => entry.member.toString() === principal);
  return (
    match?.displayName ?? `${principal.slice(0, 5)}…${principal.slice(-4)}`
  );
}

/**
 * The task board for one project: tasks grouped by status, an inline status
 * control on each task, and a form to add a new task with an assignee, due
 * date and status.
 */
export default function ProjectTaskBoard({
  projectId,
  tasks,
  members,
  readOnly,
}: {
  projectId: bigint;
  tasks: Task[];
  members: NationMember[];
  readOnly: boolean;
}) {
  const addTask = useAddTask();
  const updateTask = useUpdateTask();

  const [title, setTitle] = useState("");
  const [assignee, setAssignee] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<TaskStatus>(TaskStatusEnum.open);
  const [error, setError] = useState<string | null>(null);

  const grouped = useMemo(() => {
    return STATUS_ORDER.map((key) => ({
      key,
      meta: STATUS_META[key],
      items: tasks.filter((task) => task.status === key),
    }));
  }, [tasks]);

  const canSubmit =
    !readOnly &&
    title.trim().length > 0 &&
    assignee.length > 0 &&
    dueDate.length > 0 &&
    !addTask.isPending;

  function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setError(null);
    const captured = {
      project: projectId,
      title: title.trim(),
      assignee: Principal.fromText(assignee),
      dueDate: dateInputToTimestamp(dueDate),
      status,
    };
    addTask.mutate(captured, {
      onSuccess: (result) => {
        if (result.__kind__ === "ok") {
          setTitle("");
          setDueDate("");
          setError(null);
        } else {
          setError(taskRefusalMessage(result.err));
        }
      },
      onError: (err) => {
        setError(
          err instanceof Error ? err.message : "Could not add the task.",
        );
      },
    });
  }

  function handleStatusChange(task: Task, next: TaskStatus) {
    if (readOnly || next === task.status) return;
    updateTask.mutate({
      task: task.id,
      title: task.title,
      assignee: task.assignee,
      dueDate: task.dueDate,
      status: next,
    });
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {grouped.map((group) => {
          const Icon = group.meta.icon;
          return (
            <section
              key={group.key}
              data-ocid={`os.projects.task_column.${group.key}`}
              aria-label={`${group.meta.label} tasks`}
              className="rounded-lg border border-border bg-card p-3"
            >
              <div className="mb-2 flex items-center gap-2">
                <Icon
                  className={`h-4 w-4 ${group.meta.tone}`}
                  aria-hidden="true"
                />
                <h4 className="text-sm font-medium text-foreground">
                  {group.meta.label}
                </h4>
                <span className="ml-auto text-xs text-muted-foreground">
                  {group.items.length}
                </span>
              </div>
              {group.items.length === 0 ? (
                <p className="rounded-md border border-dashed border-border px-2 py-3 text-xs text-muted-foreground">
                  Nothing here yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {group.items.map((task) => (
                    <li
                      key={task.id.toString()}
                      data-ocid={`os.projects.task.${task.id}`}
                      className="rounded-md border border-border bg-background p-2.5"
                    >
                      <p className="text-sm font-medium leading-snug text-foreground">
                        {task.title}
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <CalendarClock
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        {formatDueDate(task.dueDate)}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {memberName(members, task.assignee.toString())}
                      </p>
                      {!readOnly && (
                        <Select
                          value={task.status}
                          onValueChange={(value) =>
                            handleStatusChange(task, value as TaskStatus)
                          }
                        >
                          <SelectTrigger
                            data-ocid={`os.projects.task_status.${task.id}`}
                            aria-label={`Status for ${task.title}`}
                            className="mt-2 h-9 w-full text-xs"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_ORDER.map((option) => (
                              <SelectItem key={option} value={option}>
                                {STATUS_META[option].label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {!readOnly && (
        <form
          onSubmit={handleAdd}
          data-ocid="os.projects.add_task_form"
          className="space-y-3 rounded-lg border border-border bg-muted/40 p-4"
        >
          <h4 className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add a task
          </h4>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="task-title">Task</Label>
              <Input
                id="task-title"
                data-ocid="os.projects.task_title_input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="What needs to happen?"
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-assignee">Assignee</Label>
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger
                  id="task-assignee"
                  data-ocid="os.projects.task_assignee_select"
                  className="min-h-[44px] w-full"
                >
                  <SelectValue placeholder="Choose a member" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((member) => (
                    <SelectItem
                      key={member.member.toString()}
                      value={member.member.toString()}
                    >
                      {member.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-due">Due date</Label>
              <Input
                id="task-due"
                type="date"
                data-ocid="os.projects.task_due_input"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="min-h-[44px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-status">Status</Label>
              <Select
                value={status}
                onValueChange={(value) => setStatus(value as TaskStatus)}
              >
                <SelectTrigger
                  id="task-status"
                  data-ocid="os.projects.task_status_select"
                  className="min-h-[44px] w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_ORDER.map((option) => (
                    <SelectItem key={option} value={option}>
                      {STATUS_META[option].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {error && (
            <p
              data-ocid="os.projects.task_error_state"
              className="text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <Button
            type="submit"
            data-ocid="os.projects.add_task_button"
            disabled={!canSubmit}
            className="min-h-[44px] w-full sm:w-auto"
          >
            {addTask.isPending ? "Adding…" : "Add task"}
          </Button>
        </form>
      )}
    </div>
  );
}
