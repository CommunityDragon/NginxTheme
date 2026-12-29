// How a changed number is written: "8 / 16 / 24", "30%", "12 s", and what it is called.
import type { Translate } from "../../../lib/dict";
import { nameInChinese } from "./chinese.ts";
import type { Change, Entry } from "./files";
import { basisOfRule } from "./match-rules.ts";
import { nameOf } from "./names.ts";

/** a number per champion level */
const LEVELS = 18;
const PERCENT = 100;

/** stats that are shares of one: 0.25 is 25% */
const SHARES = /^stat\.(?:percent|flatCrit|critDamage$|attackSpeedRatio$)/;
/** stats written as percent already: 2.7 is 2.7% */
const PERCENTS = /^stat\.attackSpeedPerLevel$/;

/** Riot's names for values that are shares, when the number looks like one too */
const SHARE_NAMES =
  /(?:Percent|Ratio|Amp|Slow|Mod|Modifier|Multiplier|Reduction|Refund|Conversion|MoveSpeed|MS|AS|Healing|Lifesteal|Vamp|Pen)\w{0,12}$/;

const HIGHEST_SHARE = 3;
const SECONDS = /^(?:cooldown|recharge|channel|cast)$/;
const SECONDS_NAMES = /(?:Duration|Cooldown|CD)$/;

/** written per second in the files; the game shows them per 5 seconds */
const REGENERATION = /^stat\.(?:health|mana)Regen(?:PerLevel)?$/;
const REGENERATION_SECONDS = 5;

/** a number as a person writes it: no more than four digits that matter */
const DIGITS = 4;

const plain = (value: number) =>
  Number(value.toPrecision(DIGITS)).toLocaleString(window.CD.lang, { maximumFractionDigits: 4 });

/** how the numbers of a change are written, the same on both sides */
export function formatOf(change: Change) {
  const [kind, name = "", stat = ""] = change.what.split(".");
  const numbers = [change.from, change.to].flatMap((side) => numbersOf(side));
  const isShare =
    change.percent ||
    change.by !== undefined ||
    SHARES.test(change.what) ||
    (kind === "ratio" && !/^(?:number|level|per stack)/.test(stat)) ||
    (kind === "value" && SHARE_NAMES.test(name) && looksLikeShare(numbers));

  let unit = "";
  if (isShare || PERCENTS.test(change.what)) {
    unit = "%";
  } else if (SECONDS.test(change.what) || SECONDS_NAMES.test(name)) {
    unit = "s";
  }
  const perFive = REGENERATION.test(change.what) ? REGENERATION_SECONDS : 1;
  const factor = isShare ? PERCENT : perFive;
  return { write: (value: number) => plain(value * factor), unit };
}

const looksLikeShare = (numbers: number[]) =>
  numbers.some((value) => !Number.isInteger(value)) &&
  numbers.every((value) => Math.abs(value) <= HIGHEST_SHARE);

export const numbersOf = (side: Change["from"]) =>
  Array.isArray(side) ? side.filter((value) => typeof value === "number") : [];

/** one side of a change: "8 / 16 / 24", or "10 – 180" for a number per level */
export function written(change: Change, side: Change["from"]) {
  const { write, unit } = formatOf(change);
  const numbers = numbersOf(side);
  const after = unit === "s" ? " s" : unit;
  if (numbers.length === LEVELS) {
    return `${write(numbers[0])} – ${write(numbers[LEVELS - 1])}${after}`;
  }
  return numbers.map(write).join(" / ") + after;
}

/** all numbers of a side that `written` shortens, "" when it does not */
export function everyLevel(change: Change, side: Change["from"]) {
  const numbers = numbersOf(side);
  return numbers.length === LEVELS ? numbers.map(formatOf(change).write).join(" / ") : "";
}

/** what a card is called; Riot's name in the files is better than none: monsters have no other */
export const entryName = ({ name, key = "" }: Pick<Entry, "name" | "key">) =>
  nameOf(name) || spelledOut(key);

/** "BaseDamagePerTick" -> "Base damage per tick"; a run of capitals stays: "AP ratio" */
export function spelledOut(name: string) {
  const words = name
    .replace(/_/g, " ")
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-z])(\d)/g, "$1 $2")
    .trim()
    .split(/\s+/)
    .map((word, index) => (index > 0 && /^[A-Z][a-z]+$/.test(word) ? word.toLowerCase() : word));
  const [first = "", ...rest] = words;
  return [first.charAt(0).toUpperCase() + first.slice(1), ...rest].join(" ");
}

/** TFT writes +15% as a factor of 1.15 and as what that adds: "AttackSpeedMinusOne" is 0.15 */
const PLUS_ONE = /MinusOne$/;

/** a word of the extension's strings, or undefined when it has none for this key */
function known(t: Translate, key: string) {
  const text = t(key);
  return text === key ? undefined : text;
}

/** what a change is called: "Cooldown", "Base damage", "Total damage" */
export function labelOf(change: Change, t: Translate) {
  const [kind, riotName = ""] = change.what.split(".");
  const name = riotName.replace(PLUS_ONE, "");
  // a name nobody knows yet is a hash
  const spelled = name.startsWith("{") ? t("unnamed") : spelledOut(name);
  switch (kind) {
    case "stat":
      return known(t, `stat_${name}`) ?? spelled;
    case "value":
    case "ratio":
      return nameInChinese(name) ?? spelled;
    case "effect":
      return t("effect", { n: name });
    default:
      return known(t, `what_${kind}`) ?? spelledOut(kind);
  }
}

/** what the number goes with: "bonus attack damage", "at level 18", "levels 1 to 18" */
export function basisOf(change: Change, t: Translate) {
  const ofRule = basisOfRule(change, t);
  if (ofRule !== undefined) {
    return ofRule;
  }
  if (change.per === "star") {
    return t("perStar");
  }
  if (change.per === "units") {
    return t("withUnits", { n: (change.units ?? []).join(" / ") });
  }

  const stat = change.by ?? change.what.split(".")[2] ?? "";
  const isPerLevel = [change.from, change.to].some((side) => numbersOf(side).length === LEVELS);
  if (isPerLevel || stat.startsWith("levels")) {
    return t("perLevel");
  }
  const atLevel = /^level (\d+)/.exec(stat);
  if (atLevel) {
    return t("atLevel", { n: atLevel[1] });
  }

  // a second one in the same formula is counted: "ap2"
  const match = /^(?:(base|bonus) )?([a-zA-Z ]+?)\d*$/.exec(stat);
  if (!match || match[2] === "number" || match[2] === "stat") {
    return "";
  }
  const [, part, word] = match;
  const base = known(t, `by_${word.replace(" ", "_")}`) ?? word;
  return part ? t(`by_${part}`, { stat: base }) : base;
}
