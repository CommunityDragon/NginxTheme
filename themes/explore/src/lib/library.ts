// What there is to see of a version of a game, in the groups that every game has: the views say it in their
// manifests (contributes.library). The games' home pages and the Tools sheet show it (components/LibraryGroups).
import LIBRARY from "virtual:cd-library";
import type { LibraryGroup } from "../api/types";

const GROUPS: LibraryGroup[] = ["play", "collect", "watch", "patches", "files"];

/** a link: `key` is its name in the site's dictionary */
export interface LibraryLink {
  key: string;
  href: string;
}

/** a group that the version has something for */
export interface LibraryShelf {
  group: LibraryGroup;
  links: LibraryLink[];
}

/** the address of a version's folder: the one that is live now is the game itself ("/tft/") */
export const versionUrl = (version: string) => `/${version.replace(/\/latest$/, "")}/`;

/** where a link leads: what lies deeper in the version's folder is under its own name ("/lol/latest/game/…") */
const addressOf = (version: string, href: string) =>
  href.startsWith("?") ? versionUrl(version) + href : `/${version}/${href}`;

/** all there is to see of a version ("tft/latest"), without the views that the visitor turned off */
export function shelvesOf(version: string): LibraryShelf[] {
  const { disabledExtensions } = window.CD;
  const entries = LIBRARY.filter(
    ({ owner, match }) => !disabledExtensions[owner] && new RegExp(match).test(`${version}/`),
  );
  return GROUPS.map((group) => ({
    group,
    links: entries
      .filter((entry) => entry.group === group)
      .flatMap(({ links }) => links)
      .map(({ key, href }) => ({ key, href: addressOf(version, href) })),
  }));
}
