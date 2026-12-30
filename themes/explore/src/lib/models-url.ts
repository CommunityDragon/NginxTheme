// Where the 3D models of a game are (src/extensions/models), for the pages that link to them. League's have a
// page of their own (src/extensions/model).

/** the versions that have them; the extension's manifest has the same lists */
const VERSIONS: Record<string, RegExp> = {
  tft: /^(?:latest|pbe|19\.(?:[2-9]|\d\d+)|[2-9]\d\.\d+)$/,
  val: /^(?:latest|(?:13\.(?:1[1-9]|[2-9]\d)|(?:1[4-9]|[2-9]\d)\.\d\d)\.\d\d\.\d+)$/,
  "2xko": /^(?:latest|1\.3\.(?:[3-9]|\d\d+)|1\.(?:[4-9]|\d\d+)\.\d+|(?:[2-9]|\d\d+)\.\d+\.\d+)$/,
};

/** whether the version ("tft/latest") has them and the visitor did not turn the page off */
export function hasModels(version: string) {
  const [game, channel = ""] = version.split("/");
  return VERSIONS[game]?.test(channel) === true && !window.CD.disabledExtensions.models;
}

/** the page of one of them: of a model by its key, or of a thing by the one it has on the game's other pages */
export const modelPageUrl = (version: string, key: string) =>
  `/${version}/?view=models&model=${encodeURIComponent(key)}`;

/** the answers so far, by the address of the file */
const asked = new Map<string, Promise<boolean>>();

/** whether a thing of VALORANT or 2XKO has a model. The key of that is the thing's own, and so is the name of
 *  its file; the list of all of them is too large to load for one link */
export function hasModel(version: string, key: string) {
  const url = `/${version}/cdragon/models/${encodeURIComponent(key)}.glb`;
  const answer =
    asked.get(url) ??
    fetch(url, { method: "HEAD" }).then(
      ({ ok }) => ok,
      () => false,
    );
  asked.set(url, answer);
  return answer;
}
