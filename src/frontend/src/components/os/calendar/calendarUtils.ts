import type { SampleEvent } from "@/data/sampleNation";
import {
  displayTimeZone,
  formatInTimeZone,
  formattingTimeZone,
  zonedInputValueToDate,
} from "@/hooks/useProductivity";

/**
 * Calendar date helpers. Every day, month and time is read in the person's
 * saved time zone (America/Vancouver as permanent UTC-7), not the device's.
 * Pass `zone` to use a specific IANA zone; it defaults to the saved zone.
 */

/** A single day cell in the month grid. */
export interface CalendarDay {
  /** Stable key for the cell, e.g. "2026-04-11". */
  key: string;
  /** Midday of this calendar day in the zone. */
  date: Date;
  /** The day of the month, 1–31. */
  dayOfMonth: number;
  /** Whether the date belongs to the displayed month. */
  inMonth: boolean;
  /** Whether the date is today. */
  isToday: boolean;
  /** Events that start on this date, in start-time order. */
  events: SampleEvent[];
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Short weekday headings for the month grid, Sunday first. */
export const weekdayLabels = WEEKDAY_LABELS;

/** Parse an ISO date-time string into a Date, or null when invalid. */
export function parseEventDate(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The calendar year, month (0–11) and day of `date` in the zone. */
function zonedParts(date: Date, zone?: string | null) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: formattingTimeZone(displayTimeZone(zone)),
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }).formatToParts(date);
    const get = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? 0);
    return { year: get("year"), month: get("month") - 1, day: get("day") };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      day: date.getDate(),
    };
  }
}

const pad2 = (n: number) => `${n}`.padStart(2, "0");

/** The YYYY-MM-DD key of a calendar day (month 0–11; overflow normalized). */
function keyOf(year: number, month: number, day: number): string {
  const d = new Date(Date.UTC(year, month, day));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** Midday of a calendar day in the zone (month 0–11; overflow normalized). */
function middayOf(
  year: number,
  month: number,
  day: number,
  zone?: string | null,
): Date {
  const key = keyOf(year, month, day);
  return (
    zonedInputValueToDate(`${key}T12:00`, displayTimeZone(zone)) ??
    new Date(`${key}T12:00:00Z`)
  );
}

/** A stable YYYY-MM-DD key for the day `date` falls on in the zone. */
export function dayKey(date: Date, zone?: string | null): string {
  const { year, month, day } = zonedParts(date, zone);
  return keyOf(year, month, day);
}

/** Format a date as a long, readable label, e.g. "Saturday, 11 April 2026". */
export function formatLongDate(date: Date, zone?: string | null): string {
  return formatInTimeZone(
    date,
    { weekday: "long", day: "numeric", month: "long", year: "numeric" },
    zone,
  );
}

/** Format a date as a compact label, e.g. "Sat 11 Apr". */
export function formatShortDate(date: Date, zone?: string | null): string {
  return formatInTimeZone(
    date,
    { weekday: "short", day: "numeric", month: "short" },
    zone,
  );
}

/** Format a time as a compact label, e.g. "10:00". */
export function formatTime(date: Date, zone?: string | null): string {
  return formatInTimeZone(date, { hour: "2-digit", minute: "2-digit" }, zone);
}

/** Format an event's start–end range, e.g. "10:00 – 12:00". */
export function formatTimeRange(
  event: SampleEvent,
  zone?: string | null,
): string {
  const start = parseEventDate(event.startTime);
  const end = parseEventDate(event.endTime);
  if (!start) return "Time to be confirmed";
  if (!end) return formatTime(start, zone);
  return `${formatTime(start, zone)} – ${formatTime(end, zone)}`;
}

/** The month label for a date, e.g. "April 2026". */
export function formatMonthLabel(date: Date, zone?: string | null): string {
  return formatInTimeZone(date, { month: "long", year: "numeric" }, zone);
}

/** Events sorted by start time, earliest first. */
export function sortEventsByStart(events: SampleEvent[]): SampleEvent[] {
  return [...events].sort((a, b) => {
    const aTime = parseEventDate(a.startTime)?.getTime() ?? 0;
    const bTime = parseEventDate(b.startTime)?.getTime() ?? 0;
    return aTime - bTime;
  });
}

/** Group events by their start day key, preserving start-time order. */
export function groupEventsByDay(
  events: SampleEvent[],
  zone?: string | null,
): Map<string, SampleEvent[]> {
  const grouped = new Map<string, SampleEvent[]>();
  for (const event of sortEventsByStart(events)) {
    const start = parseEventDate(event.startTime);
    if (!start) continue;
    const key = dayKey(start, zone);
    const bucket = grouped.get(key);
    if (bucket) bucket.push(event);
    else grouped.set(key, [event]);
  }
  return grouped;
}

/**
 * Build a six-week (42 cell) month grid for the month containing `monthDate`
 * in the zone, Sunday first, including the leading and trailing days that
 * complete the weeks.
 */
export function buildMonthGrid(
  monthDate: Date,
  events: SampleEvent[],
  today: Date,
  zone?: string | null,
): CalendarDay[] {
  const grouped = groupEventsByDay(events, zone);
  const { year, month } = zonedParts(monthDate, zone);
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const todayKey = dayKey(today, zone);

  const days: CalendarDay[] = [];
  for (let index = 0; index < 42; index += 1) {
    const calendar = new Date(Date.UTC(year, month, 1 - firstWeekday + index));
    const cellYear = calendar.getUTCFullYear();
    const cellMonth = calendar.getUTCMonth();
    const cellDay = calendar.getUTCDate();
    const key = keyOf(cellYear, cellMonth, cellDay);
    days.push({
      key,
      date: middayOf(cellYear, cellMonth, cellDay, zone),
      dayOfMonth: cellDay,
      inMonth: cellMonth === month,
      isToday: key === todayKey,
      events: grouped.get(key) ?? [],
    });
  }
  return days;
}

/** The first day of the month that contains the given date, in the zone. */
export function startOfMonth(date: Date, zone?: string | null): Date {
  const { year, month } = zonedParts(date, zone);
  return middayOf(year, month, 1, zone);
}

/** Shift a month by a whole number of months, in the zone. */
export function addMonths(
  date: Date,
  amount: number,
  zone?: string | null,
): Date {
  const { year, month } = zonedParts(date, zone);
  return middayOf(year, month + amount, 1, zone);
}
