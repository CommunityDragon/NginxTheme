// Draws the parts of a screen on a canvas, as the game puts them together: pictures stretched between their fixed
// edges, in the colour of the part, turned over, and words.
import type { Edges, Picture, Slices } from "./files.ts";
import { frameSize, type Pictures } from "./pictures.ts";
import type { Box, Placed } from "./plan.ts";
import { plainText } from "./words.ts";

/** where the screen's upper left corner is on the canvas, and how large one of its units is there */
export interface Camera {
  x: number;
  y: number;
  scale: number;
}

/** what the parts are drawn with */
export interface Paints {
  /** what the list knows of a picture */
  pictureOf: (id: string) => Picture | undefined;
  pictures: Pick<Pictures, "drawn">;
  texts: Record<string, string>;
  /** the page's */
  font: string;
}

const WHITE = 255;
const LETTERS = 14;
/** the smallest letters that can be read, and the least that is worth the time to draw them */
const LEAST_LETTERS = 3;
const LINE = 1.2;

/** `box` is in the units of the screen, and what comes back are whole points of the canvas: two parts that touch have
 *  no line between them */
export function onCanvas({ x, y, w, h }: Box, camera: Camera): Box {
  const left = Math.round(x * camera.scale + camera.x);
  const top = Math.round(y * camera.scale + camera.y);
  return {
    x: left,
    y: top,
    w: Math.max(1, Math.round((x + w) * camera.scale + camera.x) - left),
    h: Math.max(1, Math.round((y + h) * camera.scale + camera.y) - top),
  };
}

/** the parts one over the other, in their order; what lies beside the canvas is left out */
export function paint(
  context: CanvasRenderingContext2D,
  parts: Placed[],
  camera: Camera,
  paints: Paints,
) {
  const { width, height } = context.canvas;
  for (const placed of parts) {
    const { part, box, clip } = placed;
    const place = box && onCanvas(box, camera);
    const isThere =
      place &&
      place.x < width &&
      place.y < height &&
      place.x + place.w > 0 &&
      place.y + place.h > 0;
    if (!isThere) {
      continue;
    }

    context.save();
    if (clip) {
      const { x, y, w, h } = onCanvas(clip, camera);
      context.beginPath();
      context.rect(x, y, w, h);
      context.clip();
    }
    context.globalAlpha = (part.color?.[3] ?? WHITE) / WHITE;
    if (part.picture) {
      paintPicture(context, placed, place, { ...paints, scale: camera.scale });
    }
    if (part.key) {
      paintWords(context, placed, place, { ...paints, scale: camera.scale });
    }
    context.restore();
  }
}

type Scaled = Paints & { scale: number };

function paintPicture(
  context: CanvasRenderingContext2D,
  { part, scale: partScale }: Placed,
  place: Box,
  { pictureOf, pictures, scale }: Scaled,
) {
  const { picture: id = "", color = [WHITE, WHITE, WHITE, WHITE], flip = "" } = part;
  const picture = pictureOf(id);
  if (!picture) {
    return;
  }
  const { w, h } = place;
  const frame = frameSize(picture);
  const slices = part.slices ?? picture.slices;
  // the edges of a frame are as large as the screen is drawn, however far it is stretched between them
  const enlarged = slices ? partScale * scale : Math.max(w / frame.width, h / frame.height);
  const image = pictures.drawn(id, color.slice(0, 3).join(","), picture.width * enlarged);
  if (!image) {
    return;
  }

  let { x, y } = place;
  if (flip) {
    // turned over in its place
    const [turnX, turnY] = [flip.includes("x") ? -1 : 1, flip.includes("y") ? -1 : 1];
    context.translate(x + w / 2, y + h / 2);
    context.scale(turnX, turnY);
    [x, y] = [-w / 2, -h / 2];
  }

  const first = firstOf(picture, image);
  if (!slices) {
    context.drawImage(image, 0, 0, first.width, first.height, x, y, w, h);
    return;
  }
  const cells = cellsOf(slices, first, { w, h, scale: partScale * scale });
  for (const { from, to } of cells) {
    context.drawImage(image, from.x, from.y, from.w, from.h, x + to.x, y + to.y, to.w, to.h);
  }
}

