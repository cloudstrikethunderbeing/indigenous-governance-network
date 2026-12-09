import { useActor, useInternetIdentity } from "@caffeineai/core-infrastructure";
import {
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";

import {
  type ActivityEntry,
  type CheckInInput,
  type DueNotice,
  type DueNoticeRef,
  type Note,
  type NoteId,
  type NoteInput,
  type NoteUpdate,
  type ObjectiveCheckIn,
  type ObjectiveId,
  type PersonalTask,
  type PersonalTaskId,
  type PersonalTaskInput,
  type PersonalTaskUpdate,
  type ProductivityError,
  type QuietHours,
  type QuietHoursInput,
  type RecurringObjective,
  type RecurringObjectiveInput,
  type RecurringObjectiveUpdate,
  type ScheduledItem,
  type ScheduledItemId,
  type ScheduledItemInput,
  type ScheduledItemUpdate,
  type TimeZoneSetting,
  TimeZoneSource,
  type TimeZoneUpdate,
  type backendInterface,
  createActor,
} from "@/backend";
import { usePersonalContext, usePersonalReady } from "@/hooks/useEngine";

type Actor = backendInterface;

/**
 * SOV — personal productivity: notes, tasks, reminders, alarms, appointments,
 * recurring objectives, due notices, quiet hours and the activity record.
 *
 * Every list is keyed per principal. Every create carries a client request id
 * that is reused when the same request is retried, so a retry never creates a
 * duplicate. Every mutation invalidates the related lists (and the activity
 * record), so a change made by Kin in conversation and a change made by hand
 * show the same state.
 */

/* ------------------------------------------------------------------ */
/* Shared helpers                                                       */
/* ------------------------------------------------------------------ */

/** Backend nanoseconds → Date, or null when invalid. */
export function timestampToDate(timestamp: bigint): Date | null {
  const date = new Date(Number(timestamp / 1_000_000n));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Date → backend nanoseconds. */
export function dateToTimestamp(date: Date): bigint {
  return BigInt(date.getTime()) * 1_000_000n;
}

/** A plain-language explanation of a productivity refusal. */
export function productivityErrorMessage(error: ProductivityError): string {
  switch (error.__kind__) {
    case "anonymous":
      return "Sign in so Kin can keep this for you.";
    case "notFound":
      return "That item no longer exists.";
    case "invalidInput":
      return error.invalidInput;
    case "notAllowed":
      return error.notAllowed;
  }
}

type ProductivityResult<T> =
  | { __kind__: "ok"; ok: T }
  | { __kind__: "err"; err: ProductivityError };

/** Unwrap a productivity Result, throwing its plain-language reason. */
export function unwrapProductivity<T>(result: ProductivityResult<T>): T {
  if (result.__kind__ === "err")
    throw new Error(productivityErrorMessage(result.err));
  return result.ok;
}

/**
 * Whether quiet hours are in effect at `now`. With a saved IANA `timeZone` the
 * window is read in that zone's wall clock; otherwise the stored offset is used.
 */
export function isQuietHoursActive(
  quiet: QuietHours | null | undefined,
  now: Date = new Date(),
  timeZone?: string,
): boolean {
  if (!quiet?.enabled) return false;
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const offset = timeZone
    ? zoneOffsetMinutes(timeZone, now)
    : Number(quiet.timezoneOffsetMinutes);
  const local = (((utcMinutes + offset) % 1440) + 1440) % 1440;
  const start = Number(quiet.startMinute);
  const end = Number(quiet.endMinute);
  if (start === end) return false;
  return start < end
    ? local >= start && local < end
    : local >= start || local < end;
}

/** This browser's offset in the backend's convention (local minus UTC). */
export function localTimezoneOffsetMinutes(): bigint {
  return BigInt(-new Date().getTimezoneOffset());
}

/* ------------------------------------------------------------------ */
/* Time zone display                                                    */
/* ------------------------------------------------------------------ */

/**
 * Zones the backend keeps on a permanent fixed offset. British Columbia stays
 * on UTC-7 all year, so it is formatted with the fixed Etc/GMT+7 zone (the
 * sign in Etc names is inverted) to match the backend's rule.
 */
const FIXED_ZONES: Record<string, { iana: string; abbreviation: string }> = {
  "America/Vancouver": { iana: "Etc/GMT+7", abbreviation: "PT (UTC-7)" },
};

/** The zone Intl should format with for a saved IANA zone. */
export function formattingTimeZone(zone: string): string {
  return FIXED_ZONES[zone]?.iana ?? zone;
}

const SAVED_ZONE_CACHE = "sov.savedTimeZone";
let savedZone: string | null = (() => {
  try {
    return typeof localStorage === "undefined"
      ? null
      : localStorage.getItem(SAVED_ZONE_CACHE);
  } catch {
    return null;
  }
})();

function rememberSavedZone(zone: string | null) {
  savedZone = zone;
  try {
    if (zone) localStorage.setItem(SAVED_ZONE_CACHE, zone);
    else localStorage.removeItem(SAVED_ZONE_CACHE);
  } catch {
    // Storage may be unavailable (private mode); the in-memory value remains.
  }
}

/** The signed-in person's saved zone when known, else this device's zone. */
export function displayTimeZone(zone?: string | null): string {
  return zone || savedZone || browserTimeZone();
}

/** Format a date in a zone (default: the saved zone), with optional abbreviation. */
export function formatInTimeZone(
  date: Date,
  options: Intl.DateTimeFormatOptions,
  zone?: string | null,
  withAbbreviation = false,
): string {
  const iana = displayTimeZone(zone);
  try {
    const formatter = new Intl.DateTimeFormat(undefined, {
      ...options,
      timeZone: formattingTimeZone(iana),
      ...(withAbbreviation ? { timeZoneName: "short" as const } : {}),
    });
    const fixed = FIXED_ZONES[iana];
    if (!withAbbreviation || !fixed) return formatter.format(date);
    return formatter
      .formatToParts(date)
      .map((part) =>
        part.type === "timeZoneName" ? fixed.abbreviation : part.value,
      )
      .join("");
  } catch {
    return date.toLocaleString(undefined, options);
  }
}

/** A time such as "3:05 PM" in the saved zone. */
export function formatTimeInZone(date: Date, zone?: string | null): string {
  return formatInTimeZone(date, { hour: "numeric", minute: "2-digit" }, zone);
}

/** A weekday, date and time such as "Tue, Apr 7, 3:05 PM" in the saved zone. */
export function formatWhenInZone(date: Date, zone?: string | null): string {
  return formatInTimeZone(
    date,
    {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    },
    zone,
  );
}

/** The zone's offset from UTC in minutes at `date` (local minus UTC). */
export function zoneOffsetMinutes(zone: string, date: Date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: formattingTimeZone(zone),
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(date);
    const get = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? 0);
    const asUtc = Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      get("hour") % 24,
      get("minute"),
      get("second"),
    );
    return Math.round((asUtc - date.getTime()) / 60_000);
  } catch {
    return -date.getTimezoneOffset();
  }
}

