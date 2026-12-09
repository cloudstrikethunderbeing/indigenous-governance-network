import { useCallback, useEffect, useRef, useState } from "react";

import { type DueNotice, type DueNoticeRef, ScheduledKind } from "@/backend";
import {
  dateToTimestamp,
  isQuietHoursActive,
  useAcknowledgeInAppDelivery,
  useCancelRecurringObjective,
  useCancelScheduledItem,
  useDeviceTimeZoneSync,
  useDismissScheduledItem,
  useMyDueNoticesQuery,
  useMyQuietHours,
  useMyTimeZone,
  useRescheduleScheduledItem,
  useSnoozeScheduledItem,
} from "@/hooks/useProductivity";

/**
 * SOV — due notices while the app is open.
 *
 * Polls the backend's due notices while signed in (the canister timers do the
 * scheduling; this only reads what is due). A newly due item raises a browser
 * notification only when the person granted Notification permission and quiet
 * hours are not in effect. During quiet hours (read in the saved time zone) and
 * for notices the backend holds for quiet hours, nothing is shown in the app
 * either. Nothing is shown when the app is fully closed.
 */

const POLL_MS = 30_000;

export type BrowserNotificationPermission =
  | NotificationPermission
  | "unsupported";

function notificationsSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

function currentPermission(): BrowserNotificationPermission {
  return notificationsSupported() ? Notification.permission : "unsupported";
}

/** A stable identity for a due notice, including its delivery instance. */
export function dueNoticeKey(notice: DueNotice): string {
  if (notice.__kind__ === "scheduledItem") {
    const item = notice.scheduledItem;
    return `item-${item.id.toString()}-${item.fireAt.toString()}`;
  }
  const objective = notice.objectiveCheckIn;
  return `objective-${objective.id.toString()}-${objective.nextCheckInAt.toString()}`;
}

/** Whether the backend is holding this notice until quiet hours end. */
function heldForQuietHours(notice: DueNotice): boolean {
  const status =
    notice.__kind__ === "scheduledItem"
      ? notice.scheduledItem.status
      : notice.objectiveCheckIn.status;
  return status.__kind__ === "heldForQuietHours";
}

/** The reference used to acknowledge a notice. */
export function dueNoticeRef(notice: DueNotice): DueNoticeRef {
  return notice.__kind__ === "scheduledItem"
    ? { __kind__: "scheduledItem", scheduledItem: notice.scheduledItem.id }
    : {
        __kind__: "objectiveCheckIn",
        objectiveCheckIn: notice.objectiveCheckIn.id,
      };
}

/** The title and body a notice is announced with. */
export function dueNoticeText(notice: DueNotice): {
  title: string;
  body: string;
} {
  if (notice.__kind__ === "scheduledItem") {
    const item = notice.scheduledItem;
    const label =
      item.kind === ScheduledKind.alarm
        ? "Alarm"
        : item.kind === ScheduledKind.appointment
          ? "Appointment"
          : "Reminder";
    return { title: `${label}: ${item.title}`, body: item.details };
  }
  const objective = notice.objectiveCheckIn;
  return { title: `Check-in: ${objective.title}`, body: objective.details };
}

export function useDueNotices({ signedIn }: { signedIn: boolean }) {
  const notices = useMyDueNoticesQuery(signedIn ? POLL_MS : undefined);
  const quietHours = useMyQuietHours();
  const { timeZone } = useMyTimeZone();
  useDeviceTimeZoneSync();
  const snooze = useSnoozeScheduledItem();
  const dismiss = useDismissScheduledItem();
  const reschedule = useRescheduleScheduledItem();
  const cancelItem = useCancelScheduledItem();
  const cancelObjective = useCancelRecurringObjective();
  const acknowledge = useAcknowledgeInAppDelivery();

  const [permission, setPermission] =
    useState<BrowserNotificationPermission>(currentPermission);
  const announced = useRef<Set<string> | null>(null);

  // Re-read the quiet-hours window each minute so notices return when it ends.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!signedIn) return;
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, [signedIn]);

  const quietActive = isQuietHoursActive(quietHours.data, now, timeZone);
  const list =
    signedIn && !quietActive
      ? (notices.data ?? []).filter((notice) => !heldForQuietHours(notice))
      : [];

  // Announce only notices that became due after the first read, so opening the
  // app never replays a burst of old notifications.
  useEffect(() => {
    if (!signedIn || !notices.data) return;
    const keys = notices.data.map(dueNoticeKey);
    if (announced.current === null) {
      announced.current = new Set(keys);
      return;
    }
    const seen = announced.current;
    for (const notice of notices.data) {
      const key = dueNoticeKey(notice);
      if (seen.has(key)) continue;
      seen.add(key);
      if (permission !== "granted" || quietActive || heldForQuietHours(notice))
        continue;
      const { title, body } = dueNoticeText(notice);
      try {
        new Notification(title, { body, tag: key });
      } catch {
        // Some mobile browsers only allow notifications from a service worker.
      }
    }
  }, [signedIn, notices.data, permission, quietActive]);

  // Forget announcements when the identity signs out.
  useEffect(() => {
    if (!signedIn) announced.current = null;
  }, [signedIn]);

  const requestBrowserNotifications = useCallback(async () => {
    if (!notificationsSupported()) {
      setPermission("unsupported");
      return "unsupported" as const;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  }, []);

  const snoozeNotice = useCallback(
    (notice: DueNotice, minutes = 10) => {
      if (notice.__kind__ !== "scheduledItem") return Promise.resolve(null);
      return snooze.mutateAsync({ id: notice.scheduledItem.id, minutes });
    },
    [snooze],
  );
  const dismissNotice = useCallback(
    (notice: DueNotice) =>
      notice.__kind__ === "scheduledItem"
        ? dismiss.mutateAsync(notice.scheduledItem.id)
        : acknowledge.mutateAsync(dueNoticeRef(notice)),
    [dismiss, acknowledge],
  );
  const rescheduleNotice = useCallback(
    (notice: DueNotice, fireAt: Date) => {
      if (notice.__kind__ !== "scheduledItem") return Promise.resolve(null);
      return reschedule.mutateAsync({
        id: notice.scheduledItem.id,
        fireAt: dateToTimestamp(fireAt),
      });
    },
    [reschedule],
  );
  const cancelNotice = useCallback(
    (notice: DueNotice) =>
      notice.__kind__ === "scheduledItem"
        ? cancelItem.mutateAsync(notice.scheduledItem.id)
        : cancelObjective.mutateAsync(notice.objectiveCheckIn.id),
    [cancelItem, cancelObjective],
  );
  const acknowledgeNotice = useCallback(
    (notice: DueNotice) => acknowledge.mutateAsync(dueNoticeRef(notice)),
    [acknowledge],
  );

  return {
    notices: list,
    isLoading: signedIn && notices.isLoading,
    error: notices.error ? notices.error.message : null,
    quietHoursActive: quietActive,
    timeZone,
    permission,
    requestBrowserNotifications,
    snooze: snoozeNotice,
    dismiss: dismissNotice,
    reschedule: rescheduleNotice,
    cancel: cancelNotice,
    acknowledge: acknowledgeNotice,
    isActing:
      snooze.isPending ||
      dismiss.isPending ||
      reschedule.isPending ||
      cancelItem.isPending ||
      cancelObjective.isPending ||
      acknowledge.isPending,
  };
}

export type DueNoticesController = ReturnType<typeof useDueNotices>;
