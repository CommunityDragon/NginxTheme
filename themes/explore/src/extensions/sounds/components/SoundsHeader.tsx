// Whose sounds these are: the champion's portrait and name, which open the list of everything with
// sounds, the skin's name, the patch, the language of the voices and the download of everything.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { langAttributeOf } from "../../../lib/localized";
import { pageUrl } from "../../../lib/page-url";
import { addressOf } from "../state/address";
import type { Sounds } from "../state/sounds";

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
  const isShared = sounds.picks.value.bank !== "";
  const { lang } = sounds.championList.value;
  const root = sounds.sounds.value?.root;
  const hasSounds = sounds.counts.value[kind] > 0;

  return (
    <div class="sounds-header">
      <span class="sounds-header__portrait">
        {bank && (bank.icon ? <img src={bank.icon} alt="" /> : <Icon name="voice" />)}
        {!isShared && sounds.champion.value && <img src={sounds.champion.value.icon} alt="" />}
      </span>
      <div class="sounds-header__names">
        <OwnerSelect t={t} sounds={sounds} lang={lang} />
        {isShared ? (
          <span class="sounds-header__skin">{bank && t(`g_${bank.group}`)}</span>
        ) : (
          <SkinName t={t} sounds={sounds} />
        )}
      </div>
      <div class="sounds-header__tools">
        <PatchSelect t={t} sounds={sounds} />
        <LanguageSelect t={t} sounds={sounds} />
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
  const number = sounds.picks.value.skin;
  const skins = sounds.skins.value;
  return (
    <span class="sounds-header__skin" lang={skins?.locale && langAttributeOf(skins.locale)}>
      {number === 0
        ? sounds.champion.value?.title
        : skins && (sounds.skin.value?.name || t("skin", { n: number }))}
    </span>
  );
}

/** in the list, what tells a shared bank from a champion */
const BANK = "bank/";

/** whose sounds, with the browser's own list of everything that has sounds over it */
function OwnerSelect({ t, sounds, lang }: SoundsHeaderProps & { lang?: string }) {
  const bank = sounds.bank.value;
  const isShared = sounds.picks.value.bank !== "";
  const pick = (value: string) =>
    sounds.pick(value.startsWith(BANK) ? { bank: value.slice(BANK.length) } : { champion: value });
  return (
    <span class="sounds-header__champion" lang={bank ? bank.lang : lang}>
      <h2>{isShared ? bank?.title : sounds.champion.value?.name}</h2>
      <Icon name="down" class="sm" />
      <select
        aria-label={t("owner")}
        value={bank ? BANK + bank.id : sounds.picks.value.champion}
        onChange={(e) => pick(e.currentTarget.value)}
      >
        <optgroup label={t("champions")}>
          {sounds.championList.value.champions.map(({ key, name }) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </optgroup>
        {sounds.bankGroups.value.map(({ group, banks }) => (
          <optgroup key={group} label={t(`g_${group}`)}>
            {banks.map(({ id, title }) => (
              <option key={id} value={BANK + id}>
                {title}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </span>
  );
}

/** the patches with sounds; another one is another page */
function PatchSelect({ t, sounds }: SoundsHeaderProps) {
  const [game, current] = sounds.patch.split("/");
  const [latest, ...others] = sounds.patches.value;
  // latest is there under its number too
  const patches = latest
    ? [latest, ...others.filter(({ name }) => name !== latest.version || name === current)]
    : [{ name: current, version: current }];
  return (
    <span class="chip sounds-header__patch">
      <select
        aria-label={t("patch")}
        title={t("patch")}
        value={current}
        onChange={(e) =>
          location.assign(
            pageUrl(`/${game}/${e.currentTarget.value}/${addressOf(sounds.picks.value)}`),
          )
        }
      >
        {patches.map(({ name, version }) => (
          <option key={name} value={name}>
            {name === version ? name : `${name} · ${version}`}
          </option>
        ))}
      </select>
      <Icon name="down" class="sm" />
    </span>
  );
}

/** the languages by their own names: "日本語", "简体中文" */
function LanguageSelect({ t, sounds }: SoundsHeaderProps) {
  const languages = sounds.patchInfo.value?.languages ?? [];
  return (
    <span class="chip sounds-header__language">
      <Icon name="globe" class="sm" />
      <select
        aria-label={t("language")}
        title={t("language")}
        value={sounds.picks.value.language}
        disabled={languages.length === 0}
        onChange={(e) => sounds.pick({ language: e.currentTarget.value })}
      >
        {languages.map((language) => (
          <option key={language} value={language}>
            {nameOf(language)}
          </option>
        ))}
      </select>
      <Icon name="down" class="sm" />
    </span>
  );
}

/** languages the game has more than one of, so the country or the script tells them apart */
const TAGS: Record<string, string> = {
  es_es: "es-ES",
  es_mx: "es-MX",
  zh_cn: "zh-Hans",
  zh_my: "zh-MY",
  zh_tw: "zh-Hant",
};

function nameOf(locale: string) {
  const tag = TAGS[locale] ?? locale.split("_")[0];
  const name = new Intl.DisplayNames([tag], { type: "language" }).of(tag) ?? locale;
  return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
}
