// The side index's table of contents follows the section nearest the top of the viewport; the
// page's own entry scrolls back to the top.
import { scroller } from "../../../core/scroll";

/** the article's sections (h2 ids), in order */
export const SECTIONS = ["channels", "folders", "hashed", "bins"];

/** `side` holds the rendered side index; run once the article is in the page */
export function followContents(side: HTMLElement) {
  const d = document;
  const links = [...side.querySelectorAll<HTMLAnchorElement>(".doc-contents a")];
  const hs = SECTIONS.map((id) => d.getElementById(id)).filter(Boolean) as HTMLElement[];
  const mark = (id: string) => {
    for (const a of links) a.classList.toggle("on", a.hash === `#${id}`);
  };
  const seen = new Set<string>();
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id);
      const first = SECTIONS.find((id) => seen.has(id));
      if (first) mark(first);
    },
    { rootMargin: "-90px 0px -55% 0px" },
  );
  for (const h of hs) io.observe(h);
  side.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('.doc-contents a,a.si[href="#"]');
    if (!a) return;
    if (a.hash.length > 1) mark(a.hash.slice(1));
    else {
      e.preventDefault();
      scroller().scrollTo({ top: 0, behavior: "smooth" });
    }
  });
}
