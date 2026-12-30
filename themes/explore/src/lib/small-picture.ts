// Pictures made small by the server, under /thumb/: a splash of 2 MB is about 20 KB as a card.

import { serviceUrl } from "./service-url.ts";

/** the shorter side the server makes, in pixels: a search result's, a small tile's, a grid card's, a
 *  texture's in a 3D view. The last two keep the colours of clear parts. A picture that is smaller already
 *  keeps its size, but takes a fifth of the bytes */
export type Side = 80 | 160 | 320 | 512 | 1024;

const CAN_SHRINK = /^\/\w+\/[^/]+\/.+\.(png|jpe?g|webp|gif)$/i;

/** the small version of a patch's picture ("/lol/latest/game/x.png"), "" for any other file */
export const smallPicture = (url: string, side: Side) =>
  CAN_SHRINK.test(url) ? serviceUrl(`thumb/${side}`, url) : "";
