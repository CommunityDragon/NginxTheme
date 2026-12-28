// The game's data often has a name's number instead of the name, written "{44fc6ec4}" here when nobody
// knows what it stands for; so names are compared by number.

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
