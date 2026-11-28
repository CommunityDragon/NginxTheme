// node bench/bench.ts path/to/files.exported.txt
// Times building and opening the search index from a real file list, then a set of queries through
// query() (the name search) and pathQuery() (the full-path search). The list is pushed in 64 KiB
// chunks, as the worker gets it from a download.
import { readFileSync } from 'node:fs'
import { builder, open, pathQuery, query } from '../src/search/index/index.ts'
import type { QueryResult } from '../src/search/index/types.ts'
import { QUERIES } from './queries.ts'

const data = new Uint8Array(readFileSync(process.argv[2]))

let startTime = performance.now()
const indexBuilder = builder()
for (let offset = 0; offset < data.length; offset += 1 << 16)
  indexBuilder.push(data.subarray(offset, offset + (1 << 16)))
const stored = indexBuilder.finish()
const buildMs = performance.now() - startTime

startTime = performance.now()
const index = open(stored)
const openMs = performance.now() - startTime

// The stored size: the bytes of every typed array plus the length of every string.
const storedBytes = Object.values(stored).reduce<number>((total, value) => {
  if (typeof value === 'object') return total + value.byteLength
  if (typeof value === 'string') return total + value.length
  return total
}, 0)
// The timings in whole milliseconds.
console.log(
  `build ${Math.trunc(buildMs)} ms, open ${Math.trunc(openMs)} ms, ` +
    `stored ${(storedBytes / 1e6).toFixed(1)} MB, items ${stored.itemParent.length}, ` +
    `names ${index.nameOff.length - 1}, tokens ${stored.tokOff.length - 1}`,
)

/**
 * Times `run` on every query in QUERIES: two warm-up runs, then the average of five, printed with
 * the total match count and the first three results.
 */
function bench(
  title: string,
  run: (queryText: string, scope: string, regex: boolean) => QueryResult,
) {
  console.log(title)
  for (const [queryText, scope = '', regex = false] of QUERIES) {
    for (let warmup = 0; warmup < 2; warmup++) run(queryText, scope, regex)
    const timedRuns = 5
    startTime = performance.now()
    let result = run(queryText, scope, regex)
    for (let timedRun = 1; timedRun < timedRuns; timedRun++) result = run(queryText, scope, regex)
    const ms = (performance.now() - startTime) / timedRuns
    const timeColumn = `${ms.toFixed(2).padStart(8)} ms`
    const totalColumn = String(result.total).padStart(7)
    const regexNote = regex ? ' (re)' : ''
    const firstPaths = result.paths.slice(0, 3).join(' | ')
    console.log(
      `${timeColumn}  ${totalColumn}  ${JSON.stringify(queryText)} ${scope}${regexNote}` +
        `  -> ${firstPaths}`,
    )
  }
}

bench('query(), up to 300 results', (queryText, scope, regex) =>
  query(index, queryText, scope, 300, regex),
)
bench('pathQuery(), up to 10000 results', (queryText, scope, regex) =>
  pathQuery(index, queryText, scope, 10000, regex),
)
