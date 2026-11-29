// Search metadata and the theme-color meta tag.
// nginx sends the same <head> for every folder: the site-wide title, description and link preview,
// which is all that an unfurler sees (they do not run JavaScript). Search engines do render the
// page, so each folder gets its own title, description, canonical URL, robots rule and breadcrumb
// trail here. Called by page.ts, with the row count from initListing.

import { pagePatch, pagePath, pathSegments, rootElement } from "../shared/page.ts";
import { isPatchName } from "../shared/patches.ts";
import { safeDecode } from "../shared/text.ts";

/**
 * Below the root, sets the folder's title and description. Everywhere, sets the canonical URL and
 * the structured data (the trail back to the root, or at the root the site itself). Inside a
 * numbered patch's subfolders, adds a robots noindex. Also keeps the theme-color meta in step with
 * the page's theme.
 *
 * @param count the number of rows in this folder (from initListing), for the description
 */
export function initSeo(count: number) {
  const ORIGIN = "https://raw.communitydragon.org";
  const SITE_NAME = "CommunityDragon RAW";
  const head = document.head;

  /**
   * Finds the element in <head> that matches the selector, or creates one with the tag name and
   * adds it. Then calls `configure` on it.
   */
  const ensureHeadElement = <K extends keyof HTMLElementTagNameMap>(
    tagName: K,
    selector: string,
    configure: (element: HTMLElementTagNameMap[K]) => void,
  ) => {
    let element = head.querySelector<HTMLElementTagNameMap[K]>(selector);
    if (!element) element = head.appendChild(document.createElement(tagName));
    configure(element);
  };

  /** Sets a <meta name="..."> tag, creating it when the head does not have it. */
  const setMeta = (name: string, content: string) =>
    ensureHeadElement(
      "meta",
      `meta[name=${name}]`,
      (metaTag) => ((metaTag.name = name), (metaTag.content = content)),
    );

  // The browser's own chrome follows the page's theme, which can differ from the system's.
  const updateThemeColor = () => {
    for (const metaTag of head.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]"))
      metaTag.content = rootElement.classList.contains("is-dark-theme") ? "#000" : "#f3f3f3";
  };
  updateThemeColor();
  new MutationObserver(updateThemeColor).observe(rootElement, { attributeFilter: ["class"] });

  const folderNames = pathSegments.map(safeDecode);
  // The patch being browsed ("latest", "pbe" or a version), or '' for a folder outside the patches.
  const patch = isPatchName(pagePatch) ? pagePatch : "";
  // How the patch reads in a sentence: "PBE", "latest" or "patch 14.10".
  let channelName = patch && `patch ${patch}`;
  if (patch === "pbe") channelName = "PBE";
  else if (patch === "latest") channelName = "latest";
  // the folders below the patch
  const subfolders = folderNames.slice(patch ? 1 : 0);

  if (pathSegments.length) {
    // Titles name the page, not the path: "ahri - RAW - CommunityDragon". The folder path is in
    // the description and the breadcrumbs. latest is the default channel, so only PBE and past
    // patches are marked: "ahri (PBE)", "ahri (14.10)".
    const DESCRIPTION_END =
      "unpacked from the game client, converted to open formats and linkable.";
    const countText = count ? `${count.toLocaleString("en")} files and folders, ` : "";
    const patchTitle = patch === "pbe" ? "PBE" : patch;
    const patchSuffix = patch && patch !== "latest" ? ` (${patchTitle})` : "";
    if (patch && !subfolders.length) {
      // the patch's own folder
      document.title = `${patchTitle} - RAW - CommunityDragon`;
      setMeta(
        "description",
        `Every file in League of Legends (${channelName}): ${countText}${DESCRIPTION_END}`,
      );
    } else {
      document.title = `${subfolders[subfolders.length - 1]}${patchSuffix} - RAW - CommunityDragon`;
      const channelSuffix = patch ? ` (${channelName})` : "";
      setMeta(
        "description",
        `${subfolders.join("/")}/ in League of Legends${channelSuffix}: ` +
          `${countText}${DESCRIPTION_END}`,
      );
    }
  }

  // One URL per folder: the sort links (?C=N&O=A) are display state, not other pages.
  ensureHeadElement("link", "link[rel=canonical]", (link) => {
    link.rel = "canonical";
    link.href = ORIGIN + pagePath;
  });

  // Inside the numbered patches every folder repeats latest's tree: let crawlers follow the links
  // there, but index only latest and pbe.
  if (/^\d/.test(patch) && subfolders.length) setMeta("robots", "noindex,follow");

  // The trail for the structured data: the site first, then one entry per folder, each with its
  // full address. (trailPath grows as the entries are built, one segment at a time.)
  let trailPath = "/";
  const trail = [
    { name: SITE_NAME, item: `${ORIGIN}/` },
    ...pathSegments.map((segment, index) => ({
      name: !index && patch ? `LoL ${channelName}` : folderNames[index],
      item: ORIGIN + (trailPath += `${segment}/`),
    })),
  ];

  // Structured data (JSON-LD, schema.org): the breadcrumb trail on a folder, the site itself at
  // the root.
  const structuredData = document.createElement("script");
  structuredData.type = "application/ld+json";
  structuredData.text = JSON.stringify(
    pathSegments.length
      ? {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: trail.map((entry, index) => ({
            "@type": "ListItem",
            position: index + 1,
            ...entry,
          })),
        }
      : {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE_NAME,
          alternateName: "CDragon RAW",
          url: `${ORIGIN}/`,
          publisher: {
            "@type": "Organization",
            name: "CommunityDragon",
            url: "https://explore.communitydragon.org/",
          },
        },
  );
  head.append(structuredData);
}
