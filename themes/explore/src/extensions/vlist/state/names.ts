// Long file names in the listing. Boot splits them (CD.splitFileName: the head, the stem's end and
// the extension) and CSS cuts the head in a box of its own, which has two faults: it leaves up to a
// letter's width blank before the end, and the browser's search (Ctrl+F) finds no text that runs
// from one box into the next, so not even "1.png". Here a name becomes one line of text
// (.is-fitted), and one that is too long gets the head's letters that don't fit in a span of no
// size, with the ellipsis in front (.file-name__cut). The text itself stays whole for the
// browser's search, copying and screen readers. Each letter's advance is read once from hidden
// boxes in the name's fonts (head and end, extension, size); a new list width re-cuts every name.
// Unmeasured, CSS does the cut.
// The size column fits each row's size (main.css), so a row's room is the name and size columns'
// together less its own size text; while the size is hidden (dates on a phone) it is the name's.
import { onEvent, ROWS_EVENT } from "../../../lib/events";

const doc = document;

const FONT_PROPERTIES = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "fontStyle",
  "letterSpacing",
  "fontFeatureSettings",
  "fontVariationSettings",
] as const;

/** a hidden box in one of the name's fonts, and the advance of each letter measured in it */
type FontBox = { element: HTMLElement; letterWidths: Map<string, number> };
/** the name column's width (with the size column's while that shows), 0 until measured */
let nameRoom = 0;
let fontBoxes: FontBox[] = [];

/** the head's letters that don't fit, there for the browser's search but not shown (listing.css) */
const CUT_CLASS = "file-name__cut";

/** a pixel kept free per measured column (the name's, and the size's while shown), for rounding */
const SLACK_PER_COLUMN = 1;

const createFontBox = (style: CSSStyleDeclaration): FontBox => {
  const element = doc.createElement("span");
  element.ariaHidden = "true";
  element.style.cssText =
    "position:fixed;top:0;left:0;width:0;height:0;overflow:hidden;visibility:hidden;white-space:pre";
  for (const property of FONT_PROPERTIES) {
    element.style[property] = style[property];
  }
  doc.body.append(element);
  return { element, letterWidths: new Map() };
};

/** a text's width in a box's font, measuring the letters not seen yet */
const textWidth = (text: string, fontBox: FontBox) => {
  const unmeasured = [...new Set(text)].filter((letter) => !fontBox.letterWidths.has(letter));
  if (unmeasured.length) {
    fontBox.element.replaceChildren(
      ...unmeasured.map((letter) => {
        const letterSpan = doc.createElement("span");
        letterSpan.textContent = letter;
        return letterSpan;
      }),
    );
    unmeasured.forEach((letter, i) => {
      fontBox.letterWidths.set(letter, fontBox.element.children[i].getBoundingClientRect().width);
    });
  }
  let width = 0;
  for (const letter of text) {
    width += fontBox.letterWidths.get(letter) || 0;
  }
  return width;
};

/** fit one name link (a row CD.splitFileName named); a no-op until fitNames() measured the list */
export function fitName(link: HTMLElement) {
  if (nameRoom === 0 || link.firstElementChild?.className !== "file-name__base") {
    return;
  }
  joinCut(link);

  const [head, stemEnd, extension] = link.children as unknown as HTMLElement[];
  const [headBox, extensionBox, sizeBox] = fontBoxes;
  const headText = head.textContent || "";
  const sizeText = sizeBox && link.parentElement?.nextElementSibling?.textContent;
  const headRoom =
    nameRoom -
    textWidth(stemEnd.textContent || "", headBox) -
    textWidth(extension.textContent || "", extensionBox) -
    (sizeText ? textWidth(sizeText, sizeBox) : 0);

  link.classList.add("is-fitted");
  if (headText !== "" && textWidth(headText, headBox) > headRoom) {
    const shown = fittingLength(headText, headRoom - textWidth("…", headBox), headBox);
    const cut = doc.createElement("span");
    cut.className = CUT_CLASS;
    cut.textContent = headText.slice(shown);
    head.textContent = headText.slice(0, shown);
    head.after(cut);
  }
}

