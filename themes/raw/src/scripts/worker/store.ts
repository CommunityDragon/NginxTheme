// The worker's IndexedDB store: a tiny promise wrapper around database `raw-search`, which has one
// object store `s`. Key `m` holds the IndexMeta of every stored patch and key `d:<patch>` that
// patch's Built index (the layout is in worker/search-index/types.ts). Only worker.ts uses it.
import type { IndexMeta } from "./search-index/types.ts";

/** The database, opened (and created on first use) once and shared by every transaction. */
let databasePromise: Promise<IDBDatabase> | undefined;

const openDatabase = () =>
  (databasePromise ||= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("raw-search", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("s");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));

/**
 * Runs `action` on the store `s` in one transaction of `mode`. Resolves with the result of the
 * request `action` returned (if any) once the transaction has completed, so a write has been
 * committed by then; rejects if the transaction fails or is aborted (a full quota, for one).
 */
export const withStore = <T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T> | undefined,
) =>
  openDatabase().then(
    (database) =>
      new Promise<T | undefined>((resolve, reject) => {
        const transaction = database.transaction("s", mode);
        const request = action(transaction.objectStore("s"));
        transaction.oncomplete = () => resolve(request?.result);
        transaction.onerror = transaction.onabort = () => reject(transaction.error);
      }),
  );

/** The value stored under `key`, or undefined if there is none or IndexedDB fails. */
export const readStored = (key: string) =>
  withStore("readonly", (store) => store.get(key)).catch(() => undefined);

/** The stored IndexMeta (key `m`), or an empty one. */
export const readMeta = async (): Promise<IndexMeta> => (await readStored("m")) || {};
