// All things of a list that the filters leave, under their headings.
import type { FunctionComponent } from "preact";
import { ArtTile, tileHeight } from "../../../components/ArtTile";
import { NAME_ROW_HEIGHT, NAME_ROW_WIDTH, NameRow } from "../../../components/NameRow";
import type { ShelfLayout } from "../../../components/ShelfRows";
import { type Shelf, Shelves } from "../../../components/Shelves";
import { TEXT_ROW_HEIGHT, TEXT_ROW_WIDTH, TextRow } from "../../../components/TextRow";
import type { Translate } from "../../../lib/dict";
import { partOf } from "../../../lib/list-address";
import { COLLECTIBLES, type Kind, type ThingKind } from "../state/address";
import type { FightersState } from "../state/fighters";
import type { Listed } from "../state/files";
import { fighterOf } from "../state/library";
import { moveNamed } from "../state/lists";
import { fuseRow, SHAPES, tileOf } from "./things";

/** Overview's props */
export interface OverviewProps {
  t: Translate;
  state: FightersState;
}

const blank = (id: string, kind: ThingKind, count: number): Shelf<Listed> => ({
  id,
  kind,
  things: Array.from({ length: count }, () => undefined),
});

/** what stands in the place of a list until it is there */
function blankShelves(kind: Kind): Shelf<Listed>[] {
  switch (kind) {
    case "fighters":
    case "fuses":
      return [blank("fighters", "fighters", 18), blank("fuses", "fuses", 7)];
    case "collectibles":
      return COLLECTIBLES.map((id) => blank(id, id, 16));
    case "avatar":
      return [blank("part_hat", kind, 60)];
    default:
      return [blank(kind === "skins" ? "" : kind, kind, 60)];
  }
}

/** of every collectible there are only so many rows on the page of all */
const MOST_ROWS = 2;

/** the headings of all collectibles lead to their lists */
export const Overview: FunctionComponent<OverviewProps> = ({ t, state }) => {
  const { kind: list } = state.picks.value;
  const isShort = list === "collectibles";
  return (
    <Shelves
      state={state}
      shelves={state.groups.value}
      blanks={() => blankShelves(list)}
      layoutOf={(kind) => layoutOf(t, state, kind)}
      nameOf={({ id }) => (list === "skins" ? fighterOf(state, id)?.name : t(id))}
      headingTo={({ kind }) => (isShort ? { kind, key: "" } : undefined)}
      partOf={(listed) => movePart(state, listed)}
      mostRows={isShort ? MOST_ROWS : undefined}
      none={t("noMatch")}
      clear={t("clear")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}

/** the move that was typed, on the tile of its fighter */
const moveFound = (state: FightersState, listed: Listed) =>
  listed.kind === "fighters" ? moveNamed(listed.thing, state.text.value) : undefined;

function movePart(state: FightersState, listed: Listed) {
  const move = moveFound(state, listed);
  return move && partOf("move", move.id);
}

/** how the things of a kind stand in their rows */
function layoutOf(t: Translate, state: FightersState, kind: ThingKind): ShelfLayout<Listed> {
  if (kind === "fuses") {
    return {
      look: "text-row",
      columnWidth: TEXT_ROW_WIDTH,
      rowHeight: () => TEXT_ROW_HEIGHT,
      inside: (listed) => (
        <TextRow thing={listed?.kind === "fuses" ? fuseRow(t, state, listed.thing) : undefined} />
      ),
    };
  }

  if (kind === "titles") {
    return {
      look: "name-row",
      columnWidth: NAME_ROW_WIDTH,
      rowHeight: () => NAME_ROW_HEIGHT,
      inside: (listed) => <NameRow thing={listed && tileOf(t, state, listed)} />,
    };
  }

  const shape = SHAPES[kind];
  const isOwnerKnown = state.picks.value.kind === "skins";
  return {
    look: shape.look,
    columnWidth: shape.width,
    rowHeight: (width) => tileHeight(shape, width),
    inside: (listed) => {
      const about = listed && moveFound(state, listed)?.name;
      return <ArtTile thing={listed && tileOf(t, state, listed, { about, isOwnerKnown })} />;
    },
  };
}
