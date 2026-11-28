// Compares the listing table of a local dev or preview server with the one raw's nginx writes,
// byte for byte, for each URL in a list.
//   node tooling/parity.ts http://localhost:8080 https://raw.communitydragon.org urls.txt
// urls.txt holds one path per line (`/latest/?C=M&O=D`); blank lines and `#` comments are skipped.
// The table is what fancyindex writes into the theme: from after the header's last <h1> up to the
// footer's first tag. Exits 1 when any URL differs or fails.
// Sorted by size or date, rows with equal keys come out in the folder's on-disk order, which raw's
// /json/ doesn't give; a table that differs only there is reported as `ties`, not as a failure.
// Cloudflare caches raw's listings for up to an hour, so a path without a query is asked for with
// an unknown argument (?z=…) on both sides, which fancyindex ignores.
import { readFileSync } from 'node:fs'

const FOOT = '<p id="listing-no-matches" hidden>'
const [dev, live, list] = process.argv.slice(2)
if (!dev || !live || !list) {
  console.error('usage: node tooling/parity.ts <dev origin> <live origin> <urls.txt>')
  process.exit(2)
}

// bytes as a latin1 string, so offsets are byte offsets and nothing is decoded
async function get(origin: string, path: string): Promise<{ status: number; body: string }> {
  const r = await fetch(origin + path, { redirect: 'manual', headers: { 'user-agent': 'cdragon-theme-parity' } })
  return { status: r.status, body: Buffer.from(await r.arrayBuffer()).toString('latin1') }
}

function slot(page: string): string | null {
  const end = page.indexOf(FOOT)
  const start = end < 0 ? -1 : page.lastIndexOf('<h1>', page.lastIndexOf('<table id="list">', end))
  return start < 0 ? null : page.slice(start + '<h1>'.length, end)
}

// the rows, and the column each is sorted by, when the query sorts by size (S) or date (M)
function rows(table: string, query: string): { rows: string[]; keys: string[] } | null {
  const by = /(?:^|[?&])C=([SM])(?:&|$)/.exec(query)?.[1]
  if (!by) return null
  const rows = table.split('\r\n').filter(r => r.startsWith('<tr><td class="link">'))
  const td = new RegExp(`<td class="${by === 'S' ? 'size' : 'date'}">([^<]*)</td>`)
  return { rows, keys: rows.map(r => td.exec(r)?.[1] ?? '') }
}

const show = (s: string) => JSON.stringify(Buffer.from(s, 'latin1').toString('utf8'))

function ties(a: string, b: string, url: string): boolean {
  const q = url.slice(url.indexOf('?') + 1)
  const [ra, rb] = [rows(a, q), rows(b, q)]
  if (!ra || !rb || ra.keys.join('\n') !== rb.keys.join('\n')) return false
  const outside = (t: string) => t.slice(0, t.indexOf('<tr><td class="link">')) + t.slice(t.lastIndexOf('</tr>\r\n'))
  return outside(a) === outside(b) && [...ra.rows].sort().join() === [...rb.rows].sort().join()
}

let failed = 0
const paths = readFileSync(list, 'utf8')
  .split('\n')
  .map(l => l.trim())
  .filter(l => l && !l.startsWith('#'))
const bust = `?z=${Date.now()}`
for (const path of paths) {
  const url = path.includes('?') ? path : path + bust
  const [a, b] = await Promise.all([get(dev, url), get(live, url)])
  const [sa, sb] = [slot(a.body), slot(b.body)]
  let verdict: string
  if (a.status !== b.status) verdict = `status ${a.status} here, ${b.status} live`
  else if (sa === null && sb === null) verdict = `same (${a.status}, no listing)`
  else if (sa === null || sb === null) verdict = sa === null ? 'no listing here' : 'no listing live'
  else if (sa === sb) verdict = `same (${sa.length} B)`
  else if (ties(sa, sb, url)) verdict = `ties (${sa.length} B, equal keys in another order)`
  else {
    let i = 0
    while (sa[i] === sb[i]) i++
    const from = Math.max(0, sa.lastIndexOf('\n', i) + 1)
    verdict = `differs at byte ${i} of ${sa.length} (live ${sb.length})\n    here ${show(sa.slice(from, i + 80))}\n    live ${show(sb.slice(from, i + 80))}`
  }
  const ok = /^(same|ties)/.test(verdict)
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${path}  ${verdict}`)
}
console.log(failed ? `${failed} of ${paths.length} differ` : `all ${paths.length} match`)
process.exit(failed ? 1 : 0)
