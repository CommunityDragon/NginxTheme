// What a tile shows of a legend, an arena and everything else, and how its picture is drawn.
import {
  type ArtThing,
  ArtTile,
  TILE,
  type TileShape,
  tileHeight,
} from "../../../components/ArtTile";
import type { ShelfLayout } from "../../../components/ShelfRows";
import type { Translate } from "../../../lib/dict";
import { PLAIN } from "../../../lib/tft-collection";
import { pictureOf } from "../../../lib/version-pictures";
import { wordFor } from "../../../lib/words";
import type { Kind } from "../state/address";
import type { CollectionState } from "../state/collection";
import type { Listed } from "../state/files";
import { langOf } from "../state/library";

const LARGE: TileShape = { ...TILE, ratio: 1, look: "art-tile is-square" };
const SMALL: TileShape = { width: 108, ratio: 1, look: "art-tile is-square" };

/** the two whose pictures are small in the game too */
const SHAPES: Partial<Record<Kind, TileShape>> = { emotes: SMALL, icons: SMALL };

/** the classes of the pictures: emotes are cut out */
export const LOOKS: Partial<Record<Kind, string>> = { emotes: "is-whole" };

/** the kinds that never have sounds or a 3D model */
export const ONLY_PICTURES: Kind[] = ["emotes", "icons"];

/** the classes of the page of one thing (components/ArtPage) */
export const PAGE_SHAPES: Record<Kind, string> = {
  legends: "is-square",
  arenas: "is-square",
  booms: "is-square",
  portals: "is-square",
  emotes: "is-square is-small",
  icons: "is-square is-small",
};

/** a small picture is enough where the screen has not many more points than the tile is wide */
const sideFor = ({ width }: TileShape) => (width * window.devicePixelRatio <= 180 ? 160 : 320);

/** the species where the name does not say it, and a rarity that is something special */
function aboutOf(t: Translate, { kind, thing }: Listed) {
  const { name, family, rarity } = thing;
  const isNews = kind === "legends" && family && !name.includes(family.name);
  return [isNews && family.name, rarity !== PLAIN && wordFor(t, "rarity", rarity)]
    .filter(Boolean)
    .join(" · ");
}

function tileOf(t: Translate, state: CollectionState, listed: Listed): ArtThing {
  const { kind, thing } = listed;
  const [{ picture }] = thing.levels;
  const about = aboutOf(t, listed);
  return {
    name: thing.name,
    lang: langOf(state, thing.name),
    source: pictureOf(state.version, picture, sideFor(SHAPES[kind] ?? LARGE)),
    word: picture ? undefined : t("noPicture"),
    look: LOOKS[kind],
    about: about && <span>{about}</span>,
  };
}

/** how the things of a kind stand in their rows */
export function layoutOf(t: Translate, state: CollectionState, kind: Kind): ShelfLayout<Listed> {
  const shape = SHAPES[kind] ?? LARGE;
  return {
    look: shape.look,
    columnWidth: shape.width,
    rowHeight: (width) => tileHeight(shape, width),
    inside: (listed) => <ArtTile thing={listed && tileOf(t, state, listed)} />,
  };
}
