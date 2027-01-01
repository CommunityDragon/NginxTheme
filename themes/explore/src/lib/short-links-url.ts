// The short links of cdn.communitydragon.org: the service's address, and where the page about them is
// (src/extensions/cdn), for the pages that link to it.

import { viewRoot } from "./view-root.ts";

const HOSTS = {
  global: "https://cdn.communitydragon.org",
  cn: "https://cdn.communitydragon.cn",
};

/** where the short links are; the site in China has its own */
export const cdnHost = (edition: "cn" | "global" = window.CD.edition) => HOSTS[edition];

const DOCS = {
  global: "https://www.communitydragon.org/docs/cdn",
  cn: "https://www.communitydragon.cn/docs/cdn",
};

/** the docs of all links */
export const cdnDocs = () => DOCS[window.CD.edition];

/** the versions that the service has links for */
const VERSIONS: Record<string, RegExp> = {
  lol: /^(?:latest|pbe|[7-9]\.\d+|\d\d\.\d+)$/,
  tft: /^(?:latest|pbe|18\.7|(?:19|[2-9]\d)\.\d+)$/,
  val: /^(?:latest|(?!11\.00\.00\.3635925$)\d+\.\d+\.\d+\.\d+)$/,
  "2xko": /^(?:latest|\d+\.\d+\.\d+)$/,
  lor: /^(?:latest|1\.1[1-9]\.\d+|[2-9]\.\d+\.\d+|\d{2,}\.\d+\.\d+)$/,
};

/** whether a version ("val/latest") has short links */
export function isLinked(version: string) {
  const [game, channel = ""] = version.split("/");
  return VERSIONS[game]?.test(channel) === true;
}

/** whether the version has them and the visitor did not turn the page off */
export const hasShortLinks = (version: string) =>
  isLinked(version) && !window.CD.disabledExtensions.cdn;

/** the page with all links of a thing: ("val/latest", "agent", "wushu"), with the kind as the links say it */
export const shortLinksUrl = (version: string, kind: string, key: string) =>
  `${viewRoot(version)}?view=cdn&${kind}=${encodeURIComponent(key)}`;
