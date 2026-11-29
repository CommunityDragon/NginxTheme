// Where the list comes from: the patch's files.exported.txt and its change validator.

export const listUrl = (base: string, patch: string) =>
  `${base}/${patch}/cdragon/files.exported.txt`;

export type Val = { v: string; size: number } | null;

/** validator + uncompressed size from the nginx JSON listing (HEAD lacks a length when gzipped) */
export async function validator(
  base: string,
  patch: string,
): Promise<{ v: string; size: number } | null> {
  try {
    const r = await fetch(`${base}/json/${patch}/cdragon/`, {
      cache: "no-cache",
    });
    if (r.ok) {
      const l = (await r.json()) as {
        name: string;
        mtime: string;
        size: number;
      }[];
      const e = l.find((x) => x.name === "files.exported.txt");
      return e
        ? { v: `${e.mtime}|${e.size}`, size: e.size }
        : { v: "none", size: 0 };
    }
    const h = await fetch(listUrl(base, patch), {
      method: "HEAD",
      cache: "no-cache",
    });
    if (h.status === 404) return { v: "none", size: 0 };
    const v = `${h.headers.get("last-modified") ?? ""}|${(h.headers.get("etag") ?? "").replace(/^W\//, "")}`;
    return h.ok && v !== "|"
      ? { v, size: +(h.headers.get("content-length") ?? 0) }
      : null;
  } catch {
    return null;
  }
}
