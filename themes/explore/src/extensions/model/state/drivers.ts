// The game's "drivers": small trees that say whether something is so (a condition) or how much of it
// there is (an amount) while a champion does what it does. A skin's states (states.ts) and materials
// (materials/material.ts) hang on them. The viewer's champion stands on its own, with every spell
// learned and nothing cast, in the first form of its skin, and does what the animation shows.
import { nameHash } from "../../../lib/scene/name-hash.ts";
import { field, listField, numberField, textField } from "./fields.ts";

/** what the drivers can ask about the model */
export interface Situation {
  /** the name of its animation, "" for none */
  clip: string;
  /** seconds into it, and how long it is */
  time: number;
  duration: number;
  /** seconds since the model came, whatever the animation */
  clock: number;
  /** whether a part is on, by its name's number, before any state changes it */
  isShown(part: number): boolean;
}

/** a champion that does nothing at all */
export const AT_REST: Situation = {
  clip: "",
  time: 0,
  duration: 0,
  clock: 0,
  isShown: () => false,
};

export type Condition = (now: Situation) => boolean;
/** one number, or the four of a colour; not a number (NaN) where the viewer cannot know */
export type Amount = (now: Situation) => number[];

/** the conditions that ask for nothing are these two, so that they can be told from the others */
export const always: Condition = () => true;
export const never: Condition = () => false;

export function all(conditions: Condition[]): Condition {
  if (conditions.includes(never)) {
    return never;
  }
  return conditions.every((condition) => condition === always)
    ? always
    : (now) => conditions.every((condition) => condition(now));
}

function some(conditions: Condition[]): Condition {
  if (conditions.includes(always)) {
    return always;
  }
  return conditions.every((condition) => condition === never)
    ? never
    : (now) => conditions.some((condition) => condition(now));
}

function not(condition: Condition): Condition {
  if (condition === always || condition === never) {
    return condition === always ? never : always;
  }
  return (now) => !condition(now);
}

/** part names as their numbers */
export const numbersOf = (names: unknown[]) => new Set(names.map(String).map(nameHash));

// ---- conditions ----

/** one that asks for something the viewer has no answer to does not hold. `character` is whose model it
 *  is, "" when that does not matter */
export function conditionOf(driver: unknown, character = ""): Condition {
  const inner = (name: string) => conditionOf(field(driver, name), character);
  const list = () => listField(driver, "mDrivers").map((one) => conditionOf(one, character));
  switch (textField(driver, "__type")) {
    case "AllTrueMaterialDriver":
      return all(list());
    case "OneTrueMaterialDriver":
      return some(list());
    case "NotMaterialDriver":
      return not(inner("mDriver"));
    case "DelayedBoolMaterialDriver":
      return delayed(driver, inner("mBoolDriver"));
    case "FixedDurationTriggeredBoolDriver":
      return brief(inner("mBoolDriver"), numberField(driver, "mCustomDuration", 0));
    case "FloatComparisonMaterialDriver":
      return comparison(driver, character);
    case "HasBuffDynamicMaterialBoolDriver": {
      // the game has buffs of its own for a champion who only stands there
      const buff = textField(driver, "Spell") || textField(driver, "mScriptName");
      return /idle/i.test(buff) ? always : never;
    }
    case "HasGearDynamicMaterialBoolDriver":
      return numberField(driver, "mGearIndex", 0) === 0 ? always : never;
    case "SubmeshVisibilityBoolDriver":
      return partCondition(driver);
    // HasUnitTagBoolDriver and IsChampionNameBoolDriver, whose names the exporter does not know
    case "{18278f59}":
    case "LearnedSpellDynamicMaterialBoolDriver":
      return always;
    case "{635d04b7}": {
      const name = textField(driver, "championName").split("/").at(-1) ?? "";
      return name.toLowerCase() === character.toLowerCase() ? always : never;
    }
    default:
      return clipCondition(driver);
  }
}

/** the ones that ask what the champion does: the animation tells */
function clipCondition(driver: unknown): Condition {
  switch (textField(driver, "__type")) {
    case "IsAnimationPlayingDynamicMaterialBoolDriver": {
      const names = numbersOf(listField(driver, "mAnimationNames"));
      return ({ clip }) => names.has(nameHash(clip));
    }
    case "IsMovingBoolDriver":
      return ({ clip }) => /^run/i.test(clip);
    case "IsAttackingBoolDriver":
      return ({ clip }) => /^(attack|crit)/i.test(clip);
    case "IsDeadDynamicMaterialBoolDriver":
      return ({ clip }) => /^death/i.test(clip);
    case "IsCastingBoolDriver": {
      const slot = field(driver, "SpellSlot");
      const spell = slot === undefined ? "spell" : `spell${Number(slot) + 1}`;
      return ({ clip }) => clip.toLowerCase().startsWith(spell);
    }
    default:
      return never;
  }
}

