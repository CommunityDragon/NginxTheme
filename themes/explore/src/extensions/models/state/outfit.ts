// The colour that a model is in, with the pictures for it. All colours of a model are in its file, so another one
// is there as soon as its pictures are unpacked; the last few stay unpacked.
import type { MeshPart } from "../../../lib/character/skn.ts";
import type { GlbFile, GltfPrimitive } from "./glb.ts";
import { type Surface, surfacesOf } from "./surface.ts";

/** pictures of so many colours stay unpacked: one takes 30 MB of a phone */
const KEPT_COLOURS = 3;

/** a colour with its pictures, by their numbers in the file */
export interface Worn {
  surfaces: Map<MeshPart, Surface>;
  images: Map<number, ImageBitmap>;
}

export interface Outfit {
  /** what the model has on */
  now: () => Worn;
  /** puts a colour on, once its pictures are there */
  wear: (colour: string) => Promise<void>;
  /** unpacks the pictures of a colour that may be next */
  prepare: (colour: string) => Promise<Worn>;
}

export function createOutfit(file: GlbFile, primitives: Map<MeshPart, GltfPrimitive>): Outfit {
  let worn: Worn = { surfaces: new Map(), images: new Map() };
  let wanted = "";
  /** the colours that are unpacked, the one that was asked for last at the end */
  const ready = new Map<string, Promise<Worn>>();
  /** every picture once: many colours share the relief */
  const opened = new Map<number, Promise<ImageBitmap | undefined>>();

  async function unpack(colour: string): Promise<Worn> {
    const surfaces = surfacesOf(file, primitives, colour);
    const images = new Map<number, ImageBitmap>();
    const work = [...numbersOf(surfaces)].map(async (number) => {
      const opening = opened.get(number) ?? openPicture(file, number);
      opened.set(number, opening);
      const image = await opening;
      if (image) {
        images.set(number, image);
      }
    });
    await Promise.all(work);
    return { surfaces, images };
  }

  function prepare(colour: string) {
    const unpacking = ready.get(colour) ?? unpack(colour);
    ready.delete(colour);
    ready.set(colour, unpacking);
    forget();
    return unpacking;
  }

  /** lets go of the pictures that none of the last colours has */
  async function forget() {
    for (const colour of [...ready.keys()].slice(0, -KEPT_COLOURS)) {
      ready.delete(colour);
    }
    const kept = new Set<number>();
    for (const { images } of [worn, ...(await Promise.all(ready.values()))]) {
      for (const number of images.keys()) {
        kept.add(number);
      }
    }
    for (const number of opened.keys()) {
      if (!kept.has(number)) {
        opened.delete(number);
      }
    }
  }

  return {
    now: () => worn,
    prepare,
    async wear(colour) {
      wanted = colour;
      const next = await prepare(colour);
      // another one was picked meanwhile
      if (wanted === colour) {
        worn = next;
      }
    },
  };
}

function numbersOf(surfaces: Map<MeshPart, Surface>) {
  const numbers = [...surfaces.values()].flatMap(({ pictures }) => Object.values(pictures));
  return new Set(numbers.filter((number) => number !== undefined));
}

/** a picture of the file as it is, undefined for one that the browser cannot read */
export const openPicture = (file: GlbFile, image: number): Promise<ImageBitmap | undefined> =>
  createImageBitmap(file.picture(image), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  }).catch(() => undefined);
