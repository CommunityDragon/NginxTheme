// The game's pictures, made small. Cards that stand on the board have a wide one; what is played from the
// hand has a round one, and so do powers and most relics.
import { smallPicture } from "../../../lib/small-picture.ts";
import type { Card } from "./files.ts";

/** the address of a file of the version; its path is below the version's folder */
export const fileUrl = (version: string, path: string) => `/${version}/${path}`;

/** the address of a small picture, undefined for a thing that has none */
export const pictureOf = (version: string, path: string | null, side: 80 | 320 | 512) =>
  path ? smallPicture(fileUrl(version, path), side) : undefined;

/** a picture as large as a page shows it, with its file and the small one of the lists */
export const fullPicture = (version: string, path: string | null) =>
  path
    ? {
        href: fileUrl(version, path),
        source: smallPicture(fileUrl(version, path), 512),
        small: smallPicture(fileUrl(version, path), 320),
      }
    : undefined;

const WIDE = ["unit", "landmark"];

export const hasRoundPicture = ({ type }: Card) => type !== null && !WIDE.includes(type);

/** round in a square, as the game has it for a power; the other icons fill their square */
export const isRoundIcon = (path: string | null) => path?.includes("/illustrations/") ?? false;