/** A `datetime-local` value ("YYYY-MM-DDTHH:mm") for `date` in a zone. */
export function dateToZonedInputValue(date: Date, zone: string): string {
  const shifted = new Date(
    date.getTime() + zoneOffsetMinutes(zone, date) * 60_000,
  );
  return shifted.toISOString().slice(0, 16);
}

/** The instant a `datetime-local` value names in a zone, or null if invalid. */
export function zonedInputValueToDate(
  value: string,
  zone: string,
): Date | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match.map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let instant = wall - zoneOffsetMinutes(zone, new Date(wall)) * 60_000;
  // Re-check once so a value near a clock change lands on the right offset.
  instant = wall - zoneOffsetMinutes(zone, new Date(instant)) * 60_000;
  const result = new Date(instant);
  return Number.isNaN(result.getTime()) ? null : result;
}

function newRequestId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function fingerprint(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    typeof v === "bigint" ? `${v.toString()}n` : v,
  );
}

/** The per-principal key root; null while signed out. */
function useProductivityRoot(): readonly ["productivity", string] | null {
  const { identity, isAuthenticated } = useInternetIdentity();
  if (!isAuthenticated || !identity) return null;
  return ["productivity", identity.getPrincipal().toText()] as const;
}

type ListName =
  | "notes"
  | "tasks"
  | "scheduled"
  | "objectives"
  | "checkIns"
  | "dueNotices"
  | "quietHours"
  | "activity"
  | "timeZone"
  | "supportedTimeZones"
  | "email";

