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
import { isOverview, type ThingKind } from "../state/address";
import type { AgentsState } from "../state/agents";
import { daysText, monthsText, monthText } from "../state/dates";
import type { Listed, Pass, Skin } from "../state/files";
import { langOf, thingOf } from "../state/library";
import { abilityNamed, nameOf, timeOf } from "../state/lists";
import { mainReward } from "../state/passes";
import { passesOf } from "../state/seasons";

const SQUARE: TileShape = { width: 158, ratio: 1, look: "art-tile is-square" };
/** three beside each other on a phone */
export const SMALL: TileShape = { width: 108, ratio: 1, look: "art-tile is-square" };
/** a weapon lies in it */
const WIDE: TileShape = { width: 165, ratio: 1 / 2, look: "art-tile is-wide" };

/** the tiles of each kind; titles, shields and seasons are rows of text */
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
  passes: WIDE,
  bundles: WIDE,
  seasons: TILE,
  events: WIDE,
};

/** the classes of the pictures: white signs need something dark behind them */
export const LOOKS: Partial<Record<ThingKind, string>> = {
  skins: "is-whole is-weapon",
  weapons: "is-whole is-weapon",
  themes: "is-scene",
  bundles: "is-scene",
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

/** what a pass gives stands for it: the game has pictures of very few passes. A card is large in a tile, and
 *  a pass has only its smallest picture */
function rewardIcon(state: AgentsState, pass: Pass | undefined) {
  const reward = pass && mainReward(pass);
  const wide = reward?.kind === "cards" ? thingOf(state, "cards", reward.id)?.wide : undefined;
  return { path: wide ?? reward?.picture ?? null, look: reward && LOOKS[reward.kind] };
}

/** the picture that stands for a thing in the lists, and how it is drawn */
export function iconOf(state: AgentsState, { kind, thing }: Listed) {
  const look = LOOKS[kind];
  switch (kind) {
    case "agents":
      return { path: thing.portraits.icon, look };
    case "cards":
      return { path: thing.small, look };
    case "titles":
    case "seasons":
      return { path: null, look };
    case "passes":
      return rewardIcon(state, thing);
    case "events":
      return rewardIcon(state, passesOf(state.lists.passes.value, kind, thing.id)[0]);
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

/** the makers' own small pictures are as they are; of the large ones, the next size is a smaller file, and so
 *  it is of the bundles with clear parts */
const SIDES: Partial<Record<ThingKind, 512>> = { agents: 512, bundles: 512 };

/** the page has a little of each kind */
const isShort = ({ picks }: AgentsState) => isOverview(picks.value.kind);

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
    case "bundles":
      return thing.subtitle;
    default: {
      const { agentOf, themeOf } = state.owners.value;
      const owner = isOwnerKnown ? undefined : (agentOf(listed) ?? themeOf(listed))?.name;
      return owner && !nameOf(listed).includes(owner) ? owner : undefined;
    }
  }
}

/** when something was there, in the page's language */
function datesOf(state: AgentsState, { kind, thing }: Listed) {
  if (kind === "passes") {
    const time = timeOf(state, thing);
    return time && monthText(time);
  }
  if (kind !== "seasons" && kind !== "events") {
    return undefined;
  }
  return isShort(state) ? monthsText(thing) : daysText(thing);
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
  const dates = datesOf(state, listed);
  const line = lineAbout(state, listed, isOwnerKnown);
  const swatches = listed.kind === "skins" ? swatchesOf(state, listed.thing) : undefined;
  return {
    name,
    lang: langOf(state, name),
    source: pictureOf(state.version, path, SIDES[listed.kind] ?? 320),
    look,
    about: swatches ?? dates ?? (line && <span lang={langOf(state, line)}>{line}</span>),
  } satisfies ArtThing;
}

/** titles and seasons have none. The events have those of their passes, which are not there where the page
 *  has a little of each kind */
export const hasPicture = (state: AgentsState, kind: ThingKind) =>
  state.hasPictures &&
  kind !== "titles" &&
  kind !== "seasons" &&
  !(kind === "events" && isShort(state));

/** with room for "Oct 14, 2026 – Jan 6, 2027" */
const DATES_WIDTH = 220;
const DATED: ThingKind[] = ["seasons", "events"];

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

  if (!hasPicture(state, kind)) {
    return {
      look: "name-row",
      columnWidth: DATED.includes(kind) && !isShort(state) ? DATES_WIDTH : NAME_ROW_WIDTH,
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
