// The view's main column: the field that finds everything, and under it a list, the links of one thing, or all
// links of the game as patterns.
import type { FunctionComponent } from "preact";
import { ListNotice } from "../../../components/ListNotice";
import type { Translate } from "../../../lib/dict";
import { PATTERNS } from "../state/address";
import type { ShortLinksState } from "../state/short-links";
import { KindRow } from "./KindNav";
import { PatternList } from "./PatternList";
import { SearchBar } from "./SearchBar";
import { ThingLists } from "./ThingLists";
import { ThingPage } from "./ThingPage";
import { kindName } from "./words";

/** ShortLinksView's props */
export interface ShortLinksViewProps {
  t: Translate;
  state: ShortLinksState;
}

/** what is under the field slides from page to page */
export const ShortLinksView: FunctionComponent<ShortLinksViewProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  return (
    <>
      <SearchBar t={t} state={state} />
      <KindRow t={t} state={state} />
      <div key={`${kind}/${key}`} class="view-page">
        <Page t={t} state={state} />
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ShortLinksView.displayName = "ShortLinksView";
}

function Page({ t, state }: ShortLinksViewProps) {
  const { kind, key } = state.picks.value;
  return (
    <ListNotice
      state={state}
      failed={t("failed")}
      again={t("again")}
      missing={t("missing")}
      list={{ kind, name: kindName(t, state.facts, kind) }}
    >
      {pageOf()}
    </ListNotice>
  );

  function pageOf() {
    if (kind === PATTERNS) {
      return <PatternList t={t} state={state} />;
    }
    return key === "" ? <ThingLists t={t} state={state} /> : <ThingPage t={t} state={state} />;
  }
}