/** the image that came can be smaller than the file */
interface FirstFrame {
  width: number;
  height: number;
  /** a pixel of the file is so wide and so high in it */
  shrunk: [number, number];
}

/** of a film strip only the first picture is drawn */
export function firstOf(picture: Picture, image: { width: number; height: number }): FirstFrame {
  const { width, height } = frameSize(picture);
  const across = image.width / picture.width;
  const down = image.height / picture.height;
  return { width: width * across, height: height * down, shrunk: [across, down] };
}

/** the nine pieces of a frame: from where in the picture, and to where in its place. Those of no size are left out */
export function cellsOf(
  { cut, draw }: Slices,
  { width, height, shrunk: [across, down] }: FirstFrame,
  { w, h, scale }: { w: number; h: number; scale: number },
) {
  const [cutLeft, cutTop, cutRight, cutBottom] = cut;
  const [left, top, right, bottom] = draw.map((edge) => edge * scale) as Edges;
  const fromX = steps(cutLeft * across, cutRight * across, width);
  const fromY = steps(cutTop * down, cutBottom * down, height);
  const toX = steps(left, right, w).map(Math.round);
  const toY = steps(top, bottom, h).map(Math.round);

  const cells: { from: Box; to: Box }[] = [];
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      const from = cellAt(fromX, fromY, column, row);
      const to = cellAt(toX, toY, column, row);
      if (Math.min(from.w, from.h, to.w, to.h) > 0) {
        cells.push({ from, to });
      }
    }
  }
  return cells;
}

/** where the three pieces of a side start and end; two edges that are longer than the whole share it */
function steps(start: number, end: number, whole: number) {
  const share = Math.min(1, whole / Math.max(1, start + end));
  return [0, start * share, whole - end * share, whole];
}

const cellAt = (across: number[], down: number[], column: number, row: number): Box => ({
  x: across[column],
  y: down[row],
  w: across[column + 1] - across[column],
  h: down[row + 1] - down[row],
});

function paintWords(
  context: CanvasRenderingContext2D,
  { part, scale: partScale }: Placed,
  { x, y, w, h }: Box,
  { texts, font, scale }: Scaled,
) {
  const text = plainText(texts[part.key ?? ""] ?? "");
  const size = (part.font ?? LETTERS) * partScale * scale;
  if (!text || size < LEAST_LETTERS) {
    return;
  }
  const { color = [WHITE, WHITE, WHITE], align = [0, 0] } = part;
  context.font = `600 ${size}px ${font}`;
  context.fillStyle = `rgb(${color.slice(0, 3).join(",")})`;
  context.textAlign = (["left", "center", "right"] as const)[align[0]];
  context.textBaseline = "middle";

  const lineHeight = size * LINE;
  const isTall = h >= lineHeight * 2;
  const measure = (line: string) => context.measureText(line).width;
  const lines = text.split("\n").flatMap((line) => (isTall ? broken(line, w, measure) : [line]));
  const left = x + (w * align[0]) / 2;
  const top = y + ((h - lines.length * lineHeight) * align[1]) / 2;
  for (const [index, line] of lines.entries()) {
    // words of another language can be longer than the game's room for them
    context.fillText(line, left, top + (index + 0.5) * lineHeight, w > size * 2 ? w : undefined);
  }
}

/** a line in as many as its room needs; a single word stays whole */
export function broken(line: string, width: number, measure: (line: string) => number) {
  if (measure(line) <= width) {
    return [line];
  }
  const lines: string[] = [];
  for (const word of line.split(" ")) {
    const longer = `${lines.at(-1) ?? ""} ${word}`.trim();
    if (lines.length > 0 && measure(longer) <= width) {
      lines[lines.length - 1] = longer;
    } else {
      lines.push(word);
    }
  }
  return lines;
}
