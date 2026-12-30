// An item: what it gives and does, what it is made of and part of, and its radiant or plain version.
import type { FunctionComponent } from "preact";
import { AllNumbers } from "../../../components/AllNumbers";
import { GivenStats } from "../../../components/GivenStats";
import type { Translate } from "../../../lib/dict";
import { givenBy } from "../state/amounts";
import { type Item, numbersOf } from "../state/files";
import { nameOf } from "../state/names";
import type { SetState } from "../state/tftset";
import { PageHeader } from "./PageHeader";
import { SetText } from "./SetText";
import { TileGroup } from "./TileGroup";
import { Cards } from "./TraitsOverview";

/** ItemPage's props */
export interface ItemPageProps {
  t: Translate;
  state: SetState;
  item: Item;
}

/** an emblem shows its trait */
export const ItemPage: FunctionComponent<ItemPageProps> = ({ t, state, item }) => {
  const { from, to, radiant, normal, isUnique, kind } = item;
  const known = (keys: (string | undefined)[]) =>
    keys.flatMap((key = "") => state.byKey.items.value.get(key) ?? []);
  const related = { madeOf: from, partOf: to, radiant: [radiant], normal: [normal] };
  const trait = state.byKey.traits.value.get(item.trait ?? "");

  return (
    <>
      <PageHeader t={t} state={state} subtitle={nameOf(t, state, "kind", kind)} />
      <section class="numbers-card">
        <GivenStats stats={givenBy(item, t)} />
        <SetText t={t} state={state} markup={item.markup} />
        {isUnique && <p class="ability-card__details">{t("onlyOne")}</p>}
        <div class="ability-card__more">
          <AllNumbers title={t("allNumbers")} numbers={numbersOf(item)} />
        </div>
      </section>
      {trait && <Cards state={state} title={t("traits")} traits={[trait]} />}
      {Object.entries(related).map(([id, keys]) => (
        <TileGroup key={id} t={t} state={state} title={t(id)} kind="items" things={known(keys)} />
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ItemPage.displayName = "ItemPage";
}
