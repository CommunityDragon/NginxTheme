// Search worker: owns the indexes so the page never blocks.
//
//  in:  {t:'load', patch}                          start loading early
//       {t:'q', id, patch, q, scope, regex, limit} only the newest query runs
//  out: {t:'prog', patch, got, total}               download progress (bytes)
//       {t:'state', patch, state:'build'|'ready'|'error', msg?}
//       {t:'r', id, total, res, ms, err}
//
// Index lifecycle per patch: memory -> IndexedDB (instant) -> download+build
// (streamed, ~1-5 s). A cached index is served immediately; at most once an
// hour a HEAD request checks the ETag and rebuilds in the background if the
// patch changed.
import { builder, FORMAT, open, pathQuery, query } from '../search-index/index.ts'
import type { Built, Index, Meta, PathQueryResult, QueryResult } from '../shared/index-format.ts'
import type { FromWorker, ToWorker } from '../shared/worker-protocol.ts'

const HOUR = 36e5
const KEEP = 3 // patches kept in IndexedDB
const MEM = 2 // patches kept in memory
const url = (p: string) => `/${p}/cdragon/files.exported.txt`

// --- tiny IndexedDB wrapper: one store, "m" = meta, "d:<patch>" = index ---
let dbp: Promise<IDBDatabase> | undefined
const db = () =>
  (dbp ||= new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open('raw-search', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('s')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  }))
const idb = <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | undefined) =>
  db().then(
    d =>
      new Promise<T | undefined>((res, rej) => {
        const t = d.transaction('s', mode)
        const r = f(t.objectStore('s'))
        t.oncomplete = () => res(r?.result)
        t.onerror = t.onabort = () => rej(t.error)
      }),
  )
const get = (k: string) => idb('readonly', s => s.get(k)).catch(() => undefined)
const meta = async (): Promise<Meta> => (await get('m')) || {}

const post = (m: FromWorker) => postMessage(m)
const mem = new Map<string, Index>() // patch -> ix
const loading = new Map<string, Promise<Index>>() // patch -> Promise<ix>
const failed = new Map<string, string>() // patch -> message, so typing doesn't refetch a 404

async function save(patch: string, stored: Built, etag: string) {
  const m = await meta()
  m[patch] = { v: FORMAT, etag, checked: Date.now(), used: Date.now() }
  const old = Object.keys(m)
    .filter(p => p !== patch)
    .sort((a, b) => m[b].used - m[a].used)
    .slice(KEEP - 1)
  for (let tries = 0; tries < 2; tries++) {
    try {
      for (const p of old) delete m[p]
      await idb('readwrite', (s): undefined => {
        for (const p of old) s.delete(`d:${p}`)
        s.put(stored, `d:${patch}`)
        s.put(m, 'm')
      })
      return
    } catch {
      // Quota: drop every other patch and retry once.
      old.push(...Object.keys(m).filter(p => p !== patch))
    }
  }
}

async function download(patch: string) {
  const r = await fetch(url(patch), { cache: 'no-cache' })
  if (!r.ok) throw new Error(r.status === 404 ? 'No search index for this patch' : `Index download failed (${r.status})`)
  const etag = r.headers.get('etag') || r.headers.get('last-modified') || ''
  // Bodies are compressed in transit; the weak ETag "mtime-size" carries the real size.
  const total =
    parseInt(/-([0-9a-f]+)"$/.exec(etag)?.[1] as string, 16) ||
    (!r.headers.get('content-encoding') && +r.headers.get('content-length')!) || // +null is 0
    0
  const b = builder()
  const rd = r.body!.getReader()
  let got = 0
  let last = 0
  for (;;) {
    const { done, value } = await rd.read()
    if (done) break
    b.push(value)
    got += value.length
    const now = performance.now()
    if (now - last > 80) {
      last = now
      post({ t: 'prog', patch, got, total })
    }
  }
  post({ t: 'state', patch, state: 'build' })
  const stored = b.finish()
  return { stored, etag }
}

function keep(patch: string, ix: Index) {
  mem.delete(patch)
  mem.set(patch, ix)
  while (mem.size > MEM) mem.delete(mem.keys().next().value!)
  post({ t: 'state', patch, state: 'ready' })
  run()
}

async function refresh(patch: string, etag: string) {
  try {
    const r = await fetch(url(patch), { method: 'HEAD', cache: 'no-cache' })
    const now = r.headers.get('etag') || r.headers.get('last-modified') || ''
    if (r.ok && now && now !== etag) {
      const d = await download(patch)
      keep(patch, open(d.stored))
      await save(patch, d.stored, d.etag)
    } else {
      const m = await meta()
      if (m[patch]) m[patch].checked = Date.now()
      await idb('readwrite', s => s.put(m, 'm'))
    }
  } catch {}
}

function load(patch: string) {
  if (mem.has(patch)) return Promise.resolve(mem.get(patch))
  if (loading.has(patch)) return loading.get(patch)
  const p = (async () => {
    const m = await meta()
    const e = m[patch]
    const stored = e?.v === FORMAT ? await get(`d:${patch}`) : undefined
    if (stored) {
      const ix = open(stored)
      keep(patch, ix)
      e.used = Date.now()
      idb('readwrite', s => s.put(m, 'm')).catch(() => {})
      if (Date.now() - e.checked > HOUR) refresh(patch, e.etag)
      return ix
    }
    const d = await download(patch)
    const ix = open(d.stored)
    keep(patch, ix)
    await save(patch, d.stored, d.etag).catch(() => {})
    return ix
  })()
  loading.set(patch, p)
  p.catch(err => {
    const msg = err.message || String(err)
    failed.set(patch, msg)
    post({ t: 'state', patch, state: 'error', msg })
    if (next?.patch === patch) run()
  }).finally(() => loading.delete(patch))
  return p
}

// Only the newest query matters: messages that arrive while a query runs just
// replace `next`, and the old ones are never computed.
let next: Extract<ToWorker, { t: 'q' }> | null = null
let scheduled = false
function run() {
  scheduled = false
  const m = next
  if (!m) return
  const ix = mem.get(m.patch)
  const err = failed.get(m.patch)
  if (!ix && !err) return void load(m.patch)
  next = null
  let r: (QueryResult | PathQueryResult) & { n?: number }
  try {
    if (err) throw new Error(err)
    r = (m.path ? pathQuery : query)(ix!, m.q, m.scope, m.limit, m.regex)
  } catch (err) {
    r = { total: 0, res: [], ms: 0, err: (err as Error).message }
  }
  // One string clones far faster than hundreds of thousands of small ones.
  if (m.path) (r.n = r.res.length), ((r as { res: unknown }).res = r.res.join('\n'))
  post({ t: 'r', id: m.id, ...r } as unknown as FromWorker)
}

// biome-ignore lint/suspicious/noGlobalAssign: the worker's message handler
onmessage = ({ data: m }: MessageEvent<ToWorker>) => {
  if (m.t === 'load') load(m.patch)
  else if (m.t === 'q') {
    next = m
    if (!scheduled) {
      scheduled = true
      setTimeout(run)
    }
  }
}
