// The side column: what the filters leave of the list that shows, to go from one to the next.
import type { FunctionComponent } from "preact";
import { RowsInSight } from "../../../components/RowsInSight";
import { SideColumn } from "../../../components/SideColumn";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import { tabOf } from "../state/address";
import type { FightersState } from "../state/fighters";
import type { Listed } from "../state/files";
import { langOf } from "../state/library";
import { PageLink } from "./PageLink";
import { iconPathOf, LOOKS } from "./things";

/** FightersSide's props */
export interface FightersSideProps {
  t: Translate;
  state: FightersState;
}

/** as high as styles/side-views.css has a row, with a finger and without */
const ROW = matchMedia("(pointer: coarse)").matches ? 44 : 38;

/** the filter and the rows, which the overview filters with too */
export const FightersSide: FunctionComponent<FightersSideProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const found = state.found.value;
  const shown = state.shown.value?.thing;

  return (
    <SideColumn
      shown={kind}
      picked={key}
      filter={state.text.value}
      onFilter={state.type}
      find={t(`find_${tabOf(kind)}`)}
      isListed={state.isListed.value}
    >
      <RowsInSight
        things={found}
        keyOf={(listed) => `${listed.kind}/${listed.thing.id}`}
        rowHeight={() => ROW}
        picked={shown ? found.findIndex(({ thing }) => thing === shown) : -1}
      >
        {(listed) => <SideRow state={state} listed={listed} isPicked={listed.thing === shown} />}
      </RowsInSight>
    </SideColumn>
  );
};

if (import.meta.env.MODE === "development") {
  FightersSide.displayName = "FightersSide";
}

/** SideRow's props */
interface SideRowProps {
  state: FightersState;
  listed: Listed;
  isPicked: boolean;
}

function SideRow({ state, listed, isPicked }: SideRowProps) {
  const { kind, thing } = listed;
  const source = pictureOf(state.version, iconPathOf(listed), 80);
  const look = LOOKS[kind];
  return (
    <PageLink
      state={state}
      to={{ kind, key: thing.id }}
      class={isPicked ? "side-list__item on" : "side-list__item"}
      isCurrent={isPicked}
      lang={langOf(state, thing.name)}
    >
      {kind !== "titles" && (
        <span class={look ? `side-picture ${look}` : "side-picture"}>
          {source && <img src={source} alt="" width={26} height={26} loading="lazy" />}
        </span>
      )}
      <span class="side-list__text">{thing.name}</span>
    </PageLink>
  );
}
