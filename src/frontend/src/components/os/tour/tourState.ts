/**
 * SOVEREIGN OS — guided-tour state.
 *
 * The tour is optional, needs no sign-in, and can be started from the welcome
 * screen, replayed from Help, or replayed automatically by Exhibition Mode. A
 * tiny window-event bus lets any surface ask the desktop to start the tour
 * without threading props through the whole shell. Whether the tour has been
 * seen is a per-session display preference, kept separate from governance and
 * identity settings.
 */

/** The sessionStorage key recording that the tour has been seen this session. */
export const TOUR_SEEN_KEY = "sovereign.os.tour.seen";

/** The window event that asks the desktop to start the tour. */
export const TOUR_START_EVENT = "sovereign:start-tour";

/** Whether the tour has already been seen this session. */
export function hasSeenTour(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(TOUR_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

/** Record that the tour has been seen this session. */
export function markTourSeen(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(TOUR_SEEN_KEY, "1");
  } catch {
    // A storage failure never blocks the tour.
  }
}

/** Ask the desktop to start the guided tour from anywhere in the app. */
export function requestTour(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(TOUR_START_EVENT));
}
