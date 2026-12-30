// The languages of the voices by their own names: "日本語", "简体中文".

/** languages the games have more than one of, so the country or the script tells them apart */
const TAGS: Record<string, string> = {
  es_es: "es-ES",
  es_mx: "es-MX",
  zh_cn: "zh-Hans",
  zh_my: "zh-MY",
  zh_tw: "zh-Hant",
};

/** the name of Riot's locale: "ja_jp" */
export function languageName(locale: string) {
  const tag = TAGS[locale] ?? locale.split("_")[0];
  const name = new Intl.DisplayNames([tag], { type: "language" }).of(tag) ?? locale;
  return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
}
