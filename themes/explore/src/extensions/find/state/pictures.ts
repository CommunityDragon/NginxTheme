// Where a picture of ours is: its file, its small copy, its folder.
import { fileUrl, inFolderUrl } from "../../../lib/file-url";
import { type Side, smallPicture } from "../../../lib/small-picture";
import type { FoundPicture, OurPicture } from "./service";

const patchOf = ({ game, version }: OurPicture) => `${game}/${version}`;

/** as the address and the service call it: "lol/latest/game/x.png" */
export const nameOf = (picture: OurPicture) => `${patchOf(picture)}/${picture.path}`;

/** the picture of that name */
export function pictureNamed(name: string): OurPicture {
  const [game, version, ...folders] = name.split("/");
  return { game, version, path: folders.join("/") };
}

/** whether a picture is the one of that name, of whichever version */
export function isPlace(picture: OurPicture, name: string) {
  const { game, path } = pictureNamed(name);
  return picture.game === game && picture.path === path;
}

/** one of the places where a picture is, and its size there */
export interface Place extends OurPicture {
  width: number;
  height: number;
}

/** all places of a picture, the largest first */
export const placesOf = (picture: FoundPicture): Place[] =>
  [picture, ...(picture.copies ?? [])].flatMap(
    ({ game, version, path, width, height, same = [] }) =>
      [path, ...same].map((one) => ({ game, version, path: one, width, height })),
  );

export const fileOf = (picture: OurPicture) => fileUrl(patchOf(picture), picture.path);

/** in its folder's listing, with the details panel open on it */
export const folderOf = (picture: OurPicture) => inFolderUrl(patchOf(picture), picture.path);

/** the small copy, or the file where the server makes none */
export const smallOf = (picture: OurPicture, side: Side) =>
  smallPicture(fileOf(picture), side) || fileOf(picture);
