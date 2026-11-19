// Shared bits for the game-data views (champion, runes, emblem, tftplan): asset URL mapping, the
// view frame with its View / Files tabs, the error box, the dynamic hero art and the lazy
// translations. Imported by the other view islands, so it lands in a small shared chunk.
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { t } from "../../core/i18n";
import "./kit.css";

type Dict = Record<string, unknown>;
const CD = window.CD;
export const $ = (id: string) => document.getElementById(id);

// ---- translations: the view namespaces stay out of the blocking dictionaries and the shared
// English chunk (theme-plugin LAZY). words/<lang>.ts re-exports just those namespaces, so each
// language is one small chunk. The current language, then English as the fallback, go into CD.L
// before a view's first render, so nothing flashes in another language.
const W = import.meta.glob<Record<string, Dict>>("./words/*.ts");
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
      (W[`./words/${l}.ts`] || (() => Promise.resolve(null)))().catch(
        () => null,
      ),
    ),
  ).then((ms) => {
    CD.L ??= {};
    const L = CD.L;
    // current language first: ??= keeps it over the English fallback
    for (const m of ms) if (m) flat(m, "", L);
  });
  return done;
};

// ---- URLs ----------------------------------------------------------------------------------------
/** patch of the page, League's latest outside one */
export const P = (p: string) => p || "lol/latest";
/** plugin game data root (the "default" locale holds every asset) */
export const GD = (p: string) =>
  `/${P(p)}/plugins/rcp-be-lol-game-data/global/default/`;
/** "/lol-game-data/assets/<path>" -> <GD>/<lowercased path>, as documented in CommunityDragon's assets.md */
export const lgd = (p: string, s?: string | null) =>
  !s
    ? ""
    : s.startsWith("/lol-game-data/assets/")
      ? GD(p) + s.slice(22).toLowerCase()
      : s;
/** game path from TFT data ("ASSETS/.../x.tex") -> exported PNG under /<patch>/game/ */
export const gameUrl = (p: string, s: string) =>
  `/${P(p)}/game/${s.toLowerCase().replace(/\.(tex|dds)$/, ".png")}`;
/** the folder's plain listing, without any view */
export const plain = () => `${location.pathname}?view=files`;
export const base = (u: string) => decodeURIComponent(u.split("/").pop() || u);

export class HttpErr extends Error {
  constructor(
    public u: string,
    public s: number,
  ) {
    super(`${s} ${u}`);
  }
}
export async function getJSON<T>(u: string): Promise<T> {
  let r: Response;
  try {
    r = await fetch(u);
  } catch {
    throw new HttpErr(u, 0);
  }
  if (!r.ok) throw new HttpErr(u, r.status);
  try {
    return (await r.json()) as T;
  } catch {
    throw new HttpErr(u, -1);
  }
}

/** HTML from the game data (descriptions, tooltips) as plain text with its line breaks */
export const txt = (s?: string | null) =>
  s
    ? (
        new DOMParser().parseFromString(
          s.replace(/<br\s*\/?>|<hr\s*\/?>/gi, "\n"),
          "text/html",
        ).body.textContent || ""
      )
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : "";

// ---- view root and frame -------------------------------------------------------------------------
/** a <section> above the listing (between the path bar and the filter), like the mock's tftp block */
export function root(name: string): HTMLElement {
  const c = $("center") as HTMLElement;
  const el = document.createElement("section");
  el.className = `vwr vwr-${name}`;
  el.id = "vwroot";
  c.insertBefore(el, c.querySelector(".toolbar"));
  return el;
}

const Ic = ({ i }: { i: string }) => (
  <svg class="i sm" aria-hidden="true">
    <use href={`#i-${i}`} />
  </svg>
);

export { Ic };

/** View | Files tabs, a subtitle, optional tools on the right; Files folds the view away (remembered) */
export function Frame(props: {
  name: string;
  title: string;
  sub?: ComponentChildren;
  tools?: ComponentChildren;
  children: ComponentChildren;
}) {
  const k = `cd.vw.${props.name}`;
  const [off, setOff] = useState(CD.get(k) === "files");
  const pick = (f: boolean) => {
    setOff(f);
    CD.set(k, f ? "files" : null);
    if (f) $("filt")?.focus({ preventScroll: true });
  };
  return (
    <>
      <div class="vh">
        <div class="tabs wtabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={!off}
            class={off ? "" : "on"}
            onClick={() => pick(false)}
          >
            {props.title}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={off}
            class={off ? "on" : ""}
            onClick={() => pick(true)}
          >
            {t("champion.files")}
          </button>
        </div>
        {!off && props.sub && <span class="vsub">{props.sub}</span>}
        {!off && props.tools && <div class="vt">{props.tools}</div>}
      </div>
      {!off && props.children}
    </>
  );
}

/** a missing file or a failed request: say what failed, link the plain listing */
export function Fail({ e }: { e: unknown }) {
  const h = e instanceof HttpErr ? e : null;
  return (
    <div class="vfail" role="alert">
      <b>
        {t("champion.err", {
          f: h ? base(h.u) : "?",
          s: h && h.s > 0 ? h.s : "-",
        })}
      </b>
      <a class="lnk" href={plain()}>
        {t("champion.plain")}
      </a>
    </div>
  );
}

export const Wait = () => (
  <p class="vwait" aria-busy="true">
    {t("search.loading")}
  </p>
);

// ---- hero: cross-fade a new artwork in behind the heading and swap the heading text --------------
let h1: string | null = null;
let hp: string | null = null;
export function heroArt(
  a: { src: string; pos?: string; h?: string; p?: string } | null,
) {
  const hero = $("hero");
  const bg = hero?.querySelector(".hero-bg");
  const H = $("heroH1");
  const Pp = $("heroP");
  if (!hero || !bg || !H || !Pp) return;
  if (h1 == null) {
    h1 = H.innerHTML;
    hp = Pp.textContent;
  }
  if (a?.h) H.textContent = a.h;
  else H.innerHTML = h1;
  Pp.textContent = a?.p ?? hp ?? "";
  const live = [...bg.querySelectorAll<HTMLImageElement>("img.wa:not(.out)")];
  const drop = (x: HTMLImageElement) => {
    x.classList.add("out");
    x.classList.remove("on");
    setTimeout(() => x.remove(), 800);
  };
  if (!a || document.documentElement.classList.contains("p-noart")) {
    hero.classList.remove("wart");
    live.forEach(drop);
    return;
  }
  const top = live[live.length - 1];
  if (top && top.dataset.src === a.src) return;
  const im = new Image();
  im.className = "wa";
  im.alt = "";
  im.decoding = "async";
  im.dataset.src = a.src;
  im.style.objectPosition = a.pos || "50% 24%";
  im.onload = () =>
    requestAnimationFrame(() => {
      if (!im.isConnected) return;
      im.classList.add("on");
      hero.classList.add("wart");
      live.forEach(drop);
    });
  im.onerror = () => im.remove();
  bg.append(im);
  im.src = a.src;
}
