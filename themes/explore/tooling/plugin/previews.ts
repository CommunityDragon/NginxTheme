// dist/link-previews.json: the words of the link previews (og:title, og:description, og:image) of
// every address, in the two languages the editions are served in. Chat apps run no JavaScript, so
// core/seo.ts cannot name the page for them; the server makes nginx's preview table out of this
// file and writes the tags into the listing's head as it sends it. Same texts as seo.ts, from the
// same dictionaries.
import { CN } from "../../../../shared/tooling/editions.ts";
import {
  GAME_VIEW_DESCRIPTIONS,
  GAME_VIEW_TITLES,
  SUBJECT_DESCRIPTIONS,
  SUBJECT_PAGES,
  TOOL_VIEWS,
  VIEW_TITLES,
} from "../../src/core/seo-tables";
import { PARAMETERS as agents } from "../../src/extensions/agents/state/address";
import { PARAMETERS as cards } from "../../src/extensions/cards/state/address";
import { PARAMETERS as fighters } from "../../src/extensions/fighters/state/address";
import { PARAMETERS as gameInterface } from "../../src/extensions/interface/state/address";
import { PARAMETERS as numbers } from "../../src/extensions/numbers/state/address";
import { PARAMETERS as skins } from "../../src/extensions/skins/state/address";
import { PARAMETERS as tftset } from "../../src/extensions/tftset/state/address";
import { COLLECTION as collection } from "../../src/lib/tft-collection.ts";
import { OLD_SETS } from "../../src/lib/tft-old-sets.ts";
import type { BuildGame } from "../extensions/games";
import { type Dict, readSrc } from "./common";
import { locale } from "./i18n";

/** the file, at the root of dist/ (served as /.theme/link-previews.json) */
const FILE = "link-previews.json";

/** The views with lists of things and a page for each: ?view= -> &show= -> what the address calls one of them.
 *  The server names those pages in link previews and puts them in the sitemap. */
const LISTS = {
  agents,
  cards,
  collection,
  fighters,
  interface: gameInterface,
  numbers,
  skins,
  tftset,
};

/** the sets of Teamfight Tactics that are among League's patches, with their names in a language */
function oldSets(language: string) {
  const texts: Dict = JSON.parse(readSrc(`extensions/tftset/i18n/${language}.json`));

  return OLD_SETS.map(({ set, patches }) => {
    const name = texts[`set_${set.replace(".", "_")}`];
    if (!name) {
      throw new Error(`${FILE}: set ${set} has no name in ${language}`);
    }
    return { set, name: `${texts.set.replace("{n}", set)} · ${name}`, patches };
  });
}

/** emits the file. imageUrls: image name -> URL (assets.ts) */
export function emitPreviews(
  ctx: { emitFile(asset: { type: "asset"; fileName: string; source: string }): unknown },
  games: BuildGame[],
  imageUrls: Record<string, string>,
) {
  const previews = {
    global: { ...words(locale("en", games)), sets: oldSets("en") },
    cn: { ...words(locale(CN.lang, games)), sets: oldSets(CN.lang) },
  };
  ctx.emitFile({ type: "asset", fileName: FILE, source: `${JSON.stringify(previews, null, 2)}\n` });

  function words(dictionary: Dict) {
    const text = (key: string) => {
      if (!dictionary[key]) {
        throw new Error(`${FILE}: no text for ${key}`);
      }
      return dictionary[key];
    };
    return {
      /** game id -> its name and its art (none: the site's own picture) */
      games: Object.fromEntries(
        games.map(({ id }) => [
          id,
          { name: text(`games.${id}`), image: imageUrls[`art-${id}`] ?? null },
        ]),
      ),
      /** ?view= -> its title and description; a tool is the same for every game */
      views: Object.fromEntries(
        Object.entries(VIEW_TITLES).map(([view, [titleKey]]) => [
          view,
          {
            title: text(titleKey),
            description: text(`seo.v.${view}`),
            isTool: TOOL_VIEWS.has(view),
          },
        ]),
      ),
      /** <game>/<view> -> the title of a view that has more than that in this game */
      gameTitles: Object.fromEntries(
        Object.entries(GAME_VIEW_TITLES).map(([page, [key]]) => [page, text(key)]),
      ),
      /** <game>/<view> -> the description of a view that has other things in that game */
      gameViews: Object.fromEntries(
        Object.entries(GAME_VIEW_DESCRIPTIONS).map(([page, [key]]) => [page, text(key)]),
      ),
      /** ?view= with one champion -> its description, with {name} and {g} (the game) */
      champion: Object.fromEntries(
        Object.keys(SUBJECT_DESCRIPTIONS).map((key) => [key.replace("seo.s.", ""), text(key)]),
      ),
      /** <view>.<page>, a second page about one champion ("numbers.history": show=history) -> its
       *  title, and its description with {name} and {g} */
      pages: Object.fromEntries(
        Object.entries(SUBJECT_PAGES).map(([page, { title, description }]) => [
          page,
          { title: text(title[0]), description: text(description[0]) },
        ]),
      ),
      lists: LISTS,
      /** a game's root, with {g} */
      game: text("seo.dRoot"),
      /** any folder, with {dir} and {game} */
      folder: text("seo.dDir0"),
    };
  }
}
