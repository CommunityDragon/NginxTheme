// Pure re-implementation of the listing table that nginx's fancyindex module (ngx-fancyindex 0.5.x,
// the version raw.communitydragon.org runs) inserts between the theme's nginx-before.html and
// nginx-after.html, fed from raw's /json/<path> (nginx autoindex_format json) instead of readdir().
//
// Output = the exact bytes fancyindex writes after the header's final "<h1>":
//   PATH</h1>\n<table id="list"><thead>...</thead>\n<tbody>ROWS</tbody></table>
// with every row (including the parent row) terminated by CRLF.
//
// raw's vhost (location /) sets:
//   fancyindex on; fancyindex_exact_size off; fancyindex_ignore (\.(exe|dll)|favicon.ico)$;
//   fancyindex_header /.theme/nginx-before.html; fancyindex_footer /.theme/nginx-after.html;
// Everything else is the module default: name_length 50, localtime off (UTC), time_format
// "%Y-%b-%d %H:%M", default_sort name, directories_first on, show_path on, hide_parent_dir off,
// show_dotfiles off, hide_symlinks off, case-sensitive (strcmp) name order. No `charset` is set,
// so the module measures and truncates names in BYTES, not UTF-8 characters.
//
// Behaviours emulated (each pinned against live and the 0.5.2 source):
// - Hidden entries: names starting with "." and names matching fancyindex_ignore (an unanchored
//   PCRE search, so "favicon.ico$" also hides e.g. "xfavicon_ico") in EVERY folder. /json/ hides
//   dotfiles itself but does not apply the ignore list.
// - Order: directories first, then files; each group sorted by the chosen key. Name order is
//   strcmp over the UTF-8 bytes (uppercase before lowercase). Size and mtime compare numerically.
// - Sort arguments are only recognised when the raw query string is exactly "C=x" or "C=x&O=y"
//   (3 or 7 bytes, "&" at index 3). x = M or S picks mtime/size, anything else means name;
//   descending only for a literal "O=D". Any other query (?z=1, ?C=M&O=D&z=1, ?O=D&C=M) gives the
//   default name-ascending order and no carried arguments.
// - Carried arguments: when recognised and different from the default (anything but name asc),
//   "?C=x&amp;O=y" (x normalised to N/S/M) is appended to "../" and to every directory href.
//   ?C=N&O=A and ?C=N carry nothing. The <thead> sort links are fixed text and never change.
// - Parent row "Parent directory/" with "-" size and date on every folder except "/".
// - href: name percent-encoded with nginx's NGX_ESCAPE_URI_COMPONENT table, i.e. every byte
//   except A-Z a-z 0-9 - . _ ~ becomes %XX (uppercase hex): space %20, # %23, ( %28, + %2B, etc.
//   Directories get "/" (plus carried arguments) after the encoded name.
// - title attribute: the full name, HTML-escaped (& < > " only; ' is left alone).
// - Link text: names of more than 50 bytes are cut by escaping the first 51 bytes, dropping the
//   last 3 bytes of that escaped output and appending "..&gt;" (so 48 bytes + "..&gt;" for plain
//   names; an entity or a UTF-8 sequence in that window is cut mid-way, exactly like nginx).
//   Names of 50 bytes or less are shown whole; directories get a trailing "/" unless the name is
//   exactly 50 bytes long (unsigned "50 - len > 0" in the module). Truncated names never get "/".
// - Size column: "-" for directories; files in binary units: "N B" below 1 KiB, otherwise
//   "%.1f" of the single-precision float quotient (rounded half up by nginx's own %f) with
//   KiB/MiB/GiB/TiB/PiB/EiB, e.g. "1.0 KiB", "1023.9 KiB", "1.2 MiB".
// - Date column: mtime in UTC as "%Y-%b-%d %H:%M" (English month abbreviation), e.g.
//   "2020-Jan-08 08:33". Seconds are dropped, never rounded.
// - H1 PATH: the decoded, normalised request URI ($uri), HTML-escaped. Callers pass that path.
//
// Dev-only gaps (cannot be reproduced from /json/):
// - C=S order of directories: fancyindex sorts directories by their st_size (4096, 8192, ...
//   depending on entry count); /json/ has no directory sizes, so directories keep name order.
// - Ties under C=S / C=M (equal sizes or equal mtimes, common for files written by one export
//   run): nginx's order depends on the on-disk readdir order fed through glibc qsort; /json/ is
//   already name-sorted, so ties come out in name order here.
// - Size of a type "other" entry (e.g. the dangling symlink /latest/game/globals): fancyindex
//   falls back to lstat and prints the link's own size ("24 B"); /json/ gives no size, so "0 B".
// - Names that are not valid UTF-8 cannot be represented in /json/ (JSON strings) at all.
//
// Taken from the module source only, because raw has no such names to check against live:
// directory names of 50+ bytes, non-ASCII names (byte-wise cut), and & < > " + in names.
// - Entries changed between the /json/ fetch and a live fetch obviously differ (race, not a gap).

