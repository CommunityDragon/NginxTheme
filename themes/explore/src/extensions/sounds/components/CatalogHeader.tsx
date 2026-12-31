// Whose sounds these are: the picture and the name, which opens all lists, the way to their own page, the
// version, the language of the voices, and everything on the page as one download.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import type { Catalog } from "../state/catalog";
import { LanguageSelect } from "./LanguageSelect";

/** CatalogHeader's props */
export interface CatalogHeaderProps {
  t: Translate;
  catalog: Catalog;
}

/** each part is as high before its data is there */
export const CatalogHeader: FunctionComponent<CatalogHeaderProps> = ({ t, catalog }) => {
  const { group, name = "", lang, picture, look, page } = catalog.entry.value ?? {};
  const hasFace = picture || !group;
  return (
    <div class="view-header sounds-header">
      <span class="view-header__portrait">
        {picture && <img src={picture} alt="" width={60} height={60} class={look} />}
        {!hasFace && <Icon name="voice" />}
      </span>
      <div class="view-header__names">
        <button
          type="button"
          class="title-select"
          aria-haspopup="dialog"
          title={t("owner")}
          onClick={catalog.openPicker}
        >
          <h2 lang={lang}>{name}</h2>
          <Icon name="down" class="sm" />
        </button>
        <p>
          {group &&
            (page ? (
              <a class="owner-link" href={page}>
                {t("more", { name })}
              </a>
            ) : (
              t(`g_${group}`)
            ))}
        </p>
      </div>
      <div class="view-header__tools">
        <VersionSelect label={t("version")} state={catalog} />
        {!catalog.isEffect.value && !catalog.isWeapon.value && (
          <LanguageSelect
            t={t}
            languages={catalog.index.value?.languages ?? []}
            picked={catalog.language.value}
            onPick={catalog.pickLanguage}
          />
        )}
        <SaveAll t={t} catalog={catalog} />
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  CatalogHeader.displayName = "CatalogHeader";
}

/** what the filters leave; while it loads the button says how far it is, and stops it */
function SaveAll({ t, catalog }: CatalogHeaderProps) {
  const { progress, saveAll, stop } = catalog.saving;
  const done = progress.value ?? 0;
  const isSaving = progress.value !== undefined;
  const label = t(isSaving ? "stop" : "downloadAll");
  const groups = catalog.groups.value;
  const press = () => (isSaving ? stop() : saveAll(groups, catalog.entry.value?.id ?? ""));

  return (
    <button
      type="button"
      class={`btn sounds-header__save${isSaving ? " is-saving" : ""}`}
      disabled={groups.length === 0}
      aria-label={label}
      title={label}
      style={{ "--done": `${Math.round(done * 100)}%` }}
      onClick={press}
    >
      <Icon name={isSaving ? "close" : "download"} class="sm" />
      <span>
        {/* both are there, so that the button stays as wide */}
        <span aria-hidden={isSaving}>{t("downloadAll")}</span>
        <span class="num" aria-hidden={!isSaving}>
          {done.toLocaleString(window.CD.lang, { style: "percent" })}
        </span>
      </span>
    </button>
  );
}
