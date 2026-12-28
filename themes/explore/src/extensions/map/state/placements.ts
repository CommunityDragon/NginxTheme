// Finds what stands on a map: turrets, monsters, shopkeepers, animals, the figures round a TFT arena. A
// map's .materials.bin.json says of each which character and skin it is, and where. In the space of the
// game's files, like the map's own shape.
import { field, listField, numberField, textField } from "../../../lib/character/fields.ts";
import type { Matrix } from "../../../lib/scene/matrix.ts";
import { nameHash } from "../../../lib/scene/name-hash.ts";

/** when something is on the map */
export interface Presence {
  /** the layers it is in, a bit each, and the rule it follows besides, as meshes have them (layers.ts) */
  layers: number;
  rule: number;
}

export interface Placement extends Presence {
  /** the character's folder: "sru_baron" */
  character: string;
  skin: number;
  /** the animation it plays, "" for the character's own */
  idle: string;
  world: Matrix;
}

/** what a mesh without a rule has */
const NO_RULE = "{00000000}";

/** in every layer */
const ALL_LAYERS = 255;
/** the game's number for an animal or a banner among the other things it calls a map object */
const LEVEL_PROP = 10;

/** the dragons wait beside the map until it is their turn */
const DRAGON = /^sru_dragon(_(air|chemtech|earth|elder|fire|hextech|water))?$/;
/** where the one whose turn it is comes up */
const DRAGON_CAMP = "DragonCamp";

/** the dragon of each layer. A match starts with any of them: the first layer has the infernal one */
const DRAGONS: [string, number][] = [
  ["sru_dragon_fire", 1 | 2],
  ["sru_dragon_earth", 4],
  ["sru_dragon_water", 8],
  ["sru_dragon_air", 16],
  ["sru_dragon_hextech", 32],
  ["sru_dragon_chemtech", 64],
];

const BARON = "sru_baron";
/** they are in the baron's pit before the baron comes */
const EARLY_GUESTS = new Set(["sru_horde", "sru_riftherald"]);

/** everything a map's file puts somewhere */
export const itemsOf = (bin: Record<string, unknown>): unknown[] =>
  Object.values(bin).flatMap((object) =>
    Object.values((field(object, "items") as Record<string, unknown> | undefined) ?? {}),
  );

export function readPlacements(bin: Record<string, unknown>): Placement[] {
  const items = itemsOf(bin);
  const found = items.flatMap((item) => readPlacement(item) ?? []);
  const hasBaron = found.some(({ character }) => character === BARON);
  const standing = found.filter(
    ({ character }) => !DRAGON.test(character) && !(hasBaron && EARLY_GUESTS.has(character)),
  );
  return [...standing, ...dragonsOf(items, found)];
}

function readPlacement(item: unknown): Placement | undefined {
  const world = worldOf(item);
  const who = world && whoIs(item);
  return who && who.character !== "" ? { ...who, world, ...presenceOf(item) } : undefined;
}

export const presenceOf = (item: unknown): Presence => ({
  layers: numberField(item, "mVisibilityFlags", ALL_LAYERS),
  rule: nameHash(textField(item, "VisibilityController") || NO_RULE),
});

type Who = Pick<Placement, "character" | "skin" | "idle">;

/** which character something on the map is, undefined for what is none */
const whoIs = (item: unknown): Who | undefined => unitOf(item) ?? propOf(item) ?? animalOf(item);

/** a turret, a monster, a shopkeeper */
function unitOf(item: unknown): Who | undefined {
  const link = textField(field(item, "Character"), "Skin");
  return link
    ? {
        ...characterAt(link),
        idle: textField(field(item, "CharacterMesh"), "IdleAnimationName"),
      }
    : undefined;
}

/** a figure beside a TFT arena, or a poro */
function propOf(item: unknown): Who | undefined {
  const character = textField(item, "PropName").toLowerCase();
  return character
    ? {
        character,
        skin: numberField(item, "SkinID", 0),
        idle: textField(item, "IdleAnimationName"),
      }
    : undefined;
}

/** all there is of an animal is its name, "LevelProp_sru_snail3"; a banner has one like it */
function animalOf(item: unknown): Who | undefined {
  const [, name = ""] = /^LevelProp_(\w+?)\d*$/.exec(textField(item, "name")) ?? [];
  const isAnimal = numberField(item, "type", 0) === LEVEL_PROP && !/banner/i.test(name);
  return isAnimal
    ? {
        character: name.toLowerCase(),
        skin: numberField(item, "mapObjectSkinID", 0),
        idle: "",
      }
    : undefined;
}

/** "Characters/Turret/Skins/Skin3" as the character and its skin's number */
function characterAt(link: string) {
  const [, character = "", , skin = ""] = link.toLowerCase().split("/");
  return { character, skin: Number(skin.replace("skin", "")) || 0 };
}

/** the four rows of a place, which are the columns of ours */
export function worldOf(item: unknown): Matrix | undefined {
  const rows = listField(item, "transform");
  return rows.length === 4 ? Float32Array.from(rows.flat().map(Number)) : undefined;
}

/** puts the dragon of each layer in the pit, on a map that has one */
function dragonsOf(items: unknown[], found: Placement[]): Placement[] {
  const world = worldOf(items.find((item) => textField(item, "name") === DRAGON_CAMP));
  return DRAGONS.flatMap(([character, layers]) => {
    const waiting = found.find((candidate) => candidate.character === character);
    return world && waiting ? [{ ...waiting, world, layers }] : [];
  });
}
