// Size report for a theme build: raw, gzip (-9) and brotli (quality 11) bytes for every file, and
// for the metrics a size budget names. The files a metric names come first, in the budget's order.
//
//   node tooling/size.ts <dist> [--budget <budget.json>] [--json <out.json>] [--compare <base.json>]
//
// --budget  a JSON file of metrics: { "<metric>": { "files": [<glob>, ...], "max": { "raw"?, "gz"?,
//           "br"? } } }, limits in bytes. A glob is a path under <dist>, where * matches any
//           characters but "/". A metric is its files joined into one, as nginx sends a listing's
//           header and footer in one response. The run fails (exit 1) when a metric is over a limit
//           or a glob matches no file.
// --json    writes the report (each file and metric: raw, gz, br) to <out.json>.
// --compare prints the change in bytes from such a report. Files are matched by name without
//           their content hash, so a rebuilt chunk compares with its previous build.
// Images and fonts are compressed already, so they are counted raw only.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { argv, exit } from 'node:process'
import { brotliCompressSync, gzipSync } from 'node:zlib'

type Kind = 'raw' | 'gz' | 'br'
type Size = { raw: number; gz?: number; br?: number }
type Report = { files: Record<string, Size>; metrics: Record<string, Size> }
type Budget = Record<string, { files: string[]; max: Partial<Record<Kind, number>> }>

const KINDS: Kind[] = ['raw', 'gz', 'br']
const TITLE: Record<Kind, string> = { raw: 'raw', gz: 'gzip', br: 'brotli' }
const PACKED = /\.(avif|webp|woff2?|jpe?g|png|gif|ico)$/
const HASH = /\.[\w-]{8}(?=\.[a-z0-9]+$)/
const FLAGS = ['--budget', '--json', '--compare']

function usage(): never {
  console.error(
    'usage: node tooling/size.ts <dist> [--budget <budget.json>] [--json <out.json>] [--compare <base.json>]',
  )
  exit(2)
}

function options() {
  const [dist, ...rest] = argv.slice(2)
  if (!dist || dist.startsWith('--')) usage()
  const opt: { dist: string; budget?: string; json?: string; compare?: string } = { dist }
  for (let i = 0; i < rest.length; i += 2) {
    const value = rest[i + 1]
    if (!FLAGS.includes(rest[i]) || value === undefined) usage()
    opt[rest[i].slice(2) as 'budget' | 'json' | 'compare'] = value
  }
  return opt
}

function walk(root: string, dir = root, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(root, p, out)
    else out.push(relative(root, p).split(sep).join('/'))
  }
  return out
}

function measure(b: Buffer, packed: boolean): Size {
  if (packed) return { raw: b.length }
  return { raw: b.length, gz: gzipSync(b, { level: 9 }).length, br: brotliCompressSync(b).length }
}

const esc = (s: string) => s.replace(/[.+?^$|()[\]{}\\]/g, '\\$&')
const glob = (g: string) => new RegExp(`^${g.split('*').map(esc).join('[^/]*')}$`)
const unhash = (f: string) => f.replace(HASH, '')
const kb = (n?: number) => (n === undefined ? '' : `${(n / 1024).toFixed(1)} KB`).padStart(10)
// a change in bytes, signed: small ones are the point of a comparison
const change = (n?: number, was?: number) =>
  (n === undefined || was === undefined
    ? ''
    : n === was
      ? '0 B'
      : `${n > was ? '+' : '-'}${Math.abs(n - was)} B`
  ).padStart(10)

const opt = options()
const budget: Budget = opt.budget ? JSON.parse(readFileSync(opt.budget, 'utf8')) : {}
const base: Report | null = opt.compare ? JSON.parse(readFileSync(opt.compare, 'utf8')) : null
const read = (f: string) => readFileSync(join(opt.dist, f))
const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
const all = walk(opt.dist).sort(byName)

let failed = false
const notes: string[] = []
const report: Report = { files: {}, metrics: {} }
const named = new Set<string>() // the files the metrics name, in the budget's order
for (const [metric, { files, max }] of Object.entries(budget)) {
  const parts: string[] = []
  for (const g of files) {
    const re = glob(g)
    const hits = all.filter(f => re.test(f))
    if (!hits.length) {
      notes.push(`${metric}: no file matches ${g}`)
      failed = true
    }
    parts.push(...hits)
  }
  for (const f of parts) named.add(f)
  const s = measure(Buffer.concat(parts.map(read)), false)
  report.metrics[metric] = s
  for (const k of KINDS) {
    const limit = max[k]
    const v = s[k]
    if (limit !== undefined && v !== undefined && v > limit) {
      notes.push(`${metric}: ${TITLE[k]} ${v} bytes, over its budget of ${limit} (${opt.budget})`)
      failed = true
    }
  }
}

// the pages, then scripts, then the rest, after the files the metrics name
const rank = (f: string) => (f.endsWith('.html') ? 0 : f.endsWith('.js') ? 1 : 2)
const order = [...named, ...all.filter(f => !named.has(f)).sort((a, b) => rank(a) - rank(b) || byName(a, b))]
const rows: { name: string; now: Size; was: Size | undefined }[] = []
for (const f of order) {
  const now = measure(read(f), PACKED.test(f))
  report.files[unhash(f)] = now
  rows.push({ name: f, now, was: base?.files[unhash(f)] })
}
const fileRows = rows.length
for (const [metric, now] of Object.entries(report.metrics))
  rows.push({ name: `${metric} (${budget[metric].files.join(' + ')})`, now, was: base?.metrics[metric] })

const w = Math.max(20, ...rows.map(r => r.name.length))
const head = KINDS.map(k => TITLE[k].padStart(10)).join('')
console.log(`  ${''.padEnd(w)}${head}${base ? `   ${head}` : ''}`.trimEnd())
rows.forEach(({ name, now, was }, i) => {
  if (i === fileRows) console.log('')
  let line = `  ${name.padEnd(w)}${KINDS.map(k => kb(now[k])).join('')}`
  if (base) line += `   ${was ? KINDS.map(k => change(now[k], was[k])).join('') : 'new'.padStart(10)}`
  console.log(line.trimEnd())
})
if (base) for (const f of Object.keys(base.files)) if (!report.files[f]) console.log(`  ${f.padEnd(w)}  gone`)
if (opt.json) writeFileSync(opt.json, `${JSON.stringify(report, null, 2)}\n`)
for (const n of notes) console.error(n)
exit(failed ? 1 : 0)
