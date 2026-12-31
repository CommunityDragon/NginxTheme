// The numbers of the table of all weapons, which are the rows of the comparison, too.
import type { Weapon } from "./files.ts";
import type { DamageRange, Unit } from "./number-files.ts";

/** `id` is what the address calls it, and the key of its name */
export interface WeaponNumber {
  id: string;
  unit?: Unit;
  /** whether less of it is better: what it costs, and how long something takes */
  isLessBetter?: boolean;
  /** null for a weapon without it */
  read: (weapon: Weapon) => number | null;
}

/** the comparison is of as many as a phone has room for beside each other */
export const MOST_COMPARED = 3;

/** what people ask for most, until somebody picks others */
export const AT_FIRST = ["ak", "carbine"];

/** the table starts with the cheapest */
export const START = "price";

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
