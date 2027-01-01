// The page the blocks are on: its document, and where a link to a path opens

import { listingUrl, splitPath } from "../../../lib/file-url";

/** the document, in a name that minifies */
export const doc = document;

/** a file opens in its folder with the details panel on it; a folder opens itself */
export function openHref(path: string) {
  const { folder, name } = splitPath(path);
  return name === "" ? path : `${listingUrl(folder)}#f=${name}`;
}
