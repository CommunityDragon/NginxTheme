// The pictures of a version of a game ("lor/latest"), made small.
import { smallPicture } from "./small-picture.ts";

/** the address of a file of the version; its path is below the version's folder */
export const fileUrl = (version: string, path: string) => `/${version}/${path}`;

/** the address of a small picture, undefined for a thing that has none */
export const pictureOf = (version: string, path: string | null, side: 80 | 320 | 512 | 1024) =>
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

/** the same for a picture with clear parts, through which the small one would show */
export const clearPicture = (version: string, path: string | null, side: 320 | 512 | 1024 = 512) =>
  path
    ? { href: fileUrl(version, path), source: smallPicture(fileUrl(version, path), side) }
    : undefined;
