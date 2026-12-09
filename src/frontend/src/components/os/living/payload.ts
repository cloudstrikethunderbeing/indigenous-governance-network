/**
 * Shared helpers for the trusted fluid component set. Every fluid component
 * receives a backend `ComponentDescriptor` whose `dataPayload` is a list of
 * `[key, value]` text pairs; these helpers read that payload safely and format
 * the numbers the components display.
 */

/** A component descriptor's payload as an ordered list of key/value pairs. */
export type FluidPayload = Array<[string, string]>;

/** The first value for a key, or an empty string when the key is absent. */
export function payloadValue(payload: FluidPayload, key: string): string {
  const match = payload.find(([entryKey]) => entryKey === key);
  return match ? match[1] : "";
}

/** Every value for a key, in payload order. */
export function payloadValues(payload: FluidPayload, key: string): string[] {
  return payload
    .filter(([entryKey]) => entryKey === key)
    .map(([, value]) => value);
}

/** The payload as `{ key, value }` rows, preserving order. */
export function payloadRows(
  payload: FluidPayload,
): Array<{ key: string; value: string }> {
  return payload.map(([key, value]) => ({ key, value }));
}

/** Parse a text value into a finite number, or null when it is not numeric. */
export function toNumber(value: string): number | null {
  const parsed = Number(value.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

/** Format an integer count with thousands separators. */
export function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(value));
}

/** Format a percentage to one decimal place, clamped to 0–100. */
export function formatPercent(value: number): string {
  const clamped = Math.min(100, Math.max(0, value));
  return `${clamped.toFixed(1)}%`;
}

/** A short, human label for a payload key such as `inFavor` → `In favor`. */
export function humanizeKey(key: string): string {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  if (spaced.length === 0) return key;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** The normalized URL when it is an absolute http(s) URL, otherwise null. */
export function safeHttpUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

/** The normalized URL when it is an absolute https URL, otherwise null. */
export function safeHttpsUrl(raw: string): string | null {
  const url = safeHttpUrl(raw);
  return url?.startsWith("https://") ? url : null;
}

/** The bare host of a URL (without `www.`), or "" when it cannot be parsed. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
