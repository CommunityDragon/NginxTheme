// The things that have links: some of each kind on the start, all of one kind, or what is found by its name.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { NoMatch } from "../../../components/NoMatch";
import { type Shelf, Shelves } from "../../../components/Shelves";
import type { Translate } from "../../../lib/dict";
import { toMiddle } from "../../../lib/scroll-row";
import { hasShortLinks } from "../../../lib/short-links-url";
import { START } from "../state/address";
import { GAME_NAMES } from "../state/games/games";
import type { Listed, ShortLinksState } from "../state/short-links";
import { layoutOf } from "./things";
import { kindName } from "./words";

/** ThingLists' props */
export interface ThingListsProps {
  t: Translate;
  state: ShortLinksState;
}

/** where a heading leads to all */
const MOST_ROWS = 2;
const BLANKS_IN_ROWS = 24;
const BLANKS = 60;

const blankOf = (kind: string, count: number): Shelf<Listed> => ({
  id: kind,
  kind,
  things: Array.from({ length: count }, () => undefined),
});

/** the list that shows has all it finds, and comes before the others */
export const ThingLists: FunctionComponent<ThingListsProps> = ({ t, state }) => {
  const { kind } = state.picks.value;
  const groups = state.groups.value;
  const isStart = kind === START;
  const isFiltered = state.isFiltered.value;

  if (state.isListed.value && groups.length === 0) {
    return (
      <>
        <NoMatch
          text={isFiltered ? t("none", { text: state.text.value.trim() }) : t("empty")}
          nearest={state.nearest.value}
          onNearest={state.type}
          clear={t("clear")}
          onClear={() => (isFiltered ? state.clearFilters() : state.pick({ kind: START, key: "" }))}
        />
        <GameRow t={t} state={state} />
      </>
    );
  }

  const own = groups.filter((one) => one.kind === kind);
  const others = groups.filter((one) => one.kind !== kind);
  const words = {
    state,
    layoutOf: (shown: string) => layoutOf(state, shown),
    nameOf: (shelf: Shelf<Listed>) => kindName(t, state.facts, shelf.kind),
    none: "",
    clear: "",
  };
  return (
    <>
      {isStart && !isFiltered && <GameRow t={t} state={state} />}
      {!isStart && (own.length > 0 || !state.isListed.value) && (
        <Shelves {...words} shelves={own} blanks={() => [blankOf(kind, BLANKS)]} />
      )}
      {(isStart || others.length > 0) && (
        <Shelves
          {...words}
          shelves={others}
          blanks={() => blanksOf(state)}
          headingTo={(shelf) => ({ kind: shelf.kind, key: "" })}
          mostRows={MOST_ROWS}
        />
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ThingLists.displayName = "ThingLists";
}

/** the start is as high before its lists are there; what is typed can be anywhere */
function blanksOf({ facts, isFiltered }: ShortLinksState) {
  const kinds = Object.keys(facts.kinds).slice(0, isFiltered.value ? 1 : facts.shelves);
  return kinds.map((kind) => blankOf(kind, BLANKS_IN_ROWS));
}

/** the same page of the other games, which look for what is typed here */
function GameRow({ t, state }: ThingListsProps) {
  const text = state.text.value.trim();
  const query = text ? `&q=${encodeURIComponent(text)}` : "";
  const row = useRef<HTMLElement>(null);

  // on a phone there are more than fit
  useLayoutEffect(() => {
    const chip = row.current?.querySelector<HTMLElement>("[aria-current]");
    if (row.current && chip) {
      toMiddle(row.current, chip);
    }
  }, []);

  return (
    <nav ref={row} class="numbers-chips link-games" aria-label={t("games")}>
      {Object.entries(GAME_NAMES).map(([game, name]) =>
        hasShortLinks(`${game}/latest`) ? (
          <a
            key={game}
            class="chip"
            href={`/${game}/latest/?view=cdn${query}`}
            aria-current={game === state.game ? "page" : undefined}
          >
            {name}
          </a>
        ) : null,
      )}
    </nav>
  );
}