/** Query key for one list of the signed-in principal. */
export function productivityKey(
  principal: string,
  list: ListName,
  ...rest: Array<string | number>
): QueryKey {
  return ["productivity", principal, list, ...rest];
}

/**
 * Invalidate productivity lists for the signed-in principal. With no lists
 * given, every productivity list is refreshed (used after conversational turns
 * where Kin may have changed anything).
 */
export function useInvalidateProductivity() {
  const queryClient = useQueryClient();
  const root = useProductivityRoot();
  return useCallback(
    (lists?: ListName[]) => {
      if (!root) return;
      if (!lists) {
        void queryClient.invalidateQueries({ queryKey: [...root] });
        return;
      }
      for (const list of [...lists, "activity" as const]) {
        void queryClient.invalidateQueries({ queryKey: [...root, list] });
      }
    },
    [queryClient, root],
  );
}

/** A signed-in, per-principal productivity query. */
function useProductivityQuery<T>(
  list: ListName,
  extra: Array<string | number>,
  fetcher: (actor: Actor) => Promise<T>,
  options: { enabled?: boolean; refetchInterval?: number } = {},
) {
  const { actor, isFetching } = useActor(createActor);
  const root = useProductivityRoot();
  const ready = usePersonalReady();
  return useQuery<T>({
    queryKey: [...(root ?? ["productivity", "visitor"]), list, ...extra],
    queryFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      return fetcher(actor);
    },
    enabled:
      !!actor && !isFetching && !!root && ready && (options.enabled ?? true),
    refetchInterval: options.refetchInterval,
  });
}

/** A productivity mutation that unwraps its Result and invalidates lists. */
function useProductivityMutation<TVars, TOk>(
  call: (actor: Actor, vars: TVars) => Promise<ProductivityResult<TOk>>,
  lists: ListName[],
) {
  const { readyActor } = usePersonalContext();
  const invalidate = useInvalidateProductivity();
  return useMutation({
    mutationFn: async (vars: TVars): Promise<TOk> => {
      // Wait for personal setup so a write never races registration.
      const actor = await readyActor();
      return unwrapProductivity(await call(actor, vars));
    },
    onSuccess: () => {
      invalidate(lists);
    },
  });
}

/**
 * A create mutation with a client request id. The id is generated once per
 * distinct input and reused when the same input is submitted again after a
 * failure, so retrying never duplicates the record. Success forgets it.
 */
function useCreateMutation<TInput, TOk>(
  call: (
    actor: Actor,
    clientRequestId: string,
    input: TInput,
  ) => Promise<ProductivityResult<TOk>>,
  lists: ListName[],
) {
  const pending = useRef<{ print: string; id: string } | null>(null);
  const mutation = useProductivityMutation<
    { input: TInput; clientRequestId: string },
    TOk
  >((actor, vars) => call(actor, vars.clientRequestId, vars.input), lists);
  const { mutate: rawMutate, mutateAsync: rawMutateAsync } = mutation;

  const withId = useCallback((input: TInput) => {
    const print = fingerprint(input);
    if (!pending.current || pending.current.print !== print) {
      pending.current = { print, id: newRequestId() };
    }
    return { input, clientRequestId: pending.current.id };
  }, []);
  const settle = useCallback((clientRequestId: string) => {
    if (pending.current?.id === clientRequestId) pending.current = null;
  }, []);

  const mutateAsync = useCallback(
    async (input: TInput) => {
      const vars = withId(input);
      const saved = await rawMutateAsync(vars);
      settle(vars.clientRequestId);
      return saved;
    },
    [withId, settle, rawMutateAsync],
  );
  const mutate = useCallback(
    (
      input: TInput,
      handlers?: {
        onSuccess?: (saved: TOk) => void;
        onError?: (e: Error) => void;
      },
    ) => {
      const vars = withId(input);
      rawMutate(vars, {
        onSuccess: (saved) => {
          settle(vars.clientRequestId);
          handlers?.onSuccess?.(saved);
        },
        onError: (e) => handlers?.onError?.(e),
      });
    },
    [withId, settle, rawMutate],
  );
  return { ...mutation, mutate, mutateAsync };
}

