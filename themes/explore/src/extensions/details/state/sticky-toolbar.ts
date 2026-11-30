import { onScroll, scrollTop } from "../../../core/scroll";

// phones: once the pathbar has gone under the nav, the folder toolbar (filter, list/grid) sticks
// there (html.tbs, details.css) and slides in while scrolling back up (html.tbv), so the filter is a
// flick away deep in a long folder; reading on down, it keeps out of the way
export function stickToolbar() {
  const d = document;
  const h = d.documentElement;
  const pb = d.querySelector("#center > .pathbar");
  const filt = d.getElementById("filt");
  if (!pb) return;
  let y0 = scrollTop();
  new IntersectionObserver(
    ([e]) => {
      const on = !e.isIntersecting && e.boundingClientRect.top < 60;
      h.classList.toggle("tbs", on);
      if (!on) h.classList.remove("tbv");
    },
    { rootMargin: "-60px 0px 0px" },
  ).observe(pb);
  onScroll(() => {
    const y = scrollTop();
    if (Math.abs(y - y0) < 12) return;
    h.classList.toggle(
      "tbv",
      h.classList.contains("tbs") &&
        !h.classList.contains("sel") &&
        (y < y0 || d.activeElement === filt),
    );
    y0 = y;
  });
}
