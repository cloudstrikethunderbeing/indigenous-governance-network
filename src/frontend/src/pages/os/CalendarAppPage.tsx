import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileText,
  Flag,
  List,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import OsAppPage from "@/components/os/OsAppPage";
import { useActiveNation } from "@/components/os/attachments/useActiveNation";
import CalendarAgendaView from "@/components/os/calendar/CalendarAgendaView";
import CalendarEventDetail from "@/components/os/calendar/CalendarEventDetail";
import CalendarMonthView from "@/components/os/calendar/CalendarMonthView";
import {
  addMonths,
  dayKey,
  formatMonthLabel,
  formatShortDate,
  formatTimeRange,
  parseEventDate,
  sortEventsByStart,
  startOfMonth,
} from "@/components/os/calendar/calendarUtils";
import { TOUR_TARGETS } from "@/components/os/tour/tourTargets";
import { reportTourAppMounted } from "@/components/os/tour/useSceneReadiness";
import {
  type GuardianCalendarEntry,
  guardianCalendar,
  guardianDemoLabel,
  useGuardianDemoActive,
} from "@/data/guardianProgramDemo";
import { sampleEvents } from "@/data/sampleNation";
import type { SampleEvent } from "@/data/sampleNation";

type CalendarView = "month" | "agenda";

const guardianMilestoneDates = guardianCalendar.filter(
  (entry) => entry.kind === "milestone",
);
const guardianReportDates = guardianCalendar.filter(
  (entry) => entry.kind === "report",
);

