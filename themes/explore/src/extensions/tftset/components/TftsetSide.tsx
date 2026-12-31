// The side column: everything of the kind that shows, to go from one to the next. Beside the shop it has the
// champions to look for.
import type { FunctionComponent } from "preact";
import { SideColumn } from "../../../components/SideColumn";
import type { Translate } from "../../../lib/dict";
import { costColor } from "../../../lib/tft-costs";
import { listOf } from "../state/address";
import { matchesWord, nearestIn, type Row, rowsOf, wordOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { PageLink } from "./PageLink";
import { lookOf } from "./signs";

/** TftsetSide's props */
export interface TftsetSideProps {
  t: Translate;
  state: SetState;
}

/** the filter and the rows, which the overview filters with too */
export const TftsetSide: FunctionComponent<TftsetSideProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const { filter } = state;
  const rows = rowsOf(state);
  const word = wordOf(state);
  const listed = rows.filter(
    ({ key, words }) => words.includes(word) || matchesWord(state, key, word),
  );

  return (
    <SideColumn
      shown={kind}
      picked={key}
      filter={filter.value}
      onFilter={(typed) => {
        filter.value = typed;
      }}
      find={t(`find_${listOf(kind)}`)}
      nearest={listed.length === 0 ? nearestIn(state) : ""}
      isListed={rows.length > 0}
    >
      {listed.map((row) => (
        <SideRow key={row.key} state={state} row={row} />
      ))}
    </SideColumn>
  );
};

if (import.meta.env.MODE === "development") {
  TftsetSide.displayName = "TftsetSide";
}

function SideRow({ state, row }: { state: SetState; row: Row }) {
  const { kind, key } = state.picks.value;
  const isPicked = row.key === key;
  // without the copies there is no champion to look for in the shop
  const isOwnPage = kind === "shop" && !state.hasCopies.value;
  return (
    <PageLink
      state={state}
      to={{ kind: isOwnPage ? "champions" : kind, key: row.key }}
      class={isPicked ? "side-list__item on" : "side-list__item"}
      isCurrent={isPicked}
      lang={state.textLang}
    >
      <img
        src={row.icon}
        alt=""
        width={26}
        height={26}
        loading="lazy"
        class={lookOf(kind, row.tier)}
      />
      <span class="side-list__text">{row.name}</span>
      {row.cost && <i class="cost-dot" style={{ background: costColor(row.cost) }} />}
    </PageLink>
  );
}
