// What the inline calls in the shell run (CD.setHeroClasses, CD.fillHero, CD.fillSearchLabels, CD.fillVersions): the hero, the search labels and
// the version pills, each filled before the content under it is parsed.
import { CD } from "./cd";
import { art } from "./classes";
import { $, d, esc, get } from "./dom";
import { CH, g, gr, pathname, ps, pt, r0, seg, st, vk, vw } from "./route";
import { f, t } from "./text";

// hero art position per game (art-<game>): every page under a game root other than the main one's
// (and a coming-soon page, when a game is announced before it is exported)
const ART: Record<string, string> = __ART__;
const scope = () =>
  seg[0]
    ? `<span class="scope">${esc(r0 ? `${r0}/${CH.test(ps[0]) ? ps[0] : "latest"}` : seg[0])}</span>`
    : "";

// hero classes (its height and layout): inline right after <section class=hero>, before its
// content is parsed, so a paint while the document is still streaming has the final hero box
export const hk = () => {
  const hero = $("hero");
  hero.classList.toggle("home", pt !== "dir");
  if (pt === "nf") hero.classList.add("soon");
  if (pt === "nf") hero.classList.add("nf");
  if (gr) {
    hero.classList.add("gart");
    hero.style.setProperty("--ap", ART[g]);
  }
};

// hero art, heading and blurb. Inline right after </section class=hero>. Until it adds .hd the
// hero's content stays hidden (main.css), so a paint mid-stream never shows the shell's text
export const heroFill = () => {
  const hero = $("hero");
  try {
    // .ok shows the art (main.css fades it in): on load, or at once when it is already decoded
    if (art) {
      const im = $("heroImg") as HTMLImageElement;
      const ok = () => im.classList.add("ok");
      im.onload = ok;
      im.src = art;
      if (im.complete && im.naturalWidth) ok();
    }
    const h1 = $("heroH1");
    if (pt === "game") {
      h1.textContent = t(`games.${g}`, h1.dataset[g] || "");
    }
    const p = $("heroP");
    const pk = pt === "home" ? "hub" : pt === "game" ? g : "";
    p.textContent = pk ? t(`hero.${pk}`, p.dataset[pk] || "") : "";
    if (pt === "nf" && st !== 404) {
      // the 500's notice (parts/err.html)
      const ea = $("erracts").dataset;
      h1.textContent = t("err.title", ea.title || "");
      p.textContent = t("err.text", ea.text || "");
    } else if (pt === "nf") {
      const nfa = $("nfacts").dataset;
      h1.textContent = t("nf.title", nfa.title || "");
      p.textContent = t("nf.text", nfa.text || "");
      // the address (parent folder kept, the rest marked) and the search button's label are final
      // at first paint; the nf extension only moves the mark once its HEAD probe finds a closer folder.
      // A narrow box folds it after a "/" (the <wbr>s), not inside a folder's name
      const n = Math.max(seg.length - 1, 0);
      const wb = (s: string) => esc(s).replace(/\//g, "/<wbr>");
      const ok = d.createElement("span");
      ok.className = "ok";
      ok.innerHTML = wb(`/${seg.slice(0, n).join("/")}${n ? "/" : ""}`);
      const mk = d.createElement("mark");
      mk.innerHTML = wb(seg.slice(n).join("/") + (pathname.endsWith("/") && seg.length ? "/" : ""));
      $("nfPath").replaceChildren(ok, mk);
      $("nfQ").textContent = seg.length
        ? f(t("nf.search", "Search for {name}"), { name: seg[n] })
        : t("search.label", "Search");
    }
    // tool views: title from tools.<view>, blurb from views.<view>; English in data-v<view>
    const vt = vw && h1.dataset[`v${vw}`];
    if (vt) {
      h1.textContent = t(`tools.${vw}`, vt);
      p.textContent = t(`views.${vw}`, p.dataset[`v${vw}`] || "");
    }
    CD.fillSearchLabels();
  } finally {
    hero.classList.add("hd");
  }
};

// search control labels (hero + nav)
export const searchLabels = () => {
  const hs = $("heroQ");
  const ms = $("miniQ");
  // outside a patch search looks in the home channel, LoL's latest: say that, not "every game"
  const lol = esc(t("search.game", "Search LoL files, e.g. ahri.bin"));
  const inS = seg[0] ? f(esc(t("search.in", "Search in {scope}")), { scope: scope() }) : lol;
  if (hs) hs.innerHTML = pt === "home" || (pt === "game" && !gr && !ps[0]) ? lol : inS;
  if (ms) ms.innerHTML = pt === "home" ? esc(t("search.label", "Search")) : inS;
  // the shortcut hint: the Command key on Apple keyboards, else Ctrl in this language (Strg K)
  const kk = /Mac|iP/.test(navigator.platform) ? "⌘K" : t("search.ctrlK", "Ctrl K");
  d.querySelectorAll(".kk").forEach((k) => {
    k.textContent = kk;
  });
};

// fill [data-ver] from the cache core refreshes: a channel of this page's game ("latest", "pbe")
// or a full key ("tft/latest"). Inline after blocks that use it.
export const versions = () => {
  const v = JSON.parse(get("cd.ver") || "{}") as Record<string, string>;
  // a channel pill's value that arrives after first paint (a first visit's fetch) is marked to fade in
  const late = d.readyState !== "loading";
  d.querySelectorAll<HTMLElement>("[data-ver]").forEach((e) => {
    const k = e.dataset.ver as string;
    const s = v[k.includes("/") ? k : vk(k)] || "";
    if (late && s && !e.textContent && e.classList.contains("v")) e.classList.add("in");
    e.textContent = s;
  });
  d.querySelector(`[data-ch="${ps[0]}"]`)?.classList.add("on");
};
