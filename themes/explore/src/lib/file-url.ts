// Where a file opens on this site.
import PATH_VIEW_FOLDERS from "virtual:cd-games-views";

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/** a path's folder and name */
export function splitPath(path: string) {
  const at = path.lastIndexOf("/") + 1;
  return { folder: path.slice(0, at), name: path.slice(at) };
}

/** the file itself, on a patch ("lol/latest") */
export const fileUrl = (patch: string, path: string) => `/${patch}/${encodePath(path)}`;

/** the file in its folder's listing, with the details panel open on it */
export function inFolderUrl(patch: string, path: string) {
  const { folder, name } = splitPath(path);
  const url = fileUrl(patch, folder);
  // a folder with a view of its own shows its plain listing
  const listing = PATH_VIEW_FOLDERS.test(url) ? "?view=files" : "";
  return `${url}${listing}#f=${encodeURIComponent(name)}`;
}
