// Teamfight Tactics: its champions, monsters, little legends and arenas. Their names are in the finished files
// of the version, those of its champions and those of what players own.
import type { Translate } from "../../../lib/dict.ts";
import { createFileLibrary } from "../../../lib/file-library.ts";
import { askService } from "../../../lib/service.ts";
import { serviceUrl } from "../../../lib/service-url.ts";
import { hasSoundLists, soundListUrl } from "../../../lib/sounds-url.ts";
import {
  COLLECTION,
  collectionPageUrl,
  hasCollection,
  PLAIN,
} from "../../../lib/tft-collection.ts";
import { loadOwned } from "../../../lib/tft-owned.ts";
import { hasSet, setLocale, setPageUrl } from "../../../lib/tft-set.ts";
import { fileUrl } from "../../../lib/version-pictures.ts";
import { wordFor } from "../../../lib/words.ts";
import { clipsOf } from "./clips.ts";
import type { Form, ListedModel, Unit } from "./files.ts";
import type { Game, Names, TileLook, UnitLink } from "./games.ts";
import { type Champion, type GameNames, monsterFolder, unitsOf } from "./units.ts";

/** the game's pictures of champions and arenas are square */
const SQUARE: TileLook = { width: 132, ratio: 1, look: "art-tile is-square" };
const FLAT: TileLook = { width: 158, ratio: 2 / 3, look: "art-tile" };

const HEADINGS = ["champions", "monsters", "legends", "chibis", "unbound", "arenas"];

export const tftGame: Game = {
  lists: [
    { id: "champions", tile: SQUARE, count: 95, hasTwins: true },
    { id: "monsters", tile: FLAT, count: 9, hasTwins: true },
    { id: "legends", tile: FLAT, count: 800, isLong: true },
    { id: "arenas", tile: SQUARE, count: 140, isStill: true },
  ],
  project: "tft",
  openNames,
  linksOf,
  clipsOf,
};

function openNames(version: string, ended: AbortSignal, t: Translate): Names {
  const set = createFileLibrary<{ champions: Champion[] }>(
    version,
    ["champions"],
    setLocale(version),
    ended,
  );

  async function loadNames(asked: Promise<ListedModel[]>): Promise<GameNames> {
    const [legends, arenas, monsters] = await Promise.all([
      loadOwned(version, "legends", ended),
      loadOwned(version, "arenas", ended),
      asked.then((models) => findMonsters(version, models, ended)),
      set.want("champions").catch(() => undefined),
    ]);
    return {
      champions: set.lists.champions.value,
      lang: set.lang.value,
      legends,
      arenas,
      monsters,
      pictureOf: (path) => fileUrl(version, path),
      rarityOf: (rarity) => (["", PLAIN].includes(rarity) ? "" : wordFor(t, "rarity", rarity)),
    };
  }

  const { versionName, locale, lang } = set;
  return {
    versionName,
    locale,
    lang,
    async load(asked) {
      const names = await loadNames(asked);
      const headings = HEADINGS.map((id) => ({ id }));
      return (models) => ({ units: unitsOf(models, names), headings });
    },
  };
}

/** the names of the pictures that show a monster: large, else as a square. Those of its abilities lie beside them */
const PICTURES = [/^t_(?!.*(?:_spell|square)\.png$).*\.png$/, /^t_.*square\.png$/];

/** the pictures of the monsters by their folders: no list names them */
async function findMonsters(version: string, models: ListedModel[], ended: AbortSignal) {
  const folders = [...new Set(models.map(monsterFolder))].filter(Boolean);
  const found = new Map<string, string>();
  await Promise.all(
    folders.map(async (folder) => {
      const url = serviceUrl("json", fileUrl(version, folder));
      const files = await askService<{ name: string }[]>(url, ended).catch(() => []);
      const names = files.map(({ name }) => name).sort();
      const [picture] = PICTURES.flatMap((look) => names.find((name) => look.test(name)) ?? []);
      if (picture) {
        found.set(folder, fileUrl(version, folder + picture));
      }
    }),
  );
  return found;
}

/** the way to the numbers of a champion, to what else is known about a legend or an arena, and to its sounds */
function linksOf(version: string, unit: Unit, { model }: Form): UnitLink[] {
  const { page: champion, list } = unit;
  const links: UnitLink[] = [];

  if (champion && hasSet(version)) {
    links.push({ href: setPageUrl(version, "champion", champion), text: "stats" });
  }
  if (
    (list === "legends" || list === "arenas") &&
    unit.rarity !== undefined &&
    hasCollection(version)
  ) {
    links.push({
      href: collectionPageUrl(version, COLLECTION[list], model.key),
      text: "collection",
    });
  }

  // what players own has a number, by which its sounds are found
  const sounds = champion ?? model.itemId;
  if (sounds && hasSoundLists(version)) {
    links.push({ href: soundListUrl(version, sounds), text: "sounds" });
  }
  return links;
}
