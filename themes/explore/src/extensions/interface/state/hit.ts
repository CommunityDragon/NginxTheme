// Which part of a drawn screen is at a point: the uppermost one with something to see there. Many pictures are clear in
// the middle and lie over everything else.
import type { Picture } from "./files.ts";
import { cellsOf, firstOf } from "./painter.ts";
import type { Pictures } from "./pictures.ts";
import type { Box, Placed, Plan } from "./plan.ts";

/** as solid as this is seen, from 0 to 255 */
const SEEN = 24;
const SOLID = 255;

const isInside = ({ x, y, w, h }: Box, [left, top]: [number, number]) =>
  left >= x && top >= y && left < x + w && top < y + h;

/** the last one that fits: what is drawn later lies over what was drawn before */
function uppermost(parts: Placed[], fits: (placed: Placed) => boolean | undefined) {
  for (let place = parts.length - 1; place >= 0; place -= 1) {
    if (fits(parts[place])) {
      return parts[place];
    }
  }
  return undefined;
}

/** what a point is looked for with */
export interface Sought {
  pictureOf: (id: string) => Picture | undefined;
  pictures: Pick<Pictures, "get">;
}

/** looks for parts at points, in the units of the screen, with one point of a canvas to read colours from */
export function createSeeker({ pictureOf, pictures }: Sought) {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });

  /** how solid a part is there, from 0 to 255 */
  function solidAt({ part, box, scale }: Placed, [left, top]: [number, number]) {
    const image = part.picture ? pictures.get(part.picture) : undefined;
    const picture = part.picture ? pictureOf(part.picture) : undefined;
    if (!box || !image || !picture || !context) {
      return part.key ? SOLID : 0;
    }

    const first = firstOf(picture, image);
    const x = part.flip?.includes("x") ? box.x + box.w - left : left - box.x;
    const y = part.flip?.includes("y") ? box.y + box.h - top : top - box.y;
    const slices = part.slices ?? picture.slices;
    const whole = {
      from: { x: 0, y: 0, w: first.width, h: first.height },
      to: { x: 0, y: 0, w: box.w, h: box.h },
    };
    const cells = slices ? cellsOf(slices, first, { w: box.w, h: box.h, scale }) : [whole];
    const cell = cells.find(({ to }) => isInside(to, [x, y]));
    if (!cell) {
      return 0;
    }

    const { from, to } = cell;
    const fromX = from.x + ((x - to.x) / to.w) * from.w;
    const fromY = from.y + ((y - to.y) / to.h) * from.h;
    context.clearRect(0, 0, 1, 1);
    context.drawImage(image, Math.floor(fromX), Math.floor(fromY), 1, 1, 0, 0, 1, 1);
    const [, , , solid] = context.getImageData(0, 0, 1, 1).data;
    return (solid * (part.color?.[3] ?? SOLID)) / SOLID;
  }

  return (parts: Placed[], at: [number, number]): Placed | undefined =>
    uppermost(parts, (placed) => {
      const { box, clip } = placed;
      const isThere = box && isInside(box, at) && (!clip || isInside(clip, at));
      return isThere && solidAt(placed, at) > SEEN;
    });
}

/** the button that answers to the pointer there */
export function buttonAt(plan: Plan, parts: Placed[], at: [number, number]) {
  const shown = new Set(parts.map(({ button }) => button));
  return uppermost(
    plan.parts,
    ({ part, box }) => part.states && shown.has(part) && box && isInside(box, at),
  )?.part;
}
