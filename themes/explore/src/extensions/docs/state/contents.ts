// The side index's table of contents follows the section nearest the top of the viewport; the
// page's own entry scrolls back to the top.
import { scroller } from "../../../core/scroll";

/** the article's sections (h2 ids), in order */
export const SECTIONS = ["channels", "folders", "hashed", "bins"];

/** a heading counts as in view from 90px below the top down to 45% of the screen */
const IN_VIEW_BAND = "-90px 0px -55% 0px";

/** `side` holds the rendered side index; run once the article is in the page. It stops when
 *  signal aborts */
export function followContents(side: HTMLElement, signal: AbortSignal) {
  const links = [...side.querySelectorAll<HTMLAnchorElement>(".doc-contents a")];
  watchSections(links, signal);
  side.addEventListener("click", (e) => onIndexClick(links, e));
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

/** a contents link marks its section at once; the page's own entry scrolls back to the top */
function onIndexClick(links: HTMLAnchorElement[], e: MouseEvent) {
  const link = (e.target as Element).closest<HTMLAnchorElement>(
    '.doc-contents a,a.side-list__item[href="#"]',
  );
  if (!link) {
    return;
  }

  if (link.hash.length > 1) {
    markSection(links, link.hash.slice(1));
  } else {
    e.preventDefault();
    scroller().scrollTo({ top: 0, behavior: "smooth" });
  }
}
