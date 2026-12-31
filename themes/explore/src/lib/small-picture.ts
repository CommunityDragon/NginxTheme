// Pictures made small by the server, under /thumb/: a splash of 2 MB is about 20 KB as a card.

import type { Downloads } from "./scene/downloads.ts";
import { serviceUrl } from "./service-url.ts";

/** the shorter side the server makes, in pixels: a search result's, a small tile's, a grid card's, a
 *  texture's in a 3D view. The last two keep the colours of clear parts. A picture that is smaller already
 *  keeps its size, but takes a fifth of the bytes */
export type Side = 80 | 160 | 320 | 512 | 1024;

/** one that is small already has no smaller one: /thumb/80/lol/latest/… */
const CAN_SHRINK = /^\/(?!thumb\/)\w+\/[^/]+\/.+\.(png|jpe?g|webp|gif)$/i;

/** the small version of a patch's picture ("/lol/latest/game/x.png"), "" for any other file */
export const smallPicture = (url: string, side: Side) =>
  CAN_SHRINK.test(url) ? serviceUrl(`thumb/${side}`, url) : "";

/** keeps the colours of what is clear, as a 3D view needs them */
const AS_THEY_ARE = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;

/** a picture for a 3D view, its longer side as long as `side` at most */
export async function readPicture(file: Blob, side = Number.POSITIVE_INFINITY) {
  const image = await createImageBitmap(file, AS_THEY_ARE);
  const share = side / Math.max(image.width, image.height);
  if (share >= 1) {
    return image;
  }
  const small = await createImageBitmap(image, {
    ...AS_THEY_ARE,
    resizeWidth: Math.max(1, Math.round(image.width * share)),
    resizeHeight: Math.max(1, Math.round(image.height * share)),
    resizeQuality: "medium",
  });
  image.close();
  return small;
}

/** The file of a picture's small copy, or of the picture itself when that does not come: some patches lie where nothing
 *  makes small ones */
export async function smallBytes(url: string, side: Side, downloads: Downloads) {
  const small = smallPicture(url, side);
  const bytes = small ? await downloads.bytes(small).catch(() => undefined) : undefined;
  downloads.signal.throwIfAborted();
  return bytes ?? downloads.bytes(url);
}
