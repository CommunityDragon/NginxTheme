// Loads the figures that stand on a map (placements.ts): each skin once, however often it stands there,
// with the animation it plays.
import {
  keepTextures,
  loadFigure,
  loadMotion,
  visibleLook,
} from "../../../lib/character/figure.ts";
import { type Motion, worldsAt } from "../../../lib/character/motion.ts";
import { inTurns } from "../../../lib/in-turns.ts";
import type { Downloads } from "../../../lib/scene/downloads.ts";
import type { Group } from "./group.ts";
import { loadPicture } from "./pictures.ts";
import type { Placement } from "./placements.ts";

/** skins on their way at the same time */
const AT_ONCE = 4;
/** the moments of an animation, from 0 to 1, that tell how far it reaches */
const MOMENTS = [0, 0.25, 0.5, 0.75];

interface Request {
  /** the patch's folder */
  root: string;
  placements: Placement[];
  isShown(placement: Placement): boolean;
  /** a file needs the paths of the originals only */
  hasImages?: boolean;
}

/** hands each group over when all of it is there, those that show now first. What cannot be loaded is
 *  left out: the map is a map without it */
export async function loadFigures(
  { root, placements, isShown, hasImages = true }: Request,
  downloads: Downloads,
  onGroup: (group: Group) => void,
) {
  const game = `${root}game/`;
  const load = keepTextures(async (path) => {
    if (!hasImages) {
      return { path, image: undefined };
    }
    const image = await loadPicture(game + path, 512, downloads);
    return image && { image, path };
  });
  const skins = groupBy(placements, ({ character, skin }) => `${character} ${skin}`).sort(
    (one, other) => Number(other.some(isShown)) - Number(one.some(isShown)),
  );

  await inTurns(skins, AT_ONCE, async (places) => {
    const [{ character, skin }] = places;
    const request = { root: game, character, skin, pick: visibleLook };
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

export function groupBy<T>(items: T[], keyOf: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

function reachOf({ mesh, skeleton }: Group["figure"], motion: Motion | undefined) {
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
