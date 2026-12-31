// The view's main column: a list with its filters, or one of its things.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import { ThingChanges } from "../../../components/ThingChanges";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { picturesHere } from "../../../lib/picture-zips";
import { cardsLocale } from "../../../lib/runeterra";
import { COLLECTIBLES, isCollectible, TABS, tabOf } from "../state/address";
import type { CardsState } from "../state/cards";
import type { ListedCollectible } from "../state/collectibles";
import type { Adventure, Item, ListedCard, ListedChampion, Power, Relic } from "../state/files";
import { historyPlace } from "../state/history-place";
import { zipsOf } from "../state/picture-zips";
import { AdventurePage } from "./AdventurePage";
import { CardPage } from "./CardPage";
import { ChampionPage } from "./ChampionPage";
import { CollectiblePage } from "./CollectiblePage";
import { CollectibleShelves } from "./CollectibleShelves";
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
  const tab = tabOf(kind);
  const isCollection = tab === "collection";
  const zips = zipsOf(t);
  return (
    <>
      <KindBar
        kinds={state.tabs.map((id) => ({ id, title: t(id) }))}
        shown={tab}
        onShow={(id) => state.pick({ kind: TABS.find((one) => one === id) ?? "cards", key: "" })}
      >
        <PictureMenu groups={zips} shown={picturesHere(zips, state)} locale={cardsLocale()} />
        <VersionSelect label={t("version")} state={state} />
      </KindBar>
      {isCollection && (
        <FilterChips
          chips={COLLECTIBLES.map((id) => ({ id, name: t(id) }))}
          picked={kind}
          onPick={pickCollectible}
        />
      )}
      <div key={`${kind}/${key}`} class={isCollection ? "view-page list-pages" : "view-page"}>
        {key === "" ? <List t={t} state={state} /> : <Page t={t} state={state} />}
      </div>
      <Meaning t={t} state={state} />
    </>
  );

  /** the picked one leads back to its list, and from there to the whole collection */
  function pickCollectible(id: string) {
    const picked = COLLECTIBLES.find((one) => one === (id || (key ? kind : "")));
    state.pick({ kind: picked ?? "collection", key: "" });
  }
};

if (import.meta.env.MODE === "development") {
  CardsView.displayName = "CardsView";
}

function List({ t, state }: CardsViewProps) {
  const status = state.status.value;
  // there is nothing to look through
  if (status === "none") {
    return <Notice t={t} state={state} />;
  }
  return (
    <>
      <FilterBar t={t} state={state} />
      {status === "failed" ? <Notice t={t} state={state} /> : <Things t={t} state={state} />}
    </>
  );
}

function Things({ t, state }: CardsViewProps) {
  const { kind } = state.picks.value;
  return tabOf(kind) === "collection" ? (
    <CollectibleShelves t={t} state={state} />
  ) : (
    <Overview t={t} state={state} />
  );
}

function Page({ t, state }: CardsViewProps) {
  const { kind } = state.picks.value;
  const thing = state.thing.value;
  const isDone = state.status.value === "done";
  const isOutlined = (kind === "cards" || kind === "champions") && state.isOutlined.value;
  if (!thing || !(isDone || isOutlined)) {
    return <Notice t={t} state={state} />;
  }
  return (
    <>
      <PageOf t={t} state={state} thing={thing} isDone={isDone} />
      {isDone && (
        <ThingChanges game="lor" folder={state.version} place={historyPlace(kind, thing)} />
      )}
    </>
  );
}

/** PageOf's props */
interface PageOfProps extends CardsViewProps {
  thing: NonNullable<CardsState["thing"]["value"]>;
  /** all of it is there, and not only what the lists have */
  isDone: boolean;
}

function PageOf({ t, state, thing, isDone }: PageOfProps) {
  const { kind } = state.picks.value;
  if (isCollectible(kind)) {
    return <CollectiblePage t={t} state={state} listed={{ kind, thing } as ListedCollectible} />;
  }
  switch (kind) {
    case "cards": {
      const whole = isDone ? state.whole("cards", thing.id) : undefined;
      return <CardPage t={t} state={state} card={thing as ListedCard} whole={whole} />;
    }
    case "champions": {
      const whole = isDone ? state.whole("champions", thing.id) : undefined;
      return <ChampionPage t={t} state={state} champion={thing as ListedChampion} whole={whole} />;
    }
    case "adventures":
      return <AdventurePage t={t} state={state} adventure={thing as Adventure} />;
    default:
      return <GiftPage t={t} state={state} gift={thing as Relic | Power | Item} />;
  }
}
