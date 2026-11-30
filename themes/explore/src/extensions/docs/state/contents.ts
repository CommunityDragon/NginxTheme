// The side index's table of contents follows the section nearest the top of the viewport; the
// page's own entry scrolls back to the top.
import { scroller } from "../../../core/scroll";

/** the article's sections (h2 ids), in order */
export const SECTIONS = ["channels", "folders", "hashed", "bins"];

/** `side` holds the rendered side index; run once the article is in the page */
export function followContents(side: HTMLElement) {
  const doc = document;
  const links = [...side.querySelectorAll<HTMLAnchorElement>(".doc-contents a")];
  const headings = SECTIONS.map((id) => doc.getElementById(id)).filter(Boolean) as HTMLElement[];
  const mark = (id: string) => {
    for (const link of links) link.classList.toggle("on", link.hash === `#${id}`);
  };
  const seen = new Set<string>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        entry.isIntersecting ? seen.add(entry.target.id) : seen.delete(entry.target.id);
      const first = SECTIONS.find((id) => seen.has(id));
      if (first) mark(first);
    },
    { rootMargin: "-90px 0px -55% 0px" },
  );
  for (const heading of headings) observer.observe(heading);
  side.addEventListener("click", (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>(
      '.doc-contents a,a.side-list__item[href="#"]',
    );
    if (!link) return;
    if (link.hash.length > 1) mark(link.hash.slice(1));
    else {
      e.preventDefault();
      scroller().scrollTo({ top: 0, behavior: "smooth" });
    }
  });
}
