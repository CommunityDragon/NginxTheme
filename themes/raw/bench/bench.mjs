// node bench/bench.mjs path/to/files.exported.txt
import { readFileSync } from 'node:fs'
import { builder, open, query } from '../src/core.js'

const data = new Uint8Array(readFileSync(process.argv[2]))
let t = performance.now()
const b = builder()
for (let s = 0; s < data.length; s += 1 << 16) b.push(data.subarray(s, s + (1 << 16)))
const stored = b.finish()
const tBuild = performance.now() - t
t = performance.now()
const ix = open(stored)
const tOpen = performance.now() - t
const bytes = Object.values(stored).reduce((a, v) => a + (v.byteLength ?? v.length ?? 0), 0)
console.log(`build ${tBuild | 0} ms, open ${tOpen | 0} ms, stored ${(bytes / 1e6).toFixed(1)} MB, items ${stored.itemParent.length}, names ${ix.nameOff.length - 1}, tokens ${stored.tokOff.length - 1}`)

const qs = [
  ['ahri'], ['ahri_base'], ['a'], ['png'], ['characters'], ['skin'], ['loadscreen'], ['zzqxj'],
  ['ahri/'], ['characters/ahri'], ['ahri png'], ['ahri*.png'], ['*.bin'], ['bin'],
  ['ahri', '/game/assets/characters/ahri'], ['a', '/game/assets/characters/ahri'],
  ['ahri.*splash', '', true], ['tex', '/game/assets/characters'],
]
for (const [q, scope = '', re = false] of qs) {
  for (let w = 0; w < 2; w++) query(ix, q, scope, 300, re)
  const n = 5
  t = performance.now()
  let r
  for (let i = 0; i < n; i++) r = query(ix, q, scope, 300, re)
  const ms = (performance.now() - t) / n
  console.log(`${ms.toFixed(2).padStart(8)} ms  ${String(r.total).padStart(7)}  ${JSON.stringify(q)} ${scope}${re ? ' (re)' : ''}  -> ${r.res.slice(0, 3).join(' | ')}`)
}
