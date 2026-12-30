// The models put together to units: the three stars of a little legend, the tiers of which are a model each,
// and a champion with what it turns into. A unit has the game's name for it, or its key as words.
import type { OwnedList, OwnedThing } from "../../../lib/tft-collection.ts";
import type { Form, ListedModel, Unit } from "./files.ts";
import { partsOf, wordsIn } from "./names.ts";

/** a champion of cdragon/champions/<language>.json, as far as this needs it */
export interface Champion {
  key: string;
  /** "DA_Elise19", which is its model's name too */
  id: string;
  name: string;
  cost: number;
  icon: string;
}

/** what the game says about its units, as far as its files could be loaded */
export interface GameNames {
  champions: Champion[];
  /** the language of their names, undefined for the page's */
  lang: string | undefined;
  legends: OwnedList;
  arenas: OwnedList;
  /** the address of a champion's picture */
  pictureOf: (path: string) => string;
  /** the addresses of the pictures in the monsters' folders, by the names of those */
  monsters: Map<string, string>;
  /** a rarity in the page's words, "" for one that is nothing special */
  rarityOf: (rarity: string) => string;
}

/** a `character` is what a champion puts on the board, a `tactician` a little legend */
const LIST_OF: Record<string, string> = {
  champion: "champions",
  character: "champions",
  minion: "monsters",
  tactician: "legends",
  arena: "arenas",
};

/** a kind that came later stands with the monsters, under its own name */
const MONSTERS = "monsters";
const listOf = ({ kind }: ListedModel) => LIST_OF[kind] ?? MONSTERS;

const foldersOf = ({ package: place }: ListedModel) => place.split("/").filter(Boolean);
const lastOf = (model: ListedModel) => foldersOf(model).at(-1) ?? "";

/** the folder of a monster, or of a kind that came later, "" for what has its pictures in a list */
export function monsterFolder(model: ListedModel) {
  const [plugin = "", ...folders] = foldersOf(model).slice(0, -1);
  const place = `tft/plugins/gamefeatures/${[plugin, "content", ...folders].join("/")}/`;
  return listOf(model) === MONSTERS ? place.toLowerCase() : "";
}

/** what the models of a unit have in common */
function unitOf(model: ListedModel) {
  const folders = foldersOf(model);
  switch (listOf(model)) {
    case "champions":
      return folders.slice(0, 3).join("/");
    case "monsters":
      // the same one in another set
      return model.key.replace(/\d+$/, "");
    case "legends":
      return folders[0];
    default:
      return model.key;
  }
}

/** all units of a version */
export function unitsOf(models: ListedModel[], names: GameNames): Unit[] {
  const units = new Map<string, ListedModel[]>();
  for (const model of models) {
    const id = unitOf(model);
    units.set(id, [...(units.get(id) ?? []), model]);
  }

  const champions = new Map(names.champions.map((one) => [one.key, one]));
  const ownedOf = { legends: finderIn(names.legends), arenas: finderIn(names.arenas) };
  /** 0 for what has none */
  const starsOf = (model: ListedModel) =>
    listOf(model) === "legends"
      ? ownedOf.legends(model)?.stars || Number(TIER.exec(model.key)?.[1] ?? 0)
      : 0;
  const ids = new Set(names.champions.map(({ id }) => plainId(id)));
  const isChampion = (model: ListedModel) => ids.has(plainId(lastOf(model)));

  /** the champion itself comes first, then the stars in order, then what has the shortest name */
  const byPlace = (one: ListedModel, other: ListedModel) =>
    Number(isChampion(other)) - Number(isChampion(one)) ||
    (starsOf(one) || Infinity) - (starsOf(other) || Infinity) ||
    one.key.length - other.key.length ||
    (one.key < other.key ? -1 : 1);

  const pictures = monsterPictures(models, names.monsters);
  const all = [...units.values()].map((members): Unit => {
    const sorted = members.sort(byPlace);
    const [model] = sorted;
    const list = listOf(model);
    const unit = {
      id: model.key,
      list,
      group: LIST_OF[model.kind] ?? model.kind,
      about: "",
      cost: undefined,
      picture: "",
      lang: "en",
      forms: formsOf(sorted, starsOf),
      page: undefined,
    };

    switch (list) {
      case "champions":
        return { ...unit, ...championOf(model, champions, names) };
      case "legends":
      case "arenas":
        return { ...unit, ...collected(model, ownedOf[list](model), names) };
      default:
        return {
          ...unit,
          name: monsterName(model),
          picture: pictures.get(monsterName(model)) ?? "",
        };
    }
  });
  return tellApart(all);
}

/** how many stars a legend has that is in no list */
const TIER = /_tier([1-9])$/;

/** looks a model up in a list: by its key, or in League's client by its number */
function finderIn({ things }: OwnedList) {
  const byKey = new Map(things.map((thing) => [thing.key, thing]));
  const byNumber = new Map(things.map((thing) => [thing.itemId, thing]));
  return ({ key, itemId = -1 }: ListedModel) => byKey.get(key) ?? byNumber.get(itemId);
}

