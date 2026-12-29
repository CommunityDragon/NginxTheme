// A weapon with all its skins.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import type { Translate } from "../../../lib/dict";
import { clearPicture } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { Weapon } from "../state/files";
import { skinsOf } from "../state/lists";
import { PageHeader } from "./PageHeader";
import { ThingTiles } from "./ThingTiles";

/** WeaponPage's props */
export interface WeaponPageProps {
  t: Translate;
  state: AgentsState;
  weapon: Weapon;
}

/** the skin it comes with is the first one */
export const WeaponPage: FunctionComponent<WeaponPageProps> = ({ t, state, weapon }) => (
  <>
    <PageHeader t={t} state={state}>
      {t(`class_${weapon.class.id}`)}
    </PageHeader>
    {state.hasPictures && (
      <ArtPage
        shape="is-alone"
        look="is-whole is-weapon"
        picture={clearPicture(state.version, weapon.picture)}
        label={t("fullPicture")}
      />
    )}
    <ThingTiles state={state} title={t("skins")} kind="skins" things={skinsOf(state, weapon.id)} />
  </>
);

if (import.meta.env.MODE === "development") {
  WeaponPage.displayName = "WeaponPage";
}
