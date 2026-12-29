// The side column: everything of the kind that shows, to go from one to the next.
import type { FunctionComponent } from "preact";
import { SideColumn } from "../../../components/SideColumn";
import type { Translate } from "../../../lib/dict";
import { COST_COLORS } from "../../../lib/tft-costs";
import { textLang } from "../state/files";
import { rowsOf } from "../state/lists";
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
  const word = filter.value.trim().toLowerCase();
  return (
    <SideColumn
      shown={kind}
      picked={key}
      filter={filter.value}
      onFilter={(typed) => {
        filter.value = typed;
      }}
      find={t(`find_${kind}`)}
      isListed={rows.length > 0}
    >
      {rows
        .filter(({ words }) => words.includes(word))
        .map((row) => (
          <PageLink
            key={row.key}
            state={state}
            to={{ kind, key: row.key }}
            class={row.key === key ? "side-list__item on" : "side-list__item"}
            isCurrent={row.key === key}
            lang={textLang}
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
            {row.cost && <i class="cost-dot" style={{ background: COST_COLORS[row.cost] }} />}
          </PageLink>
        ))}
    </SideColumn>
  );
};

if (import.meta.env.MODE === "development") {
  TftsetSide.displayName = "TftsetSide";
}
