// The game-data views' strings (champion, emblem, runes, tftplan): those namespaces stay out of the
// blocking dictionaries and the shared English chunk (WORDS, tooling/plugin/i18n.ts).
// `<locale>.json?words` is that locale's file trimmed to just those namespaces by the build, so
// each language is one small chunk. The current language (into CD.dictionary) and English (t/tn's
// fallback) are both in before a view's first render, so nothing flashes in another language. Every
// locale file is a language, with no list to keep here (settings uses the same glob). Only the
// views import this; core's entry never does, so the glob's chunks load with a view alone.
import { enFallback } from "./i18n";

type Dict = Record<string, unknown>;
const CD = window.CD;

const localeWordFiles = import.meta.glob<Dict>("../i18n/locales/*.json", {
  query: "?words",
  import: "default",
});
const VIEW_NAMESPACES = ["champion", "emblem", "runes", "tftplan"];
const flatten = (tree: Dict, prefix: string, target: Record<string, string>) => {
  for (const key in tree) {
    const value = tree[key];
    if (value && typeof value === "object") flatten(value as Dict, `${prefix}${key}.`, target);
    else target[`${prefix}${key}`] ??= String(value);
  }
};
let loading: Promise<void> | undefined;
/** loads the view words of the UI language and English (once); resolves when both are in */
export const waitForViewWords = () => {
  loading ??= Promise.all(
    [...new Set([CD.lang, "en"])].map((lang) =>
      (localeWordFiles[`../i18n/locales/${lang}.json`] || (() => Promise.resolve(null)))().catch(
        () => null,
      ),
    ),
  ).then((localeFiles) => {
    CD.dictionary ??= {};
    const current = CD.dictionary;
    // the current language into CD.dictionary, English into t/tn's own fallback: kept apart, so a
    // plural the language has only as .other never picks up English's .one
    localeFiles.forEach((localeStrings, i) => {
      const target = i || CD.lang === "en" ? {} : current;
      if (localeStrings)
        for (const namespace of VIEW_NAMESPACES)
          if (localeStrings[namespace])
            flatten(localeStrings[namespace] as Dict, `${namespace}.`, target);
      if (target !== current) enFallback(target);
    });
  });
  return loading;
};
