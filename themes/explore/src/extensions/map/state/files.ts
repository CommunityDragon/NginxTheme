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

export interface LoadedMap {
  id: string;
  /** its vertices and triangles; a phone lets go of them once they are on the card (viewer.ts) */
  geometry: MapGeometry | undefined;
  pieces: Piece[];
  /** what stands on it (figures.ts) */
  placements: Placement[];
  /** the effects that play on it (effects.ts) */
  effects: MapEffects;
  rules: Map<number, Rule>;
  choices: Choices;
  ground: Ground;
  /** where the game is played */
  bounds: Bounds;
  light: Light;
  grass: Grass;
}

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
  const rules = readRules(bin);
  const { light, bounds = boxOf(pieces) } = readSettings(bin);

  return {
    id,
    geometry,
    pieces,
    placements: readPlacements(bin),
    effects: readPlacedEffects(bin),
    rules,
    choices: choicesOf(geometry, pieces, rules, id),
    ground: isArena(id) ? boardOf(pieces, bounds) : groundOf(geometry, pieces, bounds),
    bounds,
    light,
    grass: new Map(),
  };
}

/** the path of the picture with the grass's colours in a layer */
export const grassIn = ({ grass }: LoadedMap, layer: number) => grass.get(layer) ?? grass.get(0);
