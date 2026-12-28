// Loads the figures that stand on a map (placements.ts): each skin once, however often it stands there,
// with the animation it plays.
import type { Clip } from "../../../lib/character/clips.ts";
import {
  type Figure,
  keepTextures,
  loadFigure,
  loadMotion,
} from "../../../lib/character/figure.ts";
import { type Motion, worldsAt } from "../../../lib/character/motion.ts";
import type { SkinModel } from "../../../lib/character/skin.ts";
import { type Downloads, inTurns } from "../../../lib/scene/downloads.ts";
import { loadPicture } from "./pictures.ts";
import type { Placement } from "./placements.ts";

/** skins on their way at the same time */
const AT_ONCE = 4;
/** the moments of an animation, from 0 to 1, that tell how far it reaches */
const MOMENTS = [0, 0.25, 0.5, 0.75];

/** a skin that does one thing, wherever on the map it stands */
export interface Group {
  figure: Figure;
  clip: Clip | undefined;
  motion: Motion | undefined;
  /** no part of it is farther than this from the spot it stands on */
  reach: number;
  places: Placement[];
}

/** hands each group over when all of it is there, those that show now first. What cannot be loaded is
 *  left out: the map is a map without it */
export async function loadFigures(
  root: string,
  placements: Placement[],
  isShown: (placement: Placement) => boolean,
  downloads: Downloads,
  onGroup: (group: Group) => void,
) {
  const game = `${root}game/`;
  const load = keepTextures(async (path) => {
    const image = await loadPicture(game + path, 512, downloads);
    return image && { image };
  });
  const skins = groupBy(placements, ({ character, skin }) => `${character} ${skin}`).sort(
    (one, other) => Number(other.some(isShown)) - Number(one.some(isShown)),
  );

  await inTurns(skins, AT_ONCE, async (places) => {
    const [{ character, skin }] = places;
    const request = { root: game, character, skin, pick: visible };
    const figure = await loadFigure(request, downloads, load).catch(leaveOut);
    if (!figure) {
      return;
    }
    for (const same of groupBy(places, ({ idle }) => idle.toLowerCase())) {
      const { clips, skeleton } = figure;
      const clip = clips.named(same[0].idle) ?? clips.idle;
      const motion =
        clip && skeleton
          ? await loadMotion(game, clip, skeleton, downloads).catch(leaveOut)
          : undefined;
      downloads.signal.throwIfAborted();
      onGroup({ figure, clip, motion, reach: reachOf(figure, motion), places: same });
    }
  });

  function leaveOut(error: unknown) {
    downloads.signal.throwIfAborted();
    console.warn(error);
    return undefined;
  }
}

/** a skin's first model, unless it is a helper of the game's: a spot to click on has a mesh, but no
 *  picture to wear or no size */
const visible = ([look]: SkinModel[]) => {
  const isDressed = look && (look.texture || look.material || look.textures.size > 0);
  return isDressed && look.scale > 0 ? look : undefined;
};

function groupBy<T>(items: T[], keyOf: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

function reachOf({ mesh, skeleton }: Figure, motion: Motion | undefined) {
  let own = 0;
  for (let i = 0; i < mesh.positions.length; i += 3) {
    own = Math.max(own, Math.hypot(...mesh.positions.subarray(i, i + 3)));
  }
  const length = motion ? motion.frameCount * motion.frameTime : 0;
  const joints = skeleton
    ? MOMENTS.flatMap((moment) => worldsAt(skeleton, motion, moment * length))
    : [];
  const distances = joints.map((world) => Math.hypot(world[12], world[13], world[14]));
  return own + distances.reduce((most, distance) => Math.max(most, distance), 0);
}
