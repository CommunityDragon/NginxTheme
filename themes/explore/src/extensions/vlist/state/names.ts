// Long file names in the listing. Boot cuts them in the middle (CD.splitFileName: the head .b with
// a CSS ellipsis, the stem's end .t and the extension .x), but CSS cuts the head at a letter and
// leaves up to a letter's width blank before the end. Here the head's box is narrowed to the
// letters that fit plus the ellipsis, so the end follows it with no gap. The text itself stays
// whole (find in page, copy, screen readers). Each letter's advance is read once from hidden boxes
// in the name's fonts (head and end, extension, size); a new list width re-cuts every name.
// Unmeasured, CSS does the cut.
// The size column fits each row's size (main.css), so a row's room is the name and size columns'
// together less its own size text; while the size is hidden (dates on a phone) it is the name's.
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

const createFontBox = (style: CSSStyleDeclaration): FontBox => {
  const element = doc.createElement("span");
  element.ariaHidden = "true";
  element.style.cssText =
    "position:fixed;top:0;left:0;width:0;height:0;overflow:hidden;visibility:hidden;white-space:pre";
  for (const property of FONT_PROPERTIES) element.style[property] = style[property];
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
  for (const letter of text) width += fontBox.letterWidths.get(letter) || 0;
  return width;
};

/** fit one name link (a row CD.splitFileName named); a no-op until fitNames() measured the list */
export function fitName(link: HTMLElement) {
  const [head, stemEnd, extension] = link.children as unknown as HTMLElement[];
  if (!nameRoom || !extension || head.className !== "file-name__base") return;
  const [headBox, extensionBox, sizeBox] = fontBoxes;
  const headText = head.textContent || "";
  const sizeText = sizeBox && link.parentElement?.nextElementSibling?.textContent;
  const headRoom =
    nameRoom -
    textWidth(stemEnd.textContent || "", headBox) -
    textWidth(extension.textContent || "", extensionBox) -
    (sizeText ? textWidth(sizeText, sizeBox) : 0);
  let maxWidth = "";
  if (headText && textWidth(headText, headBox) > headRoom) {
    const textRoom = headRoom - textWidth("…", headBox);
    let low = 0;
    let high = headText.length;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (textWidth(headText.slice(0, middle), headBox) <= textRoom) low = middle;
      else high = middle - 1;
    }
    maxWidth = `${(textWidth(headText.slice(0, low), headBox) + textWidth("…", headBox) + 0.5).toFixed(2)}px`;
  }
  if (head.style.maxWidth !== maxWidth) head.style.maxWidth = maxWidth;
}

/** measure the listing's name column (once the fonts are in) and keep every name fitted to it */
export function fitNames() {
  const list = doc.getElementById("list");
  if (!list) return;
  const links = () => list.querySelectorAll<HTMLElement>("td.link a");
  const fit = () => {
    let sampleLink: HTMLElement | undefined;
    for (const link of links())
      if (link.firstElementChild?.className === "file-name__base" && link.offsetWidth) {
        sampleLink = link;
        break;
      }
    if (!sampleLink) return;
    const sizeCell = sampleLink.parentElement?.nextElementSibling as HTMLElement | null;
    const sizeShown = !!sizeCell?.offsetWidth;
    const room =
      Math.floor(
        sampleLink.getBoundingClientRect().width +
          (sizeShown && sizeCell ? sizeCell.getBoundingClientRect().width : 0),
      ) - (sizeShown ? 2 : 1);
    if (room === nameRoom && sizeShown === fontBoxes.length > 2) return;
    nameRoom = room;
    for (const fontBox of fontBoxes) fontBox.element.remove();
    fontBoxes = [
      createFontBox(getComputedStyle(sampleLink)),
      createFontBox(getComputedStyle(sampleLink.children[2])),
    ];
    if (sizeShown && sizeCell) fontBoxes.push(createFontBox(getComputedStyle(sizeCell)));
    for (const link of links()) fitName(link);
  };
  doc.fonts.ready.then(() => new ResizeObserver(fit).observe(list));
}
