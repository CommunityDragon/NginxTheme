// Fetches a map: its shape and its materials. The pictures come after it (pictures.ts).
import type { Downloads } from "../../../lib/scene/downloads.ts";
import { MAPS_FOLDER } from "./address.ts";
import type { Ground } from "./flight.ts";
import type { Grass } from "./grass.ts";
import { boardOf, boxOf, groundOf } from "./ground.ts";
import { type Choices, choicesOf, isArena, type Rule, readRules } from "./layers.ts";
import { type MapGeometry, parseMapGeometry } from "./mapgeo.ts";
import { readMaterials } from "./materials.ts";
import { type MapEffects, readPlacedEffects } from "./placed-effects.ts";
import { type Placement, readPlacements } from "./placements.ts";
import { type Piece, piecesOf } from "./renderer.ts";
import { type Bounds, type Light, readSettings } from "./settings.ts";
import type { Finder } from "./things.ts";

/** what is on a map besides the map */
export interface Things {
  /** what stands on it (figures.ts) */
  placements: Placement[];
  /** the effects that play on it (effects.ts), once somebody wanted those */
  effects?: MapEffects;
  /** what shows when */
  rules: Map<number, Rule>;
}

export interface LoadedMap extends Things {
  id: string;
  /** its vertices and triangles; a phone lets go of them once they are on the card (whole.ts) */
  geometry: MapGeometry | undefined;
  pieces: Piece[];
  choices: Choices;
  ground: Ground;
  /** where the game is played */
  bounds: Bounds;
  light: Light;
  grass: Grass;
}

/** the maps of a patch that have tiles; none for a patch without */
export async function tilesIn(root: string) {
  const response = await fetch(`${root}cdragon/tiles.json`).catch(() => undefined);
  const list: { maps?: object } = response?.ok ? await response.json().catch(() => ({})) : {};
  return new Set(Object.keys(list.maps ?? {}));
}

const thingsIn = (bin: Record<string, unknown>, hasEffects = true): Things => ({
  placements: readPlacements(bin),
  effects: hasEffects ? readPlacedEffects(bin) : undefined,
  rules: readRules(bin),
});

/** only what is on a map, for one that is drawn from its tiles. The effects are the most of it */
export const loadThings = async (
  { root, id }: { root: string; id: string },
  finder: Finder,
  hasEffects: boolean,
) =>
  thingsIn(
    await finder.list(`${root + MAPS_FOLDER + id}.materials.bin.json`, hasEffects),
    hasEffects,
  );

/** `size` is how many bytes the map's shape has, 0 when that is not known */
export async function loadMap(
  root: string,
  id: string,
  size: number,
  downloads: Downloads,
): Promise<LoadedMap> {
  const file = root + MAPS_FOLDER + id;
  const [buffer, bin] = await Promise.all([
    downloads.bytes(`${file}.mapgeo`, size),
    downloads.json<Record<string, unknown>>(`${file}.materials.bin.json`),
  ]);

  const geometry = parseMapGeometry(buffer);
  const pieces = piecesOf(geometry, readMaterials(bin));
  const things = thingsIn(bin);
  const { light, bounds = boxOf(pieces) } = readSettings(bin);

  return {
    id,
    geometry,
    pieces,
    ...things,
    choices: choicesOf(geometry, pieces, things.rules, id),
    ground: isArena(id) ? boardOf(pieces, bounds) : groundOf(geometry, pieces, bounds),
    bounds,
    light,
    grass: new Map(),
  };
}

/** the path of the picture with the grass's colours in a layer */
export const grassIn = ({ grass }: LoadedMap, layer: number) => grass.get(layer) ?? grass.get(0);
