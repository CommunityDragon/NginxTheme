// The search's state that more than one of its modules changes, in one object, so each change
// reads as one: S.patch = …. What is set once and only read after (the context and the elements,
// here, and the observers, observe.ts) is a binding of its own.
import { $ } from '../lib/dom.ts'
import type { SearchContext } from '../shared/search-context.ts'
import type { FromWorker } from '../shared/worker-protocol.ts'
import { LIMITS, pick, VIEWS } from './constants.ts'

/** the worker's answer to a query */
export type Answer = Extract<FromWorker, { t: 'r' }>
/** a patch's file list: downloading (bytes so far, of total when known), then its index's state */
export type Progress =
  | { phase: 'dl'; got: number; total: number }
  | { phase: 'build' | 'ready' | 'error'; msg?: string }
/** a part of the result list, with the flags set on it here: on (an outer block or block that is
 *  on screen) and ic (a row or folder heading that has its icon and highlights) */
export type Part = HTMLElement & { on?: boolean; ic?: number }
export type Seen = IntersectionObserverEntry & { target: Part }

/** localStorage[k], or undefined when storage is blocked or broken */
const stored = (k: string) => {
  try {
    return localStorage[k]
  } catch {}
}

/** The search's shared state; the module named sets each field (init.ts sets most at first). */
export const S = {
  view: pick(stored('sv'), v => v in VIEWS, 's'),
  limit: pick(+stored('sn'), v => LIMITS.includes(v) && stored('sn') != null, 10000),
  all: '',
  scope: 'l',
  regex: false,
  seq: 0,
  timer: 0,
  res: null,
  sent: '',
  pend: false,
  drawn: 1,
  drawT: 0,
  inT: 0,
  refocus: false,
  job: 0,
} as {
  /** how paths read (VIEWS) and how many results to draw (LIMITS): the Display menu's, kept */
  view: string
  limit: number
  /** the query "Show all" was pressed for (init.ts), until the search is cleared (status.ts) */
  all: string
  /** the patch searched, from the page (init.ts) or its pills (controls.ts) */
  patch: string
  /** l: this folder, g: whole patch (init.ts, controls.ts) */
  scope: string
  regex: boolean
  /** the newest query's id (worker-client.ts), moved on by a clear (status.ts) so no answer is shown */
  seq: number
  /** the wait before a query is sent (worker-client.ts) */
  timer: number
  /** last result + the query it answers (results.ts) */
  res: (Answer & { q: string; regex: boolean; patch: string }) | null
  /** the newest search sent: what it asked, so asking again is a no-op */
  sent: string
  /** a search is out and its answer not in yet */
  pend: boolean
  /** how much of the results is in the page (the bar shows it while drawing) */
  drawn: number
  /** when the current results started drawing (draw.ts) */
  drawT: number
  /** the results' slide in, ending (results-head.ts) */
  inT: number
  /** "Search the whole patch" / "Show all" pressed from the keyboard */
  refocus: boolean
  /** the draw in progress; a new one stops it */
  job: number
}

/** what the page hands the search (search-launcher/context.ts) */
export let ctx: SearchContext
/** the hero and nav fields, the nav search, the results and the page's main */
export let q: HTMLInputElement,
  nq: HTMLInputElement,
  mw: HTMLElement,
  sr: HTMLElement,
  main: HTMLElement
/** patch -> { phase, got, total, msg }, as the worker reports it (worker-client.ts) */
export const progress: Record<string, Progress> = {}

/** Takes what the page hands the search, and finds its elements. */
export function bind(c: SearchContext) {
  ctx = c
  ;[q, nq, mw, sr, main] = ['#q', '#nq', '#mw', '#sr', 'main'].map($) as [
    HTMLInputElement,
    HTMLInputElement,
    HTMLElement,
    HTMLElement,
    HTMLElement,
  ]
}

export const local = () => S.scope === 'l' && !!ctx.dir
export const where = () => (local() ? `${S.patch}/${ctx.dir}` : S.patch)
export const text = () => q.value.trim()

/** What "Show all" applies to: the same text, options and place. */
export const key = () => JSON.stringify([text(), S.regex, S.patch, local() && ctx.dir])

/** The input you are using: the nav one once the hero has scrolled away. */
export const input = () =>
  document.activeElement === nq || $('#nav').classList.contains('ms') ? nq : q
