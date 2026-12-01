// The listing's filter field: hides rows in place; a huge listing hands the query to the vlist
// extension (cd:filter). main.ts imports it for that alone.
import { FILTER_EVENT, sendEvent } from "../lib/events";
import { $, CD, doc, hasClass, rectOf } from "./dom";
import { scroller, scrollTop } from "./scroll";

const filterInput = $<HTMLInputElement>("filt");
// On a folder page "/" goes to the filter (its hint says so); elsewhere it opens search. Registered
// before the extension host's keys, which skip a key taken here.
doc.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    !(e.ctrlKey || e.metaKey || e.altKey) &&
    CD.pageType === "dir" &&
    filterInput?.offsetParent &&
    !(e.target as Element).closest?.(
      "input,textarea,select,[contenteditable],dialog,[role=dialog],#searchRoot",
    )
  ) {
    e.preventDefault();
    filterInput.focus();
  }
});
const emptyNote = $("empty");
const counter = $("cnt");
const totalText = counter?.textContent || "";
if (filterInput) {
  let frameRequest = 0;
  // typing deep in a long folder (phones: the toolbar rides under the nav, details.css
  // html.is-toolbar-stuck) the results start right under the filter; else the page, now shorter, is
  // left at its footer
  const scrollToResults = () => {
    const toolbar = filterInput.closest(".toolbar");
    const list = $(hasClass("is-grid-view") ? "grid" : "list");
    if (!toolbar || !list) return;
    const y = rectOf(list).top - rectOf(toolbar).bottom - 8;
    // scrollTo: iPhone Safari 26 applies an instant scrollBy of #sc a second time, later
    if (y < 0) scroller().scrollTo({ top: scrollTop() + y, behavior: "instant" });
  };
  filterInput.addEventListener("input", () => {
    cancelAnimationFrame(frameRequest);
    frameRequest = requestAnimationFrame(() => {
      const query = filterInput.value.trim().toLowerCase();
      if (CD.isBigListing) {
        sendEvent(FILTER_EVENT, query);
        scrollToResults();
        return;
      }
      const rows = (doc.querySelector("#list tbody") as HTMLTableSectionElement | null)?.rows;
      if (!rows) return;
      let shown = 0;
      for (const row of rows) {
        if (row.className === "up") continue;
        const link = row.cells[0]?.firstElementChild as HTMLAnchorElement | null;
        const isMatch =
          !query || (link?.title || link?.textContent || "").toLowerCase().includes(query);
        if (row.hidden === isMatch) row.hidden = !isMatch;
        if (isMatch) shown++;
      }
      if (emptyNote) emptyNote.hidden = shown > 0;
      if (counter)
        counter.textContent = query
          ? CD.format(CD.t("list.of", "{n} of {total}"), {
              n: shown.toLocaleString(CD.lang),
              total: CD.rowCount.toLocaleString(CD.lang),
            })
          : totalText;
      scrollToResults();
    });
  });
}