/* ------------------------------------------------------------------ */
/* Notes                                                                */
/* ------------------------------------------------------------------ */

export const useMyNotes = () =>
  useProductivityQuery<Note[]>("notes", [], async (a) =>
    unwrapProductivity(await a.listMyNotes()),
  );
export const useCreateNote = () =>
  useCreateMutation<NoteInput, Note>(
    (a, id, input) => a.createNote(id, input),
    ["notes"],
  );
export const useUpdateNote = () =>
  useProductivityMutation<{ id: NoteId; update: NoteUpdate }, Note>(
    (a, v) => a.updateNote(v.id, v.update),
    ["notes"],
  );
export const useDeleteNote = () =>
  useProductivityMutation<NoteId, null>((a, id) => a.deleteNote(id), ["notes"]);

/* ------------------------------------------------------------------ */
/* Personal tasks                                                       */
/* ------------------------------------------------------------------ */

export const useMyPersonalTasks = () =>
  useProductivityQuery<PersonalTask[]>("tasks", [], async (a) =>
    unwrapProductivity(await a.listMyPersonalTasks()),
  );
export const useCreatePersonalTask = () =>
  useCreateMutation<PersonalTaskInput, PersonalTask>(
    (a, id, input) => a.createPersonalTask(id, input),
    ["tasks"],
  );
export const useUpdatePersonalTask = () =>
  useProductivityMutation<
    { id: PersonalTaskId; update: PersonalTaskUpdate },
    PersonalTask
  >((a, v) => a.updatePersonalTask(v.id, v.update), ["tasks"]);
export const useCompletePersonalTask = () =>
  useProductivityMutation<PersonalTaskId, PersonalTask>(
    (a, id) => a.completePersonalTask(id),
    ["tasks"],
  );
export const useDeletePersonalTask = () =>
  useProductivityMutation<PersonalTaskId, null>(
    (a, id) => a.deletePersonalTask(id),
    ["tasks"],
  );

/* ------------------------------------------------------------------ */
/* Scheduled items: reminders, alarms and appointments                 */
/* ------------------------------------------------------------------ */

const SCHEDULED_LISTS: ListName[] = ["scheduled", "dueNotices"];

export const useMyScheduledItems = () =>
  useProductivityQuery<ScheduledItem[]>("scheduled", [], async (a) =>
    unwrapProductivity(await a.listMyScheduledItems()),
  );

/** This browser's IANA time zone, e.g. America/Vancouver. */
export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/**
 * The caller's saved IANA time zone. `timeZone` falls back to the browser's
 * own zone until one is saved, so reminders always carry a real zone.
 */
export function useMyTimeZone() {
  const query = useProductivityQuery<TimeZoneSetting | null>(
    "timeZone",
    [],
    async (a) => {
      const setting = unwrapProductivity(await a.getMyTimeZone());
      rememberSavedZone(setting?.ianaName ?? null);
      return setting;
    },
  );
  return {
    ...query,
    timeZone: query.data?.ianaName ?? browserTimeZone(),
    isBrowserDefault: !query.data?.ianaName,
    isManualOverride: query.data?.manualOverride ?? false,
  };
}

/**
 * Save the caller's IANA time zone with its source. A manual choice is kept as
 * an override; a device-detected zone is applied by the backend only when no
 * manual override exists.
 */
