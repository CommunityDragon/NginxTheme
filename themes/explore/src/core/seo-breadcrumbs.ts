// seo.ts: the BreadcrumbList, one entry per path segment (the raw, still-encoded ones for URLs)
import { ORIGINS, SITE_NAME } from "./seo-tables";

/** adds the page's BreadcrumbList to <head>. `segments`: the decoded segments (CD.segments);
 *  `gameName`: the game's English name, for the first one */
export function breadcrumbs(
  head: HTMLHeadElement,
  segments: string[],
  gameName: string,
  pathname: string,
) {
  const raw = pathname.split("/").filter(Boolean);
  if (!raw.length) {
    return;
  }

  let address = `${ORIGINS[window.CD.edition]}/`;
  const items = [{ name: SITE_NAME, item: address }];
  raw.forEach((segment, i) => {
    address += `${segment}/`;
    items.push({ name: i ? segments[i] : gameName || segments[i], item: address });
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
