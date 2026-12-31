// The view's main column: all things of a kind or one of them, or the shop.
import type { FunctionComponent } from "preact";
import { AugmentTints } from "../../../components/AugmentTints";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import { ThingChanges } from "../../../components/ThingChanges";
import type { Translate } from "../../../lib/dict";
import { setLocale } from "../../../lib/tft-set";
import { KINDS, listOf } from "../state/address";
import { historyPlace } from "../state/history-place";
import { zipsOf } from "../state/picture-zips";
import type { SetState } from "../state/tftset";
import { AugmentPage } from "./AugmentPage";
import { AugmentsOverview } from "./AugmentsOverview";
import { ChampionPage } from "./ChampionPage";
import { ChampionsOverview } from "./ChampionsOverview";
import { FormBar } from "./FormBar";
import { ItemPage } from "./ItemPage";
import { ItemsOverview } from "./ItemsOverview";
import { Notice } from "./Notice";
import { SetSelect } from "./SetSelect";
import { ShopPage } from "./ShopPage";
import { TraitPage } from "./TraitPage";
import { TraitsOverview } from "./TraitsOverview";

/** TftsetView's props */
export interface TftsetViewProps {
  t: Translate;
  state: SetState;
}

/** everything in #center; what is under the names of the lists slides from page to page */
export const TftsetView: FunctionComponent<TftsetViewProps> = ({ t, state }) => {
  const { kind, key } = state.picks.value;
  const { filter, status } = state;
  // the shop of an old set has fewer cards, so its blank page would not be as high
  const isBlankShop = kind === "shop" && status.value === "waiting" && !state.isOld;
  const hasFilter = key === "" && kind !== "shop";
  const inBar = {
    value: filter.value,
    hint: t(`find_${listOf(kind)}`),
    onInput: (value: string) => {
      filter.value = value;
    },
  };

  return (
    <>
      <KindBar
        kinds={state.kinds.value.map((id) => ({ id, title: t(id) }))}
        shown={kind}
        onShow={(id) =>
          state.pick({ kind: KINDS.find((one) => one === id) ?? "champions", key: "" })
        }
        filter={hasFilter ? inBar : undefined}
      >
        {/* the sets of when it was a part of League have no zips */}
        {!state.isOld && <PictureMenu groups={zipsOf(t)} locale={setLocale(state.version)} />}
        <SetSelect t={t} choice={state.choice} />
      </KindBar>

      <AugmentTints />
      <div key={kind === "shop" ? kind : `${kind}/${key}`} class="view-page">
        {kind === "champions" && key === "" && <FormBar t={t} state={state} />}
        {status.value === "done" || isBlankShop ? (
          <>
            <Page t={t} state={state} />
            <Changes state={state} />
          </>
        ) : (
          <Notice t={t} state={state} />
        )}
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  TftsetView.displayName = "TftsetView";
}

/** what patches did to the one the page is about */
function Changes({ state }: Pick<TftsetViewProps, "state">) {
  const { version, picks } = state;
  const thing = state.thing.value;
  return thing ? (
    <ThingChanges
      game="tft"
      folder={version}
      place={historyPlace(version, picks.value.kind, thing)}
    />
  ) : null;
}

const OVERVIEWS = {
  champions: ChampionsOverview,
  traits: TraitsOverview,
  items: ItemsOverview,
  augments: AugmentsOverview,
};

function Page({ t, state }: TftsetViewProps) {
  const { kind } = state.picks.value;
  const { champion, trait, item, augment } = state;
  if (champion.value) {
    return <ChampionPage t={t} state={state} champion={champion.value} />;
  }
  if (trait.value) {
    return <TraitPage t={t} state={state} trait={trait.value} />;
  }
  if (item.value) {
    return <ItemPage t={t} state={state} item={item.value} />;
  }
  if (augment.value) {
    return <AugmentPage t={t} state={state} augment={augment.value} />;
  }
  if (kind === "shop") {
    return <ShopPage t={t} state={state} />;
  }
  const Overview = OVERVIEWS[kind];
  return <Overview t={t} state={state} />;
}
