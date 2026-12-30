// The languages of the voices by their own names: "日本語", "简体中文".

/** those that are not said as the country of the locale would have it */
const TAGS: Record<string, string> = {
  ar_ae: "ar",
  es_es: "es-ES",
  zh_cn: "zh-Hans",
  zh_tw: "zh-Hant",
};

/** "ja" for "ja_jp", the country where most speak it; any other country is a part of the name: "es-MX" */
function tagOf(locale: string) {
  const [language, country = ""] = locale.split("_");
  const usual = new Intl.Locale(language).maximize().region;
  const isUsual = !country || country.toUpperCase() === usual;
  return isUsual ? language : `${language}-${country.toUpperCase()}`;
}

/** the name of Riot's locale: "ja_jp" */
export function languageName(locale: string) {
  const tag = TAGS[locale] ?? tagOf(locale);
  const name = new Intl.DisplayNames([tag], { type: "language" }).of(tag) ?? locale;
  return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
}
