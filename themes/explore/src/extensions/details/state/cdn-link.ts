// A raw file's cdn.communitydragon.org endpoint (the ones the mock lists).
const CDN = "https://cdn.communitydragon.org/";

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const RULES: [RegExp, (m: RegExpExecArray) => string][] = [
  [/v1\/champion-icons\/(\d+)\.png$/, (m) => `champion/${m[1]}/square`],
  [/v1\/champions\/(\d+)\.json$/, (m) => `champion/${m[1]}/data`],
  [/v1\/profile-icons\/(\d+)\.jpg$/, (m) => `profile-icon/${m[1]}`],
  [
    /characters\/(\w+)\/skins\/\w+\/images\/\w+_splash_(centered|tile)_(\d+)\.jpg$/,
    (m) =>
      `champion/${capital(m[1])}/${m[2] === "tile" ? "tile" : "splash-art/centered"}/skin/${m[3]}`,
  ],
  [
    /characters\/(\w+)\/hud\/icons2d\/icons_\w+_([qwer])\.png$/,
    (m) => `champion/${capital(m[1])}/ability-icon/${m[2]}`,
  ],
];

/** the CDN URL for a file at `path` (the route's prefix + name) on `patch`, or "" */
export function cdnFor(patch: string, path: string): string {
  for (const [re, f] of RULES) {
    const m = re.exec(path);
    if (m) return `${CDN + patch.replace(/^lol\//, "")}/${f(m)}`;
  }
  return "";
}
