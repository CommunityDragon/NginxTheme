// The team: up to MAX unit keys, kept in the hash (#team=Ornn.Xayah: apiName without its TFT18_ /
// DA_18_ prefix), and the traits it turns on.
import type { TD, Unit } from "../../../workers/tftplan/protocol";

/** slots on the board */
export const MAX = 10;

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
export function teamTraits(team: string[], by: Map<string, Unit>, d: TD): Trait[] {
  const cnt: Record<string, number> = {};
  for (const k of team) for (const x of by.get(k)?.[3] || []) cnt[x] = (cnt[x] || 0) + 1;
  return Object.entries(cnt)
    .filter(([x]) => d.t[x])
    .map(([x, c]) => {
      const [icon, mins, styles] = d.t[x];
      let lvl = -1;
      mins.forEach((m, i) => {
        if (c >= m) lvl = i;
      });
      return {
        name: x,
        count: c,
        icon,
        breakpoints: mins,
        level: lvl,
        style: lvl >= 0 ? styles[lvl] : 0,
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
