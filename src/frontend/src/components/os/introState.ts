import { useInternetIdentity } from "@caffeineai/core-infrastructure";

/**
 * SOVEREIGN OS — once-per-person introduction state.
 *
 * Welcome and introduction popups appear once per person per device and stay
 * dismissed across browser sessions. The flag lives in localStorage, keyed per
 * principal when signed in and per device otherwise. It is a display
 * preference, kept separate from governance and identity settings, and every
 * popup stays replayable from Help where a Help entry exists.
 */

/** The localStorage key prefix recording that the OS introduction was seen. */
export const INTRO_SEEN_KEY = "sovereign.os.intro.seen";

/** The popup name used for the OS introduction. */
const INTRO = "os.intro";

/** The principal the current session belongs to, kept by useIntroPrincipal. */
let currentPrincipal: string | null = null;

function seenKey(popup: string, principal: string | null): string {
  return `sovereign.seen.${popup}.${principal ?? "device"}`;
}

function resolve(principal: string | null | undefined): string | null {
  return principal === undefined ? currentPrincipal : principal;
}

function read(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/**
 * The signed-in principal (or null) for once-per-person popups. It also keeps
 * the module's current principal so callers without identity access agree.
 */
export function useIntroPrincipal(): {
  principal: string | null;
  ready: boolean;
} {
  const { identity, isAuthenticated, isInitializing } = useInternetIdentity();
  const principal =
    isAuthenticated && identity ? identity.getPrincipal().toText() : null;
  currentPrincipal = principal;
  return { principal, ready: !isInitializing };
}

/** Whether a named popup was already seen by this person on this device. */
export function hasSeenOnce(popup: string, principal?: string | null): boolean {
  if (typeof window === "undefined") return false;
  return read(seenKey(popup, resolve(principal)));
}

/**
 * Record that a named popup was seen. The device key is set too, so a
 * restored session never flashes the popup before its identity resolves.
 */
export function markSeenOnce(popup: string, principal?: string | null): void {
  if (typeof window === "undefined") return;
  const who = resolve(principal);
  try {
    window.localStorage.setItem(seenKey(popup, null), "1");
    if (who) window.localStorage.setItem(seenKey(popup, who), "1");
  } catch {
    // A storage failure never blocks the popup flow.
  }
}

/** Clear a named popup's flag for this person so it can be reopened. */
export function resetSeenOnce(popup: string, principal?: string | null): void {
  if (typeof window === "undefined") return;
  const who = resolve(principal);
  try {
    window.localStorage.removeItem(seenKey(popup, who));
  } catch {
    // A storage failure never blocks the popup flow.
  }
}

/** Whether the OS introduction was already seen by this person here. */
export function hasSeenIntro(principal?: string | null): boolean {
  return hasSeenOnce(INTRO, principal);
}

/** Record that the OS introduction was seen. */
export function markIntroSeen(principal?: string | null): void {
  markSeenOnce(INTRO, principal);
}

/** Clear the OS introduction flag so it replays. */
export function resetIntro(principal?: string | null): void {
  resetSeenOnce(INTRO, principal);
}
