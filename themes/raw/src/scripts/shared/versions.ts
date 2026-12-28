// "latest" and "pbe" are aliases for real patches. This module finds out which version one points
// at, and when that last changed (the Last-Modified of its content-metadata.json; the folder's own
// modification time goes stale). Used by the alias pill (page/listing/crumbs/alias-pill.ts), the
// games menu (page/nav/games-menu.ts) and the home page's cards (page/listing/home/home.ts).
import { HOUR_MS, readCache, writeCache } from "./cache.ts";

/** What is known about an alias patch: its version and when it last changed. */
export type Meta = {
  /** the full version string, from content-metadata.json */
  v: string;
  /** when it last changed (epoch ms, from the file's Last-Modified header; 0 if that is missing) */
  t: number;
};

/** "16.23.8418428+branch.releases-16-23.content.release" -> "16.23" */
export const shortVersion = (version: string) => version.split(".").slice(0, 2).join(".");

/** What was last known about an alias patch, however old, or undefined. */
export const lastKnownVersion = (patch: string): Meta | null | undefined =>
  readCache(`m:${patch}`, Infinity);

/** The requests that are still under way, by patch name, so that a second caller shares them. */
const inFlightRequests: Record<string, Promise<Meta | null>> = {};

/**
 * The version that an alias patch points at, cached for an hour. Gives null when its
 * content-metadata.json cannot be read, and that is cached too. Calls that come in while the file
 * is being fetched share the one request.
 *
 * @param patch the alias patch's name: "latest" or "pbe"
 */
export const versionOf = (patch: string): Promise<Meta | null> => {
  // readCache gives undefined for a miss, so a cached null (could not be read) counts as a hit
  const cached = readCache(`m:${patch}`, HOUR_MS);
  if (cached !== undefined) {
    return Promise.resolve(cached);
  }

  return (inFlightRequests[patch] ??= fetch(`/${patch}/content-metadata.json`)
    .then((response) =>
      (response.ok ? response.json() : Promise.reject(response.status)).then((metadata) => ({
        v: metadata.version,
        t: Date.parse(response.headers.get("last-modified")!) || 0,
      })),
    )
    // a failed request or a bad file gives null
    .catch(() => null)
    // cache the answer and forget the request, once it is done
    .then((meta) => {
      writeCache(`m:${patch}`, meta);
      delete inFlightRequests[patch];
      return meta;
    }));
};
