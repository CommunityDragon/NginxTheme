// What an id in the filter belongs to, in the place of the list.
import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import { NoMatch } from "../../../components/NoMatch";
import { ShelfRows } from "../../../components/ShelfRows";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import type { IdResult } from "../state/id-search";
import { layoutOf } from "./things";

/** IdAnswer's props */
export interface IdAnswerProps {
  t: Translate;
  state: AgentsState;
  result: IdResult;
}

/** one tile, which is empty until it is known what it shows */
export const IdAnswer: FunctionComponent<IdAnswerProps> = ({ t, state, result }) => {
  switch (result.status) {
    case "failed":
      return (
        <CardsNotice>
          <p>{t("failed")}</p>
          <button type="button" class="btn" onClick={state.findIdAgain}>
            {t("again")}
          </button>
        </CardsNotice>
      );
    case "none":
      return <NoMatch text={t("noId")} clear={t("clear")} onClear={state.clearFilters} />;
    case "other":
      return (
        <NoMatch
          text={t("idOther", { name: result.name })}
          clear={t("clear")}
          onClear={state.clearFilters}
        />
      );
    default: {
      const found = result.status === "found" ? result : undefined;
      const kind = found?.listed.kind ?? "skins";
      return (
        <section class="numbers-group" aria-busy={!found}>
          <h3>{found && t(kind)}</h3>
          <ShelfRows
            state={state}
            things={[found?.listed]}
            layout={layoutOf(state, kind)}
            partOf={() => found?.part}
          />
        </section>
      );
    }
  }
};

if (import.meta.env.MODE === "development") {
  IdAnswer.displayName = "IdAnswer";
}
