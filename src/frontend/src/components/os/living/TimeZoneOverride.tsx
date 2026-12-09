import { Check, Loader2 } from "lucide-react";
import { useState } from "react";

import { TimeZoneSource } from "@/backend";
import {
  browserTimeZone,
  formatInTimeZone,
  useMyTimeZone,
  useSetMyTimeZone,
  useSupportedTimeZones,
} from "@/hooks/useProductivity";

/**
 * SOV — advanced manual time zone override. Ordinary use needs nothing here:
 * the device zone is detected and saved automatically. A person who wants a
 * fixed zone picks one and saves it as a manual override, which survives
 * reloads and device changes.
 */

/** Common IANA zones with plain labels; other supported zones follow. */
const LABELLED_ZONES: { value: string; label: string }[] = [
  { value: "America/Vancouver", label: "Pacific (permanent UTC-7), BC" },
  { value: "America/Los_Angeles", label: "Pacific time, US (Los Angeles)" },
  { value: "America/Edmonton", label: "Mountain time (Edmonton)" },
  { value: "America/Regina", label: "Central time, Saskatchewan (Regina)" },
  { value: "America/Winnipeg", label: "Central time (Winnipeg)" },
  { value: "America/Toronto", label: "Eastern time (Toronto)" },
  { value: "America/Halifax", label: "Atlantic time (Halifax)" },
  { value: "America/St_Johns", label: "Newfoundland time (St. John's)" },
  { value: "America/Whitehorse", label: "Yukon time (Whitehorse)" },
  { value: "America/Anchorage", label: "Alaska time (Anchorage)" },
  { value: "Pacific/Honolulu", label: "Hawaii time (Honolulu)" },
  { value: "Europe/London", label: "UK time (London)" },
  { value: "Europe/Paris", label: "Central European time (Paris)" },
  { value: "Australia/Sydney", label: "Eastern Australia (Sydney)" },
  { value: "UTC", label: "Coordinated Universal Time (UTC)" },
];

const zoneLabel = (zone: string) =>
  LABELLED_ZONES.find((z) => z.value === zone)?.label ??
  zone.replaceAll("_", " ");

const actionClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

export function TimeZoneOverride() {
  const zone = useMyTimeZone();
  const supported = useSupportedTimeZones();
  const save = useSetMyTimeZone();
  const [draft, setDraft] = useState<string | null>(null);
  const [savedZone, setSavedZone] = useState<string | null>(null);
  const device = browserTimeZone();
  const current = zone.timeZone;
  const value = draft ?? current;

  const supportedList = supported.data ?? [];
  const supportedSet = new Set(supportedList);
  const labelledZones = LABELLED_ZONES.filter(
    (z) => supportedSet.size === 0 || supportedSet.has(z.value),
  );
  const labelled = new Set(labelledZones.map((z) => z.value));
  const others = [...new Set([...supportedList, value])]
    .filter((z) => !labelled.has(z))
    .sort();

  const unchanged = zone.isManualOverride && value === current;
  const onDevice = current === device;
  const localNow = formatInTimeZone(
    new Date(),
    { weekday: "short", hour: "numeric", minute: "2-digit" },
    current,
    true,
  );

  const saveZone = (ianaName: string) => {
    setSavedZone(null);
    save.mutate(
      { ianaName, source: TimeZoneSource.manual },
      {
        onSuccess: (update) => {
          setDraft(null);
          setSavedZone(update.setting.ianaName);
        },
      },
    );
  };

  const busy = save.isPending || zone.isLoading;

  return (
    <div className="flex min-w-0 flex-col gap-3" data-ocid="time_zone.panel">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">
          {zoneLabel(current)}
        </p>
        <p className="text-sm text-muted-foreground">
          {zone.isManualOverride
            ? `Chosen by you · ${localNow}`
            : `Detected automatically · ${localNow}`}
        </p>
      </div>

      <label htmlFor="time-zone-override" className="sr-only">
        Time zone
      </label>
      <select
        id="time-zone-override"
        value={value}
        disabled={zone.isLoading || supported.isLoading}
        onChange={(e) => {
          setDraft(e.target.value);
          setSavedZone(null);
        }}
        className="h-11 w-full min-w-0 rounded-xl border border-input bg-background/60 px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        data-ocid="time_zone.select"
      >
        <optgroup label="Common">
          {labelledZones.map((z) => (
            <option key={z.value} value={z.value}>
              {z.label}
            </option>
          ))}
        </optgroup>
        <optgroup label="All zones">
          {others.map((z) => (
            <option key={z} value={z}>
              {z.replaceAll("_", " ")}
            </option>
          ))}
        </optgroup>
      </select>

      {save.isError && (
        <p
          className="text-sm text-destructive"
          role="alert"
          data-ocid="time_zone.error_state"
        >
          {save.error.message}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => saveZone(value)}
          disabled={busy || unchanged}
          className={`${actionClass} bg-primary text-primary-foreground hover:opacity-90`}
          data-ocid="time_zone.save_button"
        >
          {save.isPending && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          Save
        </button>
        {!onDevice && (
          <button
            type="button"
            onClick={() => saveZone(device)}
            disabled={busy}
            className={`${actionClass} border border-border text-foreground hover:bg-muted`}
            data-ocid="time_zone.device_button"
          >
            Use device time zone
          </button>
        )}
        {savedZone && !save.isPending && (
          <output
            className="flex items-center gap-1.5 text-sm text-foreground"
            data-ocid="time_zone.success_state"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Saved
          </output>
        )}
      </div>
    </div>
  );
}