/** one that starts some time after its animation */
function delayed(driver: unknown, condition: Condition): Condition {
  const isOfClip = /IsAnimationPlaying/.test(textField(field(driver, "mBoolDriver"), "__type"));
  const wait = isOfClip ? numberField(driver, "mDelayOn", 0) : 0;
  return wait > 0 ? (now) => now.time >= wait && condition(now) : condition;
}

/** one that only holds for the first seconds after it came true */
const brief = (condition: Condition, seconds: number): Condition =>
  condition === always || condition === never
    ? never
    : (now) => condition(now) && !holdsAtRest(condition, now) && now.time < seconds;

/** without its animation. What holds then has long done so, and does not start with the animation */
const holdsAtRest = (condition: Condition, now: Situation) => condition({ ...now, clip: "" });

function partCondition(driver: unknown): Condition {
  const parts = [...numbersOf(listField(driver, "Submeshes"))];
  const wanted = field(driver, "VISIBLE") !== false;
  const isAnyEnough = field(driver, "AnySubmesh") !== false;
  return ({ isShown }) => {
    const isSo = (part: number) => isShown(part) === wanted;
    return isAnyEnough ? parts.some(isSo) : parts.every(isSo);
  };
}

/** by the number the game has for each */
const COMPARISONS: ((one: number, other: number) => boolean)[] = [
  (one, other) => one === other,
  (one, other) => one > other,
  (one, other) => one >= other,
  (one, other) => one < other,
  (one, other) => one <= other,
];

function comparison(driver: unknown, character: string): Condition {
  const compare = COMPARISONS[numberField(driver, "mOperator", 0)] ?? (() => false);
  const one = amountOf(field(driver, "mValueA"), character);
  const other = amountOf(field(driver, "mValueB"), character);
  return (now) => compare(one(now)[0], other(now)[0]);
}

// ---- amounts ----

const unknown: Amount = () => [Number.NaN];

const constant =
  (value: number[]): Amount =>
  () =>
    value;

/** whether an amount or a condition changes on its own, with no animation playing */
export const isTimed = (driver: unknown) => JSON.stringify(driver).includes('"TimeMaterialDriver"');

export function amountOf(driver: unknown, character = ""): Amount {
  const inner = (name: string) => amountOf(field(driver, name), character);
  const color = (name: string, usual: number[]) => rowField(driver, name, usual);
  switch (textField(driver, "__type")) {
    case "FloatLiteralMaterialDriver":
      return constant([numberField(driver, "mValue", 0)]);
    case "Float4LiteralMaterialDriver":
      return constant(color("value", [1, 0, 0, 0]));
    case "SpecificColorMaterialDriver":
      return constant(color("mColor", [1, 0, 0, 1]));
    case "SwitchMaterialDriver":
    case "BlendingSwitchMaterialDriver":
      return picked(driver, character);
    case "LerpMaterialDriver":
    case "LerpVec4LogicDriver":
    case "ColorChooserMaterialDriver":
      return between(driver, character);
    case "FloatGraphMaterialDriver":
      return onGraph(field(driver, "graph"), inner("driver"));
    case "ColorGraphMaterialDriver":
      return onGraph(field(driver, "colors"), inner("driver"));
    case "MaxMaterialDriver":
    case "MinMaterialDriver": {
      const pick = textField(driver, "__type").startsWith("Max") ? Math.max : Math.min;
      const list = listField(driver, "mDrivers").map((one) => amountOf(one, character));
      return (now) => [pick(...list.map((amount) => amount(now)[0]))];
    }
    default:
      return sumOf(driver, inner);
  }
}

