// The folder toolbar that sticks under the nav on phones.
import { onScroll, scrollTop } from "../../../core/scroll";

/** phones: once the pathbar has gone under the nav, the folder toolbar (filter, list/grid)
 *  sticks there (html.is-toolbar-stuck, details.css) and slides in while scrolling back up
 *  (html.is-toolbar-shown), so the filter is a flick away deep in a long folder; reading on down,
 *  it keeps out of the way */
export function stickToolbar() {
  const doc = document;
  const html = doc.documentElement;
  const pathbar = doc.querySelector("#center > .pathbar");
  const filterInput = doc.getElementById("filt");
  if (!pathbar) {
    return;
  }

  let lastY = scrollTop();
  new IntersectionObserver(
    ([entry]) => {
      const stuck = !entry.isIntersecting && entry.boundingClientRect.top < 60;
      html.classList.toggle("is-toolbar-stuck", stuck);
      if (!stuck) {
        html.classList.remove("is-toolbar-shown");
      }
    },
    { rootMargin: "-60px 0px 0px" },
  ).observe(pathbar);

  onScroll(() => {
    const y = scrollTop();
    if (Math.abs(y - lastY) < 12) {
      return;
    }
    html.classList.toggle(
      "is-toolbar-shown",
      html.classList.contains("is-toolbar-stuck") &&
        !html.classList.contains("has-selection") &&
        (y < lastY || doc.activeElement === filterInput),
    );
    lastY = y;
  });
}
