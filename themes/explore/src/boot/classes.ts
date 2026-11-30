// The <html> classes (js, pt-<page type>, g-<game>, vw-<view>, dark, p-*, nn, x-<id> …) and --g, set
// before the first paint, plus the hero art's preload.
import { d, get, h } from "./dom";
import { dark, prefs } from "./prefs";
import { ag, g, gm, gr, pathname, ps, pt, rd, vw, xo } from "./route";

const COLOR: Record<string, string> = __COLOR__;
export const cls = ["js", `pt-${pt}`, `g-${g}`];
if (vw) cls.push("vw", `vw-${vw}`);
// a view folded to its Files tab (components/view-frame) shows the listing under its tabs
if (vw && get(`cd.vw.${vw}`) === "files") cls.push("vf");
if (
  gm === "grid" ||
  (ag &&
    (/game-data\/global\/[^/]+\/assets\/characters\/[^/]+\/skins\/$/.test(pathname) ||
      (get("cd.gv") || "").split("\n").includes(pathname)))
)
  cls.push("gv");
// a game's root (/lol/, /tft/, /val/): the landing block lists every version, so the plain
// listing is hidden
if (pt === "game" && !ps[0]) cls.push("lroot");
// details panel column (filled by the details extension); the panel button / x toggles cd.prefs.nodet
if (pt === "dir" && !vw && !prefs.nodet) cls.push("dp");
// a shared #f= link opens the phone sheet; its spacer under the list (main.css .fsel) is there from
// the first paint, so selecting the file later moves nothing. The details extension drops the class
if (pt === "dir" && !vw && /^#f=./.test(location.hash)) cls.push("fsel");
if (dark) cls.push("dark");
if (prefs.compact) cls.push("p-compact");
if (prefs.noart) cls.push("p-noart");
if (Date.now() - Number(get("cd.notice") || 0) < 14 * 864e5) cls.push("nn");
// x-<id>: an extension is off (CSS hides what would open it)
for (const x in xo) cls.push(`x-${x}`);
h.className = cls.filter((c) => !xo[__EXT__.classOwners[c]]).join(" ");
h.style.setProperty("--g", COLOR[g]);
// iPhone Safari 26+, in the browser: main.css (html.edge) keeps the window's scroll native and
// lays the nav out so its blur reaches behind the status bar (#nx, #no, #nw).
{
  const ua = navigator.userAgent;
  const v = +(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
  if (
    /iPhone|iPod/.test(ua) &&
    /Safari\//.test(ua) &&
    v >= 26 &&
    !(
      matchMedia("(display-mode:standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone
    )
  )
    h.classList.add("edge");
}

// the hero <img> gets its src from CD.fillHero() in <body>; start the download now, from <head>
export const art = rd || prefs.noart ? "" : gr ? __IMG__[`art-${g}`] : __IMG__.hero;
if (art) {
  const l = d.createElement("link");
  l.rel = "preload";
  l.as = "image";
  l.href = art;
  l.setAttribute("fetchpriority", "high");
  d.head.append(l);
}
