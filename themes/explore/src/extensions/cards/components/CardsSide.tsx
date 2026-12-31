// The side column: what the filters leave of the list that shows, to go from one to the next.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import { RowsInSight } from "../../../components/RowsInSight";
import { SideColumn } from "../../../components/SideColumn";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import { isCollectible, tabOf } from "../state/address";
import type { CardsState } from "../state/cards";
import type { Listed } from "../state/files";
import { langOf } from "../state/names";
import { hasRoundPicture, isRoundIcon } from "../state/pictures";
import { LOOKS } from "./collectibles";
import { starsOf } from "./things";

/** CardsSide's props */
export interface CardsSideProps {
  t: Translate;
  state: CardsState;
}

/** as high as styles/side-views.css has a row, with a finger and without */
const ROW = matchMedia("(pointer: coarse)").matches ? 44 : 38;

/** the filter and the rows, which the overview filters with too */
export const CardsSide: FunctionComponent<CardsSideProps> = ({ t, state }) => {
  const { key } = state.picks.value;
  const kind = state.listed.value;
  const thing = state.thing.value;
  const found = state.found.value;

  return (
    <SideColumn
      shown={kind}
      picked={key}
      filter={state.text.value}
      onFilter={state.type}
      find={t(`find_${tabOf(kind)}`)}
      nearest={state.nearest.value}
      isListed={state.isListed.value}
    >
      <RowsInSight
        things={found}
        keyOf={({ thing: { id } }) => id}
        rowHeight={() => ROW}
        picked={found.findIndex((one) => one.thing === thing)}
      >
        {(one) => <SideRow state={state} listed={one} isPicked={one.thing === thing} />}
      </RowsInSight>
    </SideColumn>
  );
};

if (import.meta.env.MODE === "development") {
  CardsSide.displayName = "CardsSide";
}

/** SideRow's props */
interface SideRowProps {
  state: CardsState;
  listed: Listed;
  isPicked: boolean;
}

function SideRow({ state, listed, isPicked }: SideRowProps) {
  const { kind, thing } = listed;
  const icon = "icon" in thing ? thing.icon : thing.picture;
  const source = pictureOf(state.version, icon, 80);
  return (
    <PageLink
      state={state}
      to={{ kind, key: thing.id }}
      class={isPicked ? "side-list__item on" : "side-list__item"}
      isCurrent={isPicked}
      lang={langOf(state, thing.name)}
    >
      <span class={`side-picture ${lookOf(listed)}`}>
        {source && <img src={source} alt="" width={26} height={26} loading="lazy" />}
      </span>
      <span class="side-list__text">{thing.name}</span>
      {"isChampion" in thing && <span class="v num">{thing.cost}</span>}
      {"stars" in thing && thing.stars !== null && (
        <span class="v num side-stars">{starsOf(thing.stars)}</span>
      )}
    </PageLink>
  );
}

/** the form of the picture in its row */
function lookOf({ kind, thing }: Listed) {
  if (isCollectible(kind)) {
    return LOOKS[kind] ?? "";
  }
  const isRound =
    "cost" in thing ? hasRoundPicture(thing) : "icon" in thing && isRoundIcon(thing.icon);
  return isRound ? "is-round" : "";
}
