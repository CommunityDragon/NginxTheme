// Shared by the tool-view extensions (bin, cdn, docs): their dictionaries, icons, the JSON
// highlighter, [data-copy] buttons and the frame they render into. The views are Preact markup plus
// event delegation, so each owns a few .vx boxes and renders into them.
import { type ComponentChildren, Fragment, type JSX, render } from "preact";
import type { Ctx } from "../core/ext/api";
import { PATCH } from "../core/route";
import "./kit.css";

export type Dict = Record<string, string>;
/** t(key, vars, count): `count` picks the plural form when it is not vars.n (e.g. "{n} of {total}") */
export type Tr = (
  k: string,
  v?: Record<string, string | number>,
  c?: number,
) => string;

// icons the sprite has go through <use>; the rest are inlined (lucide paths, 24px grid)
const P: Record<string, JSX.Element> = {
  copy: (
    <>
      <rect width="14" height="14" x="8" y="8" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </>
  ),
  download: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
      <path d="M12 15V3" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </>
  ),
  expand: (
    <>
      <path d="m7 15 5 5 5-5" />
      <path d="m7 9 5-5 5 5" />
    </>
  ),
};
export const Ic = ({ n, c = "" }: { n: string; c?: string }) =>
  P[n] ? (
    <svg class={`i ${c}`} viewBox="0 0 24 24" aria-hidden="true">
      {P[n]}
    </svg>
  ) : (
    <svg class={`i ${c}`} aria-hidden="true">
      <use href={`#i-${n}`} />
    </svg>
  );

type Src = { [k: string]: string | Src };
const flat = (o: Src, p = "", d: Dict = {}): Dict => {
  for (const k in o) {
    const v = o[k];
    if (typeof v === "object") flat(v, `${p}${k}.`, d);
    else d[p + k] = v;
  }
  return d;
};

/** the extension's own strings: English is bundled, other locales load before the first render.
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

export const copy = (ctx: Ctx, s: string) =>
  navigator.clipboard
    ?.writeText(s)
    .then(() => ctx.toast(ctx.CD.t("list.copied", "Copied")));

/** wire [data-copy] buttons inside root */
export const copies = (ctx: Ctx, root: Element) =>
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

// the highlighter works on escaped text and returns markup: a 200 KB object is one innerHTML,
// not tens of thousands of nodes for Preact to diff
// canonical: lib/html esc; this one also escapes ' and stays here so the kit needs no extra chunk
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const jsonHL = (src: string) =>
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
/** a highlighted JSON block */
export const Json = ({ src }: { src: string }) => (
  <pre class="bjson" dangerouslySetInnerHTML={{ __html: jsonHL(src) }} />
);

/** our own strings' markup (<code>, a link), so it is trusted */
export const raw = (s: string) => ({ dangerouslySetInnerHTML: { __html: s } });

/** s with a break chance (<wbr>) after each match of the global `re` */
export const brk = (s: string, re: RegExp) => {
  const out: (string | JSX.Element)[] = [];
  let i = 0;
  for (const m of s.matchAll(re)) {
    const j = (m.index || 0) + m[0].length;
    out.push(s.slice(i, j), <wbr />);
    i = j;
  }
  if (i < s.length) out.push(s.slice(i));
  return out;
};

/** render into box as a new tree each time, as the innerHTML it replaces did: focus, a half-loaded
 *  image or a clicked button never carry over to the next render */
export const fresh = (box: Element) => {
  let n = 0;
  return (v: ComponentChildren) =>
    render(<Fragment key={++n}>{v}</Fragment>, box);
};

/** make a box to render into (marked .vx so the hide-the-listing rule leaves it alone) */
export const vx = (tag: string, cls = "") => {
  const e = document.createElement(tag);
  e.className = `vx ${cls}`.trim();
  return e;
};

/** "/lol/latest/" prefix of the current patch, or latest outside one ("/val/latest/" under VALORANT) */
export const patchRoot = (CD: CDGlobal) => {
  const c = (CD.r && CD.seg[1]) || "";
  const root = `/${CD.r || "lol"}`;
  return `${root}/${PATCH.test(c) ? c : "latest"}/`;
};
