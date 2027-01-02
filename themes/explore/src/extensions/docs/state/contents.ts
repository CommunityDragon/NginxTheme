// The side index's table of contents follows the section nearest the top of the page; a link to a section scrolls to
// it, and the page's own entry back to the top.
import { pageAddress } from "../../../lib/page-address";

/** the article's sections (h2 ids), in order */
export const SECTIONS = ["channels", "folders", "hashed", "bins"];

/** a heading counts as in view from a little below the top down to 45% of the screen */
const IN_VIEW_BAND = "-20px 0px -55% 0px";

/** `side` holds the rendered side index; run once the article is in the page. It stops when
 *  signal aborts */
export function followContents(side: HTMLElement, article: HTMLElement, signal: AbortSignal) {
  const links = [...side.querySelectorAll<HTMLAnchorElement>(".doc-contents a")];
  watchSections(links, signal);
  const goToSection = (behavior: ScrollBehavior) => {
    const id = pageAddress.now().hash.slice(1);
    const section = SECTIONS.includes(id) ? document.getElementById(id) : article;
    section?.scrollIntoView({ behavior });
    markSection(links, id);
  };
  if (pageAddress.now().hash) {
    goToSection("instant");
  }
  addEventListener("popstate", () => goToSection("smooth"), { signal });
}

/** marks the first section in view as the headings come and go */
function watchSections(links: HTMLAnchorElement[], signal: AbortSignal) {
  const seen = new Set<string>();
  const observer = new IntersectionObserver((entries) => markFirstSeen(links, seen, entries), {
    rootMargin: IN_VIEW_BAND,
  });
  signal.addEventListener("abort", () => observer.disconnect());
  for (const id of SECTIONS) {
    const heading = document.getElementById(id);
    if (heading) {
      observer.observe(heading);
    }
  }
}

/** keeps seen to the headings in view, and marks the first of them */
function markFirstSeen(
  links: HTMLAnchorElement[],
  seen: Set<string>,
  entries: IntersectionObserverEntry[],
) {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      seen.add(entry.target.id);
    } else {
      seen.delete(entry.target.id);
    }
  }
  const first = SECTIONS.find((id) => seen.has(id));
  if (first) {
    markSection(links, first);
  }
}

/** the section's link is marked, the others not */
function markSection(links: HTMLAnchorElement[], id: string) {
  for (const link of links) {
    link.classList.toggle("on", link.hash === `#${id}`);
  }
}
