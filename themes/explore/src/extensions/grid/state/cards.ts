// The card pool: <a class=card> elements with a picture box, a name and a size line, filled in
// place with whichever rows are in the window (plain DOM: a card is reused, not re-rendered).
import { iconOf, type Row } from "../../../lib/rows";
import { nameLabel, type Width } from "./name-label";

/** what the cards are put in and how they read a row */
export interface CardOptions {
  /** the box the cards are appended to (.grid__cards) */
  box: HTMLElement;
  /** a row's picture, "" for its icon (state/thumbnails.ts) */
  picture: (row: Row) => string;
  /** a picture failed to load */
  failed: (src: string) => void;
  /** the name box's line width, 0 until measured */
  lineWidth: () => number;
  /** a text's width in the name box */
  width: Width;
  /** the size line: the file's size, or what a folder shows instead */
  size: (row: Row) => string;
}

/** the card pool: card() adds a card, fill() puts a row in one, reset() makes them all refill */
export function createCards({ box, picture, failed, lineWidth, width, size }: CardOptions) {
  const doc = document;
  const pool: HTMLAnchorElement[] = [];
  const card = () => {
    const cardElement = doc.createElement("a");
    cardElement.className = "card";
    cardElement.innerHTML =
      '<div class=card__thumb></div><div class=card__name></div><div class="card__size num"></div>';
    box.append(cardElement);
    pool.push(cardElement);
    return cardElement;
  };
  const icon = (pictureBox: HTMLElement, row: Row) => {
    const iconName = row.dir ? "folder" : iconOf(row.name);
    pictureBox.innerHTML = `<span class=gi style="--ic:var(--i-${iconName})"></span>`;
  };
  const fill = (cardElement: HTMLAnchorElement, row: Row) => {
    cardElement.hidden = false;
    if (cardElement.getAttribute("href") === row.href) return;
    cardElement.setAttribute("href", row.href);
    cardElement.title = row.name;
    cardElement.classList.toggle("is-folder", row.dir);
    const [pictureBox, nameBox, sizeLine] = cardElement.children as unknown as HTMLElement[];
    const src = picture(row);
    if (src) {
      // a fresh <img> per file: a recycled one keeps painting the previous file's picture until
      // the new one has decoded. It stays transparent over the tile colour, then fades in (.ok).
      const image = doc.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      image.onload = () => {
        if (cardElement.getAttribute("href") === row.href) image.classList.add("ok");
      };
      image.onerror = () => {
        failed(src);
        if (cardElement.getAttribute("href") === row.href) icon(pictureBox, row);
      };
      image.src = src;
      // already in memory (rows coming back): no fade
      if (image.complete && image.naturalWidth) image.className = "ok";
      pictureBox.replaceChildren(image);
    } else icon(pictureBox, row);
    nameBox.replaceChildren(nameLabel(row.name, row.dir, lineWidth(), width));
    sizeLine.textContent = size(row);
  };
  return {
    pool,
    card,
    fill,
    /** make every card fill again on the next draw (new widths, rows or pictures) */
    reset() {
      for (const cardElement of pool) cardElement.removeAttribute("href");
    },
  };
}