export type Entry = { name: string; type: 'directory' | 'file' | string; mtime: string; size?: number }

/** raw's fancyindex_ignore, as a JavaScript RegExp. */
export const IGNORE = /(\.(exe|dll)|favicon.ico)$/

/** fancyindex_name_length (module default; removed in ngx-fancyindex 0.6). */
export const NAME_LENGTH = 50

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const UNITS = ['EiB', 'PiB', 'TiB', 'GiB', 'MiB', 'KiB', 'B']
const EXBIBYTE = 1024 ** 6 // exact in a double

const THEAD =
  '<table id="list"><thead><tr>' +
  '<th style="width:55%"><a href="?C=N&amp;O=A">File Name</a>&nbsp;<a href="?C=N&amp;O=D">&nbsp;&darr;&nbsp;</a></th>' +
  '<th style="width:20%"><a href="?C=S&amp;O=A">File Size</a>&nbsp;<a href="?C=S&amp;O=D">&nbsp;&darr;&nbsp;</a></th>' +
  '<th style="width:25%"><a href="?C=M&amp;O=A">Date</a>&nbsp;<a href="?C=M&amp;O=D">&nbsp;&darr;&nbsp;</a></th>' +
  '</tr></thead>\n<tbody>'
const TFOOT = '</tbody></table>'
const CRLF = '\r\n'

// The renderer works on "byte strings": one UTF-16 code unit per byte (0-255), like latin1. nginx
// works on raw bytes, and byte strings keep byte lengths, byte-wise cuts and strcmp order exact.
const encoder = new TextEncoder()
const decoder = new TextDecoder()

/** UTF-8 encode a string into a byte string. */
export function toBytes(s: string): string {
  const b = encoder.encode(s)
  let out = ''
  for (let i = 0; i < b.length; i += 0x2000) out += String.fromCharCode(...b.subarray(i, i + 0x2000))
  return out
}

/** Byte string -> Uint8Array. */
export function bytesToArray(s: string): Uint8Array {
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

/** ngx_escape_html: & < > " only. Safe on byte strings and on ordinary strings. */
export function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, c => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'))
}

/**
 * ngx_escape_uri(..., NGX_ESCAPE_URI_COMPONENT) of a byte string: all but A-Za-z0-9-._~ become %XX.
 */
export function escapeUriComponent(bytes: string): string {
  return bytes.replace(/[^A-Za-z0-9\-._~]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)
}

/** fancyindex_exact_size off. */
export function formatSize(size: number): string {
  let multiplier = EXBIBYTE
  let j = 0
  while (j < UNITS.length - 1 && size < multiplier) {
    multiplier /= 1024
    j++
  }
  if (j === UNITS.length - 1) return `${size} ${UNITS[j]}`
  // "%.1f" of (float) length / multiplier, with nginx's ngx_sprintf %f (fraction rounded half up).
  const f = Math.fround(Math.fround(size) / Math.fround(multiplier))
  let whole = Math.trunc(f)
  let frac = Math.trunc((f - whole) * 10 + 0.5)
  if (frac === 10) {
    whole++
    frac = 0
  }
  return `${whole}.${frac} ${UNITS[j]}`
}

/**
 * time_format "%Y-%b-%d %H:%M", localtime off. Takes the /json/ mtime ("Wed, 08 Jan 2020 08:33:27
 * GMT").
 */
