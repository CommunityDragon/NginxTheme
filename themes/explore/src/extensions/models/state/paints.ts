// The few paints that tell the colours of a model apart, for those that the game has no swatch of. They are
// taken from the model's own pictures, at the spots of the model that change from colour to colour: the skin
// of a fighter is the same in all of them and says nothing.
import type { Mesh, MeshPart } from "../../../lib/character/skn.ts";
import type { GlbFile, GltfPrimitive } from "../../../lib/scene/glb-reader.ts";
import { surfacesOf } from "../../../lib/scene/surface.ts";

/** so many spots of a part say well enough what it looks like */
const SPOTS = 240;
/** the parts that are looked at, the largest first: eyes and buckles are too small for a swatch */
const PARTS = 6;
/** the pictures are looked at this small */
const SIDE = 64;
const MOST_PAINTS = 3;
/** paints that are closer than this are one, of 255 */
const LIKENESS = 60;

type Paint = [red: number, green: number, blue: number];

/** a spot on the model: where it is in the picture of its part, and how large it is */
interface Spot {
  part: MeshPart;
  pixel: number;
  size: number;
}

/** a model with the ids of the colours that need a swatch */
export interface Painted {
  file: GlbFile;
  mesh: Mesh;
  primitives: Map<MeshPart, GltfPrimitive>;
  colours: string[];
}

/** gives the pixels of a picture of the file, SIDE each way; undefined for one that cannot be read */
type ReadPixels = (image: number) => Promise<Uint8ClampedArray | undefined>;

/** the paints of each colour as CSS colours, by its id */
export async function paintsOf(
  { file, mesh, primitives, colours }: Painted,
  readPixels: ReadPixels = pixelReader(file),
) {
  const spots = spotsOn(mesh);
  const read = once(readPixels);
  const parts = [...new Set(spots.map((spot) => spot.part))];
  const seen: Paint[][] = [];
  // one colour after the other: all of their pictures at once are too much for a phone
  for (const colour of colours) {
    const surfaces = surfacesOf(file, primitives, colour);
    const pixels = new Map<MeshPart, Uint8ClampedArray | undefined>();
    const work = parts.map(async (part) => {
      pixels.set(part, await read(surfaces.get(part)?.pictures.colour));
    });
    await Promise.all(work);
    seen.push(spots.map(({ part, pixel }) => paintAt(pixels.get(part), pixel)));
  }

  const weights = spots.map(({ size }, i) => size * changeOf(seen.map((paints) => paints[i])));
  return new Map(colours.map((colour, i) => [colour, mostOf(seen[i], weights).map(asCss)]));
}

const paintAt = (pixels: Uint8ClampedArray | undefined, pixel: number): Paint =>
  pixels ? [pixels[pixel * 4], pixels[pixel * 4 + 1], pixels[pixel * 4 + 2]] : [128, 128, 128];

const asCss = (paint: Paint) => `rgb(${paint.map(Math.round).join(" ")})`;

/** some triangles of the largest parts, each with its area */
function spotsOn({ parts, indices, positions, uvs }: Mesh): Spot[] {
  const cornerOf = (vertex: number) => positions.subarray(vertex * 3, vertex * 3 + 3);
  const all = parts.map((part) => {
    const { firstIndex, indexCount } = part;
    const step = Math.max(1, Math.floor(indexCount / 3 / SPOTS));
    const spots: Spot[] = [];
    for (let i = firstIndex; i + 2 < firstIndex + indexCount; i += step * 3) {
      const corners = [indices[i], indices[i + 1], indices[i + 2]];
      const size = areaOf(corners.map(cornerOf)) * step;
      const [across, down] = [0, 1].map((k) => {
        const middle = corners.reduce((sum, vertex) => sum + uvs[vertex * 2 + k], 0) / 3;
        return Math.min(SIDE - 1, Math.floor((middle - Math.floor(middle)) * SIDE));
      });
      spots.push({ part, pixel: down * SIDE + across, size });
    }
    return { spots, size: spots.reduce((sum, spot) => sum + spot.size, 0) };
  });
  return all
    .sort((a, b) => b.size - a.size)
    .slice(0, PARTS)
    .flatMap(({ spots }) => spots);
}

function areaOf([first, second, third]: Float32Array[]) {
  const [x, y, z] = [0, 1, 2].map((k) => second[k] - first[k]);
  const [otherX, otherY, otherZ] = [0, 1, 2].map((k) => third[k] - first[k]);
  return Math.hypot(y * otherZ - z * otherY, z * otherX - x * otherZ, x * otherY - y * otherX);
}

/** reads each picture once */
function once(readPixels: ReadPixels) {
  const known = new Map<number, Promise<Uint8ClampedArray | undefined>>();
  return (image: number | undefined) => {
    if (image === undefined) {
      return undefined;
    }
    const reading = known.get(image) ?? readPixels(image);
    known.set(image, reading);
    return reading;
  };
}

function pixelReader(file: GlbFile): ReadPixels {
  const canvas = document.createElement("canvas");
  canvas.width = SIDE;
  canvas.height = SIDE;
  const context = canvas.getContext("2d", { willReadFrequently: true });

  return async (image) => {
    const small = { resizeWidth: SIDE, resizeHeight: SIDE } as const;
    const picture = await createImageBitmap(file.picture(image), small).catch(() => undefined);
    if (!picture || !context) {
      return undefined;
    }
    context.drawImage(picture, 0, 0, SIDE, SIDE);
    picture.close();
    return context.getImageData(0, 0, SIDE, SIDE).data;
  };
}

const distance = (one: Paint, other: Paint) =>
  Math.hypot(...one.map((value, k) => value - other[k]));

/** how much a spot changes from colour to colour; next to nothing for those that never do */
function changeOf(paints: Paint[]) {
  const middle = [0, 1, 2].map(
    (k) => paints.reduce((sum, paint) => sum + paint[k], 0) / paints.length,
  ) as Paint;
  return 0.5 + paints.reduce((sum, paint) => sum + distance(paint, middle), 0) / paints.length;
}

/** the paints that a swatch should have, the most telling first */
export function mostOf(paints: Paint[], weights: number[]): Paint[] {
  const heaps: { sum: Paint; weight: number }[] = [];
  const middleOf = ({ sum, weight }: { sum: Paint; weight: number }) =>
    sum.map((value) => value / weight) as Paint;

  for (const [i, paint] of paints.entries()) {
    const weight = weights[i];
    const heap = heaps.find((one) => distance(middleOf(one), paint) < LIKENESS);
    if (heap) {
      heap.sum = heap.sum.map((value, k) => value + paint[k] * weight) as Paint;
      heap.weight += weight;
    } else if (weight > 0) {
      heaps.push({ sum: paint.map((value) => value * weight) as Paint, weight });
    }
  }

  // red says more than another grey, and a small part of a costume can be what it is known by
  const placeOf = (heap: { sum: Paint; weight: number }) => {
    const paint = middleOf(heap);
    return Math.sqrt(heap.weight) * (60 + Math.max(...paint) - Math.min(...paint));
  };
  const all = heaps.reduce((sum, { weight }) => sum + weight, 0);
  return heaps
    .filter(({ weight }) => weight > all / 60)
    .sort((a, b) => placeOf(b) - placeOf(a))
    .slice(0, MOST_PAINTS)
    .map(middleOf);
}
