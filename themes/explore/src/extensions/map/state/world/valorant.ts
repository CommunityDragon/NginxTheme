// VALORANT's maps: seen from above at first, from as high as the whole of one fits in.
import { createFileLibrary } from "../../../../lib/file-library.ts";
import type { Box } from "../../../../lib/scene/sight.ts";
import { agentsLocale, agentsPageUrl, hasAgents } from "../../../../lib/valorant.ts";
import type { Ground, Lens } from "../flight.ts";
import { footNear, onGround } from "./callouts.ts";
import type { ListedWorld, WorldGame, WorldNames } from "./games.ts";
import { flyOver } from "./overview.ts";

/** in metres and radians */
const LENS: Lens = { angle: 0.9, tilts: [0.1, 1.55], nearest: 5, near: 0.4 };
/** the farthest of the scenery */
const FAR = 2500;
/** how far one may go past the outermost callouts, and below and above them */
const PAST = 25;
const [BELOW, ABOVE] = [8, 24];

/** the maps of two modes stand under headings of their own: their keys start with the makers' word for the mode */
const KINDS: [RegExp, string][] = [
  [/^hurm_/, "team"],
  [/^(?:skirmish_|duel_)/, "skirmish"],
];

interface MapNames {
  id: string;
  name: string;
  picture: string | null;
  /** how its minimap lies on it: only the maps for matches of the usual kind have that */
  scale?: object | null;
  /** each with its English name, "A Garden", when that is another one */
  callouts: { name: string; english?: string; area: { name: string } }[];
}

export const valorantWorlds: WorldGame = {
  first: "ascent",
  headings: ["standard", "team", "skirmish", "other"],
  headingOf: (key, words) =>
    KINDS.find(([pattern]) => pattern.test(key))?.[1] ?? (words?.isApart ? "other" : "standard"),
  loadNames,
  pageOf: (version, id) => (hasAgents(version) ? agentsPageUrl(version, "map", id) : undefined),
  pageText: "aboutMap",
  hasCallouts: true,
  openOverview: flyOver(groundOf),
  areaOf,
  groundAt: ({ places = [] }, x, z) => footNear(places, x, z)?.[1],
  entranceOf({ camera: { target }, places = [] }) {
    const [x, , z] = footNear(onGround(places), target[0], target[2]) ?? target;
    return { x, z };
  },
  far: FAR,
  sky: { above: [0.36, 0.55, 0.82], horizon: [0.76, 0.85, 0.94], below: [0.5, 0.6, 0.72] },
  texts: {
    title: "title",
    filter: "filter",
    overview: "fromAbove",
    reset: "reset",
    hint: "hint",
    hintTouch: "hintTouch",
  },
};

async function loadNames(version: string, ended: AbortSignal): Promise<WorldNames> {
  const files = createFileLibrary<{ maps: MapNames[] }>(version, ["maps"], agentsLocale(), ended);
  await files.want("maps");
  const words = [...files.byId.maps.value].map(
    ([id, { name, picture, scale, callouts }]) =>
      [id, { name, picture, places: placesOf(callouts), isApart: scale === null }] as const,
  );
  return { names: new Map(words), lang: files.lang.value };
}

/** what players call the places of a map, by the English names that the list of the maps has */
const placesOf = (callouts: MapNames["callouts"]) =>
  new Map(
    callouts.flatMap(({ name, english, area }) =>
      english ? [[english, `${area.name} ${name}`]] : [],
    ),
  );

function groundOf({ camera: { position, target }, ...world }: ListedWorld): Ground {
  const { low, high } = areaOf({ camera: { position, target }, ...world });
  const back = position.map((value, k) => value - target[k]);
  const distance = Math.hypot(...back);
  return {
    low: [low[0], low[2]],
    high: [high[0], high[2]],
    height: target[1],
    far: FAR,
    lens: LENS,
    start: {
      x: target[0],
      z: target[2],
      distance,
      turn: Math.atan2(back[0], back[2]),
      tilt: Math.asin(back[1] / distance),
    },
  };
}

/** round the callouts; a map without them is as large as what its camera sees at the start */
function areaOf({ camera: { position, target }, places = [] }: ListedWorld): Box {
  const around = 0.55 * Math.hypot(...position.map((value, k) => value - target[k]));
  const points = places.map((place) => place.position);
  const edge = (side: 1 | -1, more: number[]) =>
    more.map((value, k) =>
      points.length > 0
        ? side * Math.max(...points.map((point) => side * point[k])) + side * value
        : target[k] + side * (k === 1 ? value : around),
    );
  return { low: edge(-1, [PAST, BELOW, PAST]), high: edge(1, [PAST, ABOVE, PAST]) };
}
