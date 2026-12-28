// The names of effects, joints and parts. The game's data often has a name's number instead of the name,
// written "{44fc6ec4}" here when nobody knows what it stands for; so names are compared by number.

/** the number of a name (FNV-1a over its small letters), or the one it already is */
export function nameHash(name: string): number {
  if (/^\{[0-9a-f]{8}\}$/.test(name)) {
    return Number.parseInt(name.slice(1, 9), 16);
  }
  let hash = 0x811c9dc5;
  for (const letter of name.toLowerCase()) {
    hash = Math.imul(hash ^ letter.charCodeAt(0), 0x01000193);
  }
  return hash >>> 0;
}

/** whether a part of a mesh is one of the names, given as their numbers */
export const isNamed = ({ name }: { name: string }, wanted: Set<number>) =>
  wanted.has(nameHash(name));

/** what the game's artists shorten in an effect's name */
const WORDS: Record<string, string> = {
  ba: "basic attack",
  buf: "buff",
  cas: "cast",
  cstm: "custom",
  env: "scenery",
  hud: "HUD",
  indicator: "indicator",
  lvl: "level",
  mis: "missile",
  tar: "hit",
  temp: "",
  z: "",
};

/** an effect's name as words, without its character and skin: "Ahri_Base_Q_mis" is "Q missile" */
export function effectLabel(name: string, character: string) {
  const parts = name.split("_").filter(Boolean);
  const isOwner = (part = "") => part.toLowerCase() === character.toLowerCase();
  const isSkin = (part = "") => /^(base|skin\d+)$/i.test(part);
  let start = isOwner(parts[0]) ? 1 : 0;
  start += isSkin(parts[start]) ? 1 : 0;
  const words = parts
    .slice(start)
    .flatMap((part) => part.replace(/([a-z])([A-Z])/g, "$1 $2").split(" "))
    .map((word) => WORDS[word.toLowerCase()] ?? word)
    .filter(Boolean)
    .map((word, i) => (i === 0 || word.length < 2 || word === "HUD" ? word : word.toLowerCase()));
  const label = words.join(" ") || name;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** what the list starts with: the spells by their keys, then the basic attacks */
const ORDER = [/^p\b|^passive/i, /^q\b/i, /^w\b/i, /^e\b/i, /^r\b/i, /^basic/i];

/** sorts labels the way people look for them */
export function byLabel(label: string, other: string) {
  const rank = (text: string) => {
    const place = ORDER.findIndex((pattern) => pattern.test(text));
    return place < 0 ? ORDER.length : place;
  };
  return rank(label) - rank(other) || label.localeCompare(other, "en", { numeric: true });
}
