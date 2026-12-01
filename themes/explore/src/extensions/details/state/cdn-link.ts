// A raw file's cdn.communitydragon.org endpoint (the ones the mock lists).
const CDN = "https://cdn.communitydragon.org/";

const capital = (word: string) => word[0].toUpperCase() + word.slice(1);

const RULES: [RegExp, (match: RegExpExecArray) => string][] = [
  [/v1\/champion-icons\/(\d+)\.png$/, (match) => `champion/${match[1]}/square`],
  [/v1\/champions\/(\d+)\.json$/, (match) => `champion/${match[1]}/data`],
  [/v1\/profile-icons\/(\d+)\.jpg$/, (match) => `profile-icon/${match[1]}`],
  [
    /characters\/(\w+)\/skins\/\w+\/images\/\w+_splash_(centered|tile)_(\d+)\.jpg$/,
    (match) =>
      `champion/${capital(match[1])}/${match[2] === "tile" ? "tile" : "splash-art/centered"}/skin/${match[3]}`,
  ],
  [
    /characters\/(\w+)\/hud\/icons2d\/icons_\w+_([qwer])\.png$/,
    (match) => `champion/${capital(match[1])}/ability-icon/${match[2]}`,
  ],
];

/** the CDN URL for a file at `path` (the route's prefix + name) on `patch`, or "" */
export function cdnFor(patch: string, path: string): string {
  for (const [pattern, build] of RULES) {
    const match = pattern.exec(path);
    if (match) {
      return `${CDN + patch.replace(/^lol\//, "")}/${build(match)}`;
    }
  }
  return "";
}
