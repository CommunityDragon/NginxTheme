// All things of a list that the filters leave, under their headings: only what is near the window is drawn.
import type { FunctionComponent } from "preact";
import { ArtTile, TILE_GAP, tileHeight } from "../../../components/ArtTile";
import { Icon } from "../../../components/Icon";
import { NoMatch } from "../../../components/NoMatch";
import { RowsInSight } from "../../../components/RowsInSight";
import { TEXT_ROW_HEIGHT, TEXT_ROW_WIDTH, TextRow } from "../../../components/TextRow";
import type { Translate } from "../../../lib/dict";
import { COLLECTIBLES, type Kind, partOf, type ThingKind } from "../state/address";
import type { FightersState } from "../state/fighters";
import type { Listed } from "../state/files";
import { fighterOf } from "../state/library";
import { moveNamed } from "../state/lists";
import { PageLink } from "./PageLink";
import { TITLE_ROW_HEIGHT, TITLE_ROW_WIDTH, TitleRow } from "./TitleRow";
import { fuseRow, SHAPES, tileOf } from "./things";

/** Overview's props */
export interface OverviewProps {
  t: Translate;
  state: FightersState;
}

/** things of a kind under a heading; they are undefined while the list is on its way */
interface Shelf {
  id: string;
  kind: ThingKind;
  things: (Listed | undefined)[];
}

const blank = (id: string, kind: ThingKind, count: number): Shelf => ({
  id,
  kind,
  things: Array.from({ length: count }, () => undefined),
});

/** what stands in the place of a list until it is there */
function blankShelves(kind: Kind): Shelf[] {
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

/** each shelf has its height from the start */
export const Overview: FunctionComponent<OverviewProps> = ({ t, state }) => {
  const { kind } = state.picks.value;
  const isListed = state.isListed.value;
  const shelves: Shelf[] = isListed ? state.groups.value : blankShelves(kind);

  if (shelves.length === 0) {
    return <NoMatch text={t("noMatch")} clear={t("clear")} onClear={state.clearFilters} />;
  }

  return shelves.map((shelf) => (
    <section key={shelf.id} class="numbers-group" aria-busy={!isListed}>
      <h3>
        <Heading t={t} state={state} shelf={shelf} />
      </h3>
      <Rows t={t} state={state} shelf={shelf} />
    </section>
  ));
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}

/** a kind of things, whose list the heading can lead to, or a fighter */
function Heading({ t, state, shelf }: OverviewProps & { shelf: Shelf }) {
  const { id, kind, things } = shelf;
  const list = state.picks.value.kind;
  const name = list === "skins" ? fighterOf(state, id)?.name : t(id);

  const count = state.isListed.value && (
    <span class="num">{things.length.toLocaleString(window.CD.lang)}</span>
  );
  if (list !== "collectibles") {
    return (
      <>
        {name}
        {count}
      </>
    );
  }
  return (
    <PageLink state={state} to={{ kind, key: "" }} class="shelf-link">
      {name}
      {count}
      <Icon name="right" class="sm" />
    </PageLink>
  );
}

function Rows({ t, state, shelf }: OverviewProps & { shelf: Shelf }) {
  const { kind, things } = shelf;
  const { look, columnWidth, rowHeight } = layoutOf(kind);
  return (
    <RowsInSight
      things={things}
      keyOf={(listed, index) => listed?.thing.id ?? String(index)}
      columnWidth={columnWidth}
      gap={TILE_GAP}
      rowHeight={rowHeight}
      mostRows={state.picks.value.kind === "collectibles" ? MOST_ROWS : undefined}
    >
      {(listed) => {
        if (!listed) {
          return <span class={look}>{inside(kind)}</span>;
        }
        const part = movePart(listed);
        return (
          <PageLink state={state} to={{ kind, key: listed.thing.id, part }} class={look}>
            {inside(kind, listed)}
          </PageLink>
        );
      }}
    </RowsInSight>
  );

  function inside(shown: ThingKind, listed?: Listed) {
    if (shown === "titles") {
      return <TitleRow t={t} state={state} listed={listed} />;
    }
    if (shown === "fuses") {
      return (
        <TextRow thing={listed?.kind === "fuses" ? fuseRow(t, state, listed.thing) : undefined} />
      );
    }
    const about = listed && moveFound(listed)?.name;
    const isOwnerKnown = state.picks.value.kind === "skins";
    return <ArtTile thing={listed && tileOf(t, state, listed, { about, isOwnerKnown })} />;
  }

  /** the move that was typed, on the tile of its fighter */
  function moveFound(listed: Listed) {
    return listed.kind === "fighters" ? moveNamed(listed.thing, state.text.value) : undefined;
  }

  function movePart(listed: Listed) {
    const move = moveFound(listed);
    return move && partOf("move", move.id);
  }
}

/** how the things of a kind stand in their rows */
function layoutOf(kind: ThingKind) {
  if (kind === "fuses") {
    return {
      look: "text-row",
      columnWidth: TEXT_ROW_WIDTH,
      rowHeight: () => TEXT_ROW_HEIGHT,
    };
  }
  if (kind === "titles") {
    return {
      look: "title-row",
      columnWidth: TITLE_ROW_WIDTH,
      rowHeight: () => TITLE_ROW_HEIGHT,
    };
  }
  const shape = SHAPES[kind];
  return {
    look: shape.look,
    columnWidth: shape.width,
    rowHeight: (width: number) => tileHeight(shape, width),
  };
}
