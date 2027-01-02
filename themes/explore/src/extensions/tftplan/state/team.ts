// The team: up to TEAM_SIZE unit keys, kept in the hash (#team=Ornn.Xayah: apiName without its
// prefix and set number), and the traits it turns on.
import { pageAddress } from "../../../lib/page-address.ts";
import { TEAM_SIZE } from "../../../lib/tft-team.ts";
import type { PlannerData, Unit } from "../../../workers/tftplan/protocol";

/** the units on the board */
export interface Team {
  /** their keys, in order */
  keys: string[];
  /** the key of a trait that a group of them gets in the match, "" for none */
  group: string;
}

/** the keys that can stand on the board together: units of the set, each once, and no more than fit */
const allowed = (keys: string[], unitsByKey: Map<string, Unit>) =>
  [...new Set(keys)].filter((key) => unitsByKey.has(key)).slice(0, TEAM_SIZE);

/** the team in the address */
export function readTeam(unitsByKey: Map<string, Unit>): Team {
  const hash = new URLSearchParams(pageAddress.now().hash.slice(1));
  return {
    keys: allowed((hash.get("team") ?? "").split("."), unitsByKey),
    group: hash.get("group") ?? "",
  };
}

/** the units with these numbers in the game's team codes, in the order of the code */
export function unitsOfCode(numbers: number[], unitsByKey: Map<string, Unit>) {
  const keysByCode = new Map([...unitsByKey].map(([key, unit]) => [unit[5], key]));
  return allowed(
    numbers.flatMap((number) => keysByCode.get(number) ?? []),
    unitsByKey,
  );
}

/** a trait the team has a unit of */
export interface Trait {
  /** its name, as the data names it */
  name: string;
  /** the team's units that have it */
  count: number;
  /** its icon's game path */
  icon: string;
  /** its breakpoints (units needed) */
  breakpoints: number[];
  /** the highest breakpoint reached (-1: none) */
  level: number;
  /** that breakpoint's style (0: none reached) */
  style: number;
}

/** the trait's name and the units on the board that get it in the match: those of the group that has the
 *  most of them */
function groupOf({ keys, group }: Team, data: PlannerData) {
  const [traitName, groups] = Object.hasOwn(data.groups, group) ? data.groups[group] : ["", []];
  const members = groups
    .map((units) => units.filter((key) => keys.includes(key)))
    .reduce((most, units) => (units.length > most.length ? units : most), []);
  return { traitName, members };
}

/** traits over the team: count, highest breakpoint reached, its style; active first */
export function teamTraits(team: Team, unitsByKey: Map<string, Unit>, data: PlannerData): Trait[] {
  const { traitName: groupTrait, members } = groupOf(team, data);
  const traitCounts: Record<string, number> = {};
  for (const key of team.keys) {
    const own = unitsByKey.get(key)?.[3] ?? [];
    for (const traitName of new Set(members.includes(key) ? [...own, groupTrait] : own)) {
      traitCounts[traitName] = (traitCounts[traitName] || 0) + 1;
    }
  }
  return Object.entries(traitCounts)
    .filter(([traitName]) => data.t[traitName])
    .map(([traitName, count]) => {
      const [icon, breakpoints, styles] = data.t[traitName];
      let level = -1;
      breakpoints.forEach((breakpoint, i) => {
        if (count >= breakpoint) {
          level = i;
        }
      });
      return {
        name: traitName,
        count,
        icon,
        breakpoints,
        level,
        style: level >= 0 ? styles[level] : 0,
      };
    })
    .sort(
      (a, b) =>
        +(b.level >= 0) - +(a.level >= 0) ||
        b.style - a.style ||
        b.count - a.count ||
        a.name.localeCompare(b.name),
    );
}
