// Makes a small .mapgeo for the tests, byte for byte as the game stores it: square tiles of ground.
import { ByteWriter } from "../byte-writer.ts";

/** the numbers the file has for what a vertex value is and how it is stored */
const POSITION = [0, 2];
const NORMAL = [2, 2];
const PICTURE_PLACE = [7, 7];
const LIGHT_PLACE = [14, 7];
/** a layout has room for this many values */
const LAYOUT_ROOM = 15;
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** a square on the ground */
export interface Tile {
  material: string;
  /** its lowest corner, x and z, and how long its sides are */
  at?: [number, number];
  side?: number;
  /** how often its picture goes over it */
  times?: number;
  layers?: number;
  /** what it does when the layer changes */
  change?: number;
  rule?: number;
  flags?: number;
  /** the picture with its light */
  light?: string;
  /** without light, and what comes after that is missing, as in one file of Riot's */
  isCutShort?: boolean;
}

/** a number as the 16 bits the file has for it */
const HALVES: Record<number, number> = { 0: 0, 1: 0x3c00, 2: 0x4000, 3: 0x4200 };

export function mapFile(tiles: Tile[], version = 17): ArrayBuffer {
  const file = new ByteWriter().text("OEGM", 4).words(version);
  const text = (value: string) => file.words(value.length).text(value, value.length);
  if (version >= 17) {
    file.words(1, 0);
    text("BAKED_DIFFUSE_TEXTURE");
  } else {
    text("");
    text("");
  }

  const values = [POSITION, NORMAL, PICTURE_PLACE, LIGHT_PLACE];
  const room = Array.from({ length: LAYOUT_ROOM - values.length }, () => [0, 3]);
  file.words(1, 0, values.length, ...[...values, ...room].flat());
  file.words(tiles.length);
  for (const { at: [x, z] = [0, 0], side = 100, times = 1 } of tiles) {
    file.bytes(255).words(4 * 32);
    for (const [across, up] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      file.floats(x + across * side, 10, z + up * side, 0, 1, 0);
      file.shorts(HALVES[across * times], HALVES[up * times], HALVES[across], HALVES[up]);
    }
  }
  file.words(tiles.length);
  for (const _ of tiles) {
    file.bytes(255).words(12).shorts(0, 1, 2, 0, 2, 3);
  }
  file.words(tiles.length);
  tiles.forEach((tile, i) => {
    addMesh(tile, i);
  });
  return file.done();

  function addMesh(tile: Tile, i: number) {
    const { at: [x, z] = [0, 0], side = 100 } = tile;
    const { layers = 255, change = 0, rule = 0, flags = 0 } = tile;
    file.words(4, 1, 0, i, 6, i).bytes(layers);
    if (version >= 18) {
      file.words(0);
    }
    if (version >= 15) {
      file.words(rule);
    }
    file.words(1, 0);
    text(tile.material);
    file.words(0, 6, 0, 3).bytes(0);
    file.floats(x, 10, z, x + side, 10, z + side, ...IDENTITY).bytes(31);
    if (version >= 14) {
      file.bytes(change);
    }
    if (version >= 16) {
      file.shorts(flags);
    } else {
      file.bytes(flags);
    }
    addCover(tile.light);
    if (tile.isCutShort) {
      return;
    }
    addCover();
    if (version >= 17) {
      file.words(0).floats(1, 1, 0, 0);
    } else {
      addCover();
    }
  }

  function addCover(picture = "") {
    text(picture);
    file.floats(0.5, 0.5, 0.25, 0);
  }
}
