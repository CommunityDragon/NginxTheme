// The numbers of a change as our changes files have them (/changes/…), written for a reader: "8 / 16 / 24",
// "30%", "12 s".

/** one changed number. `what` says of what: "cooldown", "stat.armor", "value.BaseDamage", "ratio.Damage.ap" */
export interface ChangedNumber {
  what: string;
  /** the stat it is multiplied with: "bonus ad" */
  by?: string;
  percent?: boolean;
  /** numbers; null where there was none, something else for a text or a recipe */
  from?: unknown;
  to?: unknown;
}

/** a number per champion level */
export const LEVELS = 18;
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
export function formatOf(change: ChangedNumber) {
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

export const numbersOf = (side: unknown) =>
  Array.isArray(side) ? side.filter((value) => typeof value === "number") : [];

/** one side of a change: "8 / 16 / 24", or "10 – 180" for a number per level */
export function written(change: ChangedNumber, side: unknown) {
  const { write, unit } = formatOf(change);
  const numbers = numbersOf(side);
  const after = unit === "s" ? " s" : unit;
  if (numbers.length === LEVELS) {
    return `${write(numbers[0])} – ${write(numbers[LEVELS - 1])}${after}`;
  }
  return numbers.map(write).join(" / ") + after;
}

/** all numbers of a side that `written` shortens, "" when it does not */
export function everyLevel(change: ChangedNumber, side: unknown) {
  const numbers = numbersOf(side);
  return numbers.length === LEVELS ? numbers.map(formatOf(change).write).join(" / ") : "";
}
