// Where the page is: path, game root, page type and view. Everything below reads these.
import { get } from "./dom";
import { prefs } from "./prefs";

export const pathname = location.pathname;
export const seg = pathname
  .split("/")
  .filter(Boolean)
  .map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
export const Q = new URLSearchParams(location.search);
const q = Q.get("game") || "";
// special views on a folder URL (?view=cdn, ?bin=ahri.bin); the extension for it is chosen in core/route.ts
export const bin = Q.get("bin") || "";
export let vw = (Q.get("view") || (bin ? "bin" : "")).replace(/\W/g, "");
// every game is served from its own root: /lol/latest/…, /val/latest/…, /tft/18.7.0/…
const GR = __GR__;
export const r0 = GR.test(seg[0]) ? seg[0] : "";
// gr: the root of a game other than the main one (its own art and export versions, no League blocks)
export const gr = r0 === __MAIN__ ? "" : r0;
// segments below the game root: [channel, ...folders]
export const ps = r0 ? seg.slice(1) : seg;
export const CH = /^(latest|pbe|\d+(?:\.\d+)+)$/;
export let pt = "dir" as PageType;
export const g = gr || __MAIN__;
// path views: a game's folders that open as a view (core/route.ts loads its extension; the game's
// manifest lists them), decided here so html.vw-* hides the listing from the first paint.
// ?view=files is a view's plain listing.
if (!vw && __VIEW_GAME__(r0) && CH.test(ps[0] || "")) {
  const f = `${ps.slice(1).join("/")}/`;
  vw = __VIEW__(r0, f);
}
if (vw === "files") vw = "";
// extensions that are off for this page (CD.disabledExtensions): the user's switches (Settings, cd.ext {"<id>":0|1})
// over the defaults; a required one never is. A view whose extension is off is the plain listing,
// and the classes that reserve an off one's space (classes.ts) are never set.
export const xo: Record<string, 1> = {};
{
  let u: Record<string, number> = {};
  try {
    u = JSON.parse(get("cd.ext") || "{}") || {};
  } catch {}
  for (const x of __EXT__.offByDefault) if (u[x] !== 1) xo[x] = 1;
  for (const x in u) if (u[x] === 0 && !__EXT__.required.includes(x)) xo[x] = 1;
}
if (xo[__EXT__.viewOwners[vw]]) vw = "";
// a tool view (?view=cdn, ?view=docs, ?bin=) is a "dir" page wherever it is opened.
// st: the status a status page was sent for. 404.html and 500.html (nginx's error_page, served at
// the URL asked for) set window.CDS before this runs; both are "nf" pages.
export const st = (window as { CDS?: number }).CDS || 0;
export let rd = false;
if (st) {
  pt = "nf";
  vw = "";
} else if (pathname === "/" && !vw) {
  // a coming-soon link from before the game was exported (/?game=lor): it has its own root now.
  // stop() ends the parse here, so none of the home page's CSS, core, analytics, ads or images
  // load (it also aborts what the preload scanner already asked for). Nothing below may
  // document.write: that would open a new document and cancel the redirect.
  rd = GR.test(q);
  if (rd) {
    // biome-ignore lint/style/noRestrictedGlobals: window.stop(), as said above
    stop();
    location.replace(`/${q}/`);
  }
  pt = "home";
} else if (!vw && r0 && ps.length < 2 && (!ps[0] || CH.test(ps[0]))) pt = "game";

// ?view=grid|list is a display mode of the plain listing, not a view: html.gv (grid extension).
// No param and no saved pref ("auto"): CD.enhanceListing() picks grid for all-image folders and skin folders.
export const gm =
  vw === "grid" || vw === "list"
    ? vw
    : !vw && /^(grid|list)$/.test(prefs.view || "")
      ? (prefs.view as string)
      : "";
if (gm) vw = "";
// auto mode (no ?view=, no saved pref): skin folders, and image folders CD.enhanceListing found before (cd.gv),
// start as a grid; CD.enhanceListing decides a first visit
export const ag = !gm && pt === "dir" && !vw;
// cd.ver key of a channel: "lol/latest", "val/latest"; the main game's outside a game root
export const vk = (c: string) => `${r0 || __MAIN__}/${c}`;
