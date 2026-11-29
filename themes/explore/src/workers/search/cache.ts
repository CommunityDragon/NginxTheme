// The patch cache: IndexedDB holds the persisted index so a repeat visit skips the download.
import type { Saved } from "../../lib/search/index.ts";

const V = 5; // bump when the persisted layout changes
const KEEP = 3; // patches kept in IndexedDB

// ------------------------------------------------------------------ IndexedDB
// Two stores: "idx" holds the big records, "meta" the small {patch, v, at} rows used for
// eviction without reading 40 MB. Every failure (private mode, quota, blocked) -> memory only.
let dbp: Promise<IDBDatabase | null> | null = null;
const req = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const db = () =>
  (dbp ??= new Promise<IDBDatabase | null>((ok) => {
    try {
      const r = indexedDB.open("cdragon-search", 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore("idx");
        r.result.createObjectStore("meta");
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => ok(null);
      setTimeout(() => ok(null), 3000); // some private modes never answer
    } catch {
      ok(null);
    }
  }));
const tx = async (mode: IDBTransactionMode) =>
  (await db())?.transaction(["idx", "meta"], mode);
export interface Meta {
  v: string;
  at: number;
}

// The index is stored as one Blob: reading a 40 MB Blob back is ~3x faster in Chrome than
// structured-cloning the same bytes as ArrayBuffers or strings (bench/README).
interface Rec {
  V: number;
  meta: Saved["meta"];
  blob?: Blob;
  buf?: ArrayBuffer;
}

export async function idbGet(
  patch: string,
): Promise<{ v: string; meta: Saved["meta"]; buf: ArrayBuffer } | null> {
  try {
    const x = await tx("readonly");
    if (!x) return null;
    const [m, r] = (await Promise.all([
      req(x.objectStore("meta").get(patch)),
      req(x.objectStore("idx").get(patch)),
    ])) as [Meta, Rec];
    if (!m || !r || r.V !== V) return null;
    const buf = r.blob ? await r.blob.arrayBuffer() : r.buf;
    return buf ? { v: m.v, meta: r.meta, buf } : null;
  } catch {
    return null;
  }
}

export async function idbPut(
  patch: string,
  v: string,
  sv: Saved,
): Promise<boolean> {
  const put = async (asBlob: boolean) => {
    const rec: Rec = { V, meta: sv.meta };
    if (asBlob) rec.blob = new Blob(sv.parts as BlobPart[]);
    else rec.buf = await new Blob(sv.parts as BlobPart[]).arrayBuffer();
    const x = await tx("readwrite"); // (no awaits between here and the puts: the tx would close)
    if (!x) return false;
    x.objectStore("idx").put(rec, patch);
    x.objectStore("meta").put({ v, at: Date.now() } satisfies Meta, patch);
    await new Promise<void>((ok, no) => {
      x.oncomplete = () => ok();
      x.onerror = x.onabort = () => no(x.error);
    });
    return true;
  };
  try {
    await evict(patch, KEEP - 1);
    return await put(true);
  } catch {
    // most likely QuotaExceededError: drop every other patch and try once more; last, try a
    // plain ArrayBuffer for engines that refuse Blobs in IndexedDB
    try {
      await evict(patch, 0);
      return await put(true);
    } catch {
      try {
        return await put(false);
      } catch {
        return false;
      }
    }
  }
}

/** keep the `keep` most recently used patches other than `patch` */
async function evict(patch: string, keep: number) {
  const x = await tx("readwrite");
  if (!x) return;
  const ms = x.objectStore("meta");
  const keys = (await req(ms.getAllKeys())) as string[];
  const vals = (await req(ms.getAll())) as Meta[];
  const old = keys
    .map((k, i) => [k, vals[i].at] as const)
    .filter(([k]) => k !== patch)
    .sort((a, b) => b[1] - a[1])
    .slice(keep);
  for (const [k] of old) {
    ms.delete(k);
    x.objectStore("idx").delete(k);
  }
  await new Promise<void>((ok) => {
    x.oncomplete = x.onerror = x.onabort = () => ok();
  });
}

export async function touch(patch: string, v: string) {
  try {
    (await tx("readwrite"))
      ?.objectStore("meta")
      .put({ v, at: Date.now() } satisfies Meta, patch);
  } catch {}
}
