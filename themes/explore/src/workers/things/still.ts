// Makes a figure that stands still: posed once, without what is hidden, and with as few triangles and as small pictures
// as the machine wants. All of the work is done here, so that the page only has to put it on the graphics card.
import { type Clearness, clearnessOf, putSolidFirst } from "../../lib/character/clearness.ts";
import {
  isUnseen,
  keepTextures,
  loadFigure,
  loadMotion,
  visibleLook,
} from "../../lib/character/figure.ts";
import { rigOf } from "../../lib/character/joints.ts";
import { poseMesh, stanceOf } from "../../lib/character/posed.ts";
import { shorten } from "../../lib/character/shorter.ts";
import type { Mesh } from "../../lib/character/skn.ts";
import type { Downloads } from "../../lib/scene/downloads.ts";
import { readPicture, smallPicture } from "../../lib/small-picture.ts";
import type { Still, StillRequest, Worn } from "./protocol.ts";

/** the size of the small pictures the server makes, which keep the colours of what is clear */
const SERVED_SIDE = 512;

/** undefined for one that nobody sees */
export async function makeStill(
  { game, character, skin, idle, triangles, side }: StillRequest,
  downloads: Downloads,
): Promise<Still | undefined> {
  const load = keepTextures(async (path) => {
    const image = await loadPicture(game + path, side, downloads);
    return image && { image };
  });
  const request = { root: game, character, skin, pick: visibleLook, isPlain: true };
  const figure = await loadFigure(request, downloads, load);
  if (!figure) {
    return undefined;
  }

  const { clips, skeleton, textures, solid, look } = figure;
  const clip = clips.named(idle) ?? clips.idle;
  const motion =
    clip && skeleton
      ? await loadMotion(game, clip, skeleton, downloads).catch(() => undefined)
      : undefined;
  const { moment, joints } = stanceOf({ figure, clip, motion }, 0);
  const parts = moment.parts.filter((part) => part.indexCount > 0 && !isUnseen(look, part));
  if (parts.length === 0) {
    return undefined;
  }
  const shown = shorten({ ...figure.mesh, parts }, Number.POSITIVE_INFINITY);
  const posed = poseMesh(shown, rigOf(shown, skeleton), joints);
  const wears = parts.map((part) => ({
    image: textures.get(part)?.image,
    isSolid: solid.has(part),
  }));
  const meshes: Mesh[] = [];
  for (const most of triangles) {
    meshes.push(shorten(meshes.at(-1) ?? posed, most));
  }
  return {
    meshes,
    solidCounts: solidFirst(meshes, wears),
    wears,
    scale: look.scale,
    reach: reachOf(posed),
  };
}

/** sorts the triangles of each part as the card wants them, which takes too long for the page (body.ts) */
function solidFirst(meshes: Mesh[], wears: Worn[]) {
  const seen = new Map<ImageBitmap, Clearness | undefined>();
  for (const { image, isSolid } of wears) {
    if (image && !isSolid && !seen.has(image)) {
      seen.set(image, clearnessOf(image));
    }
  }
  return meshes.map(({ parts, indices, uvs }) =>
    parts.map((part, i) => {
      const { image, isSolid } = wears[i];
      const squares = image && seen.get(image);
      if (isSolid || !image) {
        return part.indexCount;
      }
      return squares ? putSolidFirst(indices, part, uvs, squares) : 0;
    }),
  );
}

function reachOf({ positions }: Mesh) {
  let most = 0;
  for (let i = 0; i < positions.length; i += 3) {
    most = Math.max(most, positions[i] ** 2 + positions[i + 1] ** 2 + positions[i + 2] ** 2);
  }
  return Math.sqrt(most);
}

/** the server's small copy, or the original when that does not come, as large as `side` at most */
async function loadPicture(url: string, side: number, { signal }: Downloads) {
  for (const address of [smallPicture(url, SERVED_SIDE), url]) {
    const response = address ? await fetch(address, { signal }).catch(() => undefined) : undefined;
    if (response?.ok) {
      return readPicture(await response.blob(), side);
    }
  }
  return undefined;
}
