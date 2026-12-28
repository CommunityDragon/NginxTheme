// Finds the effects of a map: its fires, waterfalls, dust and glows. A map's .materials.bin.json has both
// what each of them is and everywhere it plays. effects.ts plays them.
import { field, listField, textField } from "../../../lib/character/fields.ts";
import type { BinJson } from "../../../lib/character/skin.ts";
import { readStencil, type Stencil, StencilMode } from "../../../lib/effects/definition.ts";
import type { Matrix } from "../../../lib/scene/matrix.ts";
import { itemsOf, type Presence, presenceOf, worldOf } from "./placements.ts";

export interface PlacedEffect extends Presence {
  /** the name of its definition */
  system: string;
  world: Matrix;
  /** what its colours are multiplied with */
  tint: number[];
}

export interface MapEffects {
  placed: PlacedEffect[];
  /** what each of them is, by name, with the ones their particles carry */
  definitions: BinJson;
}

const EFFECT = "MapParticle";
const DEFINITION = "VfxSystemDefinitionData";

/** what the game shows only once something happened: the rubble of an inhibitor, a baron that is dead */
const LATER = /^(RUNETIMER|BARON_VFX)/i;

export function readPlacedEffects(bin: Record<string, unknown>): MapEffects {
  const isNeeded = (object: unknown) =>
    typeOf(object) === DEFINITION || field(object, "resourceMap") !== undefined;
  return {
    placed: itemsOf(bin).flatMap((item) => readEffect(item) ?? []),
    definitions: Object.fromEntries(Object.entries(bin).filter(([, object]) => isNeeded(object))),
  };
}

function readEffect(item: unknown): PlacedEffect | undefined {
  if (typeOf(item) !== EFFECT || !isThere(item)) {
    return undefined;
  }
  const world = worldOf(item);
  const system = textField(item, "system");
  const tint = listField(item, "colorModulate").map(Number);
  return world && system
    ? { system, world, tint: tint.length === 4 ? tint : [1, 1, 1, 1], ...presenceOf(item) }
    : undefined;
}

/** whether it plays from the start, in the map and not on the screen */
const isThere = (item: unknown) =>
  // while one dragon's ground turns into the next
  field(item, "Transitional") !== true &&
  field(item, "startDisabled") !== true &&
  field(item, "AttachToCamera") !== true &&
  !LATER.test(textField(item, "groupName"));

const typeOf = (object: unknown) => (object as { __type?: string } | undefined)?.__type;

/** says whether something of an effect can show where a number is written. An arena has the effects of all
 *  its versions at once, and most of their emitters look for the number of their own (arena.ts) */
export function readMasks(definitions: BinJson) {
  const stencils = new Map(
    Object.entries(definitions).map(([name, definition]) => [
      name,
      listField(definition, "complexEmitterDefinitionData").map(readStencil),
    ]),
  );
  /** what the effects write themselves may be anywhere */
  const own = new Set(
    [...stencils.values()]
      .flat()
      .filter(({ mode }) => mode === StencilMode.write || mode === StencilMode.writeOutside)
      .map(({ number }) => number),
  );
  const canShow = ({ mode, number }: Stencil, written: number) =>
    mode === 0 || own.has(number) || (mode === StencilMode.inside) === (number === written);
  return ({ system }: PlacedEffect, written: number) => {
    const all = stencils.get(system) ?? [];
    return all.length === 0 || all.some((stencil) => canShow(stencil, written));
  };
}

/** how much larger than its definition an effect is */
export function scaleOf({ world }: PlacedEffect) {
  const axes = [0, 4, 8].map((at) => Math.hypot(world[at], world[at + 1], world[at + 2]));
  return Math.cbrt(axes[0] * axes[1] * axes[2]);
}