/** the amounts that are worked out from the clock, the animation or another amount */
function sumOf(driver: unknown, inner: (name: string) => Amount): Amount {
  const number = (name: string, usual: number) => numberField(driver, name, usual);
  switch (textField(driver, "__type")) {
    case "BuffCounterDynamicMaterialFloatDriver":
    case "VelocityDynamicMaterialFloatDriver":
      return constant([0]);
    case "AnimationFractionDynamicMaterialFloatDriver": {
      const name = nameHash(textField(driver, "mAnimationName"));
      return ({ clip, time, duration }) => [
        nameHash(clip) === name && duration > 0 ? time / duration : 0,
      ];
    }
    case "TimeMaterialDriver": {
      const loop = number("LoopDuration", 0);
      const whole = field(driver, "LoopTimeAsFraction") === false ? 1 : loop;
      return ({ clock }) => [loop > 0 ? (clock % loop) / whole : clock];
    }
    case "SineMaterialDriver": {
      const [frequency, scale, bias] = [
        number("mFrequency", 1),
        number("mScale", 1),
        number("mBias", 0),
      ];
      const angle = inner("mDriver");
      return (now) => [Math.sin(angle(now)[0] * frequency) * scale + bias];
    }
    case "RemapFloatMaterialDriver": {
      const [from, to] = [number("mMinValue", 0), number("mMaxValue", 1)];
      const [low, high] = [number("mOutputMinValue", 0), number("mOutputMaxValue", 1)];
      const amount = inner("mDriver");
      return (now) => [low + (high - low) * shareOf(amount(now)[0], from, to)];
    }
    // MathAddFloatDriver and MathMultiplyFloatDriver, whose names the exporter does not know
    case "{5b2fdd66}": {
      const [value, more] = [inner("value"), inner("add")];
      return (now) => [value(now)[0] + more(now)[0]];
    }
    case "{ef339ef9}": {
      const [value, times] = [inner("value"), inner("multiplier")];
      return (now) => [value(now)[0] * times(now)[0]];
    }
    default:
      return unknown;
  }
}

/** how far a number is from one end to the other, 0 to 1 */
function shareOf(value: number, from: number, to: number) {
  if (from === to) {
    return value >= to ? 1 : 0;
  }
  return Math.min(1, Math.max(0, (value - from) / (to - from)));
}

function rowField(object: unknown, name: string, usual: number[]) {
  const row = listField(object, name).map(Number);
  return row.length > 0 ? row : usual;
}

/** the first one whose condition holds, or what there is without any */
function picked(driver: unknown, character: string): Amount {
  const choices = listField(driver, "mElements")
    .map((element) => ({
      holds: conditionOf(field(element, "mCondition"), character),
      amount: amountOf(field(element, "mValue"), character),
    }))
    .filter(({ holds }) => holds !== never);
  const rest = amountOf(field(driver, "mDefaultValue"), character);
  return (now) => (choices.find(({ holds }) => holds(now))?.amount ?? rest)(now);
}

/** one of two values, and on the way from one to the other after its animation started */
function between(driver: unknown, character: string): Amount {
  const kind = textField(driver, "__type");
  const holds = conditionOf(field(driver, "mBoolDriver") ?? field(driver, "BoolDriver"), character);
  if (kind === "ColorChooserMaterialDriver") {
    const [on, off] = [
      rowField(driver, "mColorOn", [1, 0, 0, 1]),
      rowField(driver, "mColorOff", [0, 0, 1, 1]),
    ];
    return (now) => (holds(now) ? on : off);
  }

  const isRow = kind === "LerpVec4LogicDriver";
  const start = isRow ? "" : "m";
  const on = isRow
    ? rowField(driver, "OnValue", [1, 1, 1, 1])
    : [numberField(driver, "mOnValue", 1)];
  const off = isRow
    ? rowField(driver, "OffValue", [0, 0, 0, 1])
    : [numberField(driver, "mOffValue", 0)];
  const rise = numberField(driver, `${start}TurnOnTimeSec`, 1);
  const fall = numberField(driver, `${start}TurnOffTimeSec`, 1);
  return (now) => {
    const isOn = holds(now);
    const isNew = isOn !== holdsAtRest(holds, now);
    const share = isNew ? shareOf(now.time, 0, isOn ? rise : fall) : 1;
    return isOn ? mixed(off, on, share) : mixed(on, off, share);
  };
}

const mixed = (from: number[], to: number[], share: number) =>
  to.map((value, i) => from[i] + (value - from[i]) * share);

/** a line through points, one or four numbers each */
function onGraph(graph: unknown, amount: Amount): Amount {
  const times = listField(graph, "times").map(Number);
  const rows = listField(graph, "values").map((value) => [value].flat().map(Number));
  if (rows.length === 0) {
    return unknown;
  }
  return (now) => {
    const [at] = amount(now);
    if (Number.isNaN(at)) {
      return [at];
    }
    const next = times.findIndex((time) => time > at);
    if (next <= 0) {
      return next === 0 ? rows[0] : rows[rows.length - 1];
    }
    return mixed(rows[next - 1], rows[next], shareOf(at, times[next - 1], times[next]));
  };
}
