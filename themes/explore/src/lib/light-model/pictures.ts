// The pictures of a light model on the graphics card: the small levels of all of them for good, and larger ones
// where they show that large, in memory that is shared out when the model opens (lib/tiles/places.ts).
import type { PictureUse, Surface } from "../scene/surface.ts";
import { createCardPictures } from "../tiles/card-pictures.ts";
import { createHeap } from "../tiles/heap.ts";
import { createPlaces, type Places } from "../tiles/places.ts";
import type { Picture, PictureTable } from "../tiles/protocol.ts";
import { type Shares, type Stack, stacksFor } from "../tiles/stacks.ts";
import { LARGEST, type LightTails, type OpenedImage, type OpenLightModel } from "./protocol.ts";

/** how much memory the larger pictures get, and how their sizes share it */
export interface PictureRoom {
  bytes: number;
  shares: Shares;
}

/** the worker gets so many wishes at most */
const MOST_WISHES = 64;

export type LightPictures = ReturnType<typeof createLightPictures>;

export function createLightPictures(gl: WebGL2RenderingContext) {
  const card = createCardPictures(gl);
  const { blocks, layers, isUnpacked } = card;
  let stacks: Stack[] = [];
  let places: Places | undefined;
  let missing = createHeap(1);

  return {
    /** what the worker has to know of the card */
    card: { blocks, layers },
    isUnpacked,
    /** shares out the memory for a model, and puts its small levels there */
    open(model: OpenLightModel, { tails, largest }: LightTails, { bytes, shares }: PictureRoom) {
      const plainAbove = blocks === "etc" ? LARGEST.etc : LARGEST.bc;
      const sides = model.table.sides.map((side) => Math.min(side, largest));
      const table = { ...model.table, sides };
      const wearers = wornAtOnce(model, table);
      stacks = stacksFor(wearers, { bytes, shares, layers, isUnpacked, plainAbove });
      card.open(stacks);
      card.addTails(tails);
      places = createPlaces(table, stacks, tails);
      missing = createHeap(model.table.sides.length);
    },
    /** there is something to draw with */
    isOpen: () => places !== undefined,
    /** what follows is another picture of the model */
    begin: () => places?.begin(),
    /** a surface shows so large that the whole of its pictures would cover `reach` pixels of the screen */
    ask({ pictures }: Surface, reach: number) {
      for (const use of Object.keys(pictures) as PictureUse[]) {
        const picture = pictures[use];
        if (picture !== undefined) {
          places?.ask(picture, reach);
        }
      }
    },
    /** the pictures that should be larger, the most important first */
    wishes(isMoving: boolean) {
      missing.clear();
      places?.wishInto(missing, isMoving);
      const count = Math.min(MOST_WISHES, missing.count());
      return Uint32Array.from({ length: count }, () => missing.pop());
    },
    /** where a picture is now: its texture, its layer there, and whether it came in blocks */
    placeOf(picture: number) {
      const { textures = [], layers: own = [] } = places ?? {};
      const texture = textures[picture];
      return {
        texture: card.textures()[texture],
        layer: own[picture],
        isInBlocks: !stacks[texture]?.isPlain,
      };
    },
    set({ picture, side, levels }: Picture) {
      const place = places?.settle(picture, side);
      if (place) {
        card.set(place.texture, place.layer, levels);
      }
    },
    setImage({ picture, side, image }: OpenedImage) {
      const place = image && places?.settle(picture, side);
      if (place) {
        card.setImage(place.texture, place.layer, image);
      }
      image?.close();
    },
    clear() {
      card.clear();
      stacks = [];
      places = undefined;
    },
  };
}

/** The pictures that the model needs memory for: it wears one colour at a time, and most of them have as many
 *  pictures of each size. So for each size and kind as many as the colour has that needs most */
function wornAtOnce({ colours, surfaces }: OpenLightModel, table: PictureTable): PictureTable {
  const most = new Map<string, number[]>();
  for (const colour of colours) {
    const worn = new Set(
      colour.surfaces.flatMap((surface) => Object.values(surfaces[surface].pictures)),
    );
    const kinds = new Map<string, number[]>();
    for (const picture of worn) {
      const kind = `${table.sides[picture]} ${table.hasAlpha[picture]}`;
      kinds.set(kind, [...(kinds.get(kind) ?? []), picture]);
    }
    for (const [kind, pictures] of kinds) {
      if (pictures.length > (most.get(kind)?.length ?? 0)) {
        most.set(kind, pictures);
      }
    }
  }
  const all = [...most.values()].flat();
  return {
    sides: Uint16Array.from(all, (picture) => table.sides[picture]),
    hasAlpha: Uint8Array.from(all, (picture) => table.hasAlpha[picture]),
    cuts: Uint8Array.from(all, (picture) => table.cuts[picture]),
  };
}