export function useSetMyTimeZone() {
  const { readyActor } = usePersonalContext();
  const queryClient = useQueryClient();
  const root = useProductivityRoot();
  const invalidate = useInvalidateProductivity();
  const mutation = useMutation({
    mutationFn: async (v: {
      ianaName: string;
      source: TimeZoneSource;
    }): Promise<TimeZoneUpdate> => {
      const actor = await readyActor();
      return unwrapProductivity(
        await actor.setMyTimeZoneFromSource(v.ianaName, v.source),
      );
    },
    onSuccess: (update) => {
      // Show the saved zone at once; the refetch below confirms it.
      rememberSavedZone(update.setting.ianaName);
      if (root)
        queryClient.setQueryData<TimeZoneSetting | null>(
          [...root, "timeZone"],
          update.setting,
        );
      invalidate(["timeZone", "scheduled", "quietHours"]);
    },
  });
  const { mutate } = mutation;
  const saveBrowserZone = useCallback(
    () =>
      mutate({
        ianaName: browserTimeZone(),
        source: TimeZoneSource.deviceDetected,
      }),
    [mutate],
  );
  return { ...mutation, saveBrowserZone };
}

/** The zones the backend supports, for the time zone picker. */
export function useSupportedTimeZones() {
  return useProductivityQuery<string[]>("supportedTimeZones", [], (a) =>
    a.listSupportedTimeZones(),
  );
}

/** The zone dates and times are shown in: the saved zone, else this device's. */
export function useDisplayTimeZone(): string {
  const { data } = useMyTimeZone();
  return displayTimeZone(data?.ianaName);
}

/**
 * The last principal|zone sent (or in flight) by any mounted sync, so several
 * mounts and repeated focus events never send the same zone twice.
 */
let deviceZoneSent: string | null = null;

/**
 * After sign-in, save this device's IANA zone as a device-detected zone, and
 * again whenever the device zone changes (checked on load, focus and when the
 * page becomes visible). A manual override is never overwritten: the backend
 * refuses a device-detected zone while one exists, so syncing is always safe.
 */
