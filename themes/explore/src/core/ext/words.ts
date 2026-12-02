// The game-data views' strings (champion, emblem, runes, tftplan): those namespaces stay out of the
// blocking dictionaries and the shared English chunk (WORDS, tooling/plugin/i18n.ts).
// `<locale>.json?words` is that locale's file trimmed to just those namespaces by the build, so
// each language is one small chunk. The current language (into CD.dictionary) and English (t/tn's
// fallback) are both in before a view's first render, so nothing flashes in another language. Every
// locale file is a language, with no list to keep here (settings uses the same glob). The build
// re-exports waitForViewWords from those four extensions' code as __words (tooling/plugin), and the
// runtime awaits it before their setup, so the glob's chunks load with a view alone.
import { enFallback } from "../i18n";

type Dict = Record<string, unknown>;
const CD = window.CD;

const localeWordFiles = import.meta.glob<Dict>("../../i18n/locales/*.json", {
  query: "?words",
  import: "default",
});

const VIEW_NAMESPACES = ["champion", "emblem", "runes", "tftplan"];
let loading: Promise<void> | undefined;

/** loads the view words of the UI language and English (once); resolves when both are in */
export function waitForViewWords() {
  loading ??= Promise.all([...new Set([CD.lang, "en"])].map(loadLocaleWords)).then(addWords);
  return loading;
}

/** a locale's view words, null when it has none or the chunk fails */
function loadLocaleWords(lang: string): Promise<Dict | null> {
  const load = localeWordFiles[`../../i18n/locales/${lang}.json`];
  if (!load) {
    return Promise.resolve(null);
  }
  return load().catch(() => null);
}

/**
 * The current language into CD.dictionary, English into t/tn's own fallback: kept apart, so a
 * plural the language has only as .other never picks up English's .one.
 */
function addWords(localeFiles: (Dict | null)[]) {
  CD.dictionary ??= {};
  const current = CD.dictionary;
  for (let i = 0; i < localeFiles.length; i++) {
    const isEnglish = i > 0 || CD.lang === "en";
    const target = isEnglish ? {} : current;
    addViewNamespaces(localeFiles[i], target);
    if (isEnglish) {
      enFallback(target);
    }
  }
}

function addViewNamespaces(localeStrings: Dict | null, target: Record<string, string>) {
  if (!localeStrings) {
    return;
  }
  for (const namespace of VIEW_NAMESPACES) {
    if (localeStrings[namespace]) {
      flatten(localeStrings[namespace] as Dict, `${namespace}.`, target);
    }
  }
}

function flatten(tree: Dict, prefix: string, target: Record<string, string>) {
  for (const key in tree) {
    const value = tree[key];
    if (value && typeof value === "object") {
      flatten(value as Dict, `${prefix}${key}.`, target);
    } else {
      target[`${prefix}${key}`] ??= String(value);
    }
  }
}
