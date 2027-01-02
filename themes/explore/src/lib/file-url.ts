// Where a file opens on this site.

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
  return `${fileUrl(patch, folder)}#f=${encodeURIComponent(name)}`;
}
