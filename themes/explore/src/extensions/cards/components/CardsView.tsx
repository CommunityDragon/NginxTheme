// The view's main column: a list with its filters, or one of its things.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { cardsLocale } from "../../../lib/runeterra";
import { KINDS } from "../state/address";
import type { CardsState } from "../state/cards";
import type { Adventure, Card, Champion, Item, Power, Relic } from "../state/files";
import { zipsOf } from "../state/picture-zips";
import { AdventurePage } from "./AdventurePage";
import { CardPage } from "./CardPage";
import { ChampionPage } from "./ChampionPage";
import { FilterBar } from "./FilterBar";
import { GiftPage } from "./GiftPage";
import { Meaning } from "./Meaning";
import { Notice } from "./Notice";
import { Overview } from "./Overview";

/** CardsView's props */
export interface CardsViewProps {
  t: Translate;
  state: CardsState;
}

/** everything in #center; what is under the row of lists slides from page to page */
export const CardsView: FunctionComponent<CardsViewProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  return (
    <>
      <KindBar
        kinds={state.kinds.map((id) => ({ id, title: t(id) }))}
        shown={kind}
        onShow={(id) => state.pick({ kind: KINDS.find((one) => one === id) ?? "cards", key: "" })}
      >
        <PictureMenu groups={zipsOf(t)} locale={cardsLocale()} />
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      <div key={`${kind}/${key}`} class="view-page">
        {key === "" ? <List t={t} state={state} /> : <Page t={t} state={state} />}
      </div>
      <Meaning t={t} state={state} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  CardsView.displayName = "CardsView";
}

function List({ t, state }: CardsViewProps) {
  return (
    <>
      <FilterBar t={t} state={state} />
      {state.status.value === "failed" ? (
        <Notice t={t} state={state} />
      ) : (
        <Overview t={t} state={state} />
      )}
    </>
  );
}

function Page({ t, state }: CardsViewProps) {
  const { kind } = state.picks.value;
  const thing = state.thing.value;
  if (state.status.value !== "done" || !thing) {
    return <Notice t={t} state={state} />;
  }
  switch (kind) {
    case "cards":
      return <CardPage t={t} state={state} card={thing as Card} />;
    case "champions":
      return <ChampionPage t={t} state={state} champion={thing as Champion} />;
    case "adventures":
      return <AdventurePage t={t} state={state} adventure={thing as Adventure} />;
    default:
      return <GiftPage t={t} state={state} gift={thing as Relic | Power | Item} />;
  }
}
