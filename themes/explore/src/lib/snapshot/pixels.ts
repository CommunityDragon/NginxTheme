// The colours of a picture that lies on nothing, a byte for each of red, green, blue and strength (alpha).

/** how strong a pixel has to be for the frame around the figure to go round it: the last glimmer of a light may be cut */
const SEEN = 8;

/** some pixels of a picture, counted from its lower left corner; the second ones are the first that are outside */
export interface PixelBox {
  left: number;
  low: number;
  right: number;
  high: number;
}

/** Turns pixels as the graphics card has them into those of a file, in their place. The card's colours are weighed by
 *  their strength, and a file's are not. Light that only adds to what is behind it has colours and no strength, which
 *  no file can say. It gets as much strength as its brightest colour: on black it looks as it did, and on white it
 *  is a tint */
export function toFileColours(pixels: Uint8ClampedArray) {
  for (let at = 0; at < pixels.length; at += 4) {
    const strength = strengthAt(pixels, at);
    pixels[at + 3] = strength;
    if (strength > 0 && strength < 255) {
      const share = 255 / strength;
      pixels[at] *= share;
      pixels[at + 1] *= share;
      pixels[at + 2] *= share;
    }
  }
}

/** mixes another picture of the same size into one, both as the card has them: `share` of it, from 0 to 1 */
export function mixInto(pixels: Uint8ClampedArray, other: Uint8ClampedArray, share: number) {
  for (let at = 0; at < pixels.length; at += 1) {
    pixels[at] += (other[at] - pixels[at]) * share;
  }
}

/** what of a picture is not empty; undefined when all of it is. Its rows go from the lowest to the highest */
export function boxOfSeen(pixels: Uint8ClampedArray, width: number): PixelBox | undefined {
  const height = pixels.length / 4 / width;
  const box = { left: width, low: height, right: 0, high: 0 };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (strengthAt(pixels, (y * width + x) * 4) >= SEEN) {
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x + 1);
        box.low = Math.min(box.low, y);
        box.high = y + 1;
      }
    }
  }
  return box.high > 0 ? box : undefined;
}

const strengthAt = (pixels: Uint8ClampedArray, at: number) =>
  Math.max(pixels[at], pixels[at + 1], pixels[at + 2], pixels[at + 3]);
