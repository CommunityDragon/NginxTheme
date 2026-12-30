// What a tile of a guardian, a board, a card back, an emote or an icon shows, and in which form.
import { type ArtThing, ArtTile, type TileShape, tileHeight } from "../../../components/ArtTile";
import type { ShelfLayout } from "../../../components/ShelfRows";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { CollectibleKind } from "../state/address";
import type { CardsState } from "../state/cards";
import type { ListedCollectible } from "../state/collectibles";
import { langOf, regionNames, wordFor } from "../state/names";
import { regionSigns } from "./things";

const WIDE: TileShape = { width: 158, ratio: 1 / 2, look: "art-tile is-wide" };
/** three beside each other on a phone, as the small ones; a card is 7 to 10 */
const UPRIGHT: TileShape = { width: 108, ratio: 10 / 7, look: "art-tile is-upright" };
const SMALL: TileShape = { width: 108, ratio: 1, look: "art-tile is-square" };

export const SHAPES: Record<CollectibleKind, TileShape> = {
  guardians: WIDE,
  boards: WIDE,
  cardbacks: UPRIGHT,
  emotes: SMALL,
  icons: SMALL,
};

/** the forms of the pictures on their pages, as components/ArtPage has them */
export const PAGE_SHAPES: Record<CollectibleKind, string> = {
  guardians: "",
  boards: "",
  cardbacks: "is-square is-small is-upright",
  emotes: "is-square is-small",
  icons: "is-square is-small",
};

/** the classes of the pictures: the game shows icons in a circle, which most of them fill */
export const LOOKS: Partial<Record<CollectibleKind, string>> = {
  emotes: "is-whole",
  icons: "is-disc",
};

/** the picture that shows most of a thing; some boards have none of a match */
export function largePictureOf({ kind, thing }: ListedCollectible) {
  switch (kind) {
    case "guardians":
      return thing.portrait ?? thing.picture;
    case "boards":
      return thing.pictures[0] ?? thing.background ?? thing.picture;
    default:
      return thing.picture;
  }
}

/** "23 Nov 2021" of 2021-11-23, as the visitor's language writes it */
export const dayText = (day: string) =>
  new Intl.DateTimeFormat(window.CD.lang, { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(day),
  );

/** the game's word for how rare something is; its files leave out the one for legendary boards */
export function rarityText(t: Translate, state: CardsState, rarity: string) {
  return rarity === "legendary" ? t("rarity_legendary") : wordFor(state, "rarities", rarity);
}

/** The line under a name: the day, by which the lists are in order, and on a wide tile how rare it is.
 *  Older versions of the game say of few things when they came out. */
function lineAbout(t: Translate, state: CardsState, { kind, thing }: ListedCollectible) {
  const day = thing.released ? dayText(thing.released) : "";
  if (kind === "icons") {
    const regions = thing.region ? [thing.region] : [];
    return (
      <>
        {regionSigns(state, regions)}
        <span>{day || regionNames(state, regions).join("")}</span>
      </>
    );
  }

  const rarity = thing.rarity ? rarityText(t, state, thing.rarity) : "";
  const isWide = SHAPES[kind] === WIDE;
  return <span>{isWide ? [rarity, day].filter(Boolean).join(" · ") : day || rarity}</span>;
}

/** what is in the tile */
export const collectibleTile = (
  t: Translate,
  state: CardsState,
  listed: ListedCollectible,
): ArtThing => ({
  name: listed.thing.name || listed.thing.id,
  lang: langOf(state, listed.thing.name),
  source: pictureOf(state.version, largePictureOf(listed), 320),
  look: LOOKS[listed.kind],
  about: lineAbout(t, state, listed),
});

/** how the things of a kind stand in their rows */
export function layoutOf(
  t: Translate,
  state: CardsState,
  kind: CollectibleKind,
): ShelfLayout<ListedCollectible> {
  const shape = SHAPES[kind];
  return {
    look: shape.look,
    columnWidth: shape.width,
    rowHeight: (width) => tileHeight(shape, width),
    inside: (listed) => <ArtTile thing={listed && collectibleTile(t, state, listed)} />,
  };
}
