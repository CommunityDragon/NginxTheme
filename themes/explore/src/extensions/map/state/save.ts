// Puts the .glb of a map together: fetches the original of every picture its pieces and figures
// wear, where the viewer has small ones, and reads the pixels of those with light and the bushes' colours.
import { inTurns } from "../../../lib/in-turns.ts";
import { imageTexture } from "../../../lib/scene/graphics.ts";
import type { Pixels } from "./colors.ts";
import { grassIn, type LoadedMap } from "./files.ts";
import { canBeSaved, writeMapGlb } from "./glb.ts";
import type { Group } from "./group.ts";
import type { MapGeometry } from "./mapgeo.ts";
import type { Piece } from "./renderer.ts";

/** how many pictures are fetched at the same time */
const FILES_AT_ONCE = 6;

/** what goes into the file */
export interface SaveRequest {
  /** the patch's folder on raw */
  root: string;
  name: string;
  map: LoadedMap;
  geometry: MapGeometry;
  /** what shows now */
  pieces: Piece[];
  /** who stands there now, each group with only those places, and the map's clock */
  figures: Group[];
  seconds: number;
  /** the layer that shows, which says how the bushes are coloured */
  layer: number;
  /** the pictures the viewer has, by path; the light is one of them */
  images: Map<string, ImageBitmap>;
  /** settles when they are all there, as far as they come, and the map knows its bushes' colours */
  pictured: Promise<void>;
  /** runs after every picture, with how many are in */
  onProgress: (done: number, total: number) => void;
  /** the visitor went on to another map */
  signal: AbortSignal;
}

/** the file, and how many of its pictures could not be loaded */
export async function makeMapGlb({ root, map, geometry, images, signal, ...request }: SaveRequest) {
  const pieces = request.pieces.filter(canBeSaved);
  if (pieces.length === 0) {
    throw new Error("nothing on this map fits in a .glb");
  }
  const worn = request.figures.flatMap(({ figure }) => [...figure.textures.values()]);
  const wanted = [
    ...new Set([
      ...pieces.map(({ material }) => material.picture),
      ...worn.map(({ path }) => path),
    ]),
  ];
  const originals = new Map<string, Uint8Array<ArrayBuffer>>();
  let done = 0;
  request.onProgress(done, wanted.length);
  await inTurns(wanted, FILES_AT_ONCE, async (path) => {
    const response = await fetch(`${root}game/${path}`, { signal }).catch(() => undefined);
    signal.throwIfAborted();
    if (response?.ok) {
      originals.set(path, new Uint8Array(await response.arrayBuffer()));
    }
    done += 1;
    request.onProgress(done, wanted.length);
  });
  await request.pictured;
  signal.throwIfAborted();

  const reader = createPixelReader();
  // The viewer's thumbnails are lossy. Bake the light and grass from their originals, just
  // like the textures in the file, so a saved map has the same colours on every screen.
  const pixelsOf = async (path: string) => {
    const response = await fetch(`${root}game/${path}`, { signal }).catch(() => undefined);
    signal.throwIfAborted();
    if (!response?.ok) {
      const image = images.get(path);
      return image && reader?.read(image);
    }
    const image = await createImageBitmap(await response.blob(), {
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    });
    try {
      return reader?.read(image);
    } finally {
      image.close();
    }
  };
  try {
    const file = await writeMapGlb({
      name: request.name,
      geometry,
      pieces,
      figures: request.figures,
      seconds: request.seconds,
      light: map.light,
      bounds: map.bounds,
      grass: grassIn(map, request.layer),
      pngOf: (path) => originals.get(path),
      pixelsOf,
    });
    return { file, missing: wanted.length - originals.size };
  } finally {
    reader?.dispose();
  }
}

/** reads the pixels of pictures as they are, on a graphics card of its own: a 2D canvas loses the colours
 *  where the alpha is 0, and there the light's alpha says only that the sun doesn't get through */
function createPixelReader() {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) {
    return undefined;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  return {
    read(image: ImageBitmap): Pixels {
      const { width, height } = image;
      const texture = imageTexture(gl, image);
      const target = [gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D] as const;
      gl.framebufferTexture2D(...target, texture, 0);
      const data = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.deleteTexture(texture);
      return { width, height, data };
    },
    dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
