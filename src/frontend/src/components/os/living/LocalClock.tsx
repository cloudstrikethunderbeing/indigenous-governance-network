import { useEffect, useState } from "react";

import type { DeviceContext } from "@/hooks/useConversationController";

/**
 * A small, discreet local clock and date in the device's locale, time zone
 * and hour format. It ticks on the device once per minute, aligned to the
 * minute boundary; nothing is fetched.
 */

function format(
  now: Date,
  context: DeviceContext,
  options: Intl.DateTimeFormatOptions,
): string {
  try {
    return new Intl.DateTimeFormat(context.locale, {
      timeZone: context.timeZone,
      ...options,
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat(undefined, options).format(now);
  }
}

export default function LocalClock({
  context,
  className = "",
}: {
  context: DeviceContext;
  className?: string;
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer = 0;
    const schedule = () => {
      const current = new Date();
      const untilNextMinute =
        60_000 - (current.getSeconds() * 1000 + current.getMilliseconds());
      timer = window.setTimeout(() => {
        setNow(new Date());
        schedule();
      }, untilNextMinute + 50);
    };
    schedule();
    // A return from the background shows the right minute at once.
    const onVisible = () => {
      if (document.visibilityState === "visible") setNow(new Date());
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const time = format(now, context, {
    hour: "numeric",
    minute: "2-digit",
    hour12: context.hour12,
  });
  const date = format(now, context, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const spoken = format(now, context, {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: context.hour12,
  });

  return (
    <time
      dateTime={now.toISOString()}
      aria-label={`Local time: ${spoken}`}
      title={`${context.timeZone} (${context.utcOffset})`}
      data-ocid="living.local_clock"
      className={`inline-flex min-w-0 select-none items-baseline gap-1.5 whitespace-nowrap font-mono text-[0.7rem] tabular-nums tracking-wide text-[oklch(var(--living-muted))] ${className}`}
    >
      <span className="font-medium text-[oklch(var(--living-foreground))]">
        {time}
      </span>
      <span aria-hidden="true">·</span>
      <span className="truncate">{date}</span>
    </time>
  );
}
