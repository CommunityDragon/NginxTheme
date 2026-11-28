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

// Marks the end of the listing table: the empty "no matches" notice that follows it in the footer.
const LISTING_END = '<p id="listing-no-matches" hidden>'
const [devOrigin, liveOrigin, urlListFile] = process.argv.slice(2)
if (!devOrigin || !liveOrigin || !urlListFile) {
  console.error('usage: node tooling/parity.ts <dev origin> <live origin> <urls.txt>')
  process.exit(2)
}

// bytes as a latin1 string, so offsets are byte offsets and nothing is decoded
async function get(origin: string, path: string): Promise<{ status: number; body: string }> {
  const response = await fetch(origin + path, {
    redirect: 'manual',
    headers: { 'user-agent': 'cdragon-theme-parity' },
  })
  return { status: response.status, body: Buffer.from(await response.arrayBuffer()).toString('latin1') }
}

/** The part of a page that the listing occupies, or null when the page has no listing. */
function listingSlot(page: string): string | null {
  const end = page.indexOf(LISTING_END)
  // the last <h1> before the table that precedes the end marker
  const start = end < 0 ? -1 : page.lastIndexOf('<h1>', page.lastIndexOf('<table id="list">', end))
  return start < 0 ? null : page.slice(start + '<h1>'.length, end)
}

// the rows, and the column each is sorted by, when the query sorts by size (S) or date (M)
function sortedRows(table: string, query: string): { rows: string[]; keys: string[] } | null {
  // matches `C=S` or `C=M` as a whole query parameter
  const sortColumn = /(?:^|[?&])C=([SM])(?:&|$)/.exec(query)?.[1]
  if (!sortColumn) return null
  const rows = table.split('\r\n').filter(row => row.startsWith('<tr><td class="link">'))
  const keyCell = new RegExp(`<td class="${sortColumn === 'S' ? 'size' : 'date'}">([^<]*)</td>`)
  return { rows, keys: rows.map(row => keyCell.exec(row)?.[1] ?? '') }
}

const show = (latin1Text: string) => JSON.stringify(Buffer.from(latin1Text, 'latin1').toString('utf8'))

/** Whether two tables are the same except for the order of rows that have equal sort keys. */
function ties(hereTable: string, liveTable: string, url: string): boolean {
  const query = url.slice(url.indexOf('?') + 1)
  const [hereRows, liveRows] = [sortedRows(hereTable, query), sortedRows(liveTable, query)]
  if (!hereRows || !liveRows || hereRows.keys.join('\n') !== liveRows.keys.join('\n')) return false
  // everything before the first row and from the last row's end on
  const outsideRows = (table: string) =>
    table.slice(0, table.indexOf('<tr><td class="link">')) + table.slice(table.lastIndexOf('</tr>\r\n'))
  return (
    outsideRows(hereTable) === outsideRows(liveTable) &&
    [...hereRows.rows].sort().join() === [...liveRows.rows].sort().join()
  )
}

let failed = 0
const paths = readFileSync(urlListFile, 'utf8')
  .split('\n')
  .map(line => line.trim())
  .filter(line => line && !line.startsWith('#'))
const cacheBuster = `?z=${Date.now()}`
for (const path of paths) {
  const url = path.includes('?') ? path : path + cacheBuster
  const [here, live] = await Promise.all([get(devOrigin, url), get(liveOrigin, url)])
  const [hereListing, liveListing] = [listingSlot(here.body), listingSlot(live.body)]
  let verdict: string
  if (here.status !== live.status) {
    verdict = `status ${here.status} here, ${live.status} live`
  } else if (hereListing === null && liveListing === null) {
    verdict = `same (${here.status}, no listing)`
  } else if (hereListing === null || liveListing === null) {
    verdict = hereListing === null ? 'no listing here' : 'no listing live'
  } else if (hereListing === liveListing) {
    verdict = `same (${hereListing.length} B)`
  } else if (ties(hereListing, liveListing, url)) {
    verdict = `ties (${hereListing.length} B, equal keys in another order)`
  } else {
    // the first byte that differs, and the line it is on
    let offset = 0
    while (hereListing[offset] === liveListing[offset]) offset++
    const lineStart = Math.max(0, hereListing.lastIndexOf('\n', offset) + 1)
    const hereExcerpt = show(hereListing.slice(lineStart, offset + 80))
    const liveExcerpt = show(liveListing.slice(lineStart, offset + 80))
    verdict = `differs at byte ${offset} of ${hereListing.length} (live ${liveListing.length})\n    here ${hereExcerpt}\n    live ${liveExcerpt}`
  }
  const matches = /^(same|ties)/.test(verdict)
  if (!matches) failed++
  console.log(`${matches ? 'ok  ' : 'FAIL'} ${path}  ${verdict}`)
}
console.log(failed ? `${failed} of ${paths.length} differ` : `all ${paths.length} match`)
process.exit(failed ? 1 : 0)
