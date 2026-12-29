// What a version of VALORANT has, as far as the page has to know it before the files are there: a list keeps
// its height and no name on top comes or goes.
import { numberOf } from "../../../lib/valorant.ts";
import type { ThingKind } from "./address.ts";
import type { ClassId, RoleId } from "./files.ts";

/** the first version with a kind; all others were there from the start */
const FIRST: Partial<Record<ThingKind, number>> = { borders: 300, flex: 1000 };

export const hasKind = (version: string, kind: ThingKind) =>
  numberOf(version) >= (FIRST[kind] ?? 0);

/** how many there were in 1.07, and the version that brought each of the others */
type Arrivals = [first: number, ...later: number[]];

const AGENTS: Record<RoleId, Arrivals> = {
  duelist: [4, 200, 400, 709, 1004, 1309],
  initiator: [2, 111, 300, 408, 604, 1000],
  controller: [3, 204, 508, 805, 1205],
  sentinel: [3, 310, 700, 904, 1107],
};

const WEAPONS: Record<ClassId, Arrivals> = {
  sidearm: [5, 1200],
  smg: [2],
  shotgun: [2],
  rifle: [4, 1306],
  sniper: [2, 800],
  heavy: [2],
  melee: [1],
};

/** the lists that others stand below */
const OTHERS: Partial<Record<ThingKind, Arrivals>> = {
  maps: [
    5, 110, 208, 305, 500, 600, 700, 700, 700, 704, 712, 811, 902, 908, 1100, 1107, 1107, 1107,
  ],
  modes: [4, 114, 209, 300, 512, 700, 902, 903, 1107, 1200, 1205, 1208, 1300, 1308, 1311],
  shields: [2, 910],
  currencies: [3, 700],
};

const countOf = (version: string, [first, ...later]: Arrivals) =>
  first + later.filter((arrival) => arrival <= numberOf(version)).length;

/** the roles in the game's order */
export const ROLES = Object.keys(AGENTS);

/** the roles with how many agents each has */
export const rolesIn = (version: string) =>
  Object.entries(AGENTS).map(([id, arrivals]) => ({ id, count: countOf(version, arrivals) }));

/** the classes of weapons in the order of the shop */
export const classesIn = (version: string) =>
  Object.entries(WEAPONS).map(([id, arrivals]) => ({ id, count: countOf(version, arrivals) }));

/** how many things of a kind a list has at least; many where it does not matter */
export const countIn = (version: string, kind: ThingKind) => {
  const arrivals = OTHERS[kind];
  return arrivals ? countOf(version, arrivals) : 24;
};
