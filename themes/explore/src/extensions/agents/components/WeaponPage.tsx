// A weapon: its numbers, how many shots it takes, what versions changed, and all its skins.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { StatGrid } from "../../../components/StatGrid";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import { clearPicture } from "../../../lib/version-pictures";
import { wordFor } from "../../../lib/words";
import type { AgentsState } from "../state/agents";
import { weaponFacts } from "../state/facts";
import type { Weapon } from "../state/files";
import { skinsOf } from "../state/lists";
import { KillTable } from "./KillTable";
import { PageHeader } from "./PageHeader";
import { ThingHistory } from "./ThingHistory";
import { layoutOf } from "./things";
import { WeaponButtons } from "./WeaponButtons";

/** WeaponPage's props */
export interface WeaponPageProps {
  t: Translate;
  state: AgentsState;
  weapon: Weapon;
}

/** the skin it comes with is the first one. A version whose numbers nobody could read has only the skins */
export const WeaponPage: FunctionComponent<WeaponPageProps> = ({ t, state, weapon }) => {
  const { price, stats } = weapon;
  const rules = state.rules.value;
  const facts = stats && <StatGrid stats={weaponFacts(t, price, stats)} />;
  return (
    <>
      <PageHeader t={t} state={state}>
        {wordFor(t, "class", weapon.class.id, weapon.class.name)}
      </PageHeader>
      {state.hasPictures ? (
        <ArtPage
          shape={stats ? undefined : "is-alone"}
          look="is-whole is-weapon"
          picture={clearPicture(state.version, weapon.picture)}
          label={t("fullPicture")}
        >
          {facts}
        </ArtPage>
      ) : (
        facts && <section class="numbers-card">{facts}</section>
      )}
      {stats && <WeaponButtons t={t} stats={stats} />}
      {stats && rules && (
        <KillTable key={weapon.id} t={t} state={state} stats={stats} rules={rules} />
      )}
      {stats && <ThingHistory t={t} state={state} />}
      <TileShelf
        state={state}
        title={t("skins")}
        things={skinsOf(state, weapon.id)}
        layout={layoutOf(state, "skins")}
      />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  WeaponPage.displayName = "WeaponPage";
}
