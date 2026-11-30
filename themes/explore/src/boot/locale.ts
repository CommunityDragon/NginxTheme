// The page's language. A language is any src/i18n/locales/<tag>.json (__I18N__ has every one
// but en). A browser tag matches in full first, then Chinese by script/region (Hant, TW, HK, MO ->
// zh-TW, the rest -> zh-CN), Portuguese -> pt-BR, else its base language. cd.lang (Settings) wins;
// an old "zh" maps on.
import { getStored, html, setStored } from "./dom";

const isSupported = (tag: string) => tag === "en" || !!__I18N__[tag];
const matchLanguage = (tag: string) => {
  if (isSupported(tag)) return tag;
  const base = tag.split(/[-_]/)[0].toLowerCase();
  const mapped =
    base === "zh"
      ? /^zh[-_](hant|tw|hk|mo)/i.test(tag)
        ? "zh-TW"
        : "zh-CN"
      : base === "pt"
        ? "pt-BR"
        : base;
  return isSupported(mapped) ? mapped : "";
};
const saved = getStored("cd.lang");
let chosen = saved ? matchLanguage(saved) : "";
if (chosen && chosen !== saved) setStored("cd.lang", chosen);
if (!chosen)
  for (const browserTag of navigator.languages || [navigator.language]) {
    chosen = matchLanguage(browserTag);
    if (chosen) break;
  }
/** the page's language tag ("en", "pt-BR", "zh-TW"…), also set as <html lang> */
export const lang = chosen || "en";
html.lang = lang;
