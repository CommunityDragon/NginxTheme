// Names and URLs: how a path in the list becomes a link, and what to search for a missing name.

export const urlOf = (patch: string, p: string) =>
  `/${patch}/${p.split("/").map(encodeURIComponent).join("/")}`;
export const normPrefix = (patch: string, p: string) => {
  let s = p.replace(/^\/+/, "");
  if (s === patch || s.startsWith(`${patch}/`)) s = s.slice(patch.length + 1);
  return s && !s.endsWith("/") ? `${s}/` : s;
};
// same as lib/rows dec (kept: sharing it would add a chunk)
export const dec = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
/** shorter forms of a missing file name to search instead: without the extension, then without
 *  each last _part, then (a typo at the end) one and two letters fewer; never under 3 letters */
export const stemsOf = (name: string) => {
  const out: string[] = [];
  let s = name.trim().toLowerCase();
  const add = (x: string) => {
    if (x.length >= 3 && x !== s && !out.includes(x)) out.push(x);
  };
  const dot = s.lastIndexOf(".");
  if (dot > 0) {
    add(s.slice(0, dot));
    s = s.slice(0, dot);
  }
  for (let i = s.search(/[_-][^_-]*$/); i > 0; i = s.search(/[_-][^_-]*$/)) {
    add(s.slice(0, i));
    s = s.slice(0, i);
  }
  for (let k = 1; k <= 2; k++) add(s.slice(0, -k));
  return out;
};

// A folder inside a patch is an explore listing with the details panel, except the folders below.
// VDIR duplicates League's path views (champions, summoner emblems, ranked emblems, TFT): those open as
// their own page, so a file in them links to the folder itself. Keep it in step with the routes.
const PDIR = /^\/[^/]+\/(?:latest|pbe|\d+(?:\.\d+)+)\/.+\/$/;
const VDIR =
  /^\/lol\/[^/]+\/(?:plugins\/rcp-be-lol-game-data\/global\/[^/]+\/v1\/champions|game\/assets\/loadouts\/summoneremblems|plugins\/rcp-fe-lol-static-assets\/global\/[^/]+\/ranked-emblem|cdragon\/tft)\/$/;
/** where a row opens: a file opens in its folder's details panel (#f=name), not as the raw file */
export const viewUrl = (u: string) => {
  const i = u.lastIndexOf("/") + 1;
  const dir = u.slice(0, i);
  return i < u.length && PDIR.test(dir) && !VDIR.test(dir)
    ? `${dir}#f=${u.slice(i)}`
    : u;
};
