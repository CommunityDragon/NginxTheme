// The view: the things that have links, or all links of the game as patterns, and the links of one thing in a
// sheet over them.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { ListNotice } from "../../../components/ListNotice";
import { ThingSheet } from "../../../components/ThingSheet";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { sheetOf } from "../../../lib/thing-steps";
import { PATTERNS, START } from "../state/address";
import type { ShortLinksState } from "../state/short-links";
import { FilterBar } from "./FilterBar";
import { PatternList } from "./PatternList";
import { ThingLists } from "./ThingLists";
import { ThingPage } from "./ThingPage";
import { kindName } from "./words";

/** ShortLinksView's props */
export interface ShortLinksViewProps {
  t: Translate;
  state: ShortLinksState;
}

/** everything in the sheet; the lists slide from one to the next under the field */
export const ShortLinksView: FunctionComponent<ShortLinksViewProps> = ({ t, state }) => {
  const list = state.list.value;
  const { kind } = state.picks.value;
  return (
    <>
      <KindBar
        kinds={[
          { id: START, title: t("start") },
          { id: PATTERNS, title: t("patterns") },
        ]}
        shown={list === PATTERNS ? PATTERNS : START}
        onShow={(id) => state.pick({ kind: id, key: "" })}
      >
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      <FilterBar t={t} state={state} />
      <div key={list} class="view-page">
        <List t={t} state={state} />
      </div>
      <ThingSheet
        {...sheetOf(state)}
        name={kindName(t, state.facts, kind)}
        tools={<VersionSelect label={t("version")} state={state} />}
      >
        <Notice t={t} state={state} kind={kind}>
          <ThingPage t={t} state={state} />
        </Notice>
      </ThingSheet>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ShortLinksView.displayName = "ShortLinksView";
}

function List({ t, state }: ShortLinksViewProps) {
  const list = state.list.value;
  if (state.isListFailed.value) {
    return <Notice t={t} state={state} kind={list} />;
  }
  return list === PATTERNS ? (
    <PatternList t={t} state={state} />
  ) : (
    <ThingLists t={t} state={state} />
  );
}

/** what is in it, or why there is nothing of the kind */
const Notice: FunctionComponent<ShortLinksViewProps & { kind: string }> = (props) => {
  const { t, state, kind, children } = props;
  return (
    <ListNotice
      state={state}
      failed={t("failed")}
      again={t("again")}
      missing={t("missing")}
      list={{ kind, name: kindName(t, state.facts, kind) }}
    >
      {children}
    </ListNotice>
  );
};
