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

export type Entry = {
  name: string;
  type: "directory" | "file" | string;
  mtime: string;
  size?: number;
};

/** raw's fancyindex_ignore, as a JavaScript RegExp. */
export const IGNORE = /(\.(exe|dll)|favicon.ico)$/;

/** fancyindex_name_length (module default; removed in ngx-fancyindex 0.6). */
export const NAME_LENGTH = 50;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const UNITS = ["EiB", "PiB", "TiB", "GiB", "MiB", "KiB", "B"];
const EXBIBYTE = 1024 ** 6; // exact in a double

const THEAD =
  '<table id="list"><thead><tr>' +
  '<th style="width:55%"><a href="?C=N&amp;O=A">File Name</a>&nbsp;<a href="?C=N&amp;O=D">&nbsp;&darr;&nbsp;</a></th>' +
  '<th style="width:20%"><a href="?C=S&amp;O=A">File Size</a>&nbsp;<a href="?C=S&amp;O=D">&nbsp;&darr;&nbsp;</a></th>' +
  '<th style="width:25%"><a href="?C=M&amp;O=A">Date</a>&nbsp;<a href="?C=M&amp;O=D">&nbsp;&darr;&nbsp;</a></th>' +
  "</tr></thead>\n<tbody>";
const TFOOT = "</tbody></table>";
const CRLF = "\r\n";

// The renderer works on "byte strings": one UTF-16 code unit per byte (0-255), like latin1. nginx
// works on raw bytes, and byte strings keep byte lengths, byte-wise cuts and strcmp order exact.
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** UTF-8 encode a string into a byte string. */
export function toBytes(text: string): string {
  const utf8 = encoder.encode(text);
  // String.fromCharCode takes the bytes as arguments, so they go in slices that fit the stack
  const SLICE = 0x2000;
  let byteString = "";
  for (let offset = 0; offset < utf8.length; offset += SLICE) {
    byteString += String.fromCharCode(...utf8.subarray(offset, offset + SLICE));
  }
  return byteString;
}

