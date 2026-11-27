// Helpers shared by the tool-view islands (bin, cdn, docs). Plain DOM strings, no Preact: the
// views are mostly static markup plus event delegation, so they skip the preact chunk entirely.
import type { IslandCtx } from "../../core/islands";
import "./kit.css";

export type Dict = Record<string, string>;
/** t(key, vars, count): `count` picks the plural form when it is not vars.n (e.g. "{n} of {total}") */
export type Tr = (
  k: string,
  v?: Record<string, string | number>,
  c?: number,
) => string;

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// icons the sprite has go through <use>; the rest are inlined (lucide paths, 24px grid)
const P: Dict = {
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  download:
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  expand: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
};
export const ic = (n: string, c = "") =>
  P[n]
    ? `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`
    : `<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

type Src = { [k: string]: string | Src };
const flat = (o: Src, p = "", d: Dict = {}): Dict => {
  for (const k in o) {
    const v = o[k];
    if (typeof v === "object") flat(v, `${p}${k}.`, d);
    else d[p + k] = v;
  }
  return d;
};

/** the island's own strings: English is bundled, other locales load before the first render.
 *  A count string is a plural object ({ "one": "{n} object", "other": "{n} objects" }, with the
 *  Intl.PluralRules categories of each language), picked by `c` or else by `v.n`, then .other,
 *  then English; its numbers are formatted in the UI language. */
export async function dict(
  en: Src,
  lazy: Record<string, () => Promise<unknown>>,
): Promise<Tr> {
  const CD = window.CD;
  const l = lazy[`./i18n/${CD.lang}.json`];
  const L = flat(l ? ((await l().catch(() => ({}))) as Src) : {});
  const E = flat(en);
  const pr = new Intl.PluralRules(CD.lang);
  return (k, v, c) => {
    if (v && `${k}.other` in E) {
      const n = c ?? Number(v.n);
      const s =
        L[`${k}.${pr.select(n)}`] ||
        L[`${k}.other`] ||
        E[`${k}.${n === 1 ? "one" : "other"}`] ||
        E[`${k}.other`];
      const w: Record<string, string | number> = {};
      for (const x in v)
        w[x] = typeof v[x] === "number" ? v[x].toLocaleString(CD.lang) : v[x];
      return CD.f(s, w);
    }
    const s = L[k] || E[k] || k;
    return v ? CD.f(s, v) : s;
  };
}

export const copy = (ctx: IslandCtx, s: string) =>
  navigator.clipboard
    ?.writeText(s)
    .then(() => ctx.toast(ctx.CD.t("list.copied", "Copied")));

/** wire [data-copy] buttons inside root */
export const copies = (ctx: IslandCtx, root: Element) =>
  root.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-copy]");
    if (b) copy(ctx, b.dataset.copy || "");
  });

/** run f in idle time; f gets a deadline that always grants a few ms, even after a timeout */
export const idle = (f: (until: number) => void) => {
  const run = (d?: IdleDeadline) =>
    f(performance.now() + Math.max(d ? d.timeRemaining() : 0, 6));
  "requestIdleCallback" in window
    ? requestIdleCallback(run, { timeout: 120 })
    : setTimeout(run, 16);
};

export const jsonHL = (src: string) =>
  esc(src).replace(
    /(&#34;(?:\\&#34;|\\[^&]|[^&\\]|&(?!#34;))*?&#34;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)/g,
    (_m, s, colon, b, n) =>
      s
        ? colon
          ? `<span class="k">${s}</span>${colon}`
          : `<span class="s">${s}</span>`
        : b
          ? `<span class="b">${b}</span>`
          : `<span class="n">${n}</span>`,
  );

/** make an element (marked .vx so the hide-the-listing rule leaves it alone) */
export const vx = (tag: string, cls = "", html = "") => {
  const e = document.createElement(tag);
  e.className = `vx ${cls}`.trim();
  e.innerHTML = html;
  return e;
};

/** "/lol/latest/" prefix of the current patch, or latest outside one ("/val/latest/" under VALORANT) */
export const patchRoot = (CD: CDGlobal) => {
  const c = (CD.r && CD.seg[1]) || "";
  const root = `/${CD.r || "lol"}`;
  return `${root}/${/^(latest|pbe|\d+(?:\.\d+)+)$/.test(c) ? c : "latest"}/`;
};
