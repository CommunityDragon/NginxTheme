// The numbers of a weapon, an ability and the rules, as names with values to read. What the files do not have is
// not in them: no zero stands for something that nobody knows.
import type { Stat } from "../../../lib/amounts.ts";
import type { Translate } from "../../../lib/dict.ts";
import { amountText } from "../../../lib/match-units.ts";
import { ownText, spelledOut } from "../../../lib/words.ts";
import type { Ability } from "./files.ts";
import type {
  RuleValues,
  ShieldRule,
  Spread,
  Unit,
  WeaponButton,
  WeaponStats,
} from "./number-files.ts";
import { numberName } from "./number-names.ts";
import { clockText, NONE, valueText } from "./units.ts";

type Value = number | null | undefined;

/** none when there is no value; the page has a word of its own for the key */
const factOf = (t: Translate, key: string, value: Value, unit?: Unit): Stat[] =>
  value === null || value === undefined
    ? []
    : [{ id: key, ...numberName(t, { key, name: key }), value: amountText(t, value, unit) }];

/** what players look for first: what it costs, its bullets, and how fast everything is */
export function weaponFacts(t: Translate, price: Value, stats: WeaponStats): Stat[] {
  const { wallPenetration } = stats;
  return [
    ...factOf(t, "price", price, "credits"),
    ...factOf(t, "magazine", stats.magazine),
    ...factOf(t, "reserve", stats.reserve),
    ...factOf(t, "fireRate", stats.primary.fireRate, "shotsPerSecond"),
    ...factOf(t, "reload", stats.reload, "seconds"),
    ...factOf(t, "reloadNotEmpty", stats.reloadNotEmpty, "seconds"),
    ...factOf(t, "reloadStart", stats.reloadStart, "seconds"),
    ...factOf(t, "reloadShell", stats.reloadShell, "seconds"),
    ...factOf(t, "equip", stats.equip, "seconds"),
    ...factOf(t, "quickEquip", stats.quickEquip, "seconds"),
    ...factOf(t, "speed", stats.speed, "metresPerSecond"),
    ...(wallPenetration
      ? [
          {
            id: "wallPenetration",
            name: t("n_wallPenetration"),
            value: valueText(t, wallPenetration, { key: "wallPenetration", unit: null }),
          },
        ]
      : []),
  ];
}

const SPREADS: (keyof Spread)[] = [
  "standing",
  "crouching",
  "crouchWalking",
  "walking",
  "running",
  "jumping",
];

/** how fast a mouse button shoots, and how far from the middle */
export function buttonFacts(t: Translate, button: WeaponButton): Stat[] {
  const { zoom = [], speed, burst, spread } = button;
  return [
    ...(zoom.length > 0
      ? [
          {
            id: "zoom",
            name: t("n_zoom"),
            value: valueText(t, zoom, { key: "zoom", unit: "times" }),
          },
        ]
      : []),
    ...factOf(t, "speed", speed, "metresPerSecond"),
    ...factOf(t, "fireRate", button.fireRate, "shotsPerSecond"),
    ...factOf(t, "fireRateMost", button.fireRateMost, "shotsPerSecond"),
    ...factOf(t, "fireRateMostAfter", button.fireRateMostAfter, "seconds"),
    ...factOf(t, "burst.shots", burst?.shots),
    ...factOf(t, "burst.fireRate", burst?.fireRate, "shotsPerSecond"),
    ...factOf(t, "burst.pause", burst?.pause, "seconds"),
    ...SPREADS.flatMap((way) => factOf(t, `spread.${way}`, spread?.[way], "degrees")),
  ];
}

/** what an ability costs and how it comes back, then what it does. One that is not bought has no price: its free
 *  charges say so */
export const abilityFacts = (t: Translate, ability: Ability): Stat[] => [
  ...factOf(t, "price", ability.price || null, "credits"),
  ...factOf(t, "points", ability.points),
  ...factOf(t, "charges", ability.charges),
  ...factOf(t, "free", ability.free || null),
  ...factOf(t, "cooldown", ability.cooldown, "seconds"),
  ...factOf(t, "kills", ability.kills),
  ...(ability.numbers ?? []).map(({ key, name, value, unit }) => ({
    id: key,
    ...numberName(t, { key, name }),
    value: amountText(t, value, unit),
  })),
];

/** the groups of rules, with what most of their numbers are */
const RULE_UNITS: Record<string, Unit> = {
  money: "credits",
  rounds: "seconds",
  spike: "seconds",
  speed: "metresPerSecond",
  ultimatePoints: "count",
};

/** and those that are something else */
const OTHER_UNITS: Partial<Record<string, Unit>> = {
  "rounds.perHalf": "count",
  "rounds.roundsToWin": "count",
  "rounds.killsToWin": "count",
  "rounds.levelsToWin": "count",
  "spike.defuseReach": "metres",
  "spike.radius": "metres",
  "spike.damage": "damage",
};

/** how the makers call what takes time */
const TAKES_TIME = /time|duration|delay|after|respawn/i;

/** the unit of a rule. One that came later counts something when its name does not say that it takes time */
function unitOf(t: Translate, group: string, rule: string) {
  const key = `${group}.${rule}`;
  const unit = OTHER_UNITS[key] ?? RULE_UNITS[group];
  const isTold = unit !== "seconds" || TAKES_TIME.test(rule) || ownText(t, `n_${key}`);
  return isTold ? unit : "count";
}

function ruleText(t: Translate, value: number | number[], unit: Unit) {
  const values = [value].flat();
  const write = (one: number) =>
    unit === "seconds" ? clockText(t, one) : amountText(t, one, unit);
  return values.length > 0 ? values.map(write).join(" / ") : NONE;
}

/** what a round brings in the order in which people think of it; the files have the losses last */
const FIRST_RULES = ["start", "win", "loss", "survivedLoss"];

const placeOf = (rule: string) =>
  FIRST_RULES.includes(rule) ? FIRST_RULES.indexOf(rule) : FIRST_RULES.length;

/** a group of rules: ("money", the money of a normal match) */
export const ruleFacts = (t: Translate, group: string, rules: RuleValues = {}): Stat[] =>
  sortedRules(rules).map(([rule, value]) => {
    const key = `${group}.${rule}`;
    return {
      id: key,
      ...numberName(t, { key, name: spelledOut(rule) }),
      value: ruleText(t, value, unitOf(t, group, rule)),
    };
  });

const sortedRules = (rules: RuleValues) =>
  Object.entries(rules).sort(([one], [other]) => placeOf(one) - placeOf(other));

export const shieldFacts = (t: Translate, shield: ShieldRule): Stat[] => [
  ...factOf(t, "shields.price", shield.price, "credits"),
  ...factOf(t, "shields.amount", shield.amount),
  ...factOf(t, "shields.takes", shield.takes, "percent"),
  ...factOf(t, "shields.store", shield.store),
  ...factOf(t, "shields.refillAfter", shield.refillAfter, "seconds"),
  ...factOf(t, "shields.refillPerSecond", shield.refillPerSecond),
];
