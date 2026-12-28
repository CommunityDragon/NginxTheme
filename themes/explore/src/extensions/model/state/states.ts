// What a skin shows only while something is so: Ahri's orb while she holds it, a glow that goes out when
// she goes home. The game writes each of these states as a tree of conditions. The viewer's champion
// stands on her own, with every spell learned and nothing cast, and does what the animation shows.
import { nameHash } from "./effects/names.ts";
import { field, listField, textField } from "./materials/material.ts";
import type { BinJson } from "./skin.ts";

/** what the conditions can ask about the model */
export interface Situation {
  /** the name of its animation, "" for none */
  clip: string;
  /** seconds into it, and how long it is */
  time: number;
  duration: number;
  /** whether a part is on, by its name's number, before any state changes it */
  isShown(part: number): boolean;
}

/** an effect, the joint it is on, "" for the model itself, and the joint its beams go to */
export interface StateEffect {
  key: string;
  joint: string;
  target: string;
  scale: number;
}

export interface SkinState {
  holds(now: Situation): boolean;
  effects: StateEffect[];
  /** the parts it shows and hides, by their names' numbers */
  shown: Set<number>;
  hidden: Set<number>;
}

type Condition = (now: Situation) => boolean;
type Amount = (now: Situation) => number;

const always: Condition = () => true;
const never: Condition = () => false;

/** the states of a skin, and first what it always has */
export function readStates(bin: BinJson, character: string): SkinState[] {
  return Object.values(bin).flatMap((object) => {
    const idle = listField(object, "idleParticlesEffects");
    const states = listField(object, "PersistentEffectConditions").map((state) => {
      // whose effect it is, and who made it: here both are the champion
      const conditions = ["OwnerCondition", "SourceCondition"]
        .map((name) => field(state, name))
        .filter((driver) => driver !== undefined && driver !== null)
        .map((driver) => conditionOf(driver, character));
      return {
        holds: all(conditions),
        effects: listField(state, "PersistentVfxs").filter(isOnModel).map(readEffect),
        shown: numbersOf(listField(state, "SubmeshesToShow")),
        hidden: numbersOf(listField(state, "SubmeshesToHide")),
      };
    });

    const standing = { holds: always, shown: new Set<number>(), hidden: new Set<number>() };
    return idle.length > 0 ? [{ ...standing, effects: idle.map(readEffect) }, ...states] : states;
  });
}

/** the parts as the states that hold leave them */
export const isShownIn = (states: SkinState[], part: number, isShown: boolean) =>
  (isShown || states.some(({ shown }) => shown.has(part))) &&
  !states.some(({ hidden }) => hidden.has(part));

const isOnModel = (effect: unknown) => field(effect, "AttachToCamera") !== true;

const readEffect = (effect: unknown): StateEffect => ({
  key: textField(effect, "effectKey"),
  joint: textField(effect, "boneName"),
  target: textField(effect, "targetBoneName"),
  scale: Number(field(effect, "scale") ?? 1),
});

const numbersOf = (names: unknown[]) => new Set(names.map(String).map(nameHash));

const all =
  (conditions: Condition[]): Condition =>
  (now) =>
    conditions.every((condition) => condition(now));

const some =
  (conditions: Condition[]): Condition =>
  (now) =>
    conditions.some((condition) => condition(now));

/** one that asks for something the viewer has no answer to does not hold */
function conditionOf(driver: unknown, character: string): Condition {
  const inner = (name: string) => conditionOf(field(driver, name), character);
  const list = () => listField(driver, "mDrivers").map((one) => conditionOf(one, character));
  switch (textField(driver, "__type")) {
    case "AllTrueMaterialDriver":
      return all(list());
    case "OneTrueMaterialDriver":
      return some(list());
    case "NotMaterialDriver": {
      const condition = inner("mDriver");
      return (now) => !condition(now);
    }
    case "DelayedBoolMaterialDriver":
      return delayed(driver, inner("mBoolDriver"));
    case "FloatComparisonMaterialDriver":
      return comparison(driver, character);
    case "HasBuffDynamicMaterialBoolDriver": {
      // the game has buffs of its own for a champion who only stands there
      const buff = textField(driver, "Spell") || textField(driver, "mScriptName");
      return /idle/i.test(buff) ? always : never;
    }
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
      const spell = `spell${Number(field(driver, "SpellSlot") ?? 0) + 1}`;
      return ({ clip }) => clip.toLowerCase().startsWith(spell);
    }
    default:
      return never;
  }
}

/** a state that starts some time after its animation */
function delayed(driver: unknown, condition: Condition): Condition {
  const isOfClip = /IsAnimationPlaying/.test(textField(field(driver, "mBoolDriver"), "__type"));
  const wait = isOfClip ? Number(field(driver, "mDelayOn") ?? 0) : 0;
  return (now) => now.time >= wait && condition(now);
}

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
  const compare = COMPARISONS[Number(field(driver, "mOperator") ?? 0)] ?? (() => false);
  const one = amountOf(field(driver, "mValueA"), character);
  const other = amountOf(field(driver, "mValueB"), character);
  return (now) => compare(one(now), other(now));
}

/** NaN, which no comparison holds for, when the viewer cannot know */
function amountOf(driver: unknown, character: string): Amount {
  switch (textField(driver, "__type")) {
    case "FloatLiteralMaterialDriver": {
      const value = Number(field(driver, "mValue") ?? 0);
      return () => value;
    }
    case "BuffCounterDynamicMaterialFloatDriver":
    case "VelocityDynamicMaterialFloatDriver":
      return () => 0;
    case "AnimationFractionDynamicMaterialFloatDriver": {
      const name = nameHash(textField(driver, "mAnimationName"));
      return ({ clip, time, duration }) =>
        nameHash(clip) === name && duration > 0 ? time / duration : 0;
    }
    case "LerpMaterialDriver": {
      const condition = conditionOf(field(driver, "mBoolDriver"), character);
      const rise = Number(field(driver, "mTurnOnTimeSec") ?? 0);
      return (now) => (condition(now) ? Math.min(1, now.time / Math.max(rise, 0.001)) : 0);
    }
    case "FloatGraphMaterialDriver": {
      const amount = amountOf(field(driver, "driver"), character);
      const graph = field(driver, "graph");
      const [times, values] = ["times", "values"].map((name) => listField(graph, name).map(Number));
      return (now) => onGraph(times, values, amount(now));
    }
    default:
      return () => Number.NaN;
  }
}

/** the value of a line through points */
function onGraph(times: number[], values: number[], at: number) {
  const next = times.findIndex((time) => time > at);
  if (next <= 0) {
    return (next === 0 ? values[0] : values.at(-1)) ?? Number.NaN;
  }
  const share = (at - times[next - 1]) / (times[next] - times[next - 1]);
  return values[next - 1] + (values[next] - values[next - 1]) * share;
}
