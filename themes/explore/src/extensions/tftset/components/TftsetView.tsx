// The view: a list with its filters or the shop, and one of the set's things in a sheet over it.
import type { FunctionComponent } from "preact";
import { AugmentTints } from "../../../components/AugmentTints";
import { KindBar } from "../../../components/KindBar";
import { PictureMenu } from "../../../components/PictureMenu";
import { ThingChanges } from "../../../components/ThingChanges";
import { ThingSheet } from "../../../components/ThingSheet";
import type { Translate } from "../../../lib/dict";
import { setLocale } from "../../../lib/tft-set";
import { stepsIn } from "../../../lib/thing-steps";
import { isList, KINDS } from "../state/address";
import { historyPlace } from "../state/history-place";
import { zipsOf } from "../state/picture-zips";
import type { SetState } from "../state/tftset";
import { AugmentPage } from "./AugmentPage";
import { AugmentsOverview } from "./AugmentsOverview";
import { ChampionPage } from "./ChampionPage";
import { ChampionsOverview } from "./ChampionsOverview";
import { FilterBar } from "./FilterBar";
import { FormBar } from "./FormBar";
import { ItemPage } from "./ItemPage";
import { ItemsOverview } from "./ItemsOverview";
import { Notice } from "./Notice";
import { PatchSelect } from "./PatchSelect";
import { SetSelect } from "./SetSelect";
import { ShopPage } from "./ShopPage";
import { TraitPage } from "./TraitPage";
import { TraitsOverview } from "./TraitsOverview";

/** TftsetView's props */
export interface TftsetViewProps {
  t: Translate;
  state: SetState;
}

/** everything in the sheet; the lists and the shop slide from one to the next */
export const TftsetView: FunctionComponent<TftsetViewProps> = ({ t, state }) => {
  const list = state.list.value;
  const { kind, key } = state.picks.value;
  return (
    <>
      <KindBar
        kinds={state.kinds.value.map((id) => ({ id, title: t(id) }))}
        shown={list}
        onShow={(id) =>
          state.pick({ kind: KINDS.find((one) => one === id) ?? "champions", key: "" })
        }
      >
        {/* the sets of when it was a part of League have no zips */}
        {!state.isOld && <PictureMenu groups={zipsOf(t)} locale={setLocale(state.version)} />}
        <SetSelect t={t} choice={state.choice} />
      </KindBar>

      <AugmentTints />
      <div key={list} class="view-page">
        <List t={t} state={state} />
      </div>
      <ThingSheet
        page={isList({ kind, key }) ? "" : `${kind}/${key}`}
        onClose={state.close}
        steps={stepsIn(
          state.found.value,
          (one) => one.kind === kind && one.thing.key === key,
          (one, isBack) => state.pick({ kind: one.kind, key: one.thing.key }, { isBack }),
        )}
        name={t(kind)}
        tools={<PatchSelect t={t} choice={state.choice} />}
      >
        {state.status.value === "done" ? (
          <>
            <Page t={t} state={state} />
            <Changes state={state} />
          </>
        ) : (
          <Notice t={t} state={state} kind={kind} status={state.status.value} />
        )}
      </ThingSheet>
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

function List({ t, state }: TftsetViewProps) {
  const list = state.list.value;
  const status = state.listStatus.value;
  // the shop of an old set has fewer cards, so its blank page would not be as high
  const isBlankShop = list === "shop" && status === "waiting" && !state.isOld;
  // a comparison has those that were picked for it
  const isCompared = list === "champions" && state.table.value.form === "side";
  return (
    <>
      <div class="list-top">
        {list !== "shop" && !isCompared && <FilterBar t={t} state={state} />}
        {list === "champions" && <FormBar t={t} state={state} />}
      </div>
      {status === "done" || isBlankShop ? (
        <Overview t={t} state={state} />
      ) : (
        <Notice t={t} state={state} kind={list} status={status} />
      )}
    </>
  );
}

function Overview({ t, state }: TftsetViewProps) {
  const list = state.list.value;
  const Shown = list === "shop" ? ShopPage : OVERVIEWS[list];
  return <Shown t={t} state={state} />;
}

function Page({ t, state }: TftsetViewProps) {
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
  return augment.value ? <AugmentPage t={t} state={state} augment={augment.value} /> : null;
}
