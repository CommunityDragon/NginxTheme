// Where the 3D models of a game are (src/extensions/models), and its maps, which are in the same folder and
// have another page (src/extensions/map), for the pages that link to them. League's have pages of their own
// (src/extensions/model, and map too).

import { askFirst, isMissing } from "./service.ts";
import { isLinked } from "./short-links-url.ts";
import { viewRoot } from "./view-root.ts";

/** the versions that have them; the extension's manifest has the same lists */
const VERSIONS: Record<string, RegExp> = {
  tft: /^(?:latest|pbe|19\.(?:[2-9]|\d\d+)|[2-9]\d\.\d+)$/,
  val: /^(?:latest|(?:13\.(?:1[1-9]|[2-9]\d)|(?:1[4-9]|[2-9]\d)\.\d\d)\.\d\d\.\d+)$/,
  "2xko": /^(?:latest|1\.3\.(?:[3-9]|\d\d+)|1\.(?:[4-9]|\d\d+)\.\d+|(?:[2-9]|\d\d+)\.\d+\.\d+)$/,
  lor: /^(?:latest|7\.11\.(?:1[6-9]|[2-9]\d|\d{3,})|7\.(?:1[2-9]|[2-9]\d)\.\d+|(?:[89]|\d\d+)\.\d+\.\d+)$/,
};

/** the games that have their maps too, since the same version */
const WITH_MAPS = ["val", "2xko"];

function hasFiles(version: string) {
  const [game, channel = ""] = version.split("/");
  return VERSIONS[game]?.test(channel) === true;
}

/** whether the version ("tft/latest") has them and the visitor did not turn the page off */
export const hasModels = (version: string) =>
  hasFiles(version) && !window.CD.disabledExtensions.models;

/** the same for maps that one can fly over and walk through */
export const hasMaps = (version: string) =>
  WITH_MAPS.includes(version.split("/")[0]) &&
  hasFiles(version) &&
  !window.CD.disabledExtensions.map;

/** the page of one of them: of a model by its key, or of a thing by the one it has on the game's other pages */
export const modelPageUrl = (version: string, key: string) =>
  `${viewRoot(version)}?view=models&model=${encodeURIComponent(key)}`;

/** the page of a map */
export const mapPageUrl = (version: string, key: string) =>
  `${viewRoot(version)}?view=map&map=${encodeURIComponent(key)}`;

/** the list with everything about each model */
export const wholeModelList = (version: string) => `/${version}/cdragon/models/models.json`;

/** Where the list of the models is, the first that is there. The light one has what tells them apart. A version
 *  without short links has none, as nothing else would say the rest about a model */
export const modelLists = (version: string) => [
  ...(isLinked(version) ? [`/${version}/cdragon/light-lists/models.json`] : []),
  wholeModelList(version),
];

/** the answers so far, by the address of the file */
const asked = new Map<string, Promise<string | undefined>>();

/** the key of the model of a thing of VALORANT or 2XKO, or of a map, undefined for one without. It is the thing's own, and
 *  so is the name of its file; the list of all of them is too large to load for one link */
export function ownModel(version: string, id: string) {
  const url = `/${version}/cdragon/models/${encodeURIComponent(id)}.glb`;
  const answer =
    asked.get(url) ??
    fetch(url, { method: "HEAD" }).then(
      ({ ok }) => (ok ? id : undefined),
      () => undefined,
    );
  asked.set(url, answer);
  return answer;
}

/** a model of a list, as far as a link needs it */
interface LinkedModel {
  key: string;
  id?: string;
  file?: string;
}

/** the lists that were loaded, by their addresses */
const lists = new Map<string, Promise<LinkedModel[]>>();

/** the first of the places that has one */
function askList(places: string[]) {
  const [url] = places;
  const list =
    lists.get(url) ??
    askFirst<{ models: LinkedModel[] }>(places).then(
      ({ file }) => file.models,
      (error) => {
        if (!isMissing(error)) {
          // the next page asks again
          lists.delete(url);
        }
        return [];
      },
    );
  lists.set(url, list);
  return list;
}

/** the same for a thing of Runeterra: the files have the makers' names, and the short list of all of them says
 *  which one is whose */
export const listedModel = async (version: string, id: string) =>
  (await askList(modelLists(version))).find((model) => model.id === id && model.file)?.key;

/** whether a .glb is a map: those are among the models, and nothing in their names tells them apart */
export const isMap = async (version: string, key: string) =>
  key !== "" &&
  hasMaps(version) &&
  (await askList([`/${version}/cdragon/models/maps.json`])).some(
    (map) => map.key === key.toLowerCase() && map.file,
  );
