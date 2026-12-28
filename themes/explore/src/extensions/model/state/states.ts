// What a skin shows only while something is so: Ahri's orb while she holds it, a glow that goes out when
// she goes home. The game writes each of these states as a tree of conditions (drivers.ts).
import {
  all,
  always,
  conditionOf,
  numbersOf,
  type Situation,
} from "../../../lib/character/drivers.ts";
import { field, listField, numberField, textField } from "../../../lib/character/fields.ts";
import type { BinJson } from "../../../lib/character/skin.ts";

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
  scale: numberField(effect, "scale", 1),
});
