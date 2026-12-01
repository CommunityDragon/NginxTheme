// Cuts long names so that they fit their cell exactly. A name with an extension is a ".file-name"
// label (shared/icons.ts nameHtml): a first part (.file-name__base) with the base name, then (for a
// base name longer than nine characters) a last part (.file-name__tail) with the base's last four
// characters taken out of the first part, and the extension (.file-name__extension). When the cell
// is too narrow, the CSS ellipsis cuts the first part in the middle of the name. But then the first
// part shows only the whole characters that fit, followed by "…", and whatever room is left stays
// as a gap between the "…" and the rest of the name: a hair on one tile, most of a character on the
// next.
//
// To make the gap the same on every tile, each first part is set to a maximum width of exactly
// what it shows. That is done when its cell is first laid out (near the screen, because of
// content-visibility, see parts/listing-grid.css) and whenever the cell changes width, before
// either is painted. Called by initListing (page/listing/listing.ts); row-details.ts hands each
// cell to fitNameToCell().
//
// Texts are measured in a box of their own beside the listing, set in the names' font. Measuring
// there lays out that box alone, whereas measuring inside a name laid out the whole listing again
// (twice for each screenful a scroll brings in: thousands of tiles in a big folder, which
// stuttered). Each start of a first part is measured as a text of its own, because Safari does not
// give a part of a text a width finer than a whole pixel, nor a right one for characters that an
// ellipsis hides.
//
// initNames() sets up the observer, whose fitNames() lists its steps; each step is a function
// below its caller, in the order it is called.
import { listingTable } from "./listing-state.ts";

/**
 * Watches the name cells whose names are cut to fit (enhanceRows hands each one to
 * fitNameToCell()) and fits them. Set by initNames.
 */
let nameFitObserver: ResizeObserver;

/** The style properties that decide how wide a text is, copied from a name to the measuring box. */
const FONT_PROPERTIES = [
  "fontFamily",
  "fontSize",
  "fontStyle",
  "fontWeight",
  "fontStretch",
  "fontKerning",
  "fontFeatureSettings",
  "fontVariationSettings",
  "fontVariantLigatures",
  "fontVariantNumeric",
  "fontVariantCaps",
  "fontVariantEastAsian",
  "fontOpticalSizing",
  "fontSynthesis",
  "letterSpacing",
  "wordSpacing",
  "textRendering",
  "textTransform",
] as const;

/** A first part that is too long for its room, and the width of the "…" in its font. */
type TooLongPart = [firstPart: HTMLElement, room: number, ellipsisWidth: number];

/** The box the texts are measured in (see the top of this file). */
let measuringBox: HTMLDivElement;

/** For each cell, the width its name was last fitted for, so an unchanged cell is skipped. */
let fittedWidths = new WeakMap<Element, number>();

/** Cuts the name in `nameCell` to fit, now and whenever the cell changes width. */
export function fitNameToCell(nameCell: Element) {
  nameFitObserver.observe(nameCell);
}

/** Makes nameFitObserver, and fits every name again once a font has loaded. */
export function initNames() {
  measuringBox = makeMeasuringBox();
  nameFitObserver = new ResizeObserver(fitNames);
  document.fonts?.addEventListener?.("loadingdone", refitAllNames);
}

/**
 * The measuring box. It is invisible and takes no room (zero size, out of flow, contain:strict).
 * Its texts do not wrap (white-space:pre) and sit one under the other, each as wide as its text.
 */
function makeMeasuringBox() {
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.style.cssText =
    "position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden;" +
    "contain:strict;pointer-events:none;white-space:pre;" +
    "display:flex;flex-direction:column;align-items:flex-start";
  return box;
}

/** Fits the names of the cells in `entries` that are laid out at a width not fitted for yet. */
function fitNames(entries: ResizeObserverEntry[]) {
  const { firstParts, cutBefore } = collectFirstParts(entries);
  if (!firstParts.length) {
    return;
  }

  const rooms = readRooms(firstParts, cutBefore);
  const tooLong = findTooLong(firstParts, rooms);
  cutToFit(tooLong);
}

/**
 * The first parts to fit, and among them those cut before (to another width), whose room can only
 * be read once they are let out again.
 */
function collectFirstParts(entries: ResizeObserverEntry[]) {
  const firstParts: HTMLElement[] = [];
  const cutBefore: HTMLElement[] = [];
  for (const {
    target: cell,
    contentRect: { width },
  } of entries) {
    // skip a cell with no width (not laid out) or the same width it was fitted for
    if (!width || fittedWidths.get(cell) === width) {
      continue;
    }
    fittedWidths.set(cell, width);

    // cell > link > ".file-name" label > first part
    const firstPart = cell.firstChild!.lastChild!.firstChild as HTMLElement;
    // a first part split into several nodes (a highlighted match) is left alone
    if (firstPart.childNodes.length !== 1) {
      continue;
    }
    firstParts.push(firstPart);
    if (firstPart.style.maxWidth) {
      cutBefore.push(firstPart);
    }
  }
  return { firstParts, cutBefore };
}

