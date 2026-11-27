// Size report for dist/, run after `vite build`: raw, gzip and brotli per file, and what one
// listing costs (header + footer, brotli). Images and fonts are already compressed.
import { readdirSync, readFileSync } from 'node:fs'
import { brotliCompressSync, gzipSync } from 'node:zlib'

const dist = new URL('dist/', import.meta.url)
const read = f => readFileSync(new URL(f, dist))
const kb = n => `${(n / 1024).toFixed(1).padStart(6)} KB`
const r = readdirSync(new URL('r/', dist)).sort().map(f => `r/${f}`)
const files = ['nginx-before.html', 'nginx-after.html', ...r.filter(f => f.endsWith('.js')), ...r.filter(f => !f.endsWith('.js'))]
const w = Math.max(20, ...files.map(f => f.length))

console.log(`${''.padEnd(w + 2)}      raw      gzip    brotli`)
for (const f of files) {
  const b = read(f)
  const text = !/\.(avif|webp|woff2|jpg|png)$/.test(f)
  console.log(`  ${f.padEnd(w)} ${kb(b.length)}${text ? ` ${kb(gzipSync(b, { level: 9 }).length)} ${kb(brotliCompressSync(b).length)}` : ''}`)
}
const page = Buffer.concat([read('nginx-before.html'), read('nginx-after.html')])
console.log(`  per listing (head+foot, brotli): ${kb(brotliCompressSync(page).length)}`)
