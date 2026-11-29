// A card's name label (span.t). A name longer than a line breaks where a reader would (wrapPoint),
// not wherever the line ends ("announcement" + "s"), before the extension when it fits; one longer
// than two lines is cut in its second line (cutLines). Unmeasured (line 0), the browser wraps it.

/** a text's width in the name box (state/name-width.ts) */
export type Width = (text: string) => number;

// characters of a too-long name's stem kept whole at its end with the extension (cut in the
// middle), unless the stem ends in a number
const TAIL = 6;

// where a two-line name breaks inside the stem (0: the browser's own break; the extension
// has its own): after a separator, between letters and digits or a camel hump, the fullest first
// line that leaves a second line that fits. With none, the browser fills the first line, unless
// that leaves the stem's last few letters alone ("announcement" + "s"): then near the middle.
function wrapPoint(stem: string, ext: string, line: number, width: Width) {
  const all = width(stem + ext);
  if (all <= line || (ext && width(stem) <= line && width(ext) <= line)) return 0;
  if (all > 2 * line) return 0;
  for (let i = stem.length - 1; i > 0; i--) {
    const a = stem[i - 1];
    const b = stem[i];
    if (
      (/[-_. ]/.test(a) ||
        b === "." ||
        /\d/.test(a) !== /\d/.test(b) ||
        (/[a-z]/.test(a) && /[A-Z]/.test(b))) &&
      width(stem.slice(0, i)) <= line &&
      width(stem.slice(i) + ext) <= line
    )
      return i;
  }
  let g = 0;
  while (g < stem.length && width(stem.slice(0, g + 1)) <= line) g++;
  if (stem.length - g > 3) return 0;
  let i = 1;
  while (i < stem.length && width(stem.slice(0, i + 1)) <= all / 2) i++;
  if (width(stem.slice(i) + ext) > line && width(stem.slice(0, i + 1)) <= line) i++;
  return i < stem.length && width(stem.slice(i) + ext) <= line ? i : 0;
}

// a name longer than two lines: the first line as full as it goes (ending after a separator when
// that keeps most of it), the second cut in the middle, so it ends in the stem's tail (a closing
// number, as in profileicon10001, else its last TAIL characters) and the extension, the part
// that tells item icons or skins apart. Null: no tail fits, the line clamp cuts the end.
function cutLines(stem: string, ext: string, line: number, width: Width): [string, string] | null {
  const ql = /\d{1,8}$/.exec(stem)?.[0].length || TAIL;
  const k = Math.max(0, stem.length - ql);
  const end = `…${stem.slice(k)}${ext}`;
  const room = line - width(end);
  if (room < 0) return null;
  let g = 0;
  while (g < k && width(stem.slice(0, g + 1)) <= line) g++;
  let j = g;
  for (let i = g; i > 0; i--)
    if (/[-_. ]/.test(stem[i - 1])) {
      if (width(stem.slice(0, i)) >= (line * 2) / 3) j = i;
      break;
    }
  let m = j;
  while (m < k && width(stem.slice(j, m + 1)) <= room) m++;
  return [stem.slice(0, j), stem.slice(j, m) + end];
}

/** the label of a row's name; `line` is the name box's line width, 0 when not measured yet */
export function nameLabel(name: string, folder: boolean, line: number, width: Width) {
  const d = document;
  const x = folder ? -1 : name.lastIndexOf(".");
  const stem = x > 0 ? name.slice(0, x) : name;
  const ext = x > 0 ? name.slice(x) : "";
  const label = d.createElement("span");
  label.className = "t";
  const c = line && width(name) > 2 * line ? cutLines(stem, ext, line, width) : null;
  if (c) {
    const e = d.createElement("span");
    e.className = "r";
    e.textContent = c[1];
    label.append(c[0], d.createElement("wbr"), e);
  } else {
    const j = line ? wrapPoint(stem, ext, line, width) : 0;
    label.textContent = j ? stem.slice(0, j) : stem;
    if (j) label.append(d.createElement("wbr"), stem.slice(j));
    if (ext) {
      const e = d.createElement("span");
      e.className = "x";
      e.textContent = ext;
      label.append(d.createElement("wbr"), e);
    }
  }
  return label;
}
