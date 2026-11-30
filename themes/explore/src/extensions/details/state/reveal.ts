import { scroller, scrollTop } from "../../../core/scroll";
import { type Row, sheetTop, shownRows } from "../../../lib/rows";

// keep the selection on screen, above the phone's sheet (the grid extension scrolls its own cards
// on cd:sel); a tap glides there, keys and links jump
export function reveal(r: Row, glide = false) {
  const d = document;
  if (d.documentElement.classList.contains("gv")) return;
  const vl = d.querySelector<HTMLElement>("#list tbody.vl");
  let y = 0;
  let rh = 38;
  if (vl) {
    const i = shownRows().indexOf(r);
    rh = (vl.querySelector("tr:not([hidden])") as HTMLElement | null)?.offsetHeight || 38;
    y = vl.getBoundingClientRect().top + i * rh;
  } else {
    const tr = d.querySelector(`#list a[href=${JSON.stringify(r.href)}]`)?.closest("tr");
    if (!tr) return;
    const b = tr.getBoundingClientRect();
    y = b.top;
    rh = b.height;
  }
  const bot = sheetTop() - 8;
  // scrollTo, not scrollBy: iPhone Safari 26 applies an instant scrollBy of #sc twice
  if (y < 80 || y + rh > bot)
    scroller().scrollTo({
      top: scrollTop() + y - Math.max(80, (80 + bot - rh) / 2),
      behavior:
        glide && !matchMedia("(prefers-reduced-motion:reduce)").matches ? "smooth" : "instant",
    });
}
