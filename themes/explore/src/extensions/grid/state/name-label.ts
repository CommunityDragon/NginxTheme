// A card's name label (span.card__label). A name longer than a line breaks where a reader would
// (wrapPoint), not wherever the line ends ("announcement" + "s"), before the extension when it
// fits; one longer than two lines is cut in its second line (cutLines). Unmeasured (lineWidth 0),
// the browser wraps it.

/** a text's width in the name box (state/name-width.ts) */
export type Width = (text: string) => number;

// characters of a too-long name's stem kept whole at its end with the extension (cut in the
// middle), unless the stem ends in a number
const TAIL_LENGTH = 6;

// where a two-line name breaks inside the stem (0: the browser's own break; the extension
// has its own): after a separator, between letters and digits or a camel hump, the fullest first
// line that leaves a second line that fits. With none, the browser fills the first line, unless
// that leaves the stem's last few letters alone ("announcement" + "s"): then near the middle.
function wrapPoint(stem: string, extension: string, lineWidth: number, width: Width) {
  const fullWidth = width(stem + extension);
  if (
    fullWidth <= lineWidth ||
    (extension && width(stem) <= lineWidth && width(extension) <= lineWidth)
  )
    return 0;
  if (fullWidth > 2 * lineWidth) return 0;
  for (let i = stem.length - 1; i > 0; i--) {
    const before = stem[i - 1];
    const after = stem[i];
    if (
      (/[-_. ]/.test(before) ||
        after === "." ||
        /\d/.test(before) !== /\d/.test(after) ||
        (/[a-z]/.test(before) && /[A-Z]/.test(after))) &&
      width(stem.slice(0, i)) <= lineWidth &&
      width(stem.slice(i) + extension) <= lineWidth
    )
      return i;
  }
  let firstLineEnd = 0;
  while (firstLineEnd < stem.length && width(stem.slice(0, firstLineEnd + 1)) <= lineWidth)
    firstLineEnd++;
  if (stem.length - firstLineEnd > 3) return 0;
  let i = 1;
  while (i < stem.length && width(stem.slice(0, i + 1)) <= fullWidth / 2) i++;
  if (width(stem.slice(i) + extension) > lineWidth && width(stem.slice(0, i + 1)) <= lineWidth) i++;
  return i < stem.length && width(stem.slice(i) + extension) <= lineWidth ? i : 0;
}

// a name longer than two lines: the first line as full as it goes (ending after a separator when
// that keeps most of it), the second cut in the middle, so it ends in the stem's tail (a closing
// number, as in profileicon10001, else its last TAIL_LENGTH characters) and the extension, the part
// that tells item icons or skins apart. Null: no tail fits, the line clamp cuts the end.
function cutLines(
  stem: string,
  extension: string,
  lineWidth: number,
  width: Width,
): [string, string] | null {
  const tailLength = /\d{1,8}$/.exec(stem)?.[0].length || TAIL_LENGTH;
  const tailStart = Math.max(0, stem.length - tailLength);
  const ending = `…${stem.slice(tailStart)}${extension}`;
  const room = lineWidth - width(ending);
  if (room < 0) return null;
  let firstLineEnd = 0;
  while (firstLineEnd < tailStart && width(stem.slice(0, firstLineEnd + 1)) <= lineWidth)
    firstLineEnd++;
  let breakAt = firstLineEnd;
  for (let i = firstLineEnd; i > 0; i--)
    if (/[-_. ]/.test(stem[i - 1])) {
      if (width(stem.slice(0, i)) >= (lineWidth * 2) / 3) breakAt = i;
      break;
    }
  let secondLineEnd = breakAt;
  while (secondLineEnd < tailStart && width(stem.slice(breakAt, secondLineEnd + 1)) <= room)
    secondLineEnd++;
  return [stem.slice(0, breakAt), stem.slice(breakAt, secondLineEnd) + ending];
}

/** the label of a row's name; `lineWidth` is the name box's line width, 0 when not measured
 *  yet */
export function nameLabel(name: string, folder: boolean, lineWidth: number, width: Width) {
  const doc = document;
  const dot = folder ? -1 : name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  const label = doc.createElement("span");
  label.className = "card__label";
  const cut =
    lineWidth && width(name) > 2 * lineWidth ? cutLines(stem, extension, lineWidth, width) : null;
  if (cut) {
    const tailSpan = doc.createElement("span");
    tailSpan.className = "card__tail";
    tailSpan.textContent = cut[1];
    label.append(cut[0], doc.createElement("wbr"), tailSpan);
  } else {
    const breakAt = lineWidth ? wrapPoint(stem, extension, lineWidth, width) : 0;
    label.textContent = breakAt ? stem.slice(0, breakAt) : stem;
    if (breakAt) label.append(doc.createElement("wbr"), stem.slice(breakAt));
    if (extension) {
      const extensionSpan = doc.createElement("span");
      extensionSpan.className = "card__extension";
      extensionSpan.textContent = extension;
      label.append(doc.createElement("wbr"), extensionSpan);
    }
  }
  return label;
}
