import { $, br, CD, d, has } from "./dom";
import { scroller, sy } from "./scroll";

const filt = $<HTMLInputElement>("filt");
// ---- filter: hides rows in place; huge listings hand the query to the vlist extension --------
// On a folder page "/" goes to the filter (its hint says so); elsewhere it opens search. Registered
// before the extension host's keys, which skip a key taken here.
d.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    !(e.ctrlKey || e.metaKey || e.altKey) &&
    CD.pageType === "dir" &&
    filt?.offsetParent &&
    !(e.target as Element).closest?.(
      "input,textarea,select,[contenteditable],dialog,[role=dialog],#searchRoot",
    )
  ) {
    e.preventDefault();
    filt.focus();
  }
});
const empty = $("empty");
const cnt = $("cnt");
const total = cnt?.textContent || "";
if (filt) {
  let raf = 0;
  // typing deep in a long folder (phones: the toolbar rides under the nav, details.css html.tbs) the
  // results start right under the filter; else the page, now shorter, is left at its footer
  const anchor = () => {
    const tb = filt.closest(".toolbar");
    const list = $(has("gv") ? "grid" : "list");
    if (!tb || !list) return;
    const y = br(list).top - br(tb).bottom - 8;
    // scrollTo: iPhone Safari 26 applies an instant scrollBy of #sc a second time, later
    if (y < 0) scroller().scrollTo({ top: sy() + y, behavior: "instant" });
  };
  filt.addEventListener("input", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const q = filt.value.trim().toLowerCase();
      if (CD.isBigListing) {
        d.dispatchEvent(new CustomEvent("cd:filter", { detail: q }));
        anchor();
        return;
      }
      const rows = (d.querySelector("#list tbody") as HTMLTableSectionElement | null)?.rows;
      if (!rows) return;
      let shown = 0;
      for (const row of rows) {
        if (row.className === "up") continue;
        const a = row.cells[0]?.firstElementChild as HTMLAnchorElement | null;
        const hit = !q || (a?.title || a?.textContent || "").toLowerCase().includes(q);
        if (row.hidden === hit) row.hidden = !hit;
        if (hit) shown++;
      }
      if (empty) empty.hidden = shown > 0;
      if (cnt)
        cnt.textContent = q
          ? CD.format(CD.t("list.of", "{n} of {total}"), {
              n: shown.toLocaleString(CD.lang),
              total: CD.rowCount.toLocaleString(CD.lang),
            })
          : total;
      anchor();
    });
  });
}
