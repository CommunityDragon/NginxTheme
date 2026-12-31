// The pictures a model wears. They come as the server's small copies, so that it stands soon, and a machine that can
// show more of them gets sharper ones after that. The page has none of them any longer than it takes to put them on
// the card: decoded they are the largest thing it would keep.
import { type Figure, keepTextures } from "../../../lib/character/figure.ts";
import { inTurns } from "../../../lib/in-turns.ts";
import { hasCard } from "../../../lib/scene/card.ts";
import { type Downloads, ifPresent } from "../../../lib/scene/downloads.ts";
import { readPicture, type Side, smallBytes } from "../../../lib/small-picture.ts";
import { isLikePhone } from "../../../lib/viewer/device.ts";
import type { StagedPictures } from "../../../lib/viewer/player.ts";

/** a texture by its file, and the picture the viewer draws. The .glb gets the file itself */
export interface Texture {
  path: string;
  image: ImageBitmap | undefined;
  /** only while a .glb is made */
  png?: Uint8Array<ArrayBuffer>;
}

const EFFECT_SIDE = 256;
/** so many sharper pictures come at the same time */
const AT_ONCE = 2;
/** as the file in the game is */
const WHOLE = "whole";
type Size = Side | typeof WHOLE;

/** the size of the first pictures, and of those that take their place, where any do: a machine without a card has to
 *  read all of a picture for each one it draws, and a phone has a small screen */
function sizesHere(): { first: Size; later: Size | undefined } {
  if (!hasCard()) {
    return { first: 512, later: undefined };
  }
  return { first: 512, later: isLikePhone() ? 1024 : WHOLE };
}

/** The same for the pictures of effects, of which only one is fetched. Most are small, and what glows has no fine lines:
 *  without a card `side` is as many pixels as a large one gets */
export function effectSizes(): { served?: Side; side?: number } {
  const { first, later } = sizesHere();
  if (later === WHOLE) {
    return {};
  }
  return { served: first === WHOLE ? undefined : first, side: later ? undefined : EFFECT_SIDE };
}

export function createPictures(root: string, downloads: Downloads) {
  const { first, later } = sizesHere();
  const textures = new Map<string, Texture>();
  let size = first;
  let worn: Pick<Figure<Texture>, "dresses"> | undefined;
  let isAway = false;

  const imageOf = async (path: string) => {
    const bytes = await ifPresent(
      size === WHOLE ? downloads.bytes(root + path) : smallBytes(root + path, size, downloads),
    );
    return bytes && readPicture(new Blob([bytes])).catch(() => undefined);
  };

  const load = keepTextures(async (path): Promise<Texture | undefined> => {
    const texture = { path, image: await imageOf(path) };
    textures.set(path, texture);
    return texture;
  });

  /** gives a texture another picture, wherever the model wears it */
  function put(texture: Texture, image: ImageBitmap | undefined) {
    texture.image = image;
    for (const { images } of worn?.dresses.values() ?? []) {
      if (image && images.has(texture.path)) {
        images.set(texture.path, image);
      } else if (!image) {
        images.delete(texture.path);
      }
    }
  }

  const staged: StagedPictures = {
    isAway: () => isAway,
    release() {
      isAway = true;
      for (const { image } of textures.values()) {
        image?.close();
      }
    },
    async restore() {
      await Promise.all(
        [...textures.values()].map(async (texture) => {
          put(texture, await imageOf(texture.path).catch(() => undefined));
        }),
      );
      isAway = false;
    },
    async sharpen(change) {
      if (later === undefined || size === later) {
        return;
      }
      size = later;
      await inTurns([...textures.values()], AT_ONCE, async (texture) => {
        const image = await imageOf(texture.path).catch(() => undefined);
        const old = texture.image;
        if (image && old && !downloads.signal.aborted) {
          put(texture, image);
          change(old, image);
        }
        image?.close();
      });
    },
  };
  return {
    load,
    staged,
    /** the model that wears them */
    wornBy(figure: Pick<Figure<Texture>, "dresses">) {
      worn = figure;
    },
  };
}

/** the files themselves, for a .glb. `drop` lets go of them again */
export async function fetchFiles(textures: Texture[], root: string, downloads: Downloads) {
  const missing = textures.filter(({ png }) => png === undefined);
  await Promise.all(
    missing.map(async (texture) => {
      const bytes = await ifPresent(downloads.bytes(root + texture.path));
      texture.png = bytes && new Uint8Array(bytes);
    }),
  );
  return {
    drop() {
      for (const texture of missing) {
        texture.png = undefined;
      }
    },
  };
}
