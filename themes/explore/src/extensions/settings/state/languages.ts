// A language is a src/i18n/locales/<tag>.json file: dropping one in adds it here (and to the build
// and the boot matcher). Each shows under its own name; DisplayNames names a tag missing from
// OWN_NAMES. Same glob (and so the same chunks, never loaded here) as the view words in
// core/view-words.ts.

/** each language's name in itself */
const OWN_NAMES: Record<string, string> = {
  en: "English",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  pl: "Polski",
  "pt-BR": "Português (Brasil)",
  ru: "Русский",
  tr: "Türkçe",
  cs: "Čeština",
  el: "Ελληνικά",
  hu: "Magyar",
  ro: "Română",
  nl: "Nederlands",
  ja: "日本語",
  ko: "한국어",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  th: "ไทย",
  vi: "Tiếng Việt",
  id: "Bahasa Indonesia",
};

/** a language's own name for itself */
export const languageName = (tag: string) => {
  try {
    return OWN_NAMES[tag] || new Intl.DisplayNames([tag], { type: "language" }).of(tag) || tag;
  } catch {
    return tag;
  }
};

/** every language tag, by name */
export const LANGUAGES = Object.keys(
  import.meta.glob("../../../i18n/locales/*.json", {
    query: "?words",
    import: "default",
  }),
)
  .map((path) => path.slice(path.lastIndexOf("/") + 1, -5))
  .sort((a, b) => languageName(a).localeCompare(languageName(b), "en"));
