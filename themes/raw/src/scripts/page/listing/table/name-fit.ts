// Fits long names to their cell. A name with an extension is a ".file-name" label (shared/icons.ts
// nameHtml): the base name (.file-name__base), of a base name longer than nine characters the last
// four characters on their own (.file-name__tail), and the extension (.file-name__extension). The
// label is one line of text, so that the browser's search (Ctrl+F) finds a whole name in it: text
// that is spread over boxes (a flex row, say) is found only box by box.
//
// A name wider than its cell loses the middle: the characters of the base that don't fit move to a
// span of no size (.file-name__cut), with the "…" in front of it (parts/listing-grid.css). They
// stay in the page, for the browser's search and for copying. That is done when the cell is first
// laid out (near the screen, because of content-visibility, see parts/listing-grid.css) and
// whenever the cell changes width, before either is painted. Called by initListing
// (page/listing/listing.ts); row-details.ts hands each cell to fitNameToCell().
//
// Texts are measured in a box of their own beside the listing, set in the names' font. Measuring
// there lays out that box alone, whereas measuring inside a name laid out the whole listing again
// (twice for each screenful a scroll brings in: thousands of tiles in a big folder, which
// stuttered). Each start of a base is measured as a text of its own, because Safari does not give a
// part of a text a width finer than a whole pixel, nor a right one for characters that an ellipsis
// hides.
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

/** The class of the span that holds a base's characters that don't fit. */
const CUT_CLASS = "file-name__cut";

/** Room kept free in a cell, in px: the widths of a name's parts add up to a hair off the whole. */
const SLACK = 1;

/** A name that is too long for its cell, and the room its base has, "…" included. */
type TooLongName = [base: HTMLElement, room: number];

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
  const labels = labelsToFit(entries);
  if (labels.length) {
    cutToFit(findTooLong(labels, readRooms(labels)));
  }
}

/** The labels to fit: those of the cells with a new width. */
function labelsToFit(entries: ResizeObserverEntry[]) {
  const labels: HTMLElement[] = [];
  for (const {
    target: cell,
    contentRect: { width },
  } of entries) {
    // skip a cell with no width (not laid out) or the same width it was fitted for
    if (width && fittedWidths.get(cell) !== width) {
      fittedWidths.set(cell, width);
      // cell > link > ".file-name" label
      labels.push(cell.firstChild!.lastChild as HTMLElement);
    }
  }
  return labels;
}

/**
 * The width each of `labels` has for its text, in the same order. The labels that were cut before
 * (to another width) get their characters back first, all of them before the first width is read, so
 * that the browser lays them out once.
 */
function readRooms(labels: HTMLElement[]) {
  for (const label of labels) {
    const cut = label.children[1];
    if (cut.className === CUT_CLASS) {
      label.children[0].textContent += cut.textContent!;
      cut.remove();
    }
  }
  const { paddingLeft, paddingRight } = getComputedStyle(labels[0]);
  const padding = parseFloat(paddingLeft) + parseFloat(paddingRight);
  return labels.map((label) => label.getBoundingClientRect().width - padding);
}

/** The names among `labels` whose text is wider than their room, and the room left for their base. */
function findTooLong(labels: HTMLElement[], rooms: number[]) {
  const extensionWidths = measureTexts(
    labels[0].lastElementChild!,
    labels.map((label) => [label.lastElementChild!.textContent!]),
  );
  const stemWidths = measureTexts(
    labels[0].firstElementChild!,
    labels.map((label) => {
      const [base, tail] = label.children;
      const tailText = tail === label.lastElementChild ? "" : tail.textContent!;
      return [base.textContent! + tailText, tailText];
    }),
  );
  return labels.flatMap<TooLongName>((label, index) => {
    const [stemWidth, tailWidth] = stemWidths[index];
    const [extensionWidth] = extensionWidths[index];
    return stemWidth + extensionWidth > rooms[index] + SLACK
      ? [[label.children[0] as HTMLElement, rooms[index] - tailWidth - extensionWidth]]
      : [];
  });
}

/**
 * Leaves each too-long base the most characters that fit together with the "…" and moves the rest
 * to a span of no size behind it. For that, it measures every start of the text: "a", "ab", "abc"
 * ... (but not the whole text, which is known to be too wide).
 */
function cutToFit(tooLong: TooLongName[]) {
  if (!tooLong.length) {
    return;
  }
  const startWidths = measureTexts(
    tooLong[0][0],
    tooLong.map(([base]) => ["…", ...textStarts(base.textContent!)]),
  );

  tooLong.forEach(([base, room], index) => {
    const [ellipsisWidth, ...widthsOfStarts] = startWidths[index];
    let fitCount = widthsOfStarts.length;
    while (fitCount && widthsOfStarts[fitCount - 1] + ellipsisWidth > room) {
      fitCount--;
    }

    const characters = [...base.textContent!];
    const cut = document.createElement("span");
    cut.className = CUT_CLASS;
    cut.textContent = characters.slice(fitCount).join("");
    base.textContent = characters.slice(0, fitCount).join("");
    base.after(cut);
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
 * Measures texts in the font of `part` (a part of a name). Takes a list of texts for each name and
 * gives the widths of those texts in the same shape.
 */
function measureTexts(part: Element, textLists: string[][]) {
  // Use the same font as the part. A property this browser doesn't know reads as undefined.
  const computedStyle = getComputedStyle(part);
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
