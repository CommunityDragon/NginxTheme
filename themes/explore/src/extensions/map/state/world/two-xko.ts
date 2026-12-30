// 2XKO's stages: seen as in a fight. They were made for that one view, so the camera stays in front of them.
import { createFileLibrary } from "../../../../lib/file-library.ts";
import type { Box } from "../../../../lib/scene/sight.ts";
import { fightersLocale, fightersPageUrl, hasFighters } from "../../../../lib/two-xko.ts";
import type { Setting } from "../../../../lib/viewer/camera.ts";
import type { ListedWorld, WorldGame, WorldNames } from "./games.ts";
import { circleIn } from "./overview.ts";

const DEGREE = Math.PI / 180;
/** on a picture that is higher than wide the view would be too high: this is the most, in radians */
const HIGHEST = 1.15;
/** how wide it is when the list does not say it, in degrees */
const WIDE = 65;
/** how far one may turn to each side, from how far below to how far above, and how far one may go back */
const TURNS = 1.1;
const TILTS: [number, number] = [-0.35, 0.8];
const BACK = 2.2;
/** how near one gets to what the camera looks at, in metres */
const NEAREST = 0.8;
/** how far to the sides, up and into the stage */
const ROOM = [7, 2.5, 4];
/** the sky is painted on something very large */
const FAR = 20000;

interface StageNames {
  id: string;
  name: string;
  picture: string | null;
}

export const twoXkoWorlds: WorldGame = {
  first: "tav_tavern",
  headings: ["stages"],
  headingOf: () => "stages",
  loadNames,
  pageOf: (version, id) =>
    hasFighters(version) ? fightersPageUrl(version, "stage", id) : undefined,
  pageText: "aboutStage",
  hasCallouts: false,
  openOverview: circleIn(settingOf),
  areaOf,
  // the fighters stand on 0
  groundAt: () => 0,
  entranceOf(world) {
    const { position } = world.camera;
    return { place: [position[0], 0, position[2]], turn: settingOf(world).start.turn };
  },
  far: FAR,
  sky: { above: [0.07, 0.08, 0.1], horizon: [0.07, 0.08, 0.1], below: [0.07, 0.08, 0.1] },
  texts: {
    title: "titleStages",
    filter: "filterStages",
    overview: "fromFront",
    reset: "resetStage",
    hint: "hintStage",
    hintTouch: "hintStageTouch",
  },
};

async function loadNames(version: string, ended: AbortSignal): Promise<WorldNames> {
  const kinds: "stages"[] = ["stages"];
  const files = createFileLibrary<{ stages: StageNames[] }>(
    version,
    kinds,
    fightersLocale(),
    ended,
  );
  await files.want("stages");
  return { names: files.byId.stages.value, lang: files.lang.value };
}

function settingOf({ camera: { position, target, fieldOfView = WIDE } }: ListedWorld): Setting {
  const back = position.map((value, k) => value - target[k]);
  const distance = Math.hypot(...back);
  const half = Math.tan((fieldOfView / 2) * DEGREE);
  return {
    start: {
      target,
      distance,
      turn: Math.atan2(back[0], back[2]),
      tilt: Math.asin(back[1] / distance),
    },
    angle: (aspect) => Math.min(HIGHEST, 2 * Math.atan(half / aspect)),
    turns: TURNS,
    tilts: TILTS,
    distances: [NEAREST, distance * BACK],
    room: ROOM,
    near: 0.05,
    far: FAR,
  };
}

/** the lane of the fighters and a few steps to each side of it */
function areaOf({ camera: { target } }: ListedWorld): Box {
  return {
    low: target.map((value, k) => value - [12, 3, 5][k]),
    high: target.map((value, k) => value + [12, 6, 7][k]),
  };
}
