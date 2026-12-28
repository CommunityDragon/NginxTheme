// The card pool: <a class=card> elements with a picture box, a name and a size line, filled in
// place with whichever rows are in the window (plain DOM: a card is reused, not re-rendered).
import { iconOf, type Row } from "../../../lib/rows";
import { nameLabel, type Width } from "./name-label";

const doc = document;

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
  /** the last line: the file's size, or what a folder shows instead */
  detail: (row: Row) => string;
}

/** the card pool: card() adds a card, fill() puts a row in one, reset() makes them all refill */
export function createCards({ box, picture, failed, lineWidth, width, detail }: CardOptions) {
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
  const fill = (cardElement: HTMLAnchorElement, row: Row) => {
    cardElement.hidden = false;
    if (cardElement.getAttribute("href") === row.href) {
      return;
    }
    cardElement.setAttribute("href", row.href);
    cardElement.classList.toggle("is-folder", row.dir);
    const [pictureBox, nameBox, lastLine] = cardElement.children as unknown as HTMLElement[];
    const src = picture(row);
    if (src) {
      showPicture(src, { cardElement, pictureBox, row }, failed);
    } else {
      showIcon(pictureBox, row);
    }
    nameBox.replaceChildren(nameLabel(row.name, row.dir, { lineWidth: lineWidth(), width }));
    lastLine.textContent = detail(row);
    cardElement.title = `${row.name}\n${lastLine.textContent}`;
  };
  return {
    pool,
    card,
    fill,
    /** make every card fill again on the next draw (new widths, rows or pictures) */
    reset() {
      for (const cardElement of pool) {
        cardElement.removeAttribute("href");
      }
    },
  };
}

/** the card a picture goes in, and the row it is for */
interface PictureTarget {
  cardElement: HTMLAnchorElement;
  pictureBox: HTMLElement;
  row: Row;
}

// a fresh <img> per file: a recycled one keeps painting the previous file's picture until the new
// one has decoded. It stays transparent over the tile colour, then fades in (.ok).
function showPicture(src: string, target: PictureTarget, failed: (src: string) => void) {
  const { cardElement, pictureBox, row } = target;
  const stillShowsRow = () => cardElement.getAttribute("href") === row.href;

  const image = doc.createElement("img");
  image.alt = "";
  image.loading = "lazy";
  image.decoding = "async";

  image.onload = () => {
    if (stillShowsRow()) {
      image.classList.add("ok");
    }
  };
  image.onerror = () => {
    failed(src);
    if (stillShowsRow()) {
      showIcon(pictureBox, row);
    }
  };

  image.src = src;
  // already in memory (rows coming back): no fade
  if (image.complete && image.naturalWidth > 0) {
    image.className = "ok";
  }
  pictureBox.replaceChildren(image);
}

function showIcon(pictureBox: HTMLElement, row: Row) {
  const iconName = row.dir ? "folder" : iconOf(row.name);
  pictureBox.innerHTML = `<span class=gi style="--ic:var(--i-${iconName})"></span>`;
}
