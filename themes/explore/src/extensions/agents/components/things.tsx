// What a tile or a row shows of an agent, a skin and everything else, and how its picture is drawn.
import {
  type ArtThing,
  ArtTile,
  TILE,
  type TileShape,
  tileHeight,
} from "../../../components/ArtTile";
import { NAME_ROW_HEIGHT, NAME_ROW_WIDTH, NameRow } from "../../../components/NameRow";
import type { ShelfLayout } from "../../../components/ShelfRows";
import { TEXT_ROW_HEIGHT, TEXT_ROW_WIDTH, TextRow } from "../../../components/TextRow";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { ThingKind } from "../state/address";
import type { AgentsState } from "../state/agents";
import type { Listed, Skin } from "../state/files";
import { langOf, thingOf } from "../state/library";
import { abilityNamed, nameOf } from "../state/lists";

const SQUARE: TileShape = { width: 158, ratio: 1, look: "art-tile is-square" };
/** three beside each other on a phone */
const SMALL: TileShape = { width: 108, ratio: 1, look: "art-tile is-square" };
/** a weapon lies in it */
const WIDE: TileShape = { width: 165, ratio: 1 / 2, look: "art-tile is-wide" };

/** the tiles of each kind; titles and shields are rows of text */
export const SHAPES: Record<ThingKind, TileShape> = {
  agents: SQUARE,
  skins: WIDE,
  weapons: WIDE,
  themes: WIDE,
  cards: SMALL,
  sprays: SMALL,
  buddies: SMALL,
  titles: TILE,
  borders: SMALL,
  flex: SMALL,
  maps: TILE,
  modes: TILE,
  ranks: SMALL,
  shields: TILE,
  currencies: SMALL,
};

/** the classes of the pictures: white signs need something dark behind them */
export const LOOKS: Partial<Record<ThingKind, string>> = {
  skins: "is-whole is-weapon",
  weapons: "is-whole is-weapon",
  themes: "is-scene",
  sprays: "is-whole",
  buddies: "is-whole",
  borders: "is-whole is-border",
  flex: "is-whole",
  ranks: "is-whole",
  shields: "is-sign",
  currencies: "is-sign",
};

/** a skin line without a picture of its own shows its first weapon */
const firstSkinOf = (state: AgentsState, ids: string[]) => thingOf(state, "skins", ids[0] ?? null);

/** the picture that stands for a thing in the lists, and how it is drawn */
export function iconOf(state: AgentsState, { kind, thing }: Listed) {
  const look = LOOKS[kind];
  switch (kind) {
    case "agents":
      return { path: thing.portraits.icon, look };
    case "cards":
      return { path: thing.small, look };
    case "titles":
      return { path: null, look };
    case "shields":
      return { path: thing.icon, look };
    case "themes":
      return thing.picture
        ? { path: thing.picture, look }
        : { path: firstSkinOf(state, thing.skins)?.picture ?? null, look: LOOKS.skins };
    case "modes":
      return thing.picture
        ? { path: thing.picture, look }
        : { path: thing.icon, look: thing.icon ? "is-sign is-small-sign" : undefined };
    default:
      return { path: thing.picture, look };
  }
}

/** the makers' own small pictures are as they are; of the large ones, the next size is a smaller file */
const SIDES: Partial<Record<ThingKind, 512>> = { agents: 512 };

/** what is said in a list where it does not have to be told whose something is */
export interface Told {
  isOwnerKnown?: boolean;
}

/** a line about a thing: whose it is, unless its name says so, or what the files say of it */
function lineAbout(state: AgentsState, listed: Listed, isOwnerKnown: boolean) {
  const { kind, thing } = listed;
  switch (kind) {
    case "agents":
      return abilityNamed(thing, state.text.value)?.name;
    case "maps":
      return thing.coordinates;
    default: {
      const { agentOf, themeOf } = state.owners.value;
      const owner = isOwnerKnown ? undefined : (agentOf(listed) ?? themeOf(listed))?.name;
      return owner && !nameOf(listed).includes(owner) ? owner : undefined;
    }
  }
}

/** the colours that a skin has besides its own */
function swatchesOf({ version, hasPictures }: AgentsState, { colours }: Skin) {
  const swatches = colours.slice(1).map(({ swatch }) => pictureOf(version, swatch, 80));
  return hasPictures && swatches.some(Boolean)
    ? swatches.map(
        (source) => source && <img key={source} class="skin-swatch" src={source} alt="" />,
      )
    : undefined;
}

export function tileOf(state: AgentsState, listed: Listed, { isOwnerKnown = false }: Told = {}) {
  const { path, look } = iconOf(state, listed);
  const name = nameOf(listed);
  const line = lineAbout(state, listed, isOwnerKnown);
  const swatches = listed.kind === "skins" ? swatchesOf(state, listed.thing) : undefined;
  return {
    name,
    lang: langOf(state, name),
    source: pictureOf(state.version, path, SIDES[listed.kind] ?? 320),
    look,
    about: swatches ?? (line && <span lang={langOf(state, line)}>{line}</span>),
  } satisfies ArtThing;
}

/** how the things of a kind stand in their rows; without pictures all are names */
export function layoutOf(state: AgentsState, kind: ThingKind, told?: Told): ShelfLayout<Listed> {
  if (kind === "shields") {
    return {
      look: state.hasPictures ? "text-row" : "text-row is-plain",
      columnWidth: TEXT_ROW_WIDTH,
      rowHeight: () => TEXT_ROW_HEIGHT,
      inside: (listed) => <ShieldRow state={state} listed={listed} />,
    };
  }

  if (kind === "titles" || !state.hasPictures) {
    return {
      look: "name-row",
      columnWidth: NAME_ROW_WIDTH,
      rowHeight: () => NAME_ROW_HEIGHT,
      inside: (listed) => <NameRow thing={listed && tileOf(state, listed, told)} />,
    };
  }

  const shape = SHAPES[kind];
  return {
    look: shape.look,
    columnWidth: shape.width,
    rowHeight: (width) => tileHeight(shape, width),
    inside: (listed) => <ArtTile thing={listed && tileOf(state, listed, told)} />,
  };
}

/** what it takes of the damage */
function ShieldRow({ state, listed }: { state: AgentsState; listed?: Listed }) {
  if (listed?.kind !== "shields") {
    return <TextRow />;
  }
  const { name, description, icon } = listed.thing;
  return (
    <TextRow
      thing={{
        name,
        lang: langOf(state, name),
        textLang: langOf(state, description),
        source: pictureOf(state.version, icon, 80),
        look: LOOKS.shields,
        text: description,
      }}
    />
  );
}

/** the words of the page that several of its parts say */
export const titleOf = (t: Translate, state: AgentsState, id: string) => {
  const weapon = state.byId.weapons.value.get(id);
  return weapon ? weapon.name : t(id);
};
