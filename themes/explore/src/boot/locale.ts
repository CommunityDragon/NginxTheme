// The page's language. A language is any src/i18n/locales/<tag>.json (__I18N__ has every one but en).
// A browser tag matches in full first, then Chinese by script/region (Hant, TW, HK, MO -> zh-TW, the
// rest -> zh-CN), Portuguese -> pt-BR, else its base language. cd.lang (Settings) wins; an old "zh"
// maps on.
import { get, h, set } from "./dom";

const ok = (l: string) => l === "en" || !!__I18N__[l];
const pick = (l: string) => {
  if (ok(l)) return l;
  const b = l.split(/[-_]/)[0].toLowerCase();
  const m =
    b === "zh"
      ? /^zh[-_](hant|tw|hk|mo)/i.test(l)
        ? "zh-TW"
        : "zh-CN"
      : b === "pt"
        ? "pt-BR"
        : b;
  return ok(m) ? m : "";
};
const saved = get("cd.lang");
let l = saved ? pick(saved) : "";
if (l && l !== saved) set("cd.lang", l);
if (!l)
  for (const x of navigator.languages || [navigator.language]) {
    l = pick(x);
    if (l) break;
  }
export const lang = l || "en";
h.lang = lang;
