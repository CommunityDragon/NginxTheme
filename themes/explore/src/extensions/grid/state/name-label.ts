// A card's name label (span.card__label). A name longer than a line breaks where a reader would
// (wrapPoint), not wherever the line ends ("announcement" + "s"), before the extension when it
// fits; one longer than two lines is cut in its second line (cutName), with the letters left out
// still in the page at no size, for the browser's search (Ctrl+F) and copying. Unmeasured
// (lineWidth 0), the browser wraps it.

/** where in its stem a name over two lines breaks, and the part left out of its second line */
interface Cut {
  breakAt: number;
  cutStart: number;
  tailStart: number;
}

/** a text's width in the name box (state/name-width.ts) */
export type Width = (text: string) => number;

/** the name box: its line's width (0 until measured) and a text's width in it */
export interface NameBox {
  lineWidth: number;
  width: Width;
}

const doc = document;
// characters of a too-long name's stem kept whole at its end with the extension (cut in the
// middle), unless the stem ends in a number
const TAIL_LENGTH = 6;
/** this many of the stem's letters or fewer alone on the second line read as cut off */
const ORPHAN_LETTERS = 3;

/** the label of a row's name, broken or cut to the name box's lines once it is measured */
export function nameLabel(name: string, folder: boolean, box: NameBox) {
  const dot = folder ? -1 : name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  const isMeasured = box.lineWidth !== 0;
  const isOverTwoLines = isMeasured && box.width(name) > 2 * box.lineWidth;
  const cut = isOverTwoLines ? cutName(stem, extension, box) : null;
  if (cut) {
    return cutLabel(stem, extension, cut);
  }
  const breakAt = isMeasured ? wrapPoint(stem, extension, box) : 0;
  return wrappedLabel(stem, extension, breakAt);
}

// a name longer than two lines: the first line as full as it goes (ending after a separator when
// that keeps most of it), the second cut in the middle, so it ends in the stem's tail (a closing
// number, as in profileicon10001, else its last TAIL_LENGTH characters) and the extension, the part
// that tells item icons or skins apart. Null: no tail fits, the line clamp cuts the end.
function cutName(stem: string, extension: string, box: NameBox): Cut | null {
  const { lineWidth, width } = box;
  const tailLength = /\d{1,8}$/.exec(stem)?.[0].length || TAIL_LENGTH;
  const tailStart = Math.max(0, stem.length - tailLength);
  const room = lineWidth - width(`…${stem.slice(tailStart)}${extension}`);
  if (room < 0) {
    return null;
  }
  let firstLineEnd = 0;
  while (firstLineEnd < tailStart && width(stem.slice(0, firstLineEnd + 1)) <= lineWidth) {
    firstLineEnd++;
  }
  const breakAt = separatorBreak(stem, firstLineEnd, box);
  let cutStart = breakAt;
  while (cutStart < tailStart && width(stem.slice(breakAt, cutStart + 1)) <= room) {
    cutStart++;
  }
  return { breakAt, cutStart, tailStart };
}

/** the first line's end moved back to after its last separator, when that keeps two thirds of it */
function separatorBreak(stem: string, firstLineEnd: number, { lineWidth, width }: NameBox) {
  for (let i = firstLineEnd; i > 0; i--) {
    if (/[-_. ]/.test(stem[i - 1])) {
      return width(stem.slice(0, i)) >= (lineWidth * 2) / 3 ? i : firstLineEnd;
    }
  }
  return firstLineEnd;
}

// where a two-line name breaks inside the stem (0: the browser's own break; the extension
// has its own): after a separator, between letters and digits or a camel hump, the fullest first
// line that leaves a second line that fits. With none, the browser fills the first line, unless
// that leaves the stem's last few letters alone ("announcement" + "s"): then near the middle.
function wrapPoint(stem: string, extension: string, box: NameBox) {
  const fullWidth = box.width(stem + extension);
  if (fullWidth <= box.lineWidth || breaksAtExtension(stem, extension, box)) {
    return 0;
  }
  if (fullWidth > 2 * box.lineWidth) {
    return 0;
  }
  const readerBreakAt = readerBreak(stem, extension, box);
  if (readerBreakAt > 0) {
    return readerBreakAt;
  }
  return middleBreak(stem, extension, box);
}

/** the stem and the extension each fit a line: the extension's own break is enough */
function breaksAtExtension(stem: string, extension: string, { lineWidth, width }: NameBox) {
  return extension !== "" && width(stem) <= lineWidth && width(extension) <= lineWidth;
}

/** the fullest first line that ends where a reader would break and leaves a second line that
 *  fits; 0 for none */
function readerBreak(stem: string, extension: string, { lineWidth, width }: NameBox) {
  for (let i = stem.length - 1; i > 0; i--) {
    if (!isReaderBreak(stem[i - 1], stem[i])) {
      continue;
    }
    if (width(stem.slice(0, i)) <= lineWidth && width(stem.slice(i) + extension) <= lineWidth) {
      return i;
    }
  }
  return 0;
}

/** after a separator, before a dot, between a letter and a digit, or at a camel hump */
function isReaderBreak(before: string, after: string) {
  return (
    /[-_. ]/.test(before) ||
    after === "." ||
    /\d/.test(before) !== /\d/.test(after) ||
    (/[a-z]/.test(before) && /[A-Z]/.test(after))
  );
}

/** the browser's own break (0), unless its first line leaves the stem's last few letters alone;
 *  then near the middle */
function middleBreak(stem: string, extension: string, { lineWidth, width }: NameBox) {
  let firstLineEnd = 0;
  while (firstLineEnd < stem.length && width(stem.slice(0, firstLineEnd + 1)) <= lineWidth) {
    firstLineEnd++;
  }
  if (stem.length - firstLineEnd > ORPHAN_LETTERS) {
    return 0;
  }
  const halfWidth = width(stem + extension) / 2;
  let i = 1;
  while (i < stem.length && width(stem.slice(0, i + 1)) <= halfWidth) {
    i++;
  }
  // a second line too long by its first letter gives it to the first line, if that still fits
  if (width(stem.slice(i) + extension) > lineWidth && width(stem.slice(0, i + 1)) <= lineWidth) {
    i++;
  }
  return i < stem.length && width(stem.slice(i) + extension) <= lineWidth ? i : 0;
}

/** the first line, a break, and the second line with its middle cut out */
function cutLabel(stem: string, extension: string, { breakAt, cutStart, tailStart }: Cut) {
  const label = labelElement();
  const secondLine = doc.createElement("span");
  secondLine.className = "card__tail";
  const cutSpan = doc.createElement("span");
  cutSpan.className = "card__cut";
  cutSpan.textContent = stem.slice(cutStart, tailStart);
  secondLine.append(stem.slice(breakAt, cutStart), cutSpan, stem.slice(tailStart) + extension);
  label.append(stem.slice(0, breakAt), doc.createElement("wbr"), secondLine);
  return label;
}

/** the stem, broken at breakAt (0: where the browser likes), and the extension after a break */
function wrappedLabel(stem: string, extension: string, breakAt: number) {
  const label = labelElement();
  label.textContent = breakAt > 0 ? stem.slice(0, breakAt) : stem;
  if (breakAt > 0) {
    label.append(doc.createElement("wbr"), stem.slice(breakAt));
  }
  if (extension) {
    const extensionSpan = doc.createElement("span");
    extensionSpan.className = "card__extension";
    extensionSpan.textContent = extension;
    label.append(doc.createElement("wbr"), extensionSpan);
  }
  return label;
}

function labelElement() {
  const label = doc.createElement("span");
  label.className = "card__label";
  return label;
}
