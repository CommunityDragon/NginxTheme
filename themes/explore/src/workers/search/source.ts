// Where the list comes from: the patch's files.exported.txt, and a version string that changes
// whenever the file does (so a cached index can be revalidated without downloading it).

/** URL of a patch's file list. */
export const listUrl = (base: string, patch: string) =>
  `${base}/${patch}/cdragon/files.exported.txt`;

/** The list's version (`v`, "none" when the patch has no list) and size; null when unknown. */
export type ListVersion = { version: string; size: number } | null;

/** Version + uncompressed size from the nginx JSON listing (HEAD lacks a length when gzipped). */
export async function fetchListVersion(base: string, patch: string): Promise<ListVersion> {
  try {
    const response = await fetch(`${base}/json/${patch}/cdragon/`, {
      cache: "no-cache",
    });
    if (response.ok) {
      const listing = (await response.json()) as {
        name: string;
        mtime: string;
        size: number;
      }[];
      const entry = listing.find((item) => item.name === "files.exported.txt");
      return entry
        ? { version: `${entry.mtime}|${entry.size}`, size: entry.size }
        : { version: "none", size: 0 };
    }
    const head = await fetch(listUrl(base, patch), {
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
