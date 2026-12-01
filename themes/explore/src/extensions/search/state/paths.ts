// Names and URLs: how a path in the list becomes a link, and what to search for a missing name.
import PATH_VIEW_FOLDERS from "virtual:cd-games-views";

/** a path in the list as a URL on this site (each part encoded) */
export const urlOf = (patch: string, path: string) =>
  `/${patch}/${path.split("/").map(encodeURIComponent).join("/")}`;

/** the folder searched from, relative to the patch and ending in "/" ("" at its root) */
export const normalizePrefix = (patch: string, prefix: string) => {
  let folder = prefix.replace(/^\/+/, "");
  if (folder === patch || folder.startsWith(`${patch}/`)) {
    folder = folder.slice(patch.length + 1);
  }
  return folder && !folder.endsWith("/") ? `${folder}/` : folder;
};

/** decodeURIComponent, or the text as is when it is malformed. Same as lib/rows decodeSafely
 *  (kept: sharing it would add a chunk) */
export const decodeSafely = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

/** shorter forms of a missing file name to search instead: without the extension, then without
 *  each last _part, then (a typo at the end) one and two letters fewer; never under 3 letters */
export const stemsOf = (name: string) => {
  const stems: string[] = [];
  let stem = name.trim().toLowerCase();
  const add = (candidate: string) => {
    if (candidate.length >= 3 && candidate !== stem && !stems.includes(candidate)) {
      stems.push(candidate);
    }
  };

  const dotAt = stem.lastIndexOf(".");
  if (dotAt > 0) {
    add(stem.slice(0, dotAt));
    stem = stem.slice(0, dotAt);
  }
  for (let i = stem.search(/[_-][^_-]*$/); i > 0; i = stem.search(/[_-][^_-]*$/)) {
    add(stem.slice(0, i));
    stem = stem.slice(0, i);
  }
  for (let k = 1; k <= 2; k++) {
    add(stem.slice(0, -k));
  }
  return stems;
};

// A folder inside a patch is an explore listing with the details panel, except a folder that opens
// a path view (the games' manifests, PATH_VIEW_FOLDERS): that is its own page, so a file in it
// links to the folder.
const PATCH_FOLDER = /^\/[^/]+\/(?:latest|pbe|\d+(?:\.\d+)+)\/.+\/$/;

/** where a row opens: a file opens in its folder's details panel (#f=name), not as the raw file */
export const viewUrl = (url: string) => {
  const nameStart = url.lastIndexOf("/") + 1;
  const folder = url.slice(0, nameStart);
  return nameStart < url.length && PATCH_FOLDER.test(folder) && !PATH_VIEW_FOLDERS.test(folder)
    ? `${folder}#f=${url.slice(nameStart)}`
    : url;
};
