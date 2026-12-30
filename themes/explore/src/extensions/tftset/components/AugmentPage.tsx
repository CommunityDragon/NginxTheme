// An augment: its text, and the traits it is for.
import type { FunctionComponent } from "preact";
import { AllNumbers } from "../../../components/AllNumbers";
import type { Translate } from "../../../lib/dict";
import { type Augment, numbersOf } from "../state/files";
import { nameOf } from "../state/names";
import type { SetState } from "../state/tftset";
import { PageHeader } from "./PageHeader";
import { SetText } from "./SetText";
import { Cards } from "./TraitsOverview";

/** AugmentPage's props */
export interface AugmentPageProps {
  t: Translate;
  state: SetState;
  augment: Augment;
}

/** most are for any team */
export const AugmentPage: FunctionComponent<AugmentPageProps> = ({ t, state, augment }) => {
  const { tier, markup, traits } = augment;
  const known = traits.flatMap((key) => state.byKey.traits.value.get(key) ?? []);
  return (
    <>
      <PageHeader t={t} state={state} subtitle={tier && nameOf(t, state, "style", tier)} />
      <section class="numbers-card">
        <SetText t={t} state={state} markup={markup} />
        <div class="ability-card__more">
          <AllNumbers title={t("allNumbers")} numbers={numbersOf(augment)} />
        </div>
      </section>
      <Cards state={state} title={t("traits")} traits={known} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  AugmentPage.displayName = "AugmentPage";
}
