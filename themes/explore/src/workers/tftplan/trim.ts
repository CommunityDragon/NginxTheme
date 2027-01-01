// What the planner draws, out of cdragon/tft/<locale>.json: the units and traits of the version's set.
import { teamKey } from "../../lib/tft-team.ts";
import { type TraitEffect, traitLevels } from "./levels.ts";
import type { Groups, PlannerData, Traits, Unit } from "./protocol.ts";

/** a champion of cdragon/tft/<locale>.json */
interface RawChampion {
  /** not in the first patches */
  apiName?: string;
  name: string;
  cost: number;
  traits?: string[];
  icon: string;
  /** the portraits, which older patches do not name */
  squareIcon?: string;
  tileIcon?: string;
}

interface RawSet {
  champions: RawChampion[];
  traits: { apiName?: string; name: string; icon: string; effects?: TraitEffect[] }[];
}

/** the part of cdragon/tft/<locale>.json the planner reads */
export interface RawTftJson {
  /** by number; the second half of a set has the number of the first, and is not always here */
  sets: Record<string, RawSet>;
  /** the sets of every way to play; not in the first patches */
  setData?: (RawSet & { number: number })[];
}

/** what the planner needs of the finished files (cdragon/champions and traits): the champions that the
 *  version really has, and the traits that other champions get in each match */
export interface Finished {
  champions: {
    key: string;
    id: string;
    /** its portrait below the version's folder */
    icon: string;
    plannerCode?: number;
    /** in gold */
    price?: number;
  }[];
  traits: { id: string; lineUps?: string[][] }[];
}

/** what the champions of every set cost at most; the game writes more on what is none */
const HIGHEST_COST = 5;

/** the game's name of a champion; the first patches have it only in the picture's: "…/TFT2_Ashe.TFT_Set2.dds" */
const idOf = ({ apiName, icon }: RawChampion) =>
  apiName ?? icon.slice(icon.lastIndexOf("/") + 1).split(".")[0];

/** a champion and not a dummy, as far as a version without finished files tells */
const looksReal = ({ cost, traits, name }: RawChampion) =>
  cost >= 1 && cost <= HIGHEST_COST && Boolean(traits?.length) && !name.includes("(");

/** the set with the most of the finished champions, or without them the newest */
function setOf(json: RawTftJson, ids: Set<string>) {
  const numbered = Object.entries(json.sets)
    .filter(([number]) => /^\d+$/.test(number))
    .map(([number, set]) => ({ ...set, number: Number(number) }))
    .sort((one, other) => other.number - one.number);
  const sets = [...numbered, ...(json.setData ?? [])].map((set) => ({
    ...set,
    found: set.champions.filter((champion) => ids.has(idOf(champion))).length,
  }));

  const most = Math.max(...sets.map(({ found }) => found));
  const set = sets.find(({ found, champions }) => found === most && champions.length > 0);
  if (!set) {
    throw new Error("no set with champions");
  }
  return set;
}

/** the set's units by cost then name, its traits, and the groups that get a trait in a match */
export function trimForPlanner(json: RawTftJson, { champions, traits }: Finished): PlannerData {
  const finished = new Map(champions.map((champion) => [champion.id, champion]));
  const { number, found, ...set } = setOf(json, new Set(finished.keys()));
  const real = set.champions.filter((champion) =>
    found > 0 ? finished.has(idOf(champion)) : looksReal(champion),
  );

  const units = real
    .map((champion): Unit => {
      const known = finished.get(idOf(champion));
      return [
        teamKey(idOf(champion), number),
        champion.name,
        champion.cost,
        champion.traits ?? [],
        known?.icon.replace(/^game\//, "") ||
          champion.squareIcon ||
          champion.tileIcon ||
          champion.icon,
        known?.plannerCode,
        known?.price,
      ];
    })
    .sort((a, b) => a[2] - b[2] || a[1].localeCompare(b[1]));

  // a key two units share gets a "_" so the hash tells them apart
  const seen = new Set<string>();
  for (const unit of units) {
    while (seen.has(unit[0])) {
      unit[0] += "_";
    }
    seen.add(unit[0]);
  }

  const withLevels: Traits = {};
  for (const trait of set.traits) {
    const levels = traitLevels(trait.effects || []);
    if (levels.units.length) {
      withLevels[trait.name] = [trait.icon, levels.units, levels.styles];
    }
  }

  const keys = new Map(champions.map(({ key, id }) => [key, teamKey(id, number)]));
  const groups: Groups = {};
  for (const { id, lineUps } of traits) {
    const name = set.traits.find(({ apiName }) => apiName === id)?.name;
    if (name && lineUps) {
      groups[teamKey(id, number)] = [
        name,
        lineUps.map((group) => group.flatMap((key) => keys.get(key) ?? [])),
      ];
    }
  }

  return { set: String(number), u: units, t: withLevels, groups };
}
