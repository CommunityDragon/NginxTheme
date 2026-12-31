// Which part of what the camera sees a picture shows. It is measured as the camera does: the stage goes from -1 to 1 in
// both directions, and what lies beside it from there on.
import { multiply } from "../scene/matrix.ts";
import type { View } from "../scene/view.ts";
import type { PixelBox } from "./pixels.ts";

export type Cutout = PixelBox;

/** the stage as it shows on the page */
export const STAGE: Cutout = { left: -1, low: -1, right: 1, high: 1 };
/** the same with as much again around it: a sword may reach out of the stage */
export const ROOMY: Cutout = { left: -2, low: -2, right: 2, high: 2 };

/** how wide and high a picture is */
export interface Size {
  width: number;
  height: number;
}

/** how wide and high a cutout is, as it looks; `aspect` is the stage's width by its height */
const sidesOf = ({ left, low, right, high }: Cutout, aspect: number) => [
  (right - left) * aspect,
  high - low,
];

/** how many times as long as the longer side of `other` that of `one` is */
export const timesAsLong = (one: Cutout, other: Cutout, aspect: number) =>
  Math.max(...sidesOf(one, aspect)) / Math.max(...sidesOf(other, aspect));

/** the pixels of a cutout whose longer side has `side` of them */
export function sizeOf(cutout: Cutout, aspect: number, side: number): Size {
  const [wide, tall] = sidesOf(cutout, aspect);
  const share = side / Math.max(wide, tall);
  return {
    width: Math.max(1, Math.round(wide * share)),
    height: Math.max(1, Math.round(tall * share)),
  };
}

/** where some pixels of a cutout are */
export function partOf(whole: Cutout, { width, height }: Size, pixels: PixelBox): Cutout {
  const across = (x: number) => whole.left + ((whole.right - whole.left) * x) / width;
  const up = (y: number) => whole.low + ((whole.high - whole.low) * y) / height;
  return {
    left: across(pixels.left),
    low: up(pixels.low),
    right: across(pixels.right),
    high: up(pixels.high),
  };
}

export const joined = (one: Cutout, other: Cutout): Cutout => ({
  left: Math.min(one.left, other.left),
  low: Math.min(one.low, other.low),
  right: Math.max(one.right, other.right),
  high: Math.max(one.high, other.high),
});

/** With an even margin, which is a share of its longer side. It does not go over the edge of `most`: what is cut off
 *  there ends with the picture */
export function withMargin(cutout: Cutout, most: Cutout, aspect: number, share: number): Cutout {
  const { left, low, right, high } = cutout;
  const margin = Math.max(...sidesOf(cutout, aspect)) * share;
  return {
    left: Math.max(most.left, left - margin / aspect),
    low: Math.max(most.low, low - margin),
    right: Math.min(most.right, right + margin / aspect),
    high: Math.min(most.high, high + margin),
  };
}

/** The view that shows only a cutout. `stage` is how large the whole stage would be, in the pixels of what is drawn:
 *  the lines and patterns that lie on the canvas stay where they are */
export function viewOf(view: View, { left, low, right, high }: Cutout, stage: Size): View {
  const [wide, tall] = [right - left, high - low];
  // biome-ignore format: a matrix, one column a line
  const crop = new Float32Array([
    2 / wide, 0, 0, 0,
    0, 2 / tall, 0, 0,
    0, 0, 1, 0,
    -(right + left) / wide, -(high + low) / tall, 0, 1,
  ]);
  return {
    ...view,
    viewProjection: multiply(crop, view.viewProjection),
    piece: {
      left: ((left + 1) / 2) * stage.width,
      low: ((low + 1) / 2) * stage.height,
      high: stage.height,
    },
  };
}
