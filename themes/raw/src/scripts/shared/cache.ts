// A small expiring cache on top of localStorage.
//
// Each entry is stored as JSON: { t: <time it was written, epoch ms>, d: <the value> }.
// localStorage can be full, disabled by the browser, or throw on access (privacy modes), so every
// access is wrapped in try/catch: a failed read behaves like a cache miss, a failed write is
// ignored.

export const HOUR_MS = 60 * 60 * 1000;

/**
 * The value cached under `key`, or undefined if it is missing, unreadable or older than `maxAgeMs`.
 */
export const readCache = (key: string, maxAgeMs: number) => {
  try {
    const entry = JSON.parse(localStorage[key]);
    return Date.now() - entry.t < maxAgeMs ? entry.d : undefined;
  } catch {}
};

/** Caches `value` under `key`, stamped with the current time. */
export const writeCache = (key: string, value: unknown) => {
  try {
    localStorage[key] = JSON.stringify({ t: Date.now(), d: value });
  } catch {}
};
