// The models put together to units: the three stars of a little legend, the tiers of which are a model each,
// and a champion with what it turns into. A unit has the game's name for it, or its key as words.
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

/** something of League's client that has a picture and a name */
export interface Pictured {
  itemId: number;
  name: string;
  loadoutsIcon: string;
}

/** a little legend of League's client */
export interface Legend extends Pictured {
  speciesName: string;
}

/** an arena of League's client */
export interface Arena extends Pictured {
  groupName: string;
}

/** what the game says about its units, as far as its files could be loaded */
export interface GameNames {
  champions: Champion[];
  legends: Map<number | undefined, Legend>;
  arenas: Map<number | undefined, Arena>;
  /** the languages of the names, undefined for the page's */
  langs: { champions: string | undefined; legends: string | undefined; arenas: string | undefined };
  /** the addresses of the pictures: of a file of this version, and of one of League's client */
  pictureOf: (path: string) => string;
  clientPictureOf: (path: string) => string;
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
  const ids = new Set(names.champions.map(({ id }) => plainId(id)));
  const isChampion = (model: ListedModel) => ids.has(plainId(lastOf(model)));

  /** the champion itself comes first, then the stars in order, then what has the shortest name */
  const byPlace = (one: ListedModel, other: ListedModel) =>
    Number(isChampion(other)) - Number(isChampion(one)) ||
    Number(TIER.test(other.key)) - Number(TIER.test(one.key)) ||
    one.key.length - other.key.length ||
    (one.key < other.key ? -1 : 1);

  const all = [...units.values()].map((members) =>
    describe(members.sort(byPlace), champions, names),
  );
  return tellApart(all);
}

/** how many stars a legend has */
const TIER = /_tier([1-9])$/;

/** "DA_Seraphine19_Indie" and "DA_SeraphineIndie19" are the same one */
const plainId = (id: string) => id.toLowerCase().replace(/^da_|[\d_]/g, "");

function describe(
  models: ListedModel[],
  champions: Map<string | undefined, Champion>,
  names: GameNames,
): Unit {
  const [model] = models;
  const champion = champions.get(model.champion);
  const list = listOf(model);
  const unit = {
    id: model.key,
    list,
    group: LIST_OF[model.kind] ?? model.kind,
    about: "",
    cost: undefined,
    picture: "",
    lang: "en",
    forms: formsOf(models),
    page: champion?.key,
  };

  if (list === "champions") {
    const [, , folder = ""] = foldersOf(model);
    const own = champion && {
      name: champion.name.trim(),
      lang: names.langs.champions,
      cost: champion.cost,
      picture: names.pictureOf(champion.icon),
    };
    return { ...unit, name: wordsIn(folder), ...own };
  }
  if (list === MONSTERS) {
    // only the monsters' pictures have names that can be told
    const picture = LIST_OF[model.kind] ? names.pictureOf(monsterPicture(model)) : "";
    return { ...unit, name: monsterName(model), picture };
  }

  if (list === "legends") {
    const legend = names.legends.get(model.itemId);
    const own = legend && {
      name: legend.name.trim(),
      about: legend.speciesName,
      lang: names.langs.legends,
      picture: names.clientPictureOf(legend.loadoutsIcon),
    };
    return { ...unit, name: wordsIn(foldersOf(model)[0]), group: legendGroup(model), ...own };
  }

  const arena = names.arenas.get(model.itemId);
  const own = arena && {
    name: arena.name.trim(),
    about: arena.groupName,
    lang: names.langs.arenas,
    picture: names.clientPictureOf(arena.loadoutsIcon),
  };
  return { ...unit, name: titled(wordsIn(model.key)), ...own };
}

const titled = (words: string) => words.replace(/(^|\s)[a-z]/g, (letter) => letter.toUpperCase());

/** "Elder Dragon", but "Melee Minion" */
function monsterName(model: ListedModel) {
  const name = wordsIn(lastOf(model));
  return /^(?:melee|ranged)$/i.test(name) ? `${name} Minion` : name;
}

const MINIONS = "set_shared/content/minions/minion_ranged/t_tft_minion";

/** the pictures that are not named like the others; # is the number of the set */
const MONSTER_PICTURES: Record<string, string> = {
  krug: "set_#/content/minions/minion_krug#/t_minion_krug#_pc",
  scuttle: "set_#/content/minions/minion_scuttle#/t_#_scuttle_crab_pc",
  // all raptors are on the picture of the small ones, and both minions on one
  raptor: "set_#/content/minions/minion_raptormini#/t_minion_raptormini#_splash",
  melee: MINIONS,
  ranged: MINIONS,
};

/** where a monster's picture is */
function monsterPicture(model: ListedModel) {
  const [, name = "", number = ""] = /^minion_(.+?)(\d*)$/.exec(model.key) ?? [];
  const [set, ...folders] = foldersOf(model).map((folder) => folder.toLowerCase());
  const file = (folders.pop() ?? "").replace(/^da_/, "");
  const own = `${set}/content/${folders.join("/")}/t_${file}_splash`;
  const path = MONSTER_PICTURES[name]?.replaceAll("#", number) ?? own;
  return `tft/plugins/gamefeatures/${path}.png`;
}

/** champions drawn small, champions as they are, and the animals */
function legendGroup({ key }: ListedModel) {
  if (key.startsWith("chibi")) {
    return "chibis";
  }
  return key.startsWith("styletwo") ? "unbound" : "legends";
}

/** its key, and the number by which other pages ask for a little legend or an arena */
const namesOf = ({ key, itemId }: ListedModel) => (itemId ? [key, String(itemId)] : [key]);

/** the models of a unit with what makes each another one, without those that look the same */
function formsOf(models: ListedModel[]): Form[] {
  const looks = new Map<string, ListedModel[]>();
  for (const model of models) {
    const look = lookOf(model);
    looks.set(look, [...(looks.get(look) ?? []), model]);
  }

  const kept = [...looks.values()];
  const hasStars = kept.filter(([{ key }]) => TIER.test(key)).length > 1;
  const named = kept.map(([model]) => partsOf(lastOf(model)));
  return kept.map((alike, i) => {
    const [model] = alike;
    const own = i === 0 ? "" : formName(named[i], named);
    const stars = "★".repeat(Number(TIER.exec(model.key)?.[1] ?? 0));
    return { model, name: hasStars ? stars : own, keys: alike.flatMap(namesOf) };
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
