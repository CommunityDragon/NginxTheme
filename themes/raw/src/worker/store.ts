// The worker's IndexedDB store; the layout is in shared/index-format.ts.
import type { Meta } from '../shared/index-format.ts'

// --- tiny IndexedDB wrapper: one store, "m" = meta, "d:<patch>" = index ---
let dbp: Promise<IDBDatabase> | undefined
const db = () =>
  (dbp ||= new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open('raw-search', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('s')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  }))
export const idb = <T>(
  mode: IDBTransactionMode,
  f: (s: IDBObjectStore) => IDBRequest<T> | undefined,
) =>
  db().then(
    d =>
      new Promise<T | undefined>((res, rej) => {
        const t = d.transaction('s', mode)
        const r = f(t.objectStore('s'))
        t.oncomplete = () => res(r?.result)
        t.onerror = t.onabort = () => rej(t.error)
      }),
  )
export const get = (k: string) => idb('readonly', s => s.get(k)).catch(() => undefined)
export const meta = async (): Promise<Meta> => (await get('m')) || {}