function fitRow(row: HTMLTableRowElement) {
  const link = row.cells[0].firstElementChild as HTMLElement | null;
  if (link) {
    fitName(link);
  }
}

/** gives the head its cut letters back */
function joinCut(link: HTMLElement) {
  const cut = link.children[1];
  if (cut?.className === CUT_CLASS) {
    link.children[0].textContent += cut.textContent || "";
    cut.remove();
  }
}

/** the length of the text's longest start that fits the room (a binary search) */
function fittingLength(text: string, room: number, fontBox: FontBox) {
  let low = 0;
  let high = text.length;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (textWidth(text.slice(0, middle), fontBox) <= room) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

/** measure the listing's name column (once the fonts are in) and keep every name fitted to it */
export function fitNames(signal: AbortSignal) {
  const list = doc.getElementById("list");
  if (!list) {
    return;
  }

  let observer: ResizeObserver | undefined;
  const offRows = onEvent(ROWS_EVENT, (rows) => rows.forEach(fitRow));
  doc.fonts.ready.then(() => {
    if (!signal.aborted) {
      observer = new ResizeObserver(() => fitList(list));
      observer.observe(list);
    }
  });

  // turned off: the names are whole again (CSS cuts them), the measuring boxes are gone
  signal.addEventListener(
    "abort",
    () => {
      observer?.disconnect();
      offRows();
      for (const fontBox of fontBoxes) {
        fontBox.element.remove();
      }
      fontBoxes = [];
      nameRoom = 0;
      for (const link of nameLinks(list)) {
        joinCut(link);
        link.classList.remove("is-fitted");
      }
    },
    { once: true },
  );
}

/** measures the room on the first cut name and, when it changed, re-cuts every name */
function fitList(list: HTMLElement) {
  const sampleLink = firstCutLink(list);
  if (!sampleLink) {
    return;
  }

  const sizeCell = sampleLink.parentElement?.nextElementSibling as HTMLElement | null;
  const shownSizeCell = sizeCell?.offsetWidth ? sizeCell : null;
  const room = roomOf(sampleLink, shownSizeCell);
  const isSizeMeasured = fontBoxes.length > 2;
  if (room === nameRoom && (shownSizeCell !== null) === isSizeMeasured) {
    return;
  }

  nameRoom = room;
  for (const fontBox of fontBoxes) {
    fontBox.element.remove();
  }
  fontBoxes = [
    createFontBox(getComputedStyle(sampleLink)),
    createFontBox(getComputedStyle(sampleLink.lastElementChild as Element)),
  ];
  if (shownSizeCell) {
    fontBoxes.push(createFontBox(getComputedStyle(shownSizeCell)));
  }

  for (const link of nameLinks(list)) {
    fitName(link);
  }
}

/** the first shown name that CD.splitFileName cut */
function firstCutLink(list: HTMLElement) {
  for (const link of nameLinks(list)) {
    if (link.firstElementChild?.className === "file-name__base" && link.offsetWidth) {
      return link;
    }
  }
  return undefined;
}

function nameLinks(list: HTMLElement) {
  return list.querySelectorAll<HTMLElement>("td.link a");
}

/** the name's room: the name column, with the size column while that shows */
function roomOf(sampleLink: HTMLElement, shownSizeCell: HTMLElement | null) {
  const nameWidth = sampleLink.getBoundingClientRect().width;
  if (!shownSizeCell) {
    return Math.floor(nameWidth) - SLACK_PER_COLUMN;
  }
  const bothWidths = nameWidth + shownSizeCell.getBoundingClientRect().width;
  return Math.floor(bothWidths) - 2 * SLACK_PER_COLUMN;
}
