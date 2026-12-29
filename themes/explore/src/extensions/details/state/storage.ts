// What the panel keeps in localStorage (through CD): cd.prefs (nodet: the panel closed), cd.pins
// (pathnames, folders end in "/").
import { readList } from "../../../lib/lists";

const prefs = (CD: CDGlobal) => {
  try {
    return JSON.parse(CD.getStored("cd.prefs") || "{}") || {};
  } catch {
    return {};
  }
};

/** show or hide the panel's column (html.dp); `save` keeps the choice for the next page */
export function showPanel(CD: CDGlobal, shown: boolean, save = true) {
  document.documentElement.classList.toggle("dp", shown);
  if (save) {
    CD.setStored("cd.prefs", JSON.stringify({ ...prefs(CD), nodet: !shown || undefined }));
  }
}

/** the pinned pathnames */
export const readPins = () => readList("cd.pins");

/** pin or unpin a pathname; true when it is pinned now */
export function togglePin(CD: CDGlobal, path: string) {
  const list = readPins();
  const pinned = !list.includes(path);
  CD.setStored(
    "cd.pins",
    JSON.stringify(pinned ? [...list, path] : list.filter((pinnedPath) => pinnedPath !== path)),
  );
  return pinned;
}
