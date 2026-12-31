// The side column of a view with lists (lib/list-state): what the filters leave of the list that shows, to
// go from one to the next.
import type { ListedThing, ListView } from "../lib/list-state";
import { PageLink } from "./PageLink";
import { RowsInSight } from "./RowsInSight";
import { SideColumn } from "./SideColumn";

/** how a row shows a thing */
export interface SideThing {
  name: string;
  /** of the name, when it is not in the page's language */
  lang?: string;
  /** none for a kind without pictures; without a `source` its place stays empty */
  picture?: { source?: string; look?: string };
}

/** ListSide's props */
export interface ListSideProps<Listed extends ListedThing> {
  state: ListView<Listed>;
  /** what the filter finds: "Find a skin" */
  find: string;
  sideOf: (listed: Listed) => SideThing;
}

/** as high as styles/side-views.css has a row, with a finger and without */
const ROW = matchMedia("(pointer: coarse)").matches ? 44 : 38;

/** the filter and the rows, which the overview filters with too */
export function ListSide<Listed extends ListedThing>({
  state,
  find,
  sideOf,
}: ListSideProps<Listed>) {
  const { kind, key } = state.picks.value;
  const found = state.found.value;
  const shown = state.shown.value?.thing;

  return (
    <SideColumn
      shown={kind}
      picked={key}
      filter={state.text.value}
      onFilter={state.type}
      find={find}
      nearest={state.nearest.value}
      isListed={state.isListed.value}
    >
      <RowsInSight
        things={found}
        keyOf={(listed) => `${listed.kind}/${listed.thing.id}`}
        rowHeight={() => ROW}
        picked={shown ? found.findIndex(({ thing }) => thing === shown) : -1}
      >
        {(listed) => (
          <SideRow
            state={state}
            listed={listed}
            isPicked={listed.thing === shown}
            {...sideOf(listed)}
          />
        )}
      </RowsInSight>
    </SideColumn>
  );
}

if (import.meta.env.MODE === "development") {
  ListSide.displayName = "ListSide";
}

/** SideRow's props */
interface SideRowProps extends SideThing {
  state: ListView<ListedThing>;
  listed: ListedThing;
  isPicked: boolean;
}

function SideRow({ state, listed, isPicked, name, lang, picture }: SideRowProps) {
  const { source, look } = picture ?? {};
  return (
    <PageLink
      state={state}
      to={{ kind: listed.kind, key: listed.thing.id }}
      class={isPicked ? "side-list__item on" : "side-list__item"}
      isCurrent={isPicked}
      lang={lang}
    >
      {picture && (
        <span class={look ? `side-picture ${look}` : "side-picture"}>
          {source && <img src={source} alt="" width={26} height={26} loading="lazy" />}
        </span>
      )}
      <span class="side-list__text">{name}</span>
    </PageLink>
  );
}
