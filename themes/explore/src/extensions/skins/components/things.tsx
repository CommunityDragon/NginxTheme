// What a tile or a row shows of a skin, an icon and everything else, and how its picture is drawn.
import {
  type ArtThing,
  ArtTile,
  TILE,
  type TileShape,
  tileHeight,
} from "../../../components/ArtTile";
import type { ShelfLayout } from "../../../components/ShelfRows";
import type { Translate } from "../../../lib/dict";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";
import { wordFor, wordIn } from "../../../lib/words";
import type { Kind } from "../state/address";
import { type Listed, type ListedSkin, RARITIES } from "../state/files";
import { langOf } from "../state/library";
import { newestIn } from "../state/lists";
import { hasGems, OLDER } from "../state/patches";
import type { SkinsState } from "../state/skins";
import { patchName } from "./texts";

/** two beside each other on a phone, where a wide page has four */
const isPhone = () => matchMedia("(max-width: 640px)").matches;

/** a splash art with the champion in the middle */
const scene = (width: number): TileShape => ({
  width: isPhone() ? 165 : width,
  ratio: 9 / 16,
  look: "art-tile is-scene",
});

const SMALL: TileShape = { width: 108, ratio: 1, look: "art-tile is-square" };
const TALL: TileShape = { ...TILE, ratio: 4 / 3, look: "art-tile is-tall" };

const shapeOf = (kind: Kind, isGallery: boolean): TileShape => {
  switch (kind) {
    case "skins":
    case "lines":
      return scene(isGallery ? 300 : 230);
    case "icons":
    case "emotes":
      return SMALL;
    case "banners":
    case "trophies":
      return TALL;
    default:
      return { ...TILE, ratio: 1, look: "art-tile is-square" };
  }
};

/** the classes of the pictures: all but the icons and the splash arts are cut out */
export const LOOKS: Partial<Record<Kind, string>> = {
  emotes: "is-whole",
  wards: "is-whole",
  banners: "is-whole",
  trophies: "is-whole",
  finishers: "is-whole",
};

/** the picture that stands for a thing in the lists */
export function pathOf(state: SkinsState, { kind, thing }: Listed) {
  switch (kind) {
    case "skins":
      return thing.centered ?? thing.splash ?? thing.tile;
    case "lines":
      return newestIn(state, thing)?.centered ?? null;
    case "finishers":
      return thing.icon ?? thing.picture;
    default:
      return thing.picture;
  }
}

/** the square one of the side column */
export const smallPathOf = (state: SkinsState, listed: Listed) => {
  const skin = listed.kind === "lines" ? newestIn(state, listed.thing) : listed.thing;
  return (skin && "tile" in skin && skin.tile) || pathOf(state, listed);
};

export const rarityName = (t: Translate, { words }: SkinsState, rarity: string) =>
  wordFor(t, "rarity", rarity, wordIn(words.value, "rarity", rarity)?.name);

const GEMS = "plugins/rcp-be-lol-game-data/global/default/v1/rarity-gem-icons";

/** how rare a skin is, with the client's sign for it; China has its own */
export function rarityOf(t: Translate, state: SkinsState, skin: ListedSkin) {
  const { rarity, regionRarity } = skin;
  if (regionRarity) {
    const gem = pictureOf(state.version, regionRarity.picture, 80);
    return { name: regionRarity.name, gem, look: "is-framed" };
  }
  if (!rarity) {
    return undefined;
  }
  return { name: rarityName(t, state, rarity), gem: gemOf(state, rarity), look: "" };
}

/** the client has none for a rare one, and nobody can tell what that of a later rarity is called: the files have
 *  to say it */
function gemOf({ version, words }: SkinsState, rarity: string) {
  const told = wordIn(words.value, "rarity", rarity)?.icon;
  const isKnown = RARITIES.includes(rarity) && rarity !== "rare" && hasGems(version);
  const path = told ?? (isKnown ? `${GEMS}/${rarity}.png` : undefined);
  return path && fileUrl(version, path);
}

/** the line under a name: how rare it is and the patch it came with, or how many skins a line has */
function lineAbout(t: Translate, state: SkinsState, { kind, thing }: Listed) {
  if (kind === "lines") {
    return <span>{t("nSkins", { n: thing.skins.length })}</span>;
  }

  const patch = patchName(t, thing.since ?? OLDER);
  if (kind !== "skins") {
    return <span>{patch}</span>;
  }
  const rarity = rarityOf(t, state, thing);
  return (
    <>
      {rarity?.gem && <img class={`sign ${rarity.look}`} src={rarity.gem} alt="" loading="lazy" />}
      <span>{rarity ? `${rarity.name} · ${patch}` : patch}</span>
    </>
  );
}

const tileOf = (t: Translate, state: SkinsState, listed: Listed): ArtThing => ({
  name: listed.thing.name,
  lang: langOf(state, listed.thing.name),
  source: pictureOf(state.version, pathOf(state, listed), 320),
  look: LOOKS[listed.kind],
  about: lineAbout(t, state, listed),
});

/** how the things of a kind stand in their rows; those of a gallery are larger */
export function layoutOf(
  t: Translate,
  state: SkinsState,
  kind: Kind,
  { isGallery = false } = {},
): ShelfLayout<Listed> {
  const shape = shapeOf(kind, isGallery);
  return {
    look: shape.look,
    columnWidth: shape.width,
    rowHeight: (width) => tileHeight(shape, width),
    inside: (listed) => <ArtTile thing={listed && tileOf(t, state, listed)} />,
  };
}
