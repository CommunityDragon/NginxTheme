// The worker (worker/worker.ts): started on first use, it downloads a patch's file list and
// answers queries; only the newest query's answer is shown.
import { $ } from '../lib/dom.ts'
import { S, ctx, key, local, main, progress, q, text } from './state.ts'
import { clear, status } from './status.ts'
import { show } from './results.ts'
import type { FromWorker, ToWorker } from '../shared/worker-protocol.ts'
import SearchWorker from '../worker/worker.ts?worker'

let worker: Worker

export function load() {
  worker ||= start()
  worker.postMessage({ t: 'load', patch: S.patch } satisfies ToWorker)
}

function start() {
  const w = new SearchWorker()
  w.onmessage = ({ data: m }: MessageEvent<FromWorker>) => {
    if (m.t === 'r') {
      if (m.id === S.seq) show(m)
      return
    }
    progress[m.patch] =
      m.t === 'prog' ? { phase: 'dl', got: m.got, total: m.total } : { phase: m.state, msg: m.msg }
    if (m.patch === S.patch) status()
  }
  return w
}

export function run(wait = S.regex ? 300 : 120) {
  clearTimeout(S.timer)
  $('#qx').hidden = !q.value
  history.replaceState({ ...history.state, q: text(), p: S.patch, s: S.scope, rx: S.regex }, '')
  if (!text()) return void clear(false)
  load()
  const ask = () => {
    const k = key()
    const n = S.all === k ? 0 : S.limit // 0: everything, for this search only
    return JSON.stringify([k, n])
  }
  // The same search again (Enter after typing, a trailing space): keep what is there.
  if (ask() === S.sent) return
  S.timer = setTimeout(() => {
    S.seq++
    S.sent = ask()
    const n = S.all === key() ? 0 : S.limit
    worker.postMessage({
      t: 'q',
      id: S.seq,
      patch: S.patch,
      q: text(),
      scope: local() ? `/${ctx.dir}` : '',
      regex: S.regex,
      limit: n || Infinity,
    } satisfies ToWorker)
    S.pend = true
    // the folder, or the results there are, stays; it dims if the answer takes a moment
    main.classList.add('wait')
    status()
  }, wait)
}
