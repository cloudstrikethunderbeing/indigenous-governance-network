import { useEffect, useState } from "react";

import { findApp } from "@/components/os/appRegistry";
import { minimizedWindowKeys, restoreWindow } from "@/hooks/useWindowState";

/** The window event broadcast when any window state changes. */
const WINDOW_EVENT = "sovereign:window-change";

/**
 * The minimized-windows tray: one icon per minimized window, floating above the
 * dock. With a single window it sits still; with several, the icons fan out in
 * a gentle arc so each stays individually reachable. Choosing an icon restores
 * that window to the mode it had before it was minimized.
 *
 * Every app is listed here, including apps without a dock entry, so nothing can
 * be minimized into an unreachable state.
 */
export default function MinimizedTray() {
  const [keys, setKeys] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setKeys(minimizedWindowKeys());
    sync();
    window.addEventListener(WINDOW_EVENT, sync);
    return () => window.removeEventListener(WINDOW_EVENT, sync);
  }, []);

  const apps = keys
    .map((key) => findApp(key))
    .filter((app): app is NonNullable<typeof app> => app !== undefined);

  if (apps.length === 0) return null;

  const count = apps.length;
  const center = (count - 1) / 2;

  return (
    <div
      data-ocid="os.minimized_tray"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center md:bottom-28"
    >
      <fieldset
        aria-label="Minimized windows"
        className="pointer-events-auto flex items-end gap-1.5 border-0 px-2"
      >
        <legend className="sr-only">Minimized windows</legend>
        {apps.map((app, index) => {
          // Fan the icons out: the middle sits highest, the edges dip down.
          const offset = index - center;
          const lift = Math.abs(offset) * 6;
          const tilt = offset * 4;
          return (
            <button
              key={app.key}
              type="button"
              data-ocid={`os.minimized_tray.item.${index + 1}`}
              aria-label={`Restore ${app.label}`}
              onClick={() => restoreWindow(app.key)}
              style={{
                transform: `translateY(${lift}px) rotate(${tilt}deg)`,
              }}
              className="os2-tray-item os2-focus"
            >
              <app.icon className="size-5" aria-hidden="true" />
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