function GuardianDateList({
  title,
  icon: Icon,
  entries,
  target,
  ocid,
}: {
  title: string;
  icon: LucideIcon;
  entries: GuardianCalendarEntry[];
  target: string;
  ocid: string;
}) {
  return (
    <section
      data-tour-target={target}
      data-ocid={ocid}
      aria-label={title}
      className="shell-panel-alt space-y-3 p-4"
    >
      <h3 className="flex items-center gap-2 font-display text-base font-medium text-foreground">
        <Icon className="size-4 text-accent" aria-hidden="true" />
        {title}
      </h3>
      <ul className="space-y-2">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="flex min-h-[44px] items-center gap-3 rounded-md border border-border bg-card px-3 py-2"
          >
            <span className="text-tabular w-14 shrink-0 text-xs font-semibold uppercase text-accent">
              {entry.date}
            </span>
            <span className="min-w-0 truncate text-sm font-medium text-foreground">
              {entry.title}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The isolated Guardian Program schedule — milestones and reporting dates.
 * Shown only during the guided Discovery; fictional and never saved.
 */
export function GuardianCalendarDemo() {
  useEffect(() => {
    reportTourAppMounted("calendar");
    return () => reportTourAppMounted("calendar", false);
  }, []);

  return (
    <div className="space-y-4" data-ocid="os.calendar.guardian_demo">
      <p
        role="note"
        data-ocid="os.calendar.guardian_demo_label"
        className="rounded-md border border-dashed border-accent bg-accent/10 px-3 py-2 text-xs font-medium text-accent-foreground"
      >
        {guardianDemoLabel}
      </p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <GuardianDateList
          title="Milestones"
          icon={Flag}
          entries={guardianMilestoneDates}
          target={TOUR_TARGETS.calendarMilestones}
          ocid="os.calendar.guardian_demo.milestones"
        />
        <GuardianDateList
          title="Reporting dates"
          icon={FileText}
          entries={guardianReportDates}
          target={TOUR_TARGETS.calendarReporting}
          ocid="os.calendar.guardian_demo.reporting"
        />
      </div>
    </div>
  );
}

/**
 * The Calendar app: a month grid and an agenda of the sample Nation's events,
 * with a full detail view for a single event.
 */
export default function CalendarAppPage() {
  const today = useMemo(() => new Date(), []);
  const { nationId, readOnly } = useActiveNation();
  const [view, setView] = useState<CalendarView>("month");
  const [monthDate, setMonthDate] = useState(() => startOfMonth(today));
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<SampleEvent | null>(null);

  const upcoming = useMemo(() => sortEventsByStart(sampleEvents), []);

  const selectedDayEvents = useMemo(() => {
    if (!selectedDayKey) return [];
    return upcoming.filter((event) => {
      const start = parseEventDate(event.startTime);
      return start ? dayKey(start) === selectedDayKey : false;
    });
  }, [selectedDayKey, upcoming]);

  const selectedDayDate = useMemo(() => {
    if (!selectedDayKey) return null;
    const match = upcoming.find((event) => {
      const start = parseEventDate(event.startTime);
      return start ? dayKey(start) === selectedDayKey : false;
    });
    return match ? parseEventDate(match.startTime) : null;
  }, [selectedDayKey, upcoming]);

  const demoActive = useGuardianDemoActive();

  if (demoActive) {
    return (
      <OsAppPage appKey="calendar">
        <div className="space-y-4">
          <header className="space-y-2">
            <p className="text-stamp text-accent">Calendar</p>
            <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
              Guardian Program schedule
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              When each stage happens and when the community hears back.
            </p>
            <div className="rule-accent" />
          </header>
          <GuardianCalendarDemo />
        </div>
      </OsAppPage>
    );
  }

  return (
    <OsAppPage appKey="calendar">
      {selectedEvent ? (
        <CalendarEventDetail
          event={selectedEvent}
          nation={nationId}
          readOnly={readOnly}
          onBack={() => setSelectedEvent(null)}
        />
      ) : (
        <div className="space-y-4">
          <header className="space-y-2">
            <p className="text-stamp text-accent">Calendar</p>
            <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
              Upcoming events
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Meetings, gatherings and community events for the Nation. Open an
              event to read its full description and location.
            </p>
            <div className="rule-accent" />
          </header>

          <div
            role="tablist"
            aria-label="Calendar view"
            className="inline-flex rounded-lg border border-border bg-muted p-1"
          >
            <button
              type="button"
              role="tab"
              data-ocid="os.calendar.month_tab"
              aria-selected={view === "month"}
              onClick={() => setView("month")}
              className={[
                "os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-md px-4 text-sm font-medium transition-smooth",
                view === "month"
                  ? "bg-card text-foreground shadow-subtle"
                  : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Month
            </button>
            <button
              type="button"
              role="tab"
              data-ocid="os.calendar.agenda_tab"
              aria-selected={view === "agenda"}
              onClick={() => setView("agenda")}
              className={[
                "os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-md px-4 text-sm font-medium transition-smooth",
                view === "agenda"
                  ? "bg-card text-foreground shadow-subtle"
                  : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              <List className="h-4 w-4" aria-hidden="true" />
              Agenda
            </button>
          </div>

          {view === "month" ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-ocid="os.calendar.prev_month_button"
                  onClick={() =>
                    setMonthDate((current) => addMonths(current, -1))
                  }
                  aria-label="Previous month"
                  className="os-focus-ring inline-flex h-11 w-11 items-center justify-center rounded-md border border-border bg-card text-foreground transition-smooth hover:bg-muted"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <p
                  data-ocid="os.calendar.month_label"
                  className="font-display text-lg font-medium text-foreground"
                >
                  {formatMonthLabel(monthDate)}
                </p>
                <button
                  type="button"
                  data-ocid="os.calendar.next_month_button"
                  onClick={() =>
                    setMonthDate((current) => addMonths(current, 1))
                  }
                  aria-label="Next month"
                  className="os-focus-ring inline-flex h-11 w-11 items-center justify-center rounded-md border border-border bg-card text-foreground transition-smooth hover:bg-muted"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <CalendarMonthView
                monthDate={monthDate}
                events={upcoming}
                today={today}
                selectedDayKey={selectedDayKey}
                onSelectDay={(key) =>
                  setSelectedDayKey((current) => (current === key ? null : key))
                }
                onSelectEvent={setSelectedEvent}
              />

              {selectedDayKey ? (
                <section
                  data-ocid="os.calendar.day_panel"
                  className="shell-panel-alt space-y-3 p-4"
                >
                  <h3 className="font-display text-base font-medium text-foreground">
                    {selectedDayDate
                      ? formatShortDate(selectedDayDate)
                      : "Selected day"}
                  </h3>
                  {selectedDayEvents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No events on this day.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {selectedDayEvents.map((event) => (
                        <li key={event.id}>
                          <button
                            type="button"
                            data-ocid={`os.calendar.day_event.${event.id}`}
                            onClick={() => setSelectedEvent(event)}
                            className="os-focus-ring flex w-full min-h-[44px] flex-col items-start gap-0.5 rounded-md border border-border bg-card px-3 py-2 text-left transition-smooth hover:border-primary/50"
                          >
                            <span className="text-sm font-medium text-foreground">
                              {event.title}
                            </span>
                            <span className="text-tabular text-xs text-muted-foreground">
                              {formatTimeRange(event)} · {event.location}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ) : null}
            </div>
          ) : (
            <CalendarAgendaView
              events={upcoming}
              onSelectEvent={setSelectedEvent}
            />
          )}
        </div>
      )}
    </OsAppPage>
  );
}
