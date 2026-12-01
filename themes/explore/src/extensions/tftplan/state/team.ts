// The team: up to TEAM_SIZE unit keys, kept in the hash (#team=Ornn.Xayah: apiName without its
// TFT18_ / DA_18_ prefix), and the traits it turns on.
import type { PlannerData, Unit } from "../../../workers/tftplan/protocol";

/** slots on the board */
export const TEAM_SIZE = 10;

/** the hash's unit keys, unchecked */
export const readTeam = () =>
  (new URLSearchParams(location.hash.slice(1)).get("team") || "").split(".").filter(Boolean);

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

/** traits over the team: count, highest breakpoint reached, its style; active first */
export function teamTraits(
  team: string[],
  unitsByKey: Map<string, Unit>,
  data: PlannerData,
): Trait[] {
  const traitCounts: Record<string, number> = {};
  for (const key of team) {
    for (const traitName of unitsByKey.get(key)?.[3] || []) {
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
