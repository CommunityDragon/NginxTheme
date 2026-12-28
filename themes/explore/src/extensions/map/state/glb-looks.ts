// The materials, pictures and textures of a map's .glb, each written when something first needs it.
import { addView, type Draft, type Json } from "../../../lib/scene/glb-file.ts";

/** glTF's numbers for how a picture goes on past its edges */
const REPEAT = 10497;
const CLAMP = 33071;
/** and for smooth pictures, near and far */
const NEAR = 9729;
const FAR = 9987;

/** the four ways a picture can go on past its edges: whether it repeats across and up */
const SAMPLERS: [boolean, boolean][] = [
  [false, false],
  [true, false],
  [false, true],
  [true, true],
];

export type Looks = ReturnType<typeof createLooks>;

/** `pngOf` gives a picture's PNG by its path, undefined for a missing one */
export function createLooks(
  draft: Draft,
  pngOf: (path: string) => Uint8Array<ArrayBuffer> | undefined,
) {
  const materials: Json[] = [];
  const images: Json[] = [];
  const textures: Json[] = [];
  const places = new Map<string, number>();

  /** the place of something in its list, where `make` puts it the first time */
  function once(key: string, list: Json[], make: () => Json) {
    const place = places.get(key) ?? list.push(make()) - 1;
    places.set(key, place);
    return place;
  }

  return {
    materials,
    once,

    /** the number of a texture, undefined when its picture is missing */
    textureOf(picture: string, repeats: [boolean, boolean]) {
      const png = pngOf(picture);
      if (!png) {
        return undefined;
      }
      const image = once(picture, images, () => ({
        name: wordOf(picture).replace(/\.\w+$/, ""),
        mimeType: "image/png",
        bufferView: addView(draft, png),
      }));
      const sampler = SAMPLERS.findIndex(([x, y]) => x === repeats[0] && y === repeats[1]);
      return once(`${picture} ${sampler}`, textures, () => ({ source: image, sampler }));
    },

    /** what the file says about them; glTF has no empty lists */
    pictures: (): Json =>
      images.length === 0
        ? {}
        : {
            images,
            textures,
            samplers: SAMPLERS.map(([across, up]) => ({
              magFilter: NEAR,
              minFilter: FAR,
              wrapS: across ? REPEAT : CLAMP,
              wrapT: up ? REPEAT : CLAMP,
            })),
          },
  };
}

/** "Maps/KitPieces/TFT/Materials/Base/Bench_A_MAT" as "Bench_A_MAT" */
export const wordOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
