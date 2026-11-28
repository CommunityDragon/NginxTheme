// node bench/bench.ts path/to/files.exported.txt
// Times building and opening the search index from a real file list, then a set of queries through
// query() (the name search) and pathQuery() (the full-path search).
import { readFileSync } from 'node:fs'
import { builder, open, pathQuery, query } from '../src/search-index/index.ts'
import type { QueryResult } from '../src/shared/index-format.ts'
import { QUERIES } from './queries.ts'

const data = new Uint8Array(readFileSync(process.argv[2]))
let t = performance.now()
const b = builder()
for (let s = 0; s < data.length; s += 1 << 16) b.push(data.subarray(s, s + (1 << 16)))
const stored = b.finish()
const tBuild = performance.now() - t
t = performance.now()
const ix = open(stored)
const tOpen = performance.now() - t
const bytes = Object.values(stored).reduce<number>(
  (a, v) => a + (typeof v === 'object' ? v.byteLength : typeof v === 'string' ? v.length : 0),
  0,
)
console.log(
  `build ${tBuild | 0} ms, open ${tOpen | 0} ms, stored ${(bytes / 1e6).toFixed(1)} MB, items ${stored.itemParent.length}, names ${ix.nameOff.length - 1}, tokens ${stored.tokOff.length - 1}`,
)

function bench(title: string, run: (q: string, scope: string, re: boolean) => QueryResult) {
  console.log(title)
  for (const [q, scope = '', re = false] of QUERIES) {
    for (let w = 0; w < 2; w++) run(q, scope, re)
    const n = 5
    t = performance.now()
    let r = run(q, scope, re)
    for (let i = 1; i < n; i++) r = run(q, scope, re)
    const ms = (performance.now() - t) / n
    console.log(
      `${ms.toFixed(2).padStart(8)} ms  ${String(r.total).padStart(7)}  ${JSON.stringify(q)} ${scope}${re ? ' (re)' : ''}  -> ${r.res.slice(0, 3).join(' | ')}`,
    )
  }
}

bench('query(), up to 300 results', (q, scope, re) => query(ix, q, scope, 300, re))
bench('pathQuery(), up to 10000 results', (q, scope, re) => pathQuery(ix, q, scope, 10000, re))
