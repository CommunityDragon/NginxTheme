// The page's language. A language is any src/i18n/locales/<tag>.json (__I18N__ has every one
// but en). A browser tag matches in full first, then Chinese by script/region (Hant, TW, HK, MO ->
// zh-TW, the rest -> zh-CN), Portuguese -> pt-BR, else its base language. cd.lang (Settings) wins;
// an old "zh" maps on. The Chinese edition is always zh-CN and leaves cd.lang alone. A frame on somebody
// else's page may ask for one (?lang=de), which is for that frame alone.
import { getStored, html, setStored } from "./dom";
import { edition } from "./edition";
import { embedLanguage } from "./embed";

const isSupported = (tag: string) => tag === "en" || __I18N__[tag] !== undefined;

const matchLanguage = (tag: string) => {
  if (isSupported(tag)) {
    return tag;
  }
  const mapped = mappedLanguage(tag);
  return isSupported(mapped) ? mapped : "";
};

/** the language a tag maps to: Chinese by script/region, Portuguese to pt-BR, else its base */
function mappedLanguage(tag: string) {
  const base = tag.split(/[-_]/)[0].toLowerCase();
  if (base === "zh") {
    return /^zh[-_](hant|tw|hk|mo)/i.test(tag) ? "zh-TW" : "zh-CN";
  }
  if (base === "pt") {
    return "pt-BR";
  }
  return base;
}

const saved = getStored("cd.lang");
let chosen = saved ? matchLanguage(saved) : "";

if (chosen && chosen !== saved) {
  setStored("cd.lang", chosen);
}

if (!chosen) {
  for (const browserTag of navigator.languages || [navigator.language]) {
    chosen = matchLanguage(browserTag);
    if (chosen) {
      break;
    }
  }
}

/** the page's language tag ("en", "pt-BR", "zh-TW"…), also set as <html lang> */
export const lang = matchLanguage(embedLanguage) || (edition === "cn" ? "zh-CN" : chosen || "en");
html.lang = lang;
