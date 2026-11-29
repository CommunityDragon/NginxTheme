// Shared bits for the game-data views (champion, runes, emblem, tftplan): asset URL mapping, the
// view frame with its View / Files tabs, the error box, the dynamic hero art and the lazy
// translations. Imported by the other view extensions, so it lands in a small shared chunk.
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { enFallback, t } from "../../core/i18n";
import "./kit.css";

type Dict = Record<string, unknown>;
const CD = window.CD;
export const $ = (id: string) => document.getElementById(id);

// ---- translations: the view namespaces stay out of the blocking dictionaries and the shared
// English chunk (WORDS, scripts/theme/i18n.ts). `<locale>.json?words` is that locale's file trimmed
// to just those namespaces by the build, so each language is one small chunk. The current language
// (into CD.L) and English (t/tn's fallback) are both in before a view's first render, so nothing
// flashes in another language. Every locale file is a language, with no list to keep here (settings
// uses the same glob).
const W = import.meta.glob<Dict>("../../i18n/locales/*.json", {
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
      (
        W[`../../i18n/locales/${l}.json`] || (() => Promise.resolve(null))
      )().catch(() => null),
    ),
  ).then((ms) => {
    CD.L ??= {};
    const own = CD.L;
    // the current language into CD.L, English into t/tn's own fallback: kept apart, so a plural
    // the language has only as .other never picks up English's .one
    ms.forEach((m, i) => {
      const L = i || CD.lang === "en" ? {} : own;
      if (m) for (const k of VIEWS) if (m[k]) flat(m[k] as Dict, `${k}.`, L);
      if (L !== own) enFallback(L);
    });
  });
  return done;
};

// ---- URLs ----------------------------------------------------------------------------------------
/** patch of the page, League's latest outside one */
/** a tile's name (champion grid, TFT unit pool), set to fit its tile: smaller so a long word holds one line
 *  (--w: the longest word's width in letters, a CJK one about two). Only a word too long for the narrowest
 *  tile even at the smallest size (wider than `lim` letters) takes hyphens, one per run of consonants between
 *  two vowels, before the letters a syllable can start with (Fiddle-sticks, Kluft-krabbler, Dornen-rücken,
 *  Argogran-chio, остро-клюв), where the browser has no hyphenation for the language, instead of breaking at
 *  any letter with none. A word that fits takes none: a hyphen there let the line fill up to it
 *  ("Mama Sch-nabel") where the whole word fits the next line */
// a vowel by its base letter (ą, ę, ő, ё and ά count), save the Cyrillic short й
const V = /[aeiouyæøœıаеиоуыэюяіїєαεηιουω]/i;
const vow = (c = "") => !/[йЙ]/.test(c) && V.test(c.normalize("NFD").charAt(0));
const con = (c = "") => /\p{L}/u.test(c) && !vow(c);
// what a syllable can start with: one consonant, a stop before l / r (bl, kr, тр, πλ), a digraph (ch, ck, sch,
// th, dz, rz, sz, μπ, ντ, γκ), any of those after an s (st, str, ст, στ)
const ONSET =
  /^(?:[sсσ]?(?:[bcdfgkptvбвгдкптфβγδθκπτφχ][lrлрλρ]|c[hkz]|[pstgwkz]h|[sdr][zżź]|[cz]s|μπ|ντ|γκ|τ[σζ]|[κπφχ][τθ]|\p{L})|sch[lmnrw]?)$/iu;
