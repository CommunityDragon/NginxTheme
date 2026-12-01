// Tiny IndexedDB key/value store for heavy caches (file lists, parsed .bin data, previews).
// Small state goes to localStorage through CD.getStored/CD.setStored instead. Every call resolves,
// never rejects: a private-mode browser without IndexedDB just gets cache misses.
let database: Promise<IDBDatabase | null> | undefined;

const openDatabase = () =>
  (database ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open("cd", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("kv");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  }));

const withStore = <T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest,
): Promise<T | undefined> =>
  openDatabase().then(
    (database) =>
      new Promise((resolve) => {
        if (!database) {
          return resolve(undefined);
        }
        try {
          const request = run(database.transaction("kv", mode).objectStore("kv"));
          request.onsuccess = () => resolve(request.result as T);
          request.onerror = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      }),
  );

/** the value saved under the key; undefined when there is none or no IndexedDB */
export const idbGet = <T>(key: string) => withStore<T>("readonly", (store) => store.get(key));

/** saves the value under the key (structured clone) */
export const idbSet = (key: string, value: unknown) =>
  withStore<IDBValidKey>("readwrite", (store) => store.put(value, key));

/** removes the key */
export const idbDel = (key: string) =>
  withStore<undefined>("readwrite", (store) => store.delete(key));
