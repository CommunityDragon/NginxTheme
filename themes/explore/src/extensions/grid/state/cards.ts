// The card pool: <a class=card> elements with a picture box, a name and a size line, filled in
// place with whichever rows are in the window (plain DOM: a card is reused, not re-rendered).
import { iconOf, type Row } from "../../../lib/rows";
import { nameLabel, type Width } from "./name-label";

export interface CardOptions {
  /** the box the cards are appended to (.grid__cards) */
  box: HTMLElement;
  /** a row's picture, "" for its icon (state/thumbnails.ts) */
  picture: (r: Row) => string;
  /** a picture failed to load */
  failed: (src: string) => void;
  /** the name box's line width, 0 until measured */
  line: () => number;
  /** a text's width in the name box */
  width: Width;
  /** the size line: the file's size, or what a folder shows instead */
  size: (r: Row) => string;
}

export function createCards({ box, picture, failed, line, width, size }: CardOptions) {
  const d = document;
  const pool: HTMLAnchorElement[] = [];
  const card = () => {
    const a = d.createElement("a");
    a.className = "card";
    a.innerHTML = '<div class=th></div><div class=cn></div><div class="cs num"></div>';
    box.append(a);
    pool.push(a);
    return a;
  };
  const icon = (th: HTMLElement, r: Row) => {
    const k = r.dir ? "folder" : iconOf(r.name);
    th.innerHTML = `<span class=gi style="--ic:var(--i-${k})"></span>`;
  };
  const fill = (a: HTMLAnchorElement, r: Row) => {
    a.hidden = false;
    if (a.getAttribute("href") === r.href) return;
    a.setAttribute("href", r.href);
    a.title = r.name;
    a.classList.toggle("d", r.dir);
    const [th, cn, cs] = a.children as unknown as HTMLElement[];
    const src = picture(r);
    if (src) {
      // a fresh <img> per file: a recycled one keeps painting the previous file's picture until
      // the new one has decoded. It stays transparent over the tile colour, then fades in (.ok).
      const img = d.createElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.onload = () => {
        if (a.getAttribute("href") === r.href) img.classList.add("ok");
      };
      img.onerror = () => {
        failed(src);
        if (a.getAttribute("href") === r.href) icon(th, r);
      };
      img.src = src;
      // already in memory (rows coming back): no fade
      if (img.complete && img.naturalWidth) img.className = "ok";
      th.replaceChildren(img);
    } else icon(th, r);
    cn.replaceChildren(nameLabel(r.name, r.dir, line(), width));
    cs.textContent = size(r);
  };
  return {
    pool,
    card,
    fill,
    /** make every card fill again on the next draw (new widths, rows or pictures) */
    reset() {
      for (const a of pool) a.removeAttribute("href");
    },
  };
}
