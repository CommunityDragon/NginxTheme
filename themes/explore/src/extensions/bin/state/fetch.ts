import { idbGet, idbSet } from "../../../core/store";
import type { BinData } from "./data";

type Cache = { e: string | null; m: string | null; at: number; d: BinData };

/** fetch + parse, cached in IndexedDB under the URL and revalidated with ETag / Last-Modified.
 *  A failure is a number: the HTTP status, 0 offline with nothing cached, -1 unreadable JSON */
export async function fetchJson(url: string): Promise<BinData | number> {
  const key = `bin:${url}`;
  const c = await idbGet<Cache>(key);
  // no validator (the dev proxy drops them): trust the copy for ten minutes
  if (c && !c.e && !c.m && Date.now() - c.at < 6e5) return c.d;
  const h: Record<string, string> = {};
  if (c?.e) h["If-None-Match"] = c.e;
  else if (c?.m) h["If-Modified-Since"] = c.m;
  let r: Response;
  try {
    r = await fetch(url, { headers: h });
  } catch {
    return c ? c.d : 0;
  }
  if (r.status === 304 && c) return c.d;
  if (!r.ok) return r.status;
  try {
    const d = (await r.json()) as BinData;
    const e = r.headers.get("etag");
    const m = r.headers.get("last-modified");
    idbSet(key, { e, m, at: Date.now(), d } satisfies Cache);
    return d;
  } catch {
    return -1;
  }
}
