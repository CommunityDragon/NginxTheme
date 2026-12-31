// All cards, champions, relics … that the filters leave, under their headings; what players collect besides
// is in CollectibleShelves.tsx.
import type { FunctionComponent } from "preact";
import { ArtTile, TILE, TILE_GAP, tileHeight } from "../../../components/ArtTile";
import { NoMatch } from "../../../components/NoMatch";
import { PageLink } from "../../../components/PageLink";
import { RowsInSight } from "../../../components/RowsInSight";
import { TEXT_ROW_HEIGHT, TEXT_ROW_WIDTH, TextRow } from "../../../components/TextRow";
import type { Translate } from "../../../lib/dict";
import { ownText } from "../../../lib/words";
import type { Kind } from "../state/address";
import type { CardsState } from "../state/cards";
import type {
  Adventure,
  Item,
  ListedCard,
  ListedChampion,
  Power,
  Relic,
  Thing,
} from "../state/files";
import { kindText } from "../state/names";
import { adventureTile, cardTile, championTile, giftRow } from "./things";

/** Overview's props */
export interface OverviewProps {
  t: Translate;
  state: CardsState;
}

/** stand in until the list is there, under the heading that comes first */
const BLANKS = Array.from({ length: 30 }, () => undefined);

const FIRST_HEADING: Partial<Record<Kind, string>> = {
  cards: "collectible",
  champions: "champions",
  relics: "relics",
  powers: "source_champion",
  items: "items",
  adventures: "adventures",
};

/** only what is near the window is drawn */
export const Overview: FunctionComponent<OverviewProps> = ({ t, state }) => {
  const { kind } = state.picks.value;
  const groups = state.groups.value;
  if (!state.isListed.value) {
    return (
      <section class="numbers-group" aria-busy="true">
        <h3>{t(FIRST_HEADING[kind] ?? kind)}</h3>
        <Rows t={t} state={state} kind={kind} things={BLANKS} />
      </section>
    );
  }
  if (groups.length === 0) {
    return (
      <NoMatch
        text={t("noMatch")}
        nearest={state.nearest.value}
        onNearest={state.type}
        clear={t("clear")}
        onClear={state.clearFilters}
      />
    );
  }

  return groups.map(({ id, things }) => (
    <section key={id} class="numbers-group">
      <h3>
        {headingOf(t, state, kind, id)}
        <span class="num">{things.length.toLocaleString(window.CD.lang)}</span>
      </h3>
      <Rows t={t} state={state} kind={kind} things={things} />
    </section>
  ));
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}

/** the powers are under where they are from, the adventures under their kind */
function headingOf(t: Translate, state: CardsState, kind: Kind, id: string) {
  const word = id.replace("source_", "");
  return ownText(t, id) ?? kindText(t, state, kind === "powers" ? "source" : "adventure", word);
}

/** Rows' props */
interface RowsProps {
  t: Translate;
  state: CardsState;
  kind: Kind;
  things: (Thing | undefined)[];
}

function Rows({ t, state, kind, things }: RowsProps) {
  const isText = kind === "relics" || kind === "powers" || kind === "items";
  const look = isText ? "text-row" : TILE.look;
  const inside = (thing?: Thing) =>
    isText ? (
      <TextRow thing={thing && giftRow(state, t, thing as Relic | Power | Item)} />
    ) : (
      <ArtTile thing={thing && tileOf(state, kind, thing)} />
    );
  return (
    <RowsInSight
      things={things}
      keyOf={(thing, index) => thing?.id ?? String(index)}
      columnWidth={isText ? TEXT_ROW_WIDTH : TILE.width}
      gap={TILE_GAP}
      rowHeight={(width) => (isText ? TEXT_ROW_HEIGHT : tileHeight(TILE, width))}
    >
      {(thing) =>
        thing ? (
          <PageLink state={state} to={{ kind, key: thing.id }} class={look}>
            {inside(thing)}
          </PageLink>
        ) : (
          <span class={look}>{inside()}</span>
        )
      }
    </RowsInSight>
  );
}

function tileOf(state: CardsState, kind: Kind, thing: Thing) {
  if (kind === "champions") {
    return championTile(state, thing as ListedChampion);
  }
  return kind === "adventures"
    ? adventureTile(state, thing as Adventure)
    : cardTile(state, thing as ListedCard);
}
