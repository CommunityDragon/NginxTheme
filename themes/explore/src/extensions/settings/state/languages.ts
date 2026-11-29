// A language is a src/i18n/locales/<tag>.json file: dropping one in adds it here (and to the build
// and the boot matcher). Each shows under its own name; DisplayNames names a tag missing from NAMES.
// Same glob (and so the same chunks, never loaded here) as the view words in core/view-words.ts.

const NAMES: Record<string, string> = {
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
export const languageName = (l: string) => {
  try {
    return NAMES[l] || new Intl.DisplayNames([l], { type: "language" }).of(l) || l;
  } catch {
    return l;
  }
};

/** every language tag, by name */
export const LANGUAGES = Object.keys(
  import.meta.glob("../../../i18n/locales/*.json", {
    query: "?words",
    import: "default",
  }),
)
  .map((p) => p.slice(p.lastIndexOf("/") + 1, -5))
  .sort((a, b) => languageName(a).localeCompare(languageName(b), "en"));
