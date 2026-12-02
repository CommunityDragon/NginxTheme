// Scrolling the selected file's row into view.

import { type Row, sheetTop, shownRows } from "../../../lib/rows";
import { scroller, scrollTop } from "../../../lib/scroll";

/** keep the selection on screen, above the phone's sheet (the grid extension scrolls its own
 *  cards on cd:sel); a tap glides there, keys and links jump */
export function reveal(row: Row, glide = false) {
  const doc = document;
  if (doc.documentElement.classList.contains("is-grid-view")) {
    return;
  }

  const virtualBody = doc.querySelector<HTMLElement>("#list tbody.is-virtual");
  let y = 0;
  let rowHeight = 38;
  if (virtualBody) {
    const i = shownRows().indexOf(row);
    rowHeight =
      (virtualBody.querySelector("tr:not([hidden])") as HTMLElement | null)?.offsetHeight || 38;
    y = virtualBody.getBoundingClientRect().top + i * rowHeight;
  } else {
    const tableRow = doc.querySelector(`#list a[href=${JSON.stringify(row.href)}]`)?.closest("tr");
    if (!tableRow) {
      return;
    }
    const rect = tableRow.getBoundingClientRect();
    y = rect.top;
    rowHeight = rect.height;
  }

  const roomBottom = sheetTop() - 8;
  // scrollTo, not scrollBy: iPhone Safari 26 applies an instant scrollBy of #sc twice
  if (y < 80 || y + rowHeight > roomBottom) {
    scroller().scrollTo({
      top: scrollTop() + y - Math.max(80, (80 + roomBottom - rowHeight) / 2),
      behavior:
        glide && !matchMedia("(prefers-reduced-motion:reduce)").matches ? "smooth" : "instant",
    });
  }
}
