// The frame on a given picture: which part of it is searched, in shares of its width and height, so that it is the same
// on every screen. It never leaves the picture.

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Frame extends Point, Size {}

export const WHOLE: Frame = { x: 0, y: 0, width: 1, height: 1 };

/** the least points of the picture that a frame has on each side: nobody finds anything in fewer */
const LEAST_POINTS = 16;

const between = (least: number, value: number, most: number) =>
  Math.min(Math.max(value, least), most);

const isNumber = (value: number) => Number.isFinite(value);

export const isWhole = ({ width, height }: Frame) => width >= 1 && height >= 1;

/** the smallest frame on a picture of that size */
export const leastOf = ({ width, height }: Size): Size => ({
  width: Math.min(1, LEAST_POINTS / width),
  height: Math.min(1, LEAST_POINTS / height),
});

/** a frame that lies partly or wholly outside comes back in: cut where it leaves the picture, and never too small */
export function inside(frame: Frame, least: Size = { width: 0, height: 0 }): Frame {
  if (!Object.values(frame).every(isNumber)) {
    return WHOLE;
  }
  const across = cut(frame.x, frame.width, least.width);
  const down = cut(frame.y, frame.height, least.height);
  return { x: across.start, y: down.start, width: across.length, height: down.length };
}

/** one side of it */
function cut(from: number, length: number, least: number) {
  const start = between(0, Math.min(from, from + length), 1);
  const end = between(0, Math.max(from, from + length), 1);
  const long = Math.max(end - start, least);
  return { start: Math.min(start, 1 - long), length: long };
}

/** from where the pointer went down to where it is, in any direction */
export const drawn = (from: Point, to: Point, least: Size) =>
  inside({ x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y }, least);

/** as large as before, and as far as the picture goes */
export const moved = (frame: Frame, step: Point): Frame => ({
  ...frame,
  x: between(0, frame.x + step.x, 1 - frame.width),
  y: between(0, frame.y + step.y, 1 - frame.height),
});

/** the corner that is held: "nw" is the upper left one */
export type Corner = "nw" | "ne" | "sw" | "se";

/** what holds a frame's corner, and how small it may get */
interface Hold {
  corner: Corner;
  least: Size;
}

/** the corner across from the held one stays where it is */
export function stretched(frame: Frame, to: Point, { corner, least }: Hold): Frame {
  const across = {
    x: corner.endsWith("w") ? frame.x + frame.width : frame.x,
    y: corner.startsWith("n") ? frame.y + frame.height : frame.y,
  };
  return drawn(across, to, least);
}

/** larger or smaller by its lower right corner, which stops at the picture's edge */
export const grown = (frame: Frame, step: Point, least: Size): Frame => ({
  ...frame,
  width: between(Math.min(least.width, 1 - frame.x), frame.width + step.x, 1 - frame.x),
  height: between(Math.min(least.height, 1 - frame.y), frame.height + step.y, 1 - frame.y),
});

/** where a picture lies on its stage, in px */
export interface Place extends Point, Size {}

/** what stays free around the picture, so that the corners of its frame can be held; px */
const MARGIN = 14;
/** a small picture is enlarged so that a frame can be drawn on it, but not without end */
const MOST_ENLARGED = 6;
/** how much of the stage the frame takes when it is looked at closely */
const CLOSE_SHARE = 0.6;
const MOST_CLOSE = 12;

/** all of the picture in the middle of the stage, or the part around the frame when it is looked at closely */
export function placeOn(stage: Size, picture: Size, close?: Frame): Place {
  const fits = Math.min(
    (stage.width - 2 * MARGIN) / picture.width,
    (stage.height - 2 * MARGIN) / picture.height,
    MOST_ENLARGED,
  );
  const isClose = close !== undefined && !isWhole(close);
  const scale = isClose ? Math.max(fits, closeScale(stage, picture, close)) : fits;
  const middle = isClose
    ? { x: close.x + close.width / 2, y: close.y + close.height / 2 }
    : { x: 0.5, y: 0.5 };
  const width = picture.width * scale;
  const height = picture.height * scale;
  return {
    x: startOn(stage.width, width, middle.x),
    y: startOn(stage.height, height, middle.y),
    width,
    height,
  };
}

const closeScale = (stage: Size, picture: Size, frame: Frame) =>
  Math.min(
    (CLOSE_SHARE * stage.width) / (frame.width * picture.width),
    (CLOSE_SHARE * stage.height) / (frame.height * picture.height),
    MOST_CLOSE,
  );

/** a picture that is larger than the stage leaves no gap at its edges */
function startOn(stage: number, length: number, middle: number) {
  return length <= stage
    ? (stage - length) / 2
    : between(stage - length, stage / 2 - middle * length, 0);
}
