// Teamfight Tactics: its champions, monsters, little legends and arenas. The names of the champions are in the
// finished files of the version, those of what players own in League's client.
import { createFileLibrary } from "../../../lib/file-library.ts";
import { gameDataRoot, lolGameDataUrl } from "../../../lib/game-data.ts";
import { getLocalized, langAttributeOf } from "../../../lib/localized.ts";
import { hasSoundLists, soundListUrl } from "../../../lib/sounds-url.ts";
import { hasSet, setLocale, setPageUrl } from "../../../lib/tft-set.ts";
import { fileUrl } from "../../../lib/version-pictures.ts";
import { clipsOf } from "./clips.ts";
import type { Form, Unit } from "./files.ts";
import type { Game, Names, TileLook, UnitLink } from "./games.ts";
import {
  type Arena,
  type Champion,
  type GameNames,
  type Legend,
  type Pictured,
  unitsOf,
} from "./units.ts";

/** the game's pictures of champions and arenas are square */
const SQUARE: TileLook = { width: 132, ratio: 1, look: "art-tile is-square" };
const FLAT: TileLook = { width: 158, ratio: 2 / 3, look: "art-tile" };

const HEADINGS = ["champions", "monsters", "legends", "chibis", "unbound", "arenas"];

export const tftGame: Game = {
  lists: [
    { id: "champions", tile: SQUARE, count: 95, hasTwins: true },
    { id: "monsters", tile: FLAT, count: 9 },
    { id: "legends", tile: FLAT, count: 800, isLong: true },
    { id: "arenas", tile: SQUARE, count: 140, isStill: true },
  ],
  openNames,
  linksOf,
  clipsOf,
};

function openNames(version: string, ended: AbortSignal): Names {
  const set = createFileLibrary<{ champions: Champion[] }>(
    version,
    ["champions"],
    setLocale(version),
    ended,
  );

  async function loadNames(): Promise<GameNames> {
    // League's client has the names of the newest version and of the next one
    const client = version === "tft/pbe" ? "lol/pbe" : "lol/latest";
    const [legends, arenas] = await Promise.all([
      loadPictured<Legend>(client, "companions"),
      loadPictured<Arena>(client, "tftmapskins"),
      set.want("champions").catch(() => undefined),
    ]);
    return {
      champions: set.lists.champions.value,
      legends: legends.things,
      arenas: arenas.things,
      langs: { champions: set.lang.value, legends: legends.lang, arenas: arenas.lang },
      pictureOf: (path) => fileUrl(version, path),
      clientPictureOf: (path) => lolGameDataUrl(client, path),
    };
  }

  const { versionName, locale, lang } = set;
  return {
    versionName,
    locale,
    lang,
    async load() {
      const names = await loadNames();
      const headings = HEADINGS.map((id) => ({ id }));
      return (models) => ({ units: unitsOf(models, names), headings });
    },
  };
}

/** a list of League's client, by its numbers */
async function loadPictured<T extends Pictured>(client: string, file: string) {
  try {
    const [things, locale] = await getLocalized<T[]>(`${gameDataRoot(client)}v1/${file}.json`);
    const byNumber = new Map(things.map((thing) => [thing.itemId, thing]));
    return { things: byNumber, lang: langAttributeOf(locale) };
  } catch {
    return { things: new Map<number, T>(), lang: undefined };
  }
}

/** the way to the numbers of a champion and to its sounds */
function linksOf(version: string, { page: champion }: Unit, { model }: Form): UnitLink[] {
  const links: UnitLink[] = [];
  if (champion && hasSet(version)) {
    links.push({ href: setPageUrl(version, "champion", champion), text: "stats" });
  }
  // what players own has a number, by which its sounds are found
  const sounds = champion ?? model.itemId;
  if (sounds && hasSoundLists(version)) {
    links.push({ href: soundListUrl(version, sounds), text: "sounds" });
  }
  return links;
}
