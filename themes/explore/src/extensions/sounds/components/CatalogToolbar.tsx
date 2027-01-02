// What the lines of a list are narrowed down by: voice, effects or music, the moment, whom they are about
// and a word; and the language they are compared with.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { languageName } from "../../../lib/language-name";
import type { Catalog } from "../state/catalog";

/** CatalogToolbar's props */
export interface CatalogToolbarProps {
  t: Translate;
  catalog: Catalog;
}

/** as high before the list is there */
export const CatalogToolbar: FunctionComponent<CatalogToolbarProps> = ({ t, catalog }) => {
  const find = t("findHere");
  const showKinds = catalog.hasKinds && !catalog.isWeapon.value;
  return (
    <div class="sounds-toolbars">
      <div class="sounds-toolbar">
        {showKinds ? <Kinds t={t} catalog={catalog} /> : <Filters t={t} catalog={catalog} />}
        <label class="view-frame__find">
          <Icon name="search" class="sm" />
          <input
            type="search"
            autocapitalize="off"
            autoCorrect="off"
            value={catalog.picked.value.text ?? ""}
            placeholder={find}
            aria-label={find}
            onInput={(e) => catalog.typeHere(e.currentTarget.value)}
          />
        </label>
      </div>
      {showKinds && <Filters t={t} catalog={catalog} />}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  CatalogToolbar.displayName = "CatalogToolbar";
}

/** voice, effects and music, as far as the list has them, with how many there are */
function Kinds({ t, catalog }: CatalogToolbarProps) {
  const { value: picked = "voice" } = catalog.kind;
  const counts = catalog.entry.value?.counts;
  const kinds = catalog.kinds.value.length > 0 ? catalog.kinds.value : [picked];
  return (
    <div class="tabs" role="tablist">
      {kinds.map((kind) => (
        <button
          key={kind}
          type="button"
          role="tab"
          aria-selected={kind === picked}
          class={kind === picked ? "on" : ""}
          onClick={() => catalog.pickFilter("kind", kind)}
        >
          {t(kind === "music" ? "g_music" : kind)}{" "}
          <span class="num">
            {counts?.[kind]?.toLocaleString(window.CD.lang) ?? "\u2007\u2007"}
          </span>
        </button>
      ))}
    </div>
  );
}

/** nothing for sounds that have none of these */
function Filters({ t, catalog }: CatalogToolbarProps) {
  const choices = catalog.choices.value;
  const { value: language } = catalog.language;
  const others = (catalog.index.value?.languages ?? []).filter((one) => one !== language);
  if (!choices.moment && !choices.language) {
    return null;
  }

  // the last one is not in every list: the others stay where they are
  return (
    <div class="sounds-filters">
      {catalog.isWeapon.value && (
        <FilterSelect
          label={t("skinLine")}
          choices={catalog.skins.value}
          picked={catalog.skin.value}
          onPick={(id) => catalog.pickFilter("skin", id)}
          isAlwaysPicked
        />
      )}
      {choices.moment && (
        <FilterSelect
          label={t(catalog.kind.value === "music" ? "song" : "moment")}
          choices={catalog.moments.value}
          picked={catalog.moment.value}
          onPick={(id) => catalog.pickFilter("moment", id)}
        />
      )}
      {choices.language && (
        <FilterSelect
          label={t("compare")}
          choices={others.map((id) => ({ id, name: languageName(id) }))}
          picked={catalog.compared.value === language ? "" : catalog.compared.value}
          onPick={catalog.compareWith}
        />
      )}
      {choices.about && (
        <FilterSelect
          label={t("about")}
          choices={catalog.people.value}
          picked={catalog.about.value}
          onPick={(id) => catalog.pickFilter("about", id)}
        />
      )}
    </div>
  );
}
