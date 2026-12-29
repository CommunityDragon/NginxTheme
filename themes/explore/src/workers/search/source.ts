// Where the list comes from: the patch's files.all.txt, or files.exported.txt where there is only
// the exporter's own list, and a version string that changes whenever the file does (so a cached
// index can be revalidated without downloading it).

import { serviceUrl } from "../../lib/service-url.ts";

const EXPORTED_LIST = "files.exported.txt";
/** the lists a patch can have, the most complete first */
const LISTS = ["files.all.txt", EXPORTED_LIST];

/** URLs of a patch's file list, to be tried in this order. */
export const listUrls = (base: string, patch: string) =>
  LISTS.map((name) => `${base}/${patch}/cdragon/${name}`);

/** The list's version (`v`, "none" when the patch has no list) and size; null when unknown. */
export type ListVersion = { version: string; size: number } | null;

/** Version + uncompressed size from the nginx JSON listing (HEAD lacks a length when gzipped). */
export async function fetchListVersion(base: string, patch: string): Promise<ListVersion> {
  try {
    const response = await fetch(base + serviceUrl("json", `/${patch}/cdragon/`), {
      cache: "no-cache",
    });
    if (response.ok) {
      const listing = (await response.json()) as {
        name: string;
        mtime: string;
        size: number;
      }[];
      const entry = LISTS.map((name) => listing.find((item) => item.name === name)).find(Boolean);
      return entry
        ? { version: `${entry.mtime}|${entry.size}`, size: entry.size }
        : { version: "none", size: 0 };
    }
    const head = await fetch(`${base}/${patch}/cdragon/${EXPORTED_LIST}`, {
      method: "HEAD",
      cache: "no-cache",
    });
    if (head.status === 404) {
      return { version: "none", size: 0 };
    }
    const version = `${head.headers.get("last-modified") ?? ""}|${(head.headers.get("etag") ?? "").replace(/^W\//, "")}`;
    return head.ok && version !== "|"
      ? { version, size: +(head.headers.get("content-length") ?? 0) }
      : null;
  } catch {
    return null;
  }
}
