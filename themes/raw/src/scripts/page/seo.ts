// Search metadata, on a listing (a status page has its own, in its <head>).
// nginx sends the same <head> for every folder: the site-wide title, description and link preview,
// which is all that an unfurler sees (they do not run JavaScript). Search engines do render the
// page, so each folder gets its own title, description, canonical URL, robots rule and breadcrumb
// trail here. Called by page.ts, with the row count from initListing.

import { isChinese, t } from "../shared/edition.ts";
import { pagePatch, pagePath, pathSegments } from "../shared/page.ts";
import { isPatchName } from "../shared/patches.ts";
import { safeDecode } from "../shared/text.ts";

/** Where each edition is at home. */
const GLOBAL_ORIGIN = "https://raw.communitydragon.org";
const CHINESE_ORIGIN = "https://raw.communitydragon.cn";
const ORIGIN = isChinese ? CHINESE_ORIGIN : GLOBAL_ORIGIN;
const SITE_NAME = "CommunityDragon RAW";
const TITLE_END = " - RAW - CommunityDragon";
const DESCRIPTION_END = t("unpacked from the game client, converted to open formats and linkable.");

/** The structured data at the root: the site itself. */
const SITE_DATA = {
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
};

/** Where the page is, in the words the metadata uses. */
interface Place {
  /** The folders in the path, decoded. */
  folderNames: string[];
  /** The patch being browsed ("latest", "pbe" or a version), or "" for a folder outside the patches. */
  patch: string;
  /** How the patch reads in a sentence: "PBE", "latest" or "patch 14.10" ("" outside the patches). */
  channelName: string;
  /** The folders below the patch. */
  subfolders: string[];
}

/**
 * Below the root, sets the folder's title and description. Everywhere, sets the canonical URL and
 * the structured data (the trail back to the root, or at the root the site itself). Inside a
 * numbered patch's subfolders, adds a robots noindex.
 *
 * @param count the number of rows in this folder (from initListing), for the description
 */
export function initSeo(count: number) {
  const place = findPlace();
  const isRoot = pathSegments.length === 0;

  if (!isRoot) {
    setTitleAndDescription(place, count);
  }

  // One URL per folder: the sort links (?C=N&O=A) are display state, not other pages.
  ensureHeadElement("link", "link[rel=canonical]", (link) => {
    link.rel = "canonical";
    link.href = ORIGIN + pagePath;
  });
  // The same folder in the other edition.
  setAlternate("en", GLOBAL_ORIGIN);
  setAlternate("zh-CN", CHINESE_ORIGIN);
  setAlternate("x-default", GLOBAL_ORIGIN);

  // Inside the numbered patches every folder repeats latest's tree: let crawlers follow the links
  // there, but index only latest and pbe.
  const isNumberedPatch = /^\d/.test(place.patch);
  if (isNumberedPatch && place.subfolders.length > 0) {
    setMeta("robots", "noindex,follow");
  }

  // Structured data (JSON-LD, schema.org): the breadcrumb trail on a folder, the site itself at
  // the root.
  const structuredData = document.createElement("script");
  structuredData.type = "application/ld+json";
  structuredData.text = JSON.stringify(isRoot ? SITE_DATA : breadcrumbData(place));
  document.head.append(structuredData);
}

/** Reads the folder names and the patch from the page's path. */
function findPlace(): Place {
  const folderNames = pathSegments.map(safeDecode);
  const patch = isPatchName(pagePatch) ? pagePatch : "";
  // A patch is the path's first folder.
  const patchFolderCount = patch === "" ? 0 : 1;
  return {
    folderNames,
    patch,
    channelName: channelNameOf(patch),
    subfolders: folderNames.slice(patchFolderCount),
  };
}

/** How a patch reads in a sentence: "PBE", "latest" or "patch 14.10" ("" for no patch). */
function channelNameOf(patch: string) {
  if (patch === "pbe") {
    return "PBE";
  }
  if (patch === "latest") {
    return t("latest");
  }
  if (patch === "") {
    return "";
  }
  return t("patch {0}", patch);
}

/**
 * Titles name the page, not the path: "ahri - RAW - CommunityDragon". The folder path is in the
 * description and the breadcrumbs. latest is the default channel, so only PBE and past patches
 * are marked: "ahri (PBE)", "ahri (14.10)".
 */
function setTitleAndDescription({ patch, channelName, subfolders }: Place, count: number) {
  const countText = count > 0 ? t("{0} files and folders, ", count.toLocaleString("en")) : "";
  const patchTitle = patch === "pbe" ? "PBE" : patch;

  // the patch's own folder
  if (patch !== "" && subfolders.length === 0) {
    document.title = `${patchTitle}${TITLE_END}`;
    setMeta(
      "description",
      t("Every file in League of Legends ({0}): ", channelName) + countText + DESCRIPTION_END,
    );
    return;
  }

  const isMarkedPatch = patch !== "" && patch !== "latest";
  const patchSuffix = isMarkedPatch ? ` (${patchTitle})` : "";
  const folderPath = `${subfolders.join("/")}/`;
  document.title = `${subfolders[subfolders.length - 1]}${patchSuffix}${TITLE_END}`;
  setMeta(
    "description",
    (patch === ""
      ? t("{0} in League of Legends: ", folderPath)
      : t("{0} in League of Legends ({1}): ", folderPath, channelName)) +
      countText +
      DESCRIPTION_END,
  );
}

/**
 * The structured data on a folder: the breadcrumb trail, the site first, then one entry per
 * folder, each with its full address.
 */
function breadcrumbData({ folderNames, patch, channelName }: Place) {
  const trail = [{ name: SITE_NAME, item: `${ORIGIN}/` }];
  let trailPath = "/";
  for (const [index, segment] of pathSegments.entries()) {
    trailPath += `${segment}/`;
    const isPatchEntry = index === 0 && patch !== "";
    trail.push({
      name: isPatchEntry ? `LoL ${channelName}` : folderNames[index],
      item: ORIGIN + trailPath,
    });
  }

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      ...entry,
    })),
  };
}

/** Links this folder's page for readers of `language`, in the edition that is at home at `origin`. */
function setAlternate(language: string, origin: string) {
  ensureHeadElement("link", `link[hreflang=${language}]`, (link) => {
    link.rel = "alternate";
    link.hreflang = language;
    link.href = origin + pagePath;
  });
}

/** Sets a <meta name="..."> tag, creating it when the head does not have it. */
function setMeta(name: string, content: string) {
  ensureHeadElement("meta", `meta[name=${name}]`, (metaTag) => {
    metaTag.name = name;
    metaTag.content = content;
  });
}

/**
 * Finds the element in <head> that matches the selector, or creates one with the tag name and
 * adds it. Then calls `configure` on it.
 */
function ensureHeadElement<K extends keyof HTMLElementTagNameMap>(
  tagName: K,
  selector: string,
  configure: (element: HTMLElementTagNameMap[K]) => void,
) {
  let element = document.head.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!element) {
    element = document.head.appendChild(document.createElement(tagName));
  }
  configure(element);
}
