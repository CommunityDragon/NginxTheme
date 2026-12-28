// What shows of a map. One file holds several versions of it: Summoner's Rift as each dragon changes it
// and with each shape of the baron's pit, a TFT arena before and after it levels up (arena.ts). A mesh
// says in which layers it is, a bit each, and may name a rule besides.
import { nameHash } from "../../../lib/scene/name-hash.ts";
import { type ArenaVersion, arenaVersions, isInArena } from "./arena.ts";
import type { MapGeometry, MapMesh } from "./mapgeo.ts";
import { passes } from "./materials.ts";
import type { Presence } from "./placements.ts";
import type { Piece } from "./renderer.ts";

/** the versions that show now */
export interface Layers {
  /** the layer's bit */
  layer: number;
  /** the baron's pit, a bit too */
  pit: number;
}

/** says whether something shows */
export type Rule = (now: Layers) => boolean;

/** something to pick, with the name of its text in i18n/ */
export interface Option {
  bit: number;
  text: string;
}

/** what a map lets the visitor pick; a list is empty when it has one version only */
export interface Choices {
  layers: Option[];
  pits: Option[];
  /** what shows when the visitor has picked nothing */
  start: Layers;
  /** a TFT arena's versions, undefined for the other maps */
  arena?: ArenaVersion[];
}

const RIFT_LAYERS: Option[] = [
  { bit: 1, text: "base" },
  { bit: 2, text: "infernal" },
  { bit: 4, text: "mountain" },
  { bit: 8, text: "ocean" },
  { bit: 16, text: "cloud" },
  { bit: 32, text: "hextech" },
  { bit: 64, text: "chemtech" },
];

const PITS: Option[] = [
  { bit: 1, text: "pit_base" },
  { bit: 2, text: "pit_walled" },
  { bit: 4, text: "pit_tunnel" },
  { bit: 8, text: "pit_upgraded" },
];

/** the layer a match on the Rift starts in */
const FIRST_LAYER = 1;
/** what a mesh does when the layer changes; the bushes leave when they are not in the new one */
const Change = { stays: 0, leaves: 1 };

/** the rules' classes, by the hash of their names: nobody knows all of these names yet */
const LAYER_RULE = 0xc406a533;
const PIT_RULE = 0xec733fe2;
const SWITCH_RULE = 0xe07edfa4;

/** how a rule made of others puts them together */
const Mode = { all: 0, any: 1, none: 3 };

interface RuleJson {
  __type?: string;
  DefaultVisible?: boolean;
  Parents?: string[];
  ParentMode?: number;
  [field: string]: unknown;
}

/** the map's rules by the hash meshes name them with */
export function readRules(bin: Record<string, unknown>): Map<number, Rule> {
  const rules = new Map<number, Rule>();
  for (const [key, value] of Object.entries(bin)) {
    const json = value as RuleJson | null;
    const rule = json?.__type ? readRule(json, rules) : undefined;
    if (rule) {
      rules.set(nameHash(key), rule);
    }
  }
  return rules;
}

function readRule(json: RuleJson, rules: Map<number, Rule>): Rule | undefined {
  switch (nameHash(json.__type ?? "")) {
    case LAYER_RULE: {
      const bits = bitsOf(json);
      return ({ layer }) => (layer & bits) !== 0;
    }
    case PIT_RULE: {
      const bits = bitsOf(json);
      return ({ pit }) => (pit & bits) !== 0;
    }
    case SWITCH_RULE: {
      // the game flips these during a match
      const isOn = json.DefaultVisible !== false;
      return () => isOn;
    }
    case nameHash("MutatorMapVisibilityController"):
      // for an event: the Worlds trophies, the Hall of Legends
      return () => false;
    case nameHash("ChildMapVisibilityController"): {
      const parents = (json.Parents ?? []).map(nameHash);
      const holds = (now: Layers) => (parent: number) => rules.get(parent)?.(now) ?? true;
      return (now) => {
        const isShown = holds(now);
        if (json.ParentMode === Mode.none) {
          return !parents.some(isShown);
        }
        return json.ParentMode === Mode.any ? parents.some(isShown) : parents.every(isShown);
      };
    }
    default:
      return undefined;
  }
}

/** the one number a rule has: its field's name is not known */
const bitsOf = (json: RuleJson) =>
  Number(Object.values(json).find((value) => typeof value === "number") ?? 0);

/** "map22" is TFT's: its layers have another meaning */
export const isArena = (path: string) => /(^|\/)map22\//i.test(path);

/** what there is to pick on a map */
export function choicesOf(
  geometry: MapGeometry,
  pieces: Piece[],
  rules: Map<number, Rule>,
  path: string,
): Choices {
  if (isArena(path)) {
    const arena = arenaVersions(geometry, pieces);
    const texts = ["arenaStart", "arenaLater"];
    return {
      layers: arena.length > 1 ? arena.map(({ bits }, i) => ({ bit: bits, text: texts[i] })) : [],
      pits: [],
      start: { layer: arena[0].bits, pit: 1 },
      arena,
    };
  }

  const ground = [...new Set(pieces.map(({ mesh }) => mesh))].filter(
    ({ change }) => change !== Change.leaves,
  );
  /** the options that bring something new, with the first. Many maps keep the bushes of a dragon's
   *  version, or the holes where its ground would go, without the version itself */
  const useful = (options: Option[], layersFor: (bit: number) => Layers) => {
    const [first, ...others] = options;
    const start = layersFor(first.bit);
    const found = others.filter(({ bit }) =>
      ground.some(
        (mesh) => isMeshShown(mesh, rules, layersFor(bit)) && !isMeshShown(mesh, rules, start),
      ),
    );
    return found.length > 0 ? [first, ...found] : [];
  };
  return {
    layers: useful(RIFT_LAYERS, (layer) => ({ layer, pit: 1 })),
    pits: useful(PITS, (pit) => ({ layer: 1, pit })),
    start: { layer: 1, pit: 1 },
  };
}

/** says which pieces show in these layers */
export function whatShows({ arena }: Choices, rules: Map<number, Rule>, now: Layers) {
  if (!arena) {
    return ({ mesh }: Piece) => isMeshShown(mesh, rules, now);
  }
  const { bits, written } = arena.find((version) => version.bits === now.layer) ?? arena[0];
  return ({ mesh, material }: Piece) =>
    isInArena(mesh, bits) && passes(material.mask, written) && isRuled(mesh, rules, now);
}

/** the number that is written all over a map in these layers, which effects may look at */
export const writtenIn = ({ arena = [] }: Choices, now: Layers) =>
  arena.find((version) => version.bits === now.layer)?.written ?? 0;

/** says which of the things on the map stand there in these layers */
export const whoStands =
  (rules: Map<number, Rule>, now: Layers) =>
  ({ layers, rule }: Presence) =>
    (layers & now.layer) !== 0 && isRuled({ rule }, rules, now);

function isMeshShown(mesh: MapMesh, rules: Map<number, Rule>, now: Layers) {
  // the ground of the first layer stays under every dragon's version, unless a rule takes it away
  const isAlways = mesh.change === Change.stays && (mesh.layers & FIRST_LAYER) !== 0;
  return (isAlways || (mesh.layers & now.layer) !== 0) && isRuled(mesh, rules, now);
}

const isRuled = ({ rule }: Pick<MapMesh, "rule">, rules: Map<number, Rule>, now: Layers) =>
  rules.get(rule)?.(now) ?? true;
