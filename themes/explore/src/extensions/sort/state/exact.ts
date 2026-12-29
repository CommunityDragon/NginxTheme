// Exact sizes and dates by name, from the folder's JSON listing: the listing shows rounded sizes
// and minutes

import { serviceUrl } from "../../../lib/service-url";

/** each name's exact [size in bytes (-1 if none), modified in ms since 1970 (0 if none)] */
export type ExactValues = Map<string, [number, number]>;

/** a getter that fetches them once, on its first call */
export function exactValues(signal?: AbortSignal) {
  let exact: Promise<ExactValues | null> | undefined;
  return () =>
    (exact ??= fetch(serviceUrl("json", window.CD.pathname), { signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((entries: { name: string; mtime?: string; size?: number }[] | null) => {
        if (!Array.isArray(entries)) {
          return null;
        }
        const byName: ExactValues = new Map();
        for (const entry of entries) {
          byName.set(entry.name, [entry.size ?? -1, Date.parse(entry.mtime || "") || 0]);
        }
        return byName;
      })
      .catch(() => null));
}