const cut = (w: string) => {
  const a = [...w];
  const at = new Set<number>();
  for (let s = 1; s < a.length; s++) {
    if (!vow(a[s - 1]) || !con(a[s])) continue;
    let e = s;
    while (con(a[e])) e++;
    if (vow(a[e])) {
      let i = s;
      while (i < e - 1 && !ONSET.test(a.slice(i, e).join(""))) i++;
      // no part shorter than four letters (Heimer-dinger, not Heimerdin-ger)
      if (i >= 4 && i <= a.length - 4) at.add(i);
    }
    s = e;
  }
  return a.map((c, i) => (at.has(i) ? `\u00ad${c}` : c)).join("");
};
export const shy = (n: string, lim: number) =>
  n
    .split(" ")
    .map((w) =>
      w
        .split("-")
        .map((p) => (wide(p) > lim ? cut(p) : p))
        .join("-"),
    )
    .join(" ")
    // a short Kog'Maw is too short for a hyphen, yet at the smallest size it still overflows a TFT team slot by a
    // fraction of a pixel; let it wrap after the apostrophe (Kog' / Maw) rather than at an arbitrary letter
    .replace(/(\p{L}['’])(?=\p{L})/gu, "$1\u200b");
/** a letter's advance in 0.6em units, from Inter 650 (rounded up per band): counting every letter alike sized
    "Warwick" or "Kog'Maw" too large for a TFT team slot, where it then broke mid-word without a hyphen */
const em = (c: string) =>
  /[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/.test(c)
    ? 1.7
    : /[W\u0428\u0429\u042e\u0416]/.test(c)
      ? 1.8
      : /[mwM\u041c\u039c\u043c\u044b\u0436\u0448\u0449\u044e\u0444\u03c6\u03c8\u03c9\u044a\u042b\u03a6\u03a8\u0414\u042a]/.test(
            c,
          )
        ? 1.55
        : /[ijl\u0142I\u0399\u03b9]/.test(c)
          ? 0.5
          : /[t'.,]/.test(c)
            ? 0.65
            : /[fr\u0433-]/.test(c)
              ? 0.8
              : /\p{Lu}/u.test(c)
                ? 1.25
                : 1.05;
/** the widest word (a hyphenated one in its parts: the line can break after the hyphen), or for a name of
 *  several words the longer of its two lines where they come out shortest: sized by its longest word alone,
 *  "Νούνου και Γουίλαμπ" took three lines in a two-line tile and lost the last */
export const wide = (n: string) => {
  const t = n.match(/[^ -]*-|[^ -]+/g) ?? [n];
  const w = t.map((p) => [...p].reduce((k, c) => k + em(c), 0));
  // the width of words a..b-1 on one line, a space about half a letter
  const line = (a: number, b: number) =>
    w
      .slice(a, b)
      .reduce(
        (k, x, i) =>
          k + x + (a + i < b - 1 && !t[a + i].endsWith("-") ? 0.5 : 0),
        0,
      );
  let two = 0;
  for (let k = 1; k < t.length; k++) {
    const m = Math.max(line(0, k), line(k, t.length));
    two = k === 1 || m < two ? m : two;
  }
  return Math.max(...w, two);
};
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
const base = (u: string) => decodeURIComponent(u.split("/").pop() || u);

export class HttpErr extends Error {
  declare u: string;
  declare s: number;
  constructor(u: string, s: number) {
    super(`${s} ${u}`);
    this.u = u;
    this.s = s;
  }
}
async function getJSON<T>(u: string): Promise<T> {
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

// ---- game data in the UI language ----------------------------------------------------------------
// UI language -> Riot's locale: the folders under game data global/ and cdragon/tft/<locale>.json.
// Riot has no Dutch: nl reads the default (English) data, as English does.
const LOC: Record<string, string> = {
  de: "de_de",
  es: "es_es",
  "es-MX": "es_mx",
  fr: "fr_fr",
  it: "it_it",
  pl: "pl_pl",
  pt: "pt_br",
  ru: "ru_ru",
  tr: "tr_tr",
  cs: "cs_cz",
  el: "el_gr",
  hu: "hu_hu",
  ro: "ro_ro",
  ja: "ja_jp",
  ko: "ko_kr",
  zh: "zh_cn",
  "zh-TW": "zh_tw",
  "zh-HK": "zh_tw",
  th: "th_th",
  vi: "vi_vn",
  id: "id_id",
  ar: "ar_ae",
};
/** Riot's locale for the UI language, "" when Riot has none (the data is English then) */
export const riot = (l = CD.lang) => LOC[l] || LOC[l.split("-")[0]] || "";
/** a lang attribute for game data in Riot locale `loc` ("default" / "en_us" are English), or
 * undefined when it is the page's language anyway */
export const langOf = (loc: string) => {
  const m = /^([a-z]{2})_([a-z]{2})$/.exec(loc);
  const l = !m || m[1] === "en" ? "en" : `${m[1]}-${m[2].toUpperCase()}`;
  return l.split("-")[0] === CD.lang.split("-")[0] ? undefined : l;
};
/** a game-data JSON in the UI language: a URL under global/default/ is read from the language's
 * folder first, then (missing there) from default/. Resolves to the data and its Riot locale. */
export async function getLoc<T>(u: string): Promise<[T, string]> {
  const l = riot();
  const lu = u.replace("/global/default/", `/global/${l}/`);
  if (l && lu !== u)
    try {
      return [await getJSON<T>(lu), l];
    } catch {}
  return [
    await getJSON<T>(u),
    /\/global\/([a-z]{2}_[a-z]{2})\//.exec(u)?.[1] || "default",
  ];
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
/** the view's <section> above the listing (between the path bar and the filter): before.html's
 * #vwroot placeholder, which main.css already shows and sizes under html.vw-<name> */
export function root(name: string): HTMLElement {
  let el = $("vwroot");
  if (!el) {
    const c = $("center") as HTMLElement;
    el = document.createElement("section");
    el.id = "vwroot";
    c.insertBefore(el, c.querySelector(".toolbar"));
  }
  el.className = `vwr vwr-${name}`;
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
    // main.css: html.vf shows the listing under the folded view (boot sets it from the same key)
    document.documentElement.classList.toggle("vf", f);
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
  a: {
    src: string;
    pos?: string;
    h?: string;
    p?: string;
    // language of h/p when it is not the page's (English game data under a Dutch UI)
    lang?: string;
  } | null,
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
  // .hn: the hero carries a name, not the site headline, so a phone folder's band opens (main.css)
  hero.classList.toggle("hn", !!a?.h);
  Pp.textContent = a?.p ?? hp ?? "";
  for (const x of [H, Pp])
    if (a?.lang && (a.h || a.p)) x.lang = a.lang;
    else x.removeAttribute("lang");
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

/** the heading alone, ahead of the rest: a pick on a phone opens the hero at the tap (index.tsx) */
export function heroName(h: string, lang?: string) {
  const H = $("heroH1");
  if (!H) return;
  if (h1 == null) {
    h1 = H.innerHTML;
    hp = $("heroP")?.textContent ?? null;
  }
  H.textContent = h;
  $("hero")?.classList.add("hn");
  if (lang) H.lang = lang;
  else H.removeAttribute("lang");
}
