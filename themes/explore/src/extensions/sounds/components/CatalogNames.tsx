// The names of a game's lists of sounds, or why there are none.

import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import type { Translate } from "../../../lib/dict";
import { pageAddress } from "../../../lib/page-address";
import type { Catalog } from "../state/catalog";
import { SoundNames } from "./SoundNames";

/** CatalogNames' props */
export interface CatalogNamesProps {
  t: Translate;
  catalog: Catalog;
}

/** the group that shows comes first; those of the others are there when something is typed */
export const CatalogNames: FunctionComponent<CatalogNamesProps> = ({ t, catalog }) => {
  if (catalog.isWithout.value) {
    return <WithoutSounds t={t} catalog={catalog} />;
  }
  if (catalog.isListFailed.value) {
    return (
      <CardsNotice>
        <p>{t("failed")}</p>
        <button type="button" class="btn" onClick={catalog.again}>
          {t("again")}
        </button>
      </CardsNotice>
    );
  }
  return (
    <SoundNames
      state={catalog}
      shelves={catalog.shelves.value}
      nameOf={(id) => t(`g_${id}`)}
      blank={catalog.shownGroup.value}
      none={t("noList")}
      clear={t("clear")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  CatalogNames.displayName = "CatalogNames";
}

/** the newest version has them */
export const WithoutSounds: FunctionComponent<CatalogNamesProps> = ({ t, catalog }) => {
  const [game] = catalog.version.split("/");
  return (
    <CardsNotice>
      <p>{t("noVersion")}</p>
      <a class="btn" href={`/${game}/${pageAddress.now().search}`}>
        {t("onLatest")}
      </a>
    </CardsNotice>
  );
};

if (import.meta.env.MODE === "development") {
  WithoutSounds.displayName = "WithoutSounds";
}
