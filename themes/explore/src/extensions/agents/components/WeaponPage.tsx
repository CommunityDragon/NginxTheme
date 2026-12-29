// A weapon with all its skins.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import { clearPicture } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { Weapon } from "../state/files";
import { skinsOf } from "../state/lists";
import { PageHeader } from "./PageHeader";
import { layoutOf } from "./things";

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
    <TileShelf
      state={state}
      title={t("skins")}
      things={skinsOf(state, weapon.id)}
      layout={layoutOf(state, "skins")}
    />
  </>
);

if (import.meta.env.MODE === "development") {
  WeaponPage.displayName = "WeaponPage";
}
