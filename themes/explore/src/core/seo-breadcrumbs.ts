// seo.ts: the BreadcrumbList, one entry per path segment (the raw, still-encoded ones for URLs)
import { ORIGIN, SITE } from "./seo-tables";

/** `seg`: the decoded segments (CD.segments); `name`: the game's English name, for the first one */
export function breadcrumbs(head: HTMLHeadElement, seg: string[], name: string) {
  const raw = location.pathname.split("/").filter(Boolean);
  if (!raw.length) return;
  const items = [{ name: SITE, item: `${ORIGIN}/` }];
  let p = "/";
  raw.forEach((s, i) => {
    p += `${s}/`;
    items.push({ name: i ? seg[i] : name || seg[i], item: ORIGIN + p });
  });
  const ld = document.createElement("script");
  ld.type = "application/ld+json";
  ld.text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((x, i) => ({
      "@type": "ListItem",
      position: i + 1,
      ...x,
    })),
  });
  head.appendChild(ld);
}
