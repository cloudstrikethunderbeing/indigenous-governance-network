import { useCallback, useEffect, useRef, useState } from "react";

import type {
  DeviceContext,
  DeviceLocation,
} from "@/hooks/useConversationController";

/**
 * The device's local context — time zone, locale, UTC offset, clock format
 * and, only when the person has already granted it, location — read entirely
 * on the device. It refreshes on mount (sign-in), when the person returns to
 * the app, and when the time zone or locale changes; the controller hears
 * about it only when a value actually changes. No AI or network calls are
 * made on a timer, and the location permission is never requested here.
 */

/** "UTC-07:00" for the device's current offset. */
function utcOffsetText(now: Date): string {
  const minutes = -now.getTimezoneOffset();
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  const hours = Math.floor(abs / 60)
    .toString()
    .padStart(2, "0");
  const mins = (abs % 60).toString().padStart(2, "0");
  return `UTC${sign}${hours}:${mins}`;
}

function deviceLocale(): string {
  if (typeof navigator !== "undefined" && navigator.language)
    return navigator.language;
  return Intl.DateTimeFormat().resolvedOptions().locale;
}

/** Whether the locale prefers a 12-hour clock (from Intl hourCycle). */
function prefersHour12(locale: string): boolean {
  try {
    const options = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
    }).resolvedOptions();
    if (options.hourCycle)
      return options.hourCycle === "h11" || options.hourCycle === "h12";
    return options.hour12 === true;
  } catch {
    return false;
  }
}

/** The clock-side context, read synchronously from the device. */
function readClockContext(): Omit<DeviceContext, "location"> {
  const locale = deviceLocale();
  return {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    locale,
    utcOffset: utcOffsetText(new Date()),
    hour12: prefersHour12(locale),
  };
}

/** The location, only when geolocation is already granted; never prompts. */
async function readGrantedLocation(): Promise<DeviceLocation | null> {
  if (typeof navigator === "undefined") return null;
  if (!navigator.permissions?.query || !navigator.geolocation) return null;
  try {
    const status = await navigator.permissions.query({ name: "geolocation" });
    if (status.state !== "granted") return null;
  } catch {
    return null;
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          // Rounded so small GPS jitter is not reported as a change.
          latitude: Math.round(position.coords.latitude * 100) / 100,
          longitude: Math.round(position.coords.longitude * 100) / 100,
        }),
      () => resolve(null),
      { enableHighAccuracy: false, maximumAge: 15 * 60_000, timeout: 10_000 },
    );
  });
}

function contextKey(device: DeviceContext): string {
  return JSON.stringify([
    device.timeZone,
    device.locale,
    device.utcOffset,
    device.hour12,
    device.location?.latitude ?? null,
    device.location?.longitude ?? null,
  ]);
}

export function useLocalContext({
  principal,
  setDeviceContext,
}: {
  /** The signed-in principal; a change is a new sign-in and refreshes. */
  principal: string | null;
  setDeviceContext: (device: DeviceContext | null) => void;
}): DeviceContext {
  const [context, setContext] = useState<DeviceContext>(() => ({
    ...readClockContext(),
    location: null,
  }));
  const reportedKey = useRef<string | null>(null);
  const locationRef = useRef<DeviceLocation | null>(null);
  const setDeviceRef = useRef(setDeviceContext);
  setDeviceRef.current = setDeviceContext;

  /** Apply a fresh reading, telling the controller only about real changes. */
  const apply = useCallback((device: DeviceContext) => {
    const key = contextKey(device);
    if (reportedKey.current === key) return;
    reportedKey.current = key;
    setContext(device);
    setDeviceRef.current(device);
  }, []);

  const refreshClock = useCallback(() => {
    apply({ ...readClockContext(), location: locationRef.current });
  }, [apply]);

  const refreshAll = useCallback(() => {
    refreshClock();
    void readGrantedLocation().then((location) => {
      locationRef.current = location;
      refreshClock();
    });
  }, [refreshClock]);

  // Mount and every sign-in: a fresh reading is always reported once.
  // biome-ignore lint/correctness/useExhaustiveDependencies: principal is the sign-in trigger
  useEffect(() => {
    reportedKey.current = null;
    refreshAll();
  }, [principal, refreshAll]);

  // Returning to the app, and locale changes.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshAll();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refreshAll);
    window.addEventListener("languagechange", refreshClock);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refreshAll);
      window.removeEventListener("languagechange", refreshClock);
    };
  }, [refreshAll, refreshClock]);

  // Time zone and DST offset changes have no event: a local, on-device check
  // once a minute (no network, no AI) reports only an actual change.
  useEffect(() => {
    const id = window.setInterval(refreshClock, 60_000);
    return () => window.clearInterval(id);
  }, [refreshClock]);

  return context;
}
