// Whose sounds these are: the champion's portrait and name, the skin's name, the language of the voices and the download of everything.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { langAttributeOf } from "../../../lib/localized";
import type { Sounds } from "../state/sounds";
import { LanguageSelect } from "./LanguageSelect";

/** SoundsHeader's props */
export interface SoundsHeaderProps {
  t: Translate;
  sounds: Sounds;
}

/** portrait, names, language and download; each is as high before its data is there */
export const SoundsHeader: FunctionComponent<SoundsHeaderProps> = ({ t, sounds }) => {
  const kind = sounds.kind.value;
  const bank = sounds.bank.value;
  // a shared bank has its name a little later than its place in the address
  const isShared = sounds.picked.value.bank !== "";
  const { lang } = sounds.championList.value;
  const root = sounds.sounds.value?.root;
  const hasSounds = sounds.counts.value[kind] > 0;

  return (
    <div class="view-header sounds-header">
      <span class="view-header__portrait">
        {bank && (bank.icon ? <img src={bank.icon} alt="" /> : <Icon name="voice" />)}
        {!isShared && sounds.champion.value && <img src={sounds.champion.value.icon} alt="" />}
      </span>
      <div class="view-header__names">
        <h2 lang={bank ? bank.lang : lang}>
          {isShared ? bank?.title : sounds.champion.value?.name}
        </h2>
        {isShared ? (
          <span class="sounds-header__skin">{bank && t(`g_${bank.group}`)}</span>
        ) : (
          <SkinName t={t} sounds={sounds} />
        )}
      </div>
      <div class="view-header__tools">
        <LanguageSelect
          t={t}
          languages={sounds.patchInfo.value?.languages ?? []}
          picked={sounds.picked.value.language}
          onPick={(language) => sounds.change({ language })}
        />
        <a
          class="btn"
          href={root && hasSounds ? `${root}${kind}.zip` : undefined}
          aria-disabled={!hasSounds}
          aria-label={t("downloadAll")}
          download=""
        >
          <Icon name="download" class="sm" />
          <span>{t("downloadAll")}</span>
        </a>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SoundsHeader.displayName = "SoundsHeader";
}

/** the skin's name, or the champion's title for the first one */
function SkinName({ t, sounds }: SoundsHeaderProps) {
  const number = sounds.picked.value.skin;
  const skins = sounds.skins.value;
  return (
    <span class="sounds-header__skin" lang={skins?.locale && langAttributeOf(skins.locale)}>
      {number === 0
        ? sounds.champion.value?.title
        : skins && (sounds.skin.value?.name || t("skin", { n: number }))}
    </span>
  );
}
