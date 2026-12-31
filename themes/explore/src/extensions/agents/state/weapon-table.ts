// The table of all weapons: which numbers it has, what the best one of each is, and the order they are in.
import type { Weapon } from "./files.ts";
import type { DamageRange, Unit } from "./number-files.ts";

/** a column of the table and a row of the comparison; `id` is the key of its name, too */
export interface WeaponNumber {
  id: string;
  unit?: Unit;
  /** whether less of it is better: what it costs, and how long something takes */
  isLessBetter?: boolean;
  /** null for a weapon without it */
  read: (weapon: Weapon) => number | null;
}

/** how the table is sorted: the address has "price", and "-price" for the most first */
export interface Order {
  id: string;
  isMostFirst: boolean;
}

/** the comparison is of as many as a phone has room for beside each other */
export const MOST_COMPARED = 3;

/** what people ask for most, until somebody picks others */
const AT_FIRST = ["ak", "carbine"];

export const WALLS = ["low", "medium", "high"];

/** the damage of the left button up close, of all pellets */
function hitOf({ stats }: Weapon, place: keyof Pick<DamageRange, "head" | "body" | "legs">) {
  const near = stats?.primary.damage[0];
  return near ? near[place] * (stats.primary.pellets ?? 1) : null;
}

/** what the weapons differ in most, in the order in which players buy and shoot */
export const WEAPON_NUMBERS: WeaponNumber[] = [
  {
    id: "price",
    unit: "credits",
    isLessBetter: true,
    read: ({ price }) => price ?? null,
  },
  { id: "head", unit: "damage", read: (weapon) => hitOf(weapon, "head") },
  { id: "body", unit: "damage", read: (weapon) => hitOf(weapon, "body") },
  { id: "legs", unit: "damage", read: (weapon) => hitOf(weapon, "legs") },
  {
    id: "fireRate",
    unit: "shotsPerSecond",
    read: ({ stats }) => stats?.primary.fireRate ?? null,
  },
  { id: "magazine", unit: "count", read: ({ stats }) => stats?.magazine ?? null },
  {
    id: "reload",
    unit: "seconds",
    isLessBetter: true,
    read: ({ stats }) => stats?.reload ?? null,
  },
  {
    id: "equip",
    unit: "seconds",
    isLessBetter: true,
    read: ({ stats }) => stats?.equip ?? null,
  },
  { id: "speed", unit: "metresPerSecond", read: ({ stats }) => stats?.speed ?? null },
  {
    id: "wallPenetration",
    read: ({ stats }) => {
      const place = WALLS.indexOf(stats?.wallPenetration ?? "");
      return place < 0 ? null : place;
    },
  },
];

/** the order that the address says: the cheapest first without one */
export function orderIn(sort: string[] | undefined): Order {
  const [asked = "price"] = sort ?? [];
  const id = asked.replace(/^-/, "");
  return WEAPON_NUMBERS.some((number) => number.id === id)
    ? { id, isMostFirst: asked.startsWith("-") }
    : { id: "price", isMostFirst: false };
}

/** what the address has for an order; nothing for the one that the table starts with */
export const sortOf = ({ id, isMostFirst }: Order) => {
  const sort = isMostFirst ? `-${id}` : id;
  return sort === "price" ? [] : [sort];
};

/** a press on a column: the best first, and the other way round with the next press */
export function nextOrder({ id, isMostFirst }: Order, pressed: WeaponNumber): Order {
  return pressed.id === id
    ? { id, isMostFirst: !isMostFirst }
    : { id: pressed.id, isMostFirst: !pressed.isLessBetter };
}

/** those without the number are last either way; equal ones stay in the order of the shop */
export function sortedWeapons(weapons: Weapon[], { id, isMostFirst }: Order) {
  const { read } = WEAPON_NUMBERS.find((number) => number.id === id) ?? WEAPON_NUMBERS[0];
  return [...weapons].sort((a, b) => {
    const [one, other] = [read(a), read(b)];
    if (one === null || other === null) {
      return Number(one === null) - Number(other === null);
    }
    return isMostFirst ? other - one : one - other;
  });
}

/** those that stand side by side, without what the version does not have */
export const comparedIn = (weapons: Weapon[], picked: string[] = AT_FIRST) =>
  picked.flatMap((id) => weapons.find((weapon) => weapon.id === id) ?? []).slice(0, MOST_COMPARED);

/** what of the address shows the weapons side by side in place of the table */
export const SIDE_BY_SIDE = "side";

/** the best of some values, undefined when all are the same or there is only one */
export function bestOf({ isLessBetter }: WeaponNumber, values: (number | null)[]) {
  const known = values.filter((value) => value !== null);
  if (new Set(known).size < 2) {
    return undefined;
  }
  return isLessBetter ? Math.min(...known) : Math.max(...known);
}
