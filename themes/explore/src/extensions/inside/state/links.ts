// Where a found file opens on this site.
import PATH_VIEW_FOLDERS from "virtual:cd-games-views";
import type { FoundFile, Line } from "./service";

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/** the file's folder and name */
function split(path: string) {
  const at = path.lastIndexOf("/") + 1;
  return { folder: path.slice(0, at), name: path.slice(at) };
}

/** the file in its folder's listing, with the details panel open on it */
export function folderLink(patch: string, { path }: FoundFile) {
  const { folder, name } = split(path);
  const url = `/${patch}/${encodePath(folder)}`;
  // a folder with a view of its own shows its plain listing
  const listing = PATH_VIEW_FOLDERS.test(url) ? "?view=files" : "";
  return `${url}${listing}#f=${encodeURIComponent(name)}`;
}

/** the line's place: a .bin's object in the BIN viewer, else the file itself */
export function lineLink(patch: string, { path }: FoundFile, { keys }: Line) {
  const { folder, name } = split(path);
  if (!name.endsWith(".bin.json")) {
    return `/${patch}/${encodePath(path)}`;
  }
  const bin = encodeURIComponent(name.slice(0, -".json".length));
  const object = keys?.length ? `#${encodeURIComponent(keys[0])}` : "";
  return `/${patch}/${encodePath(folder)}?bin=${bin}${object}`;
}
