/**
 * Last GPS fix, kept on this device only, so the map can open where the user
 * was instead of a hard-coded city. It only sets the initial view: it is never
 * treated as the current position.
 */
const KEY = "vigla:last-position";

export function readLastPosition(): [number, number] | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1])) return [v[0], v[1]];
  } catch {
    /* storage unavailable or corrupted */
  }
  return null;
}

export function writeLastPosition(lat: number, lng: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify([lat, lng]));
  } catch {
    /* storage unavailable */
  }
}
