import { Bell, BellRing } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";

import type { DueNotice as DueNoticeItem } from "@/backend";
import {
  type DueNoticesController,
  dueNoticeKey,
  dueNoticeText,
} from "@/hooks/useDueNotices";
import {
  dateToZonedInputValue,
  formatTimeInZone,
  timestampToDate,
  zonedInputValueToDate,
} from "@/hooks/useProductivity";

/**
 * SOV — calm in-app notices for due reminders, alarms, appointments and
 * objective check-ins. Each notice is acknowledged as delivered in the app the
 * first time it is shown, and offers Snooze, Dismiss, Reschedule and Cancel.
 * A quiet option lets the person allow browser notifications while open.
 */
export default function DueNotice({
  controller,
}: {
  controller: DueNoticesController;
}) {
  const { notices, acknowledge, permission } = controller;
  const acknowledged = useRef<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  // Record in-app delivery once per due occurrence, so the delivery status
  // reflects that the person actually saw the notice in the app.
  useEffect(() => {
    for (const notice of notices) {
      const key = dueNoticeKey(notice);
      if (acknowledged.current.has(key)) continue;
      acknowledged.current.add(key);
      const status =
        notice.__kind__ === "scheduledItem"
          ? notice.scheduledItem.status
          : notice.objectiveCheckIn.status;
      if (status.__kind__ === "deliveredInApp") continue;
      void acknowledge(notice).catch(() => undefined);
    }
  }, [notices, acknowledge]);

  if (notices.length === 0) return null;

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "That could not be done just now. Please try again.",
      );
    }
  }

  return (
    <section
      aria-label="Due now"
      aria-live="polite"
      data-ocid="due_notice.list"
      className="flex w-full max-w-[34rem] flex-col gap-2"
    >
      {notices.map((notice, index) => (
        <NoticeCard
          key={dueNoticeKey(notice)}
          notice={notice}
          position={index + 1}
          busy={controller.isActing}
          timeZone={controller.timeZone}
          onSnooze={() => run(() => controller.snooze(notice, 10))}
          onDismiss={() => run(() => controller.dismiss(notice))}
          onCancel={() => run(() => controller.cancel(notice))}
          onReschedule={(date) =>
            run(() => controller.reschedule(notice, date))
          }
        />
      ))}

      {error ? (
        <p
          data-ocid="due_notice.error_state"
          className="px-1 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      {permission === "default" ? (
        <button
          type="button"
          data-ocid="due_notice.allow_notifications_button"
          onClick={() => void controller.requestBrowserNotifications()}
          className="sov-notice-action inline-flex items-center gap-2 self-start"
        >
          <BellRing className="size-4" aria-hidden="true" />
          Allow browser notifications
        </button>
      ) : permission === "denied" ? (
        <p className="px-1 text-xs text-[oklch(var(--living-muted))]">
          Browser notifications are blocked; notices still appear here while SOV
          is open.
        </p>
      ) : null}
    </section>
  );
}

/** A datetime-local value one hour from now, in the saved time zone. */
function defaultRescheduleValue(timeZone: string): string {
  const date = new Date(Date.now() + 60 * 60 * 1000);
  date.setSeconds(0, 0);
  return dateToZonedInputValue(date, timeZone);
}

function NoticeCard({
  notice,
  position,
  busy,
  timeZone,
  onSnooze,
  onDismiss,
  onCancel,
  onReschedule,
}: {
  notice: DueNoticeItem;
  position: number;
  busy: boolean;
  timeZone: string;
  onSnooze: () => void;
  onDismiss: () => void;
  onCancel: () => void;
  onReschedule: (date: Date) => void;
}) {
  const { title, body } = dueNoticeText(notice);
  const [rescheduling, setRescheduling] = useState(false);
  const [when, setWhen] = useState(() => defaultRescheduleValue(timeZone));
  const isItem = notice.__kind__ === "scheduledItem";
  const dueAt = timestampToDate(
    isItem
      ? notice.scheduledItem.fireAt
      : notice.objectiveCheckIn.nextCheckInAt,
  );
  const fieldId = `due-notice-when-${position}`;

  function submitReschedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const date = zonedInputValueToDate(when, timeZone);
    if (!date) return;
    setRescheduling(false);
    onReschedule(date);
  }

  return (
    <article className="sov-notice" data-ocid={`due_notice.item.${position}`}>
      <div className="flex items-start gap-3">
        <Bell
          className="mt-0.5 size-4 shrink-0 text-[oklch(var(--sov-notice-mark))]"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="break-words font-medium leading-snug">{title}</p>
          {body ? (
            <p className="mt-0.5 break-words text-sm leading-relaxed text-[oklch(var(--living-muted))]">
              {body}
            </p>
          ) : null}
          {dueAt ? (
            <p className="mt-1 font-mono text-[0.68rem] uppercase tracking-wider text-[oklch(var(--living-muted))]">
              Due {formatTimeInZone(dueAt, timeZone)}
            </p>
          ) : null}
        </div>
      </div>

      {rescheduling ? (
        <form
          onSubmit={submitReschedule}
          className="mt-3 flex flex-wrap items-end gap-2"
        >
          <label htmlFor={fieldId} className="flex min-w-0 flex-col gap-1">
            <span className="text-xs text-[oklch(var(--living-muted))]">
              New time
            </span>
            <input
              id={fieldId}
              type="datetime-local"
              value={when}
              onChange={(event) => setWhen(event.target.value)}
              data-ocid={`due_notice.reschedule_input.${position}`}
              className="min-h-[44px] max-w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground"
            />
          </label>
          <button
            type="submit"
            disabled={busy || when === ""}
            data-ocid={`due_notice.save_button.${position}`}
            className="sov-notice-action"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setRescheduling(false)}
            data-ocid={`due_notice.cancel_button.${position}`}
            className="sov-notice-action"
          >
            Back
          </button>
        </form>
      ) : (
        <div className="sov-notice-actions">
          {isItem ? (
            <button
              type="button"
              disabled={busy}
              onClick={onSnooze}
              data-ocid={`due_notice.snooze_button.${position}`}
              className="sov-notice-action"
            >
              Snooze 10 min
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={onDismiss}
            data-ocid={`due_notice.dismiss_button.${position}`}
            className="sov-notice-action"
          >
            Dismiss
          </button>
          {isItem ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => setRescheduling(true)}
              data-ocid={`due_notice.edit_button.${position}`}
              className="sov-notice-action"
            >
              Reschedule
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            data-ocid={`due_notice.delete_button.${position}`}
            className="sov-notice-action"
          >
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}
