// The lazy dictionary, in core: host.ts fetches it at start and before an extension activates;
// seo.ts waits for it.
import { d } from "../dom";

// non-English: the strings only extensions use live in a lazy dictionary (CD.lazyDictionaryUrl,
// tooling/plugin/i18n.ts), fetched as soon as core runs and merged into CD.dictionary before any extension
// activates. It also holds the menus' descriptions, which the shell keeps hidden (class xl,
// boot/i18n.ts) until they are here.
let lx: Promise<unknown> | undefined;
export const lazyDict = (CD: CDGlobal) => {
  if (CD.lazyDictionaryUrl && CD.dictionary && !lx)
    lx = import(/* @vite-ignore */ CD.lazyDictionaryUrl)
      .then((m: { default: Record<string, string> }) => {
        Object.assign(CD.dictionary as object, m.default);
        for (const id of ["ppop", "lpop"]) {
          const e = d.getElementById(id);
          if (e) CD.translateTree?.(e);
        }
      })
      .catch(() => {})
      .finally(() => d.documentElement.classList.remove("xl"));
  return lx;
};