/**
 * The room each of `firstParts` has, in the same order. The rooms of the parts that were not cut
 * yet are read first, then the parts that were (`cutBefore`) are let out and theirs are read. The
 * reads and the writes are batched like this, not mixed, so that the browser does not lay out
 * again for every part.
 */
function readRooms(firstParts: HTMLElement[], cutBefore: HTMLElement[]) {
  const roomOf = new Map<HTMLElement, number>();
  for (const firstPart of firstParts) {
    if (!firstPart.style.maxWidth) {
      roomOf.set(firstPart, firstPart.getBoundingClientRect().width);
    }
  }
  for (const firstPart of cutBefore) {
    firstPart.style.maxWidth = "";
  }
  for (const firstPart of cutBefore) {
    roomOf.set(firstPart, firstPart.getBoundingClientRect().width);
  }
  return firstParts.map((firstPart) => roomOf.get(firstPart)!);
}

/**
 * Measures each whole first part and the "…". The parts whose text is wider than their room are
 * too long and need cutting.
 */
function findTooLong(firstParts: HTMLElement[], rooms: number[]) {
  const wholeAndEllipsisWidths = measureTexts(
    firstParts[0],
    firstParts.map((firstPart) => [firstPart.textContent, "…"]),
  );
  return firstParts.flatMap<TooLongPart>((firstPart, index) =>
    // 0.01 px of slack for rounding
    wholeAndEllipsisWidths[index][0] > rooms[index] + 0.01
      ? [[firstPart, rooms[index], wholeAndEllipsisWidths[index][1]]]
      : [],
  );
}

/**
 * Cuts each too-long part to the most characters that fit together with the "…". For that, it
 * measures every start of the text: "a", "ab", "abc" ... (but not the whole text, which is known
 * to be too wide).
 */
function cutToFit(tooLong: TooLongPart[]) {
  if (!tooLong.length) {
    return;
  }
  const startWidths = measureTexts(
    tooLong[0][0],
    tooLong.map(([firstPart]) => textStarts(firstPart.textContent)),
  );

  tooLong.forEach(([firstPart, room, ellipsisWidth], index) => {
    // the most characters that fit together with the "…"
    const widthsOfStarts = startWidths[index];
    let fitCount = widthsOfStarts.length;
    while (fitCount && widthsOfStarts[fitCount - 1] + ellipsisWidth > room) {
      fitCount--;
    }

    // The width of what shows, with 0.25 px so that the last character is not clipped by
    // rounding.
    const shownWidth = fitCount ? widthsOfStarts[fitCount - 1] : 0;
    firstPart.style.maxWidth = `${shownWidth + ellipsisWidth + 0.25}px`;
  });
}

/** Every start of `text` but the whole of it: "a", "ab" for "abc". */
function textStarts(text: string) {
  const starts: string[] = [];
  let start = "";
  for (const character of text) {
    start += character;
    starts.push(start);
  }
  starts.pop();
  return starts;
}

/**
 * Measures texts in the font of a first part. Takes a list of texts for each name and gives the
 * widths of those texts in the same shape.
 */
function measureTexts(firstPart: Element, textLists: string[][]) {
  // Use the same font as the first part. A property this browser doesn't know reads as undefined.
  const computedStyle = getComputedStyle(firstPart);
  for (const property of FONT_PROPERTIES) {
    if (computedStyle[property] !== undefined) {
      measuringBox.style[property] = computedStyle[property];
    }
  }

  // Add all the texts to the box at once, so that the browser lays it out only once.
  const fragment = document.createDocumentFragment();
  const spanLists = textLists.map((texts) =>
    texts.map((text) => {
      const span = fragment.appendChild(document.createElement("span"));
      span.textContent = text;
      return span;
    }),
  );
  measuringBox.append(fragment);
  if (!measuringBox.isConnected) {
    document.body.append(measuringBox);
  }
  const widthLists = spanLists.map((spans) =>
    spans.map((span) => span.getBoundingClientRect().width),
  );
  measuringBox.textContent = "";
  return widthLists;
}

/**
 * A font that loads late changes every width: forget what was fitted, and observe each cell
 * again (observing reports its size straight away, which fits it).
 */
function refitAllNames() {
  fittedWidths = new WeakMap();
  for (const label of listingTable().querySelectorAll("td>a>.file-name")) {
    const cell = label.parentNode!.parentNode as Element;
    nameFitObserver.unobserve(cell);
    nameFitObserver.observe(cell);
  }
}
