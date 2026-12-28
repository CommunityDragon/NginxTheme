// The colour of a map's bushes. Their own picture is grey; the game takes the colour from a small picture
// of the whole map, another one for each dragon. Which pictures a map has is in the data of its mode.
import type { Downloads } from "../../../lib/scene/downloads.ts";
import { picturePath } from "./materials.ts";

/** where the data of the modes is, under the patch */
const MODES_FOLDER = "game/data/maps/shipping/";

/** the names the game has for the dragons' versions, with their layers */
const DRAGONS: Record<string, number> = {
  fire: 2,
  earth: 4,
  ocean: 8,
  cloud: 16,
  hextech: 32,
  chemtech: 64,
};

/** the pictures' paths under game/ by layer; 0 has the one for all others */
export type Grass = Map<number, string>;

interface SkinJson {
  __type?: string;
  mMapContainerLink?: string;
  mGrassTintTexture?: string;
  mAlternateAssets?: {
    mAlternateAssets?: { mVisibilityFlagName?: string; mGrassTintTextureName?: string }[];
  };
}

/** `id` is the map's folder and file: "map11/base_srx" */
export async function loadGrass(root: string, id: string, downloads: Downloads): Promise<Grass> {
  const folder = id.slice(0, id.indexOf("/"));
  // older versions of Summoner's Rift
  const mode = folder === "sr" ? "map11" : folder;
  const bin = await downloads.json<Record<string, SkinJson | null>>(
    `${root}${MODES_FOLDER}${mode}/${mode}.bin.json`,
  );
  return grassOf(Object.values(bin), id);
}

/** the pictures of the skin that shows this map */
export function grassOf(skins: (SkinJson | null)[], id: string): Grass {
  const skin = skins.find(
    (candidate) =>
      candidate?.__type === "MapSkin" &&
      candidate.mMapContainerLink?.toLowerCase().endsWith(`/mapgeometry/${id}`),
  );
  const grass: Grass = new Map();
  if (skin?.mGrassTintTexture) {
    grass.set(0, picturePath(skin.mGrassTintTexture));
  }
  for (const asset of skin?.mAlternateAssets?.mAlternateAssets ?? []) {
    const layer = DRAGONS[asset.mVisibilityFlagName?.toLowerCase() ?? ""];
    if (layer && asset.mGrassTintTextureName) {
      grass.set(layer, picturePath(asset.mGrassTintTextureName));
    }
  }
  return grass;
}
