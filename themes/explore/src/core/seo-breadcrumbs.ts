// seo.ts: the BreadcrumbList, one entry per path segment (the raw, still-encoded ones for URLs)
import { ORIGIN, SITE_NAME } from "./seo-tables";

/** adds the page's BreadcrumbList to <head>. `segments`: the decoded segments (CD.segments);
 *  `gameName`: the game's English name, for the first one */
export function breadcrumbs(head: HTMLHeadElement, segments: string[], gameName: string) {
  const raw = window.CD.pathname.split("/").filter(Boolean);
  if (!raw.length) {
    return;
  }

  const items = [{ name: SITE_NAME, item: `${ORIGIN}${window.CD.base}/` }];
  let path = `${window.CD.base}/`;
  raw.forEach((segment, i) => {
    path += `${segment}/`;
    items.push({ name: i ? segments[i] : gameName || segments[i], item: ORIGIN + path });
  });

  const jsonLd = document.createElement("script");
  jsonLd.type = "application/ld+json";
  jsonLd.text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((entry, i) => ({
      "@type": "ListItem",
      position: i + 1,
      ...entry,
    })),
  });
  head.appendChild(jsonLd);
}