/** "DA_Seraphine19_Indie" and "DA_SeraphineIndie19" are the same one */
const plainId = (id: string) => id.toLowerCase().replace(/^da_|[\d_]/g, "");

/** what a champion's page has besides its models */
function championOf(
  model: ListedModel,
  champions: Map<string | undefined, Champion>,
  names: GameNames,
) {
  const champion = champions.get(model.champion);
  if (!champion) {
    const [, , folder = ""] = foldersOf(model);
    return { name: wordsIn(folder) };
  }
  return {
    name: champion.name.trim(),
    lang: names.lang,
    cost: champion.cost,
    picture: names.pictureOf(champion.icon),
    page: champion.key,
  };
}

/** a legend or an arena, by the name in its list or by that of its files */
function collected(model: ListedModel, thing: OwnedThing | undefined, names: GameNames) {
  const { list, group, maker } =
    listOf(model) === "arenas"
      ? { list: names.arenas, group: "arenas", maker: titled(wordsIn(model.key)) }
      : { list: names.legends, group: legendGroup(model), maker: wordsIn(foldersOf(model)[0]) };
  if (!thing) {
    return { name: maker, group };
  }
  return {
    name: thing.name,
    group,
    about: thing.family,
    lang: list.lang,
    picture: thing.picture,
    rarity: names.rarityOf(thing.rarity),
  };
}

const titled = (words: string) => words.replace(/(^|\s)[a-z]/g, (letter) => letter.toUpperCase());

/** the game has it in English only */
const monsterName = (model: ListedModel) => model.name || wordsIn(lastOf(model));

/** the pictures of the monsters by their names. Some have none in their folder: those have that of another one
 *  with the same name, as both minions do and both razorbeaks */
function monsterPictures(models: ListedModel[], pictures: Map<string, string>) {
  const byName = new Map<string, string>();
  for (const model of models) {
    const picture = pictures.get(monsterFolder(model));
    if (picture && !byName.has(monsterName(model))) {
      byName.set(monsterName(model), picture);
    }
  }
  return byName;
}

/** champions drawn small, champions as they are, and the animals. The lists do not say which one it is, only
 *  the keys do; a style that is new stands with the animals */
function legendGroup({ key }: ListedModel) {
  if (key.startsWith("chibi")) {
    return "chibis";
  }
  return key.startsWith("styletwo") ? "unbound" : "legends";
}

/** its key, and the number by which other pages ask for a little legend or an arena */
const namesOf = ({ key, itemId }: ListedModel) => (itemId ? [key, String(itemId)] : [key]);

/** the models of a unit with what makes each another one, without those that look the same */
function formsOf(models: ListedModel[], starsOf: (model: ListedModel) => number): Form[] {
  const looks = new Map<string, ListedModel[]>();
  for (const model of models) {
    const look = lookOf(model);
    looks.set(look, [...(looks.get(look) ?? []), model]);
  }

  const kept = [...looks.values()];
  const stars = kept.map(([model]) => starsOf(model));
  const hasStars = new Set(stars.filter(Boolean)).size > 1;
  const named = kept.map(([model]) => partsOf(lastOf(model)));
  return kept.map((alike, i) => {
    const [model] = alike;
    const own = i === 0 ? "" : formName(named[i], named);
    const name = hasStars && stars[i] ? "★".repeat(stars[i]) : own;
    return { model, name, keys: alike.flatMap(namesOf) };
  });
}

/** some are in the files twice, for a mode or an augment that changes only the numbers */
const lookOf = ({ kind, key, mesh, pictures, vertices, animations = [] }: ListedModel) =>
  LIST_OF[kind] === "champions" || LIST_OF[kind] === "monsters"
    ? JSON.stringify([mesh, pictures, vertices, animations.length])
    : key;

/** what the makers call the data that replaces a champion's own, and what is of a set */
const EMPTY_WORDS = /^(?:override|s)$/i;

/** the words that not all of the forms have: "Spider" */
function formName(parts: string[], all: string[][]) {
  const own = parts.filter(
    (part) => !EMPTY_WORDS.test(part) && !all.every((other) => other.includes(part)),
  );
  return titled(own.join(" "));
}

/** two champions with one name have what else the makers call them under it: "True Damage" */
function tellApart(units: Unit[]): Unit[] {
  const wordsOf = ({ forms: [{ model }] }: Unit) => wordsIn(lastOf(model)).split(" ");
  const alike = new Map<string, Unit[]>();
  for (const unit of units) {
    const name = unit.list + unit.name;
    alike.set(name, [...(alike.get(name) ?? []), unit]);
  }

  return units.map((unit) => {
    const twins = alike.get(unit.list + unit.name) ?? [];
    if (twins.length < 2 || unit.about !== "") {
      return unit;
    }
    const own = wordsOf(unit).filter(
      (word) => !twins.every((twin) => wordsOf(twin).includes(word)),
    );
    return { ...unit, about: own.join(" ") };
  });
}