export function useDeviceTimeZoneSync() {
  const root = useProductivityRoot();
  const principal = root?.[1] ?? null;
  const zone = useMyTimeZone();
  const { mutate } = useSetMyTimeZone();
  const savedName = zone.data?.ianaName ?? null;
  const manual = zone.data?.manualOverride ?? false;
  // Wait for the first read (success or failure) so a known zone is not resent.
  const loaded = zone.isFetched;

  useEffect(() => {
    if (!principal || !loaded) return;
    const check = () => {
      if (manual) return;
      const device = browserTimeZone();
      const key = `${principal}|${device}`;
      if (device === savedName || deviceZoneSent === key) return;
      deviceZoneSent = key;
      mutate(
        { ianaName: device, source: TimeZoneSource.deviceDetected },
        {
          onError: () => {
            // Allow the next load, focus or visibility check to retry.
            if (deviceZoneSent === key) deviceZoneSent = null;
          },
        },
      );
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") check();
    };
    check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [principal, loaded, manual, savedName, mutate]);
}

/** Create a scheduled item in the caller's time zone unless one is given. */
export function useCreateScheduledItem() {
  const { timeZone } = useMyTimeZone();
  return useCreateMutation<ScheduledItemInput, ScheduledItem>(
    (a, id, input) =>
      a.createScheduledItem(id, {
        ...input,
        timeZone: input.timeZone ?? timeZone,
      }),
    SCHEDULED_LISTS,
  );
}
export const useUpdateScheduledItem = () =>
  useProductivityMutation<
    { id: ScheduledItemId; update: ScheduledItemUpdate },
    ScheduledItem
  >((a, v) => a.updateScheduledItem(v.id, v.update), SCHEDULED_LISTS);
export const useRescheduleScheduledItem = () =>
  useProductivityMutation<
    { id: ScheduledItemId; fireAt: bigint },
    ScheduledItem
  >((a, v) => a.rescheduleScheduledItem(v.id, v.fireAt), SCHEDULED_LISTS);
export const useSnoozeScheduledItem = () =>
  useProductivityMutation<
    { id: ScheduledItemId; minutes: number },
    ScheduledItem
  >(
    (a, v) =>
      a.snoozeScheduledItem(v.id, BigInt(Math.max(1, Math.round(v.minutes)))),
    SCHEDULED_LISTS,
  );
export const useDismissScheduledItem = () =>
  useProductivityMutation<ScheduledItemId, ScheduledItem>(
    (a, id) => a.dismissScheduledItem(id),
    SCHEDULED_LISTS,
  );
export const useCancelScheduledItem = () =>
  useProductivityMutation<ScheduledItemId, ScheduledItem>(
    (a, id) => a.cancelScheduledItem(id),
    SCHEDULED_LISTS,
  );

/* ------------------------------------------------------------------ */
/* Recurring objectives and check-ins                                   */
/* ------------------------------------------------------------------ */

const OBJECTIVE_LISTS: ListName[] = ["objectives", "dueNotices"];

export const useMyRecurringObjectives = () =>
  useProductivityQuery<RecurringObjective[]>("objectives", [], async (a) =>
    unwrapProductivity(await a.listMyRecurringObjectives()),
  );
export const useCreateRecurringObjective = () =>
  useCreateMutation<RecurringObjectiveInput, RecurringObjective>(
    (a, id, input) => a.createRecurringObjective(id, input),
    OBJECTIVE_LISTS,
  );
export const useUpdateRecurringObjective = () =>
  useProductivityMutation<
    { id: ObjectiveId; update: RecurringObjectiveUpdate },
    RecurringObjective
  >((a, v) => a.updateRecurringObjective(v.id, v.update), OBJECTIVE_LISTS);
export const useCancelRecurringObjective = () =>
  useProductivityMutation<ObjectiveId, RecurringObjective>(
    (a, id) => a.cancelRecurringObjective(id),
    OBJECTIVE_LISTS,
  );
export const useMyObjectiveCheckIns = (id: ObjectiveId | null) =>
  useProductivityQuery<ObjectiveCheckIn[]>(
    "checkIns",
    [id?.toString() ?? "none"],
    async (a) =>
      id === null
        ? []
        : unwrapProductivity(await a.listMyObjectiveCheckIns(id)),
    { enabled: id !== null },
  );
export const useCheckInRecurringObjective = () =>
  useCreateMutation<
    { id: ObjectiveId; checkIn: CheckInInput },
    ObjectiveCheckIn
  >(
    (a, requestId, input) =>
      a.checkInRecurringObjective(input.id, requestId, input.checkIn),
    [...OBJECTIVE_LISTS, "checkIns"],
  );

/* ------------------------------------------------------------------ */
/* Due notices, delivery, quiet hours, activity and email              */
/* ------------------------------------------------------------------ */

export const useMyDueNoticesQuery = (refetchInterval?: number) =>
  useProductivityQuery<DueNotice[]>(
    "dueNotices",
    [],
    async (a) => unwrapProductivity(await a.listMyDueNotices()),
    { refetchInterval },
  );
export const useAcknowledgeInAppDelivery = () =>
  useProductivityMutation<DueNoticeRef, DueNotice>(
    (a, ref) => a.acknowledgeInAppDelivery(ref),
    ["dueNotices", "scheduled", "objectives"],
  );
export const useMyQuietHours = () =>
  useProductivityQuery<QuietHours>("quietHours", [], async (a) =>
    unwrapProductivity(await a.getMyQuietHours()),
  );
export const useSetMyQuietHours = () =>
  useProductivityMutation<QuietHoursInput, QuietHours>(
    (a, input) => a.setMyQuietHours(input),
    ["quietHours", "dueNotices"],
  );
export const useMyActivity = (limit = 50) =>
  useProductivityQuery<ActivityEntry[]>("activity", [limit], async (a) =>
    unwrapProductivity(await a.listMyActivity(BigInt(limit))),
  );
export const useMyEmailDeliveryAvailability = () =>
  useProductivityQuery<boolean>("email", [], (a) =>
    a.getMyEmailDeliveryAvailability(),
  );
