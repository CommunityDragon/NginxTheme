// Island registry. Each island is a folder src/islands/<name>/ with:
//   meta.ts    tiny, bundled into core: when to load (see IslandMeta). Keep it a few lines.
//   index.tsx  lazy chunk: `export default function mount(ctx: IslandCtx)`. Preact (not compat).
//   *.css      optional, imported by index.tsx so it ships with the chunk, never on the critical path
// Adding a folder registers the island; core needs no edit.
import type { Route } from "./route";

export interface IslandMeta {
  /** load on the first click / pointerdown / Enter on an element matching this selector */
  on?: string;
  /** load when the route resolves to this view (see route.ts) */
  view?: string;
  /** load right away (after core) when this returns true */
  when?: (CD: CDGlobal, r: Route) => boolean;
  /** load in an idle callback when this returns true (side panels, prefetch) */
  idle?: (CD: CDGlobal, r: Route) => boolean;
}

export interface IslandCtx {
  CD: CDGlobal;
  route: Route;
  /** element that triggered an `on` island (the island handles later triggers itself) */
  el?: Element;
  /** show a short status message */
  toast(msg: string): void;
}

type Mount = (ctx: IslandCtx) => void | Promise<void>;
const metas = import.meta.glob<IslandMeta>("../islands/*/meta.ts", {
  eager: true,
  import: "default",
});
const mods = import.meta.glob<Mount>("../islands/*/index.tsx", {
  import: "default",
});
const name = (p: string) => p.split("/")[2];

const loaded = new Map<string, Promise<void>>();
// non-English: island-only strings live in a lazy dictionary (CD.X, see theme-plugin.ts), fetched
// as soon as core runs and merged into CD.L before any island mounts. It also holds the menus'
// descriptions, which the shell keeps hidden (class xl, boot/i18n.ts) until they are translated here.
let lx: Promise<unknown> | undefined;
export const lazyDict = (CD: CDGlobal) => {
  if (CD.X && CD.L && !lx)
    lx = import(/* @vite-ignore */ CD.X)
      .then((m: { default: Record<string, string> }) => {
        Object.assign(CD.L as object, m.default);
        for (const id of ["ppop", "lpop"]) {
          const e = document.getElementById(id);
          if (e) CD.tr?.(e);
        }
      })
      .catch(() => {})
      .finally(() => document.documentElement.classList.remove("xl"));
  return lx;
};
export function load(n: string, ctx: IslandCtx): Promise<void> {
  let p = loaded.get(n);
  if (!p) {
    const imp = mods[`../islands/${n}/index.tsx`];
    p = imp
      ? Promise.all([imp(), lazyDict(ctx.CD)]).then(([mount]) => mount(ctx))
      : Promise.resolve();
    p.catch((e) => {
      loaded.delete(n);
      console.error(`[cd] island ${n}`, e);
    });
    loaded.set(n, p);
  }
  return p;
}

const idle = (f: () => void) =>
  "requestIdleCallback" in window
    ? requestIdleCallback(f, { timeout: 3000 })
    : setTimeout(f, 300);

export function start(
  CD: CDGlobal,
  r: Route,
  toast: (m: string) => void,
): void {
  const base = { CD, route: r, toast };
  lazyDict(CD);
  const on: [string, string][] = [];
  for (const [p, m] of Object.entries(metas)) {
    const n = name(p);
    if (m.on) on.push([n, m.on]);
    if ((m.view && m.view === r.view) || m.when?.(CD, r)) load(n, base);
    else if (m.idle?.(CD, r)) idle(() => load(n, base));
  }
  if (!on.length) return;
  // one delegated listener for every interaction island; removed per island once it has loaded
  const trigger = (e: Event) => {
    if (e instanceof KeyboardEvent && e.key !== "Enter") return;
    const t = e.target as Element | null;
    for (let i = 0; i < on.length; i++) {
      const el = t?.closest?.(on[i][1]);
      if (!el) continue;
      const n = on[i][0];
      on.splice(i, 1);
      if (e.type === "click") e.preventDefault();
      load(n, { ...base, el });
      return;
    }
  };
  for (const ev of ["pointerdown", "click", "keydown"])
    document.addEventListener(ev, trigger, { passive: ev !== "click" });
}
