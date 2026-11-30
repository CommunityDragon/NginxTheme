// Tiny IndexedDB key/value store for heavy caches (file lists, parsed .bin data, previews).
// Small state goes to localStorage through CD.getStored/CD.setStored instead. Every call resolves, never
// rejects: a private-mode browser without IndexedDB just gets cache misses.
let db: Promise<IDBDatabase | null> | undefined;
const open = () =>
  (db ??= new Promise((res) => {
    try {
      const r = indexedDB.open("cd", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch {
      res(null);
    }
  }));
const req = <T>(
  mode: IDBTransactionMode,
  f: (s: IDBObjectStore) => IDBRequest,
): Promise<T | undefined> =>
  open().then(
    (d) =>
      new Promise((res) => {
        if (!d) return res(undefined);
        try {
          const r = f(d.transaction("kv", mode).objectStore("kv"));
          r.onsuccess = () => res(r.result as T);
          r.onerror = () => res(undefined);
        } catch {
          res(undefined);
        }
      }),
  );

export const idbGet = <T>(k: string) => req<T>("readonly", (s) => s.get(k));
export const idbSet = (k: string, v: unknown) => req<IDBValidKey>("readwrite", (s) => s.put(v, k));
export const idbDel = (k: string) => req<undefined>("readwrite", (s) => s.delete(k));
