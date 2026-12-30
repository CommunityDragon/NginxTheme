// What a tile or a row shows of a fighter, a skin and everything else, and how its picture is drawn.
import { type ArtThing, TILE, type TileShape } from "../../../components/ArtTile";
import { Icon } from "../../../components/Icon";
import type { TextThing } from "../../../components/TextRow";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import { wordFor, wordIn } from "../../../lib/words";
import type { ThingKind } from "../state/address";
import type { FightersState } from "../state/fighters";
import type { Fuse, Listed } from "../state/files";
import { fighterOf, langOf } from "../state/library";
import { ownerOf } from "../state/lists";

const SQUARE: TileShape = { width: 158, ratio: 1, look: "art-tile is-square" };
/** three beside each other on a phone */
const SMALL: TileShape = { width: 108, ratio: 1, look: "art-tile is-square" };

/** the tiles of each kind; titles and fuses are rows of text */
export const SHAPES: Record<ThingKind, TileShape> = {
  fighters: SQUARE,
  skins: SQUARE,
  taunts: SMALL,
  stickers: SMALL,
  cards: TILE,
  titles: TILE,
  avatar: SMALL,
  emotes: SMALL,
  finishers: TILE,
  stages: TILE,
  fuses: TILE,
};

/** the classes of the pictures: white signs need something dark behind them, and the art of a card is a band
 *  in the middle of its icon */
export const LOOKS: Partial<Record<ThingKind, string>> = {
  taunts: "is-sign",
  stickers: "is-whole",
  cards: "is-band",
  emotes: "is-sign",
  fuses: "is-sign",
};

/** the path of the picture that stands for a thing, null when there is none */
export function iconPathOf({ kind, thing }: Listed): string | null {
  switch (kind) {
    case "fighters":
      return thing.portraits.small ?? thing.portraits.large;
    case "cards":
    case "stages":
    case "fuses":
      return thing.icon;
    case "titles":
      return null;
    default:
      return thing.picture;
  }
}

/** a fighter's tile has a portrait with more around the face */
const tilePathOf = (listed: Listed) =>
  listed.kind === "fighters"
    ? (listed.thing.portraits.wide ?? listed.thing.portraits.large)
    : iconPathOf(listed);

const isMoving = ({ kind, thing }: Listed) => kind === "stickers" && thing.sheet !== null;

/** the name of how rare something is, or of where a piece of the avatar goes */
export const nameOf = (
  t: Translate,
  { words }: FightersState,
  kind: "rarity" | "part",
  id: string,
) => wordFor(t, kind, id, wordIn(words.value, kind, id)?.name);

/** the game's name of how rare something is */
export const rarityOf = (t: Translate, state: FightersState, rarity: string | null) =>
  rarity && nameOf(t, state, "rarity", rarity);

/** a line about a thing: whose it is, unless that is said already, or how rare it is */
function lineAbout(t: Translate, state: FightersState, listed: Listed, isOwnerKnown: boolean) {
  const { kind, thing } = listed;
  if (kind === "fighters") {
    return thing.nickname;
  }
  if (kind === "fuses") {
    return undefined;
  }
  const owner = isOwnerKnown ? undefined : fighterOf(state, ownerOf(thing));
  return owner?.name ?? rarityOf(t, state, thing.rarity);
}

/** `about` takes the place of the line under the name */
export function tileOf(
  t: Translate,
  state: FightersState,
  listed: Listed,
  { isOwnerKnown = false, about }: { isOwnerKnown?: boolean; about?: string } = {},
): ArtThing {
  const { kind, thing } = listed;
  const line = about ?? lineAbout(t, state, listed, isOwnerKnown);
  return {
    name: thing.name,
    lang: langOf(state, thing.name),
    source: pictureOf(state.version, tilePathOf(listed), 320),
    look: LOOKS[kind],
    badge: isMoving(listed) ? <Icon name="play" class="sm" /> : undefined,
    about: line && <span lang={langOf(state, line)}>{line}</span>,
  };
}

/** a fuse with what it does */
export const fuseRow = (t: Translate, state: FightersState, fuse: Fuse): TextThing => ({
  name: fuse.name,
  lang: langOf(state, fuse.name),
  textLang: langOf(state, fuse.description),
  source: pictureOf(state.version, fuse.icon, 80),
  look: LOOKS.fuses,
  about: fuse.isPlayable ? undefined : t("notPlayable"),
  text: fuse.description,
});
