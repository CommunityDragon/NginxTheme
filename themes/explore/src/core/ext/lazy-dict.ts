// The lazy dictionary, in core: host.ts fetches it at start and before an extension activates;
// seo.ts waits for it.
import { d } from "../dom";

// non-English: the strings only extensions use live in a lazy dictionary (CD.X,
// tooling/plugin/i18n.ts), fetched as soon as core runs and merged into CD.L before any extension
// activates. It also holds the menus' descriptions, which the shell keeps hidden (class xl,
// boot/i18n.ts) until they are here.
let lx: Promise<unknown> | undefined;
export const lazyDict = (CD: CDGlobal) => {
  if (CD.X && CD.L && !lx)
    lx = import(/* @vite-ignore */ CD.X)
      .then((m: { default: Record<string, string> }) => {
        Object.assign(CD.L as object, m.default);
        for (const id of ["ppop", "lpop"]) {
          const e = d.getElementById(id);
          if (e) CD.tr?.(e);
        }
      })
      .catch(() => {})
      .finally(() => d.documentElement.classList.remove("xl"));
  return lx;
};
