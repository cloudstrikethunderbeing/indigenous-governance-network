/**
 * Sign-in return handling for shared invitation links and the Nation launcher.
 *
 * Internet Identity opens in a popup and the app keeps its current URL, so a
 * signed-out visitor who opens an invitation link or the launcher stays on that
 * page after signing in. This module makes that guarantee explicit and
 * resilient: it remembers the destination before sign-in starts and, once the
 * visitor is authenticated, sends them back to it if the router ever lands them
 * somewhere else (for example the default home after a reload).
 *
 * Only same-origin return paths are ever stored or navigated to, so a crafted
 * link cannot turn the return step into an open redirect.
 */

const STORAGE_KEY = "sovereign.signInReturnTo";

/**
 * The routes a return destination may point at: the shared invitation pages and
 * the Nation launcher. Signing in from the launcher must keep the person on the
 * launcher so they can finish the flow and reach the founding council.
 */
const RETURN_PATHS = [
  "/os/founding",
  "/os/membership-invitation",
  "/os/launcher",
];

/** Whether a path is one of the app's own sign-in return pages. */
export function isInvitationPath(pathname: string): boolean {
  return RETURN_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/**
 * Remember the current return destination (path plus query string) so it can be
 * restored after sign-in. Pages that are not a return destination are ignored.
 */
export function rememberSignInReturn(): void {
  if (typeof window === "undefined") return;
  const { pathname, search } = window.location;
  if (!isInvitationPath(pathname)) return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, `${pathname}${search}`);
  } catch {
    // Storage can be unavailable (private mode); the URL itself still holds
    // the destination, so sign-in simply returns to the current page.
  }
}

/** The stored return destination, or null when there is none. */
export function readSignInReturn(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const url = new URL(stored, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    if (!isInvitationPath(url.pathname)) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

/** Forget the stored destination once the visitor has arrived. */
export function clearSignInReturn(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clean up when storage is unavailable.
  }
}