export function formatDate(mtime: string): string {
  const d = new Date(mtime)
  const p2 = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${MONTHS[d.getUTCMonth()]}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`
}

export type Sort = { key: 'N' | 'S' | 'M'; desc: boolean; carry: string }

/**
 * Sort criteria from the raw query string (nginx $args, without "?"). A URLSearchParams is
 * serialised first; pass the raw string when the exact bytes matter (e.g. a trailing "&").
 */
export function parseSort(search: URLSearchParams | string): Sort {
  const a = typeof search === 'string' ? search.replace(/^\?/, '') : search.toString()
  if (!((a.length === 3 || (a.length === 7 && a[3] === '&')) && a[0] === 'C' && a[1] === '=')) {
    return { key: 'N', desc: false, carry: '' }
  }
  const desc = a.length === 7 && a[4] === 'O' && a[5] === '=' && a[6] === 'D'
  const key = a[2] === 'M' ? 'M' : a[2] === 'S' ? 'S' : 'N'
  const carry = key === 'N' && !desc ? '' : `?C=${key}&amp;O=${desc ? 'D' : 'A'}`
  return { key, desc, carry }
}

/** Drop what fancyindex never lists: dotfiles and names matching fancyindex_ignore. */
export function filterEntries(entries: Entry[], ignore: RegExp = IGNORE): Entry[] {
  const re = new RegExp(ignore.source, ignore.flags.replace(/[gy]/g, ''))
  return entries.filter(e => !e.name.startsWith('.') && !re.test(e.name))
}

type Row = { e: Entry; bytes: string; dir: boolean; mtime: number; size: number }

function compare(key: Sort['key'], desc: boolean): (a: Row, b: Row) => number {
  const asc =
    key === 'M'
      ? (a: Row, b: Row) => a.mtime - b.mtime
      : key === 'S'
        ? (a: Row, b: Row) => (a.size > b.size ? 1 : 0) - (a.size < b.size ? 1 : 0)
        : (a: Row, b: Row) => (a.bytes < b.bytes ? -1 : a.bytes > b.bytes ? 1 : 0)
  return desc ? (a, b) => asc(b, a) : asc
}

/** Link text: name_length truncation and the directory slash, on the byte string. */
function linkText(bytes: string, dir: boolean): string {
  if (bytes.length > NAME_LENGTH) return `${escapeHtml(bytes.slice(0, NAME_LENGTH + 1)).slice(0, -3)}..&gt;`
  return escapeHtml(bytes) + (dir && bytes.length !== NAME_LENGTH ? '/' : '')
}

/**
 * The listing slot as a byte string (one code unit per byte). `path` is the decoded request path
 * ending in "/"; `entries` should already have gone through filterEntries().
 */
export function tableByteString(path: string, entries: Entry[], search: URLSearchParams | string): string {
  const sort = parseSort(search)
  const rows: Row[] = entries.map(e => ({
    e,
    bytes: toBytes(e.name),
    dir: e.type === 'directory',
    mtime: Math.floor(Date.parse(e.mtime) / 1000),
    size: e.type === 'directory' ? 0 : (e.size ?? 0), // directory st_size is unknown: dev-only gap
  }))
  const cmp = compare(sort.key, sort.desc)
  const dirs = rows.filter(r => r.dir).sort(cmp)
  const files = rows.filter(r => !r.dir).sort(cmp)

  let s = `${escapeHtml(toBytes(path))}</h1>\n${THEAD}`
  if (path !== '/')
    s += `<tr><td class="link"><a href="../${sort.carry}">Parent directory/</a></td><td class="size">-</td><td class="date">-</td></tr>${CRLF}`
  for (const r of [...dirs, ...files]) {
    const href = escapeUriComponent(r.bytes) + (r.dir ? `/${sort.carry}` : '')
    s +=
      `<tr><td class="link"><a href="${href}" title="${escapeHtml(r.bytes)}">${linkText(r.bytes, r.dir)}</a></td>` +
      `<td class="size">${r.dir ? '-' : formatSize(r.size)}</td><td class="date">${formatDate(r.e.mtime)}</td></tr>${CRLF}`
  }
  return s + TFOOT
}

/** The exact bytes fancyindex emits for the slot. */
export function tableBytes(path: string, entries: Entry[], search: URLSearchParams | string): Uint8Array {
  return bytesToArray(tableByteString(path, entries, search))
}

/**
 * The slot text, starting with "PATH</h1>". Identical to the bytes decoded as UTF-8, except when a
 * name_length cut splits a multi-byte character (then the browser, like this, shows U+FFFD).
 */
export function table(path: string, entries: Entry[], search: URLSearchParams | string): string {
  return decoder.decode(tableBytes(path, entries, search))
}
