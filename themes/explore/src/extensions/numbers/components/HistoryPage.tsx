// The history of a champion, an item, a rune or an augment: the line of one of its numbers, and below it
// what every patch changed, the newest first.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { FilterChips } from "../../../components/FilterChips";
import type { Translate } from "../../../lib/dict";
import type { NumbersState } from "../state/numbers";
import { NotHere } from "./Notice";
import { NumberChart } from "./NumberChart";
import { YearBar } from "./YearBar";
import { YearNotes } from "./YearNotes";

/** HistoryPage's props */
export interface HistoryPageProps {
  t: Translate;
  state: NumbersState;
}

/** everything over the list is there, as high, before the history is */
export const HistoryPage: FunctionComponent<HistoryPageProps> = ({ t, state }) => {
  const { status, versions, again } = state.history;
  if (status.value === "failed") {
    return (
      <CardsNotice>
        <p>{t("failed")}</p>
        <button type="button" class="btn" onClick={again}>
          {t("again")}
        </button>
      </CardsNotice>
    );
  }
  if (status.value === "none") {
    return (
      <CardsNotice>
        <p>{t("noHistory")}</p>
      </CardsNotice>
    );
  }

  const isThere = status.value === "done" && versions.value.length > 0;
  // on the test server the history begins with what the page itself has
  if (status.value === "done" && !isThere && state.status.value !== "waiting") {
    return <NotHere t={t} state={state} />;
  }
  return (
    <>
      {state.picks.value.kind === "champions" && <Parts t={t} state={state} />}
      <NumberChart t={t} state={state} />
      <YearBar t={t} story={state.story} />
      {isThere ? <List t={t} state={state} /> : <CardsNotice loading={t("loading")} />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  HistoryPage.displayName = "HistoryPage";
}

const KEYS = ["p", "q", "w", "e", "r"];

/** narrows both the line and the list down to an ability or the stats */
function Parts({ t, state }: HistoryPageProps) {
  const chips = [
    { id: "stats", name: t("baseStats") },
    ...KEYS.map((id) => ({ id, name: id === "p" ? t("passive") : id.toUpperCase() })),
  ];
  return (
    <FilterChips
      chips={chips}
      picked={state.picks.value.part}
      onPick={(part) => state.pickOfHistory({ part, number: "", rank: 0 })}
    />
  );
}

function List({ t, state }: HistoryPageProps) {
  const { years, known } = state.story;
  if (years.value.length === 0) {
    return <p class="numbers-none">{t("unchanged", { patch: known.value.first })}</p>;
  }
  return years.value.map((year) => (
    <YearNotes key={year.year ?? 0} t={t} state={state} year={year} />
  ));
}
