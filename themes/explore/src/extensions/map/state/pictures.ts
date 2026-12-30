// Fetches the pictures of a map, small ones: those of what shows first, the largest before the others.
import type { Downloads } from "../../../lib/scene/downloads.ts";
import { smallPicture } from "../../../lib/small-picture.ts";
import type { LoadedMap } from "./files.ts";
import { loadGrass } from "./grass.ts";
import { picturePath } from "./materials.ts";
import type { Piece } from "./renderer.ts";

/** pictures on their way at the same time */
const AT_ONCE = 8;
/** the light of a whole map is in a few pictures, which are larger, unless there are more than this:
 *  one event's map has 85, half a gigabyte on the graphics card */
const FEW_LIGHTS = 20;

/** a picture on the list: how much ground wears it, and the pieces that do */
interface Wanted {
  path: string;
  isLight: boolean;
  weight: number;
  pieces: Piece[];
}

/** hands each picture over when it is there, undefined for a missing one. `isShown` is asked again for
 *  every picture, as the visitor may pick another version of the map meanwhile */
export async function loadPictures(
  root: string,
  map: LoadedMap,
  isShown: (piece: Piece) => boolean,
  downloads: Downloads,
  onPicture: (path: string, image: ImageBitmap | undefined) => void,
) {
  const waiting = picturesOf(map.pieces);
  const lightSide = waiting.filter(({ isLight }) => isLight).length > FEW_LIGHTS ? 512 : 1024;
  const workers = Array.from({ length: AT_ONCE }, fetchNext);
  await Promise.all([...workers, fetchGrass()]);

  async function fetchNext() {
    while (waiting.length > 0) {
      const place = waiting.findIndex(({ pieces }) => pieces.some(isShown));
      const [{ path, isLight }] = waiting.splice(Math.max(0, place), 1);
      await fetchPicture(path, isLight ? lightSide : 512);
    }
  }

  async function fetchPicture(path: string, side: 512 | 1024) {
    const image = await loadPicture(`${root}game/${path}`, side, downloads).catch(() => undefined);
    downloads.signal.throwIfAborted();
    onPicture(path, image);
  }

  async function fetchGrass() {
    if (map.pieces.some(({ material }) => material.isGrass)) {
      map.grass = await loadGrass(root, map.id, downloads).catch(() => new Map());
      await Promise.all([...map.grass.values()].map((path) => fetchPicture(path, 512)));
    }
  }
}

/** the map's pictures and those of its light, the ones with the most ground first */
function picturesOf(pieces: Piece[]): Wanted[] {
  const found = new Map<string, Wanted>();
  const add = (path: string, isLight: boolean, piece: Piece) => {
    const { low, high } = piece.mesh;
    const wanted = found.get(path) ?? { path, isLight, weight: 0, pieces: [] };
    wanted.weight += (high[0] - low[0]) * (high[2] - low[2]);
    wanted.pieces.push(piece);
    found.set(path, wanted);
  };

  for (const piece of pieces) {
    const { mesh, material } = piece;
    if (material.picture) {
      add(material.picture, false, piece);
    }
    if (mesh.light && material.isLit) {
      add(picturePath(mesh.light.file), true, piece);
    }
  }
  return [...found.values()].sort((one, other) => other.weight - one.weight);
}

/** the small copy, or the original when that does not come; undefined when neither does */
export async function loadPicture(url: string, side: 512 | 1024, { signal }: Downloads) {
  for (const address of [smallPicture(url, side), url]) {
    const response = address ? await fetch(address, { signal }).catch(() => undefined) : undefined;
    signal.throwIfAborted();
    if (response?.ok) {
      return toImage(await response.blob());
    }
  }
  return undefined;
}

async function toImage(blob: Blob) {
  const options = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;
  const image = await createImageBitmap(blob, options);
  if (!isOnPhone()) {
    return image;
  }
  // a quarter of the graphics card's memory, and as sharp on a small screen
  const small = await createImageBitmap(image, {
    ...options,
    resizeWidth: Math.max(1, image.width >> 1),
    resizeHeight: Math.max(1, image.height >> 1),
    resizeQuality: "medium",
  });
  image.close();
  return small;
}

/** a small screen that is touched, whose graphics card shares the memory of everything else */
export const isOnPhone = () => matchMedia("(pointer: coarse) and (max-width: 860px)").matches;
