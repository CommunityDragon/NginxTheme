// The game-data views' strings (champion, emblem, runes, tftplan): those namespaces stay out of the
// blocking dictionaries and the shared English chunk (WORDS, tooling/plugin/i18n.ts).
// `<locale>.json?words` is that locale's file trimmed to just those namespaces by the build, so each
// language is one small chunk. The current language (into CD.dictionary) and English (t/tn's fallback) are
// both in before a view's first render, so nothing flashes in another language. Every locale file
// is a language, with no list to keep here (settings uses the same glob). Only the views import
// this; core's entry never does, so the glob's chunks load with a view alone.
import { enFallback } from "./i18n";

type Dict = Record<string, unknown>;
const CD = window.CD;

const W = import.meta.glob<Dict>("../i18n/locales/*.json", {
  query: "?words",
  import: "default",
});
const VIEWS = ["champion", "emblem", "runes", "tftplan"];
const flat = (o: Dict, p: string, L: Record<string, string>) => {
  for (const k in o) {
    const v = o[k];
    if (v && typeof v === "object") flat(v as Dict, `${p}${k}.`, L);
    else L[`${p}${k}`] ??= String(v);
  }
};
let done: Promise<void> | undefined;
export const words = () => {
  done ??= Promise.all(
    [...new Set([CD.lang, "en"])].map((l) =>
      (W[`../i18n/locales/${l}.json`] || (() => Promise.resolve(null)))().catch(() => null),
    ),
  ).then((ms) => {
    CD.dictionary ??= {};
    const own = CD.dictionary;
    // the current language into CD.dictionary, English into t/tn's own fallback: kept apart, so a plural
    // the language has only as .other never picks up English's .one
    ms.forEach((m, i) => {
      const L = i || CD.lang === "en" ? {} : own;
      if (m) for (const k of VIEWS) if (m[k]) flat(m[k] as Dict, `${k}.`, L);
      if (L !== own) enFallback(L);
    });
  });
  return done;
};
