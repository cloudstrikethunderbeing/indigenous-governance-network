import { useCallback, useState } from "react";

import {
  discovery,
  getDiscoveryState,
} from "@/components/os/tour/discoveryStore";
import {
  DISCOVERY_IDLE_MS,
  useDiscoveryIdle,
} from "@/components/os/tour/useDiscoveryIdle";

/**
 * SOVEREIGN OS — Exhibition Mode on the desktop.
 *
 * When enabled, Discovery replays after inactivity, using the one shared
 * idle controller and its single duration. It never starts while Discovery is
 * already running. In controlled mode the caller owns the on/off state (the
 * real backend exhibition session).
 */

/** Kept for hosts: the shared Discovery inactivity duration. */
export const EXHIBITION_IDLE_MS = DISCOVERY_IDLE_MS;

const EXHIBITION_KEY = "sovereign.os.tour.exhibition";

function readExhibition(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(EXHIBITION_KEY) === "1";
  } catch {
    return false;
  }
}

function writeExhibition(on: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(EXHIBITION_KEY, on ? "1" : "0");
  } catch {
    // A storage failure never blocks Exhibition Mode.
  }
}

export interface ExhibitionMode {
  enabled: boolean;
  toggle: () => void;
  stop: () => void;
}

export function useExhibitionMode({
  tourActive,
  onIdle,
  controlled,
  onToggle,
  onStop,
}: {
  tourActive: boolean;
  onIdle?: () => void;
  controlled?: boolean;
  onToggle?: () => void;
  onStop?: () => void;
}): ExhibitionMode {
  const isControlled = controlled !== undefined;
  const [localEnabled, setLocalEnabled] = useState<boolean>(() =>
    readExhibition(),
  );
  const enabled = isControlled ? controlled === true : localEnabled;

  useDiscoveryIdle({
    enabled: enabled && !tourActive,
    onIdle: () => {
      if (getDiscoveryState().active) return;
      if (onIdle) onIdle();
      else discovery.start(0);
    },
  });

  const stop = useCallback(() => {
    if (isControlled) {
      onStop?.();
      return;
    }
    setLocalEnabled(false);
    writeExhibition(false);
  }, [isControlled, onStop]);

  const toggle = useCallback(() => {
    if (isControlled) {
      onToggle?.();
      return;
    }
    setLocalEnabled((current) => {
      const next = !current;
      writeExhibition(next);
      return next;
    });
  }, [isControlled, onToggle]);

  return { enabled, toggle, stop };
}
