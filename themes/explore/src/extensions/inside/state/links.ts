// Where a place in a found file opens on this site.
import { fileUrl, splitPath } from "../../../lib/file-url";
import type { FoundFile, Line } from "./service";

/** the line's place: a .bin's object in the BIN viewer, else the file itself */
export function lineLink(patch: string, { path }: FoundFile, { keys }: Line) {
  const { folder, name } = splitPath(path);
  if (!name.endsWith(".bin.json")) {
    return fileUrl(patch, path);
  }
  const bin = encodeURIComponent(name.slice(0, -".json".length));
  const object = keys?.length ? `#${encodeURIComponent(keys[0])}` : "";
  return `${fileUrl(patch, folder)}?bin=${bin}${object}`;
}
