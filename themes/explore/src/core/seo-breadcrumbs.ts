// seo.ts: the BreadcrumbList, one entry per path segment (the raw, still-encoded ones for URLs)
import { ORIGINS, SITE_NAME } from "./seo-tables";

/** puts the page's BreadcrumbList in <head>. `segments`: the decoded ones of its folder;
 *  `gameName`: the game's English name, for the first one */
export function breadcrumbs(
  head: HTMLHeadElement,
  segments: string[],
  gameName: string,
  pathname: string,
) {
  document.getElementById("breadcrumbs")?.remove();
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
  jsonLd.id = "breadcrumbs";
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
