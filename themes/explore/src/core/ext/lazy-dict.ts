// The lazy dictionary, in core: host.ts fetches it at start and before an extension starts;
// seo.ts waits for it.
import { doc } from "../dom";

// non-English: the strings only extensions use live in a lazy dictionary (CD.lazyDictionaryUrl,
// tooling/plugin/i18n.ts), fetched as soon as core runs and merged into CD.dictionary before any
// extension starts. It also holds the menus' descriptions, which the shell keeps hidden (class
// is-dictionary-loading, boot/i18n.ts) until they are here.
let loading: Promise<unknown> | undefined;

/** fetches and merges the lazy dictionary, once; undefined on an English page */
export const loadLazyDictionary = (CD: CDGlobal) => {
  if (CD.lazyDictionaryUrl && CD.dictionary && !loading) {
    loading = import(/* @vite-ignore */ CD.lazyDictionaryUrl)
      .then((chunk: { default: Record<string, string> }) => {
        Object.assign(CD.dictionary as object, chunk.default);
        for (const id of ["tpop", "ppop", "lpop"]) {
          const element = doc.getElementById(id);
          if (element) {
            CD.translateTree?.(element);
          }
        }
      })
      .catch(() => {})
      .finally(() => doc.documentElement.classList.remove("is-dictionary-loading"));
  }
  return loading;
};
