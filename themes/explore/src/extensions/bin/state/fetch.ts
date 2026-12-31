// Fetches a .bin.json, with the parsed copy kept in IndexedDB.
import { fetchWatched } from "../../../lib/fetch-watched";
import { idbGet, idbSet } from "../../../lib/store";
import type { BinData } from "./data";

/** the stored copy, under "bin:<url>". Its short field names are stored, so they stay: e the ETag,
 *  m the Last-Modified, at when it was stored (ms), d the data */
type Cache = { e: string | null; m: string | null; at: number; d: BinData };

/** fetch + parse, cached in IndexedDB under the URL and revalidated with ETag / Last-Modified.
 *  A failure is a number: the HTTP status, 0 offline with nothing cached, -1 unreadable JSON */
export async function fetchJson(url: string): Promise<BinData | number> {
  const key = `bin:${url}`;
  const cached = await idbGet<Cache>(key);
  // no validator (the dev proxy drops them): trust the copy for ten minutes
  if (cached && !cached.e && !cached.m && Date.now() - cached.at < 6e5) {
    return cached.d;
  }

  const headers: Record<string, string> = {};
  if (cached?.e) {
    headers["If-None-Match"] = cached.e;
  } else if (cached?.m) {
    headers["If-Modified-Since"] = cached.m;
  }

  let response: Response;
  try {
    response = await fetchWatched(url, { headers });
  } catch {
    return cached ? cached.d : 0;
  }

  if (response.status === 304 && cached) {
    return cached.d;
  }
  if (!response.ok) {
    return response.status;
  }
  try {
    const data = (await response.json()) as BinData;
    const etag = response.headers.get("etag");
    const lastModified = response.headers.get("last-modified");
    idbSet(key, { e: etag, m: lastModified, at: Date.now(), d: data } satisfies Cache);
    return data;
  } catch {
    return -1;
  }
}