/** Byte string -> Uint8Array. */
export function bytesToArray(byteString: string): Uint8Array {
  const bytes = new Uint8Array(byteString.length);
  for (let index = 0; index < byteString.length; index++) {
    bytes[index] = byteString.charCodeAt(index);
  }
  return bytes;
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

/** ngx_escape_html: & < > " only. Safe on byte strings and on ordinary strings. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (char) => HTML_ESCAPES[char]);
}

/**
 * ngx_escape_uri(..., NGX_ESCAPE_URI_COMPONENT) of a byte string: all but A-Za-z0-9-._~ become %XX.
 */
export function escapeUriComponent(byteString: string): string {
  return byteString.replace(/[^A-Za-z0-9\-._~]/g, (char) => {
    const hex = char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0");
    return `%${hex}`;
  });
}

/** fancyindex_exact_size off. */
export function formatSize(size: number): string {
  // Walk down from EiB to the first unit the size reaches; below 1 KiB it is whole bytes.
  let multiplier = EXBIBYTE;
  let unitIndex = 0;
  while (unitIndex < UNITS.length - 1 && size < multiplier) {
    multiplier /= 1024;
    unitIndex++;
  }
  const unit = UNITS[unitIndex];
  if (unit === "B") {
    return `${size} B`;
  }

  // "%.1f" of (float) length / multiplier, with nginx's ngx_sprintf %f (fraction rounded half up).
  const quotient = Math.fround(Math.fround(size) / Math.fround(multiplier));
  let whole = Math.trunc(quotient);
  let tenths = Math.trunc((quotient - whole) * 10 + 0.5);
  if (tenths === 10) {
    whole++;
    tenths = 0;
  }
  return `${whole}.${tenths} ${unit}`;
}

/**
 * time_format "%Y-%b-%d %H:%M", localtime off. Takes the /json/ mtime ("Wed, 08 Jan 2020 08:33:27
 * GMT").
 */
export function formatDate(mtime: string): string {
  const date = new Date(mtime);
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  const day = `${date.getUTCFullYear()}-${MONTHS[date.getUTCMonth()]}-${twoDigits(date.getUTCDate())}`;
  const time = `${twoDigits(date.getUTCHours())}:${twoDigits(date.getUTCMinutes())}`;
  return `${day} ${time}`;
}

/**
 * How a listing is sorted: by name (N), size (S) or mtime (M), ascending or descending, and the
 * query ("carry") that the parent and folder links pass on, or '' for the default order.
 */
export type Sort = { key: "N" | "S" | "M"; desc: boolean; carry: string };

/**
 * Sort criteria from the raw query string (nginx $args, without "?"). A URLSearchParams is
 * serialised first; pass the raw string when the exact bytes matter (e.g. a trailing "&").
 */
export function parseSort(search: URLSearchParams | string): Sort {
  const args = typeof search === "string" ? search.replace(/^\?/, "") : search.toString();
  // only exactly "C=x" or "C=x&O=y" counts
  const isSortQuery =
    (args.length === 3 || (args.length === 7 && args[3] === "&")) && args.startsWith("C=");
  if (!isSortQuery) {
    return { key: "N", desc: false, carry: "" };
  }

  const desc = args.length === 7 && args.slice(4) === "O=D";
  let key: Sort["key"] = "N";
  if (args[2] === "M") {
    key = "M";
  } else if (args[2] === "S") {
    key = "S";
  }
  const isDefaultOrder = key === "N" && !desc;
  const carry = isDefaultOrder ? "" : `?C=${key}&amp;O=${desc ? "D" : "A"}`;
  return { key, desc, carry };
}

/** Drop what fancyindex never lists: dotfiles and names matching fancyindex_ignore. */
export function filterEntries(entries: Entry[], ignore: RegExp = IGNORE): Entry[] {
  // without g or y, test() keeps no lastIndex between names
  const ignorePattern = new RegExp(ignore.source, ignore.flags.replace(/[gy]/g, ""));
  return entries.filter((entry) => !entry.name.startsWith(".") && !ignorePattern.test(entry.name));
}

/** An entry with what the sort and the row need: its name as bytes, and mtime in seconds. */
type Row = { entry: Entry; nameBytes: string; isDirectory: boolean; mtime: number; size: number };

/** The comparator for a sort key: numeric for size and mtime, strcmp over the bytes for names. */
function compareRows(key: Sort["key"], desc: boolean): (a: Row, b: Row) => number {
  let ascending: (a: Row, b: Row) => number;
  if (key === "M") {
    ascending = (a, b) => a.mtime - b.mtime;
  } else if (key === "S") {
    ascending = (a, b) => Math.sign(a.size - b.size);
  } else {
    ascending = (a, b) => {
      if (a.nameBytes === b.nameBytes) {
        return 0;
      }
      return a.nameBytes < b.nameBytes ? -1 : 1;
    };
  }
  return desc ? (a, b) => ascending(b, a) : ascending;
}

/** Link text: name_length truncation and the directory slash, on the byte string. */
function linkText(nameBytes: string, isDirectory: boolean): string {
  if (nameBytes.length > NAME_LENGTH) {
    return `${escapeHtml(nameBytes.slice(0, NAME_LENGTH + 1)).slice(0, -3)}..&gt;`;
  }
  const slash = isDirectory && nameBytes.length !== NAME_LENGTH ? "/" : "";
  return escapeHtml(nameBytes) + slash;
}

/**
 * The listing slot as a byte string (one code unit per byte). `path` is the decoded request path
 * ending in "/"; `entries` should already have gone through filterEntries().
 */
export function tableByteString(
  path: string,
  entries: Entry[],
  search: URLSearchParams | string,
): string {
  const sort = parseSort(search);
  const rows: Row[] = entries.map((entry) => ({
    entry,
    nameBytes: toBytes(entry.name),
    isDirectory: entry.type === "directory",
    mtime: Math.floor(Date.parse(entry.mtime) / 1000),
    // a directory's st_size is unknown: a dev-only gap
    size: entry.type === "directory" ? 0 : (entry.size ?? 0),
  }));
  const order = compareRows(sort.key, sort.desc);
  const directories = rows.filter((row) => row.isDirectory).sort(order);
  const files = rows.filter((row) => !row.isDirectory).sort(order);

  let html = `${escapeHtml(toBytes(path))}</h1>\n${THEAD}`;
  if (path !== "/") {
    html +=
      `<tr><td class="link"><a href="../${sort.carry}">Parent directory/</a></td>` +
      `<td class="size">-</td><td class="date">-</td></tr>${CRLF}`;
  }
  for (const row of [...directories, ...files]) {
    const href = escapeUriComponent(row.nameBytes) + (row.isDirectory ? `/${sort.carry}` : "");
    const title = escapeHtml(row.nameBytes);
    const size = row.isDirectory ? "-" : formatSize(row.size);
    html +=
      `<tr><td class="link"><a href="${href}" title="${title}">${linkText(row.nameBytes, row.isDirectory)}</a></td>` +
      `<td class="size">${size}</td><td class="date">${formatDate(row.entry.mtime)}</td></tr>${CRLF}`;
  }
  return html + TFOOT;
}

/** The exact bytes fancyindex emits for the slot. */
export function tableBytes(
  path: string,
  entries: Entry[],
  search: URLSearchParams | string,
): Uint8Array {
  return bytesToArray(tableByteString(path, entries, search));
}

/**
 * The slot text, starting with "PATH</h1>". Identical to the bytes decoded as UTF-8, except when a
 * name_length cut splits a multi-byte character (then the browser, like this, shows U+FFFD).
 */
export function table(path: string, entries: Entry[], search: URLSearchParams | string): string {
  return decoder.decode(tableBytes(path, entries, search));
}
