// What a map's own textures don't have, for a vertex at a time: the light painted there and the colour of
// the bushes. The shader does the same for every pixel (renderer.ts).
import type { MapGeometry, MapMesh } from "./mapgeo.ts";
import { picturePath } from "./materials.ts";
import type { Piece } from "./renderer.ts";
import type { Bounds, Light } from "./settings.ts";
import { valueReader } from "./vertices.ts";

/** a picture as numbers, four from 0 to 255 for each pixel, the top row first */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8Array;
}

/** where the colours come from */
export interface ColorSource {
  geometry: MapGeometry;
  light: Light;
  bounds: Bounds;
  grass: string | undefined;
  pixelsOf(path: string): Pixels | undefined;
}

/** gives red, green and blue to multiply a vertex's texture with; undefined for a mesh with neither */
export function colorReader(source: ColorSource, mesh: MapMesh, pieces: Piece[]) {
  const lightOf = lightReader(source, mesh, pieces);
  const grassOf = grassReader(source, pieces);
  if (!lightOf && !grassOf) {
    return undefined;
  }
  return (vertex: number, place: number[], facing: number[]) => {
    const light = lightOf?.(vertex, facing) ?? [1, 1, 1];
    const grass = grassOf?.(place) ?? [1, 1, 1];
    return light.map((part, k) => part * grass[k]);
  };
}

function lightReader({ geometry, light, pixelsOf }: ColorSource, mesh: MapMesh, pieces: Piece[]) {
  const cover = pieces.some(({ material }) => material.isLit) ? mesh.light : undefined;
  const pixels = cover && pixelsOf(picturePath(cover.file));
  const read = valueReader(geometry, mesh, "lightUv");
  if (!cover || !pixels || !read) {
    return undefined;
  }
  const { scale, shift } = cover;
  const { sun, direction, scale: strength } = light;
  return (vertex: number, facing: number[]) => {
    const spot = [0, 1].map((k) => read(vertex, k) * scale[k] + shift[k]);
    const painted = colorAt(pixels, spot);
    const slant = Math.max(
      0,
      facing.reduce((sum, part, k) => sum + part * direction[k], 0),
    );
    return [0, 1, 2].map((k) => painted[k] * strength + sun[k] * slant * painted[3]);
  };
}

function grassReader({ grass, bounds: { low, high }, pixelsOf }: ColorSource, pieces: Piece[]) {
  const isGrass = pieces.every(({ material }) => material.isGrass);
  const pixels = isGrass && grass !== undefined ? pixelsOf(grass) : undefined;
  // the picture is the whole map seen from above, with the north up
  return (
    pixels &&
    (([x, z]: number[]) => {
      const [east, north] = [(x - low[0]) / (high[0] - low[0]), (z - low[1]) / (high[1] - low[1])];
      return colorAt(pixels, [east, 1 - north])
        .slice(0, 3)
        .map((part) => part * 2);
    })
  );
}

/** the colour at a spot of a picture, mixed from the four pixels around it, all from 0 to 1 */
function colorAt({ width, height, data }: Pixels, spot: number[]) {
  const inside = (value: number, size: number) => Math.min(size - 1, Math.max(0, value));
  const [x, y] = [inside(spot[0] * width - 0.5, width), inside(spot[1] * height - 0.5, height)];
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const [across, down] = [x - left, y - top];
  const at = (column: number, row: number, part: number) =>
    data[(inside(row, height) * width + inside(column, width)) * 4 + part];
  return [0, 1, 2, 3].map((part) => {
    const above = at(left, top, part) * (1 - across) + at(left + 1, top, part) * across;
    const below = at(left, top + 1, part) * (1 - across) + at(left + 1, top + 1, part) * across;
    return (above * (1 - down) + below * down) / 255;
  });
}
