// The patch cache: IndexedDB holds the persisted index so a repeat visit skips the download.
import type { Saved } from "../../lib/search/types.ts";

// Format version of the stored records (also their `V` field): bump when the layout changes.
// Kept as `V`: it names a persisted field.
const V = 5;
const KEPT_PATCHES = 3; // patches kept in IndexedDB

// ------------------------------------------------------------------ IndexedDB
// Two stores: "idx" holds the big records, "meta" the small {patch, v, at} rows used for
// eviction without reading 40 MB. Every failure (private mode, quota, blocked) -> memory only.
let dbPromise: Promise<IDBDatabase | null> | null = null;

const requestResult = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const openDb = () =>
  (dbPromise ??= new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = indexedDB.open("cdragon-search", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("idx");
        request.result.createObjectStore("meta");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => resolve(null);
      setTimeout(() => resolve(null), 3000); // some private modes never answer
    } catch {
      resolve(null);
    }
  }));

const openTransaction = async (mode: IDBTransactionMode) =>
  (await openDb())?.transaction(["idx", "meta"], mode);

/** A "meta" row (persisted: keep the keys). */
export interface Meta {
  /** the list version the index was built from (see ./source.ts) */
  v: string;
  /** last use, Date.now(), for eviction */
  at: number;
}

// The index is stored as one Blob: reading a 40 MB Blob back is ~3x faster in Chrome than
// structured-cloning the same bytes as ArrayBuffers or strings (bench/README).
// An "idx" record (persisted: keep the keys). `buf` holds the bytes when Blobs are refused.
interface StoredIndex {
  V: number;
  meta: Saved["meta"];
  blob?: Blob;
  buf?: ArrayBuffer;
}

/** The stored index of a patch and the list version it was built from, or null. */
export async function idbGet(
  patch: string,
): Promise<{ version: string; meta: Saved["meta"]; buffer: ArrayBuffer } | null> {
  try {
    const transaction = await openTransaction("readonly");
    if (!transaction) {
      return null;
    }
    const [metaRow, record] = (await Promise.all([
      requestResult(transaction.objectStore("meta").get(patch)),
      requestResult(transaction.objectStore("idx").get(patch)),
    ])) as [Meta, StoredIndex];
    if (!metaRow || !record || record.V !== V) {
      return null;
    }
    const buffer = record.blob ? await record.blob.arrayBuffer() : record.buf;
    return buffer ? { version: metaRow.v, meta: record.meta, buffer } : null;
  } catch {
    return null;
  }
}

/** Store a patch's index, evicting other patches as needed; false when it could not be stored. */
export async function idbPut(patch: string, version: string, saved: Saved): Promise<boolean> {
  const storeIndex = async (asBlob: boolean) => {
    const record: StoredIndex = { V, meta: saved.meta };
    if (asBlob) {
      record.blob = new Blob(saved.parts as BlobPart[]);
    } else {
      record.buf = await new Blob(saved.parts as BlobPart[]).arrayBuffer();
    }
    // no awaits between here and the puts: the transaction would close
    const transaction = await openTransaction("readwrite");
    if (!transaction) {
      return false;
    }
    transaction.objectStore("idx").put(record, patch);
    transaction.objectStore("meta").put({ v: version, at: Date.now() } satisfies Meta, patch);
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
    return true;
  };
  try {
    await evict(patch, KEPT_PATCHES - 1);
    return await storeIndex(true);
  } catch {
    // most likely QuotaExceededError: drop every other patch and try once more; last, try a
    // plain ArrayBuffer for engines that refuse Blobs in IndexedDB
    try {
      await evict(patch, 0);
      return await storeIndex(true);
    } catch {
      try {
        return await storeIndex(false);
      } catch {
        return false;
      }
    }
  }
}

/** Keep the `keep` most recently used patches other than `patch`. */
async function evict(patch: string, keep: number) {
  const transaction = await openTransaction("readwrite");
  if (!transaction) {
    return;
  }
  const metaStore = transaction.objectStore("meta");
  const keys = (await requestResult(metaStore.getAllKeys())) as string[];
  const rows = (await requestResult(metaStore.getAll())) as Meta[];
  const evicted = keys
    .map((key, i) => [key, rows[i].at] as const)
    .filter(([key]) => key !== patch)
    .sort((a, b) => b[1] - a[1])
    .slice(keep);
  for (const [key] of evicted) {
    metaStore.delete(key);
    transaction.objectStore("idx").delete(key);
  }
  await new Promise<void>((resolve) => {
    transaction.oncomplete = transaction.onerror = transaction.onabort = () => resolve();
  });
}

/** Mark a patch as just used (and its cached index as still current). */
export async function touch(patch: string, version: string) {
  try {
    (await openTransaction("readwrite"))
      ?.objectStore("meta")
      .put({ v: version, at: Date.now() } satisfies Meta, patch);
  } catch {}
}
