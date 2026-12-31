// The side column: everything of the kind that shows, to go from one to the next.
import type { FunctionComponent } from "preact";
import { SideColumn } from "../../../components/SideColumn";
import type { Translate } from "../../../lib/dict";
import { hasSearchWord } from "../../../lib/search-words";
import { matchesWord, nearestIn, rowsOf, wordOf } from "../state/lists";
import type { NumbersState } from "../state/numbers";
import { PageLink } from "./PageLink";

/** NumbersSide's props */
export interface NumbersSideProps {
  t: Translate;
  state: NumbersState;
}

/** the filter and the rows, which the overview filters with too */
export const NumbersSide: FunctionComponent<NumbersSideProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const { rows, lang } = rowsOf(state);
  const word = wordOf(state);
  const found = rows.filter(
    ({ key, words, search }) =>
      words.includes(word) || hasSearchWord(search, word) || matchesWord(state, key, word),
  );

  return (
    <SideColumn
      shown={kind}
      picked={key}
      filter={state.filter.value}
      onFilter={(filter) => {
        state.filter.value = filter;
      }}
      find={t(`find_${kind}`)}
      nearest={found.length === 0 ? nearestIn(state) : ""}
      isListed={rows.length > 0 || (kind === "units" && state.status.value !== "waiting")}
    >
      {found.map((row) => (
        <PageLink
          key={row.key}
          state={state}
          to={{ kind, key: row.key }}
          class={row.key === key ? "side-list__item on" : "side-list__item"}
          isCurrent={row.key === key}
          lang={lang}
        >
          {row.icon ? (
            <img
              src={row.icon}
              alt=""
              width={26}
              height={26}
              loading="lazy"
              class={kind === "augments" ? "is-sign" : undefined}
            />
          ) : (
            <span class="unit-mark" aria-hidden="true">
              {row.name[0]}
            </span>
          )}
          <span class="side-list__text">{row.name}</span>
        </PageLink>
      ))}
    </SideColumn>
  );
};

if (import.meta.env.MODE === "development") {
  NumbersSide.displayName = "NumbersSide";
}
