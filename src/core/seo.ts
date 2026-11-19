// Per-page search metadata. nginx sends the same <head> for every folder (shell/before.html: the
// site-wide title, description and link preview, which is all a link unfurler sees, since none
// run JS). Search engines render the page, so this fills in what makes each URL its own: title,
// description, canonical URL, robots and a BreadcrumbList. English on purpose: the URL is the same
// for every locale. home.html and 404.html carry their own static head (scripts/theme-plugin.ts).
import type { Route } from "./route";

const ORIGIN = "https://explore.communitydragon.org";
const SITE = "CommunityDragon";
const GAME: Record<string, string> = {
  lol: "League of Legends",
  tft: "Teamfight Tactics",
  val: "VALORANT",
};
/** the tools are the same for every game; the other views are about one game's data */
const TOOL = new Set(["bin", "cdn", "docs"]);
/** view -> [title, description] */
const VIEW: Record<string, [string, string]> = {
  bin: [
    "BIN viewer",
    "Read League's .bin property files in the browser and jump to the assets they use.",
  ],
  cdn: [
    "CDN links",
    "Short, stable URLs for champion art, icons and game data.",
  ],
  docs: [
    "Docs",
    "How raw game files are organised: folders, patches, hashed names and how to link to them.",
  ],
  champion: [
    "Champions",
    "Every champion's abilities, stats and art, read straight from the game data.",
  ],
  runes: [
    "Runes",
    "Every rune with its icon and description, read straight from the game data.",
  ],
  emblem: [
    "Emblems",
    "Every emblem icon in this folder, ready to preview and link.",
  ],
  tftplan: [
    "TFT set data",
    "Teamfight Tactics champions, traits and items from the game data.",
  ],
};
const FILES =
  "unpacked from the game client, converted to open formats and linkable.";

export function seo(CD: CDGlobal, r: Route) {
  const d = document;
  const h = d.documentElement;
  const head = d.head;
  const meta = (k: string, v: string) => {
    let m = head.querySelector<HTMLMetaElement>(`meta[name=${k}]`);
    if (!m) {
      m = head.appendChild(d.createElement("meta"));
      m.name = k;
    }
    m.content = v;
  };

  // browser chrome follows the in-page theme, which can differ from the system one
  const tc = () => {
    const c = h.classList.contains("dark") ? "#000" : "#f3f3f3";
    for (const m of head.querySelectorAll<HTMLMetaElement>(
      "meta[name=theme-color]",
    ))
      m.content = c;
  };
  tc();
  new MutationObserver(tc).observe(h, { attributeFilter: ["class"] });

  const pt = CD.pt;
  if (pt === "home" || pt === "nf") return;
  if (pt === "soon") {
    d.title = `Legends of Runeterra - ${SITE}`;
    meta(
      "description",
      "Legends of Runeterra cards, card art and region data are coming to CommunityDragon, with the same folders and links as League of Legends.",
    );
    return;
  }

  const seg = CD.seg;
  const name = GAME[CD.r] || "";
  const ch = r.patch ? seg[1] : "";
  const chan =
    ch === "pbe" ? "PBE" : ch === "latest" ? "latest" : ch && `patch ${ch}`;
  const inG = `${name}${chan ? ` (${chan})` : ""}`;
  const folder = r.patch ? r.prefix : seg.length ? `${seg.join("/")}/` : "";
  const vw = r.view;
  const bin =
    vw === "bin" ? new URLSearchParams(location.search).get("bin") : "";
  const v = VIEW[vw];
  // Titles name the page, not the path: "ahri - League of Legends - CommunityDragon". The
  // folder path is in the description and the breadcrumbs. latest is the default channel, so
  // only PBE and past patches are marked: "ahri (PBE)", "ahri (14.10)".
  const tag = ch && ch !== "latest" ? ` (${ch === "pbe" ? "PBE" : ch})` : "";
  let t: string[];
  let desc: string;
  if (v) {
    t = [bin?.split("/").pop() || "", v[0], TOOL.has(vw) ? "" : name];
    desc = bin ? `${bin} in ${inG}. ${v[1]}` : v[1];
  } else if (pt === "game") {
    t = [ch ? `${name} ${ch === "pbe" ? "PBE" : ch}` : name];
    desc = ch
      ? `Every file in ${inG}, ${FILES}`
      : `Every ${name} file from every patch, ${FILES} Browse latest, PBE or any past patch.`;
  } else {
    const last = folder.split("/").filter(Boolean).pop() || "";
    t = [last + tag, name];
    const n = CD.n > 0 ? `${CD.n} files and folders, ` : "";
    desc = `${folder} in ${inG}: ${n}${FILES}`;
  }
  d.title = [...t, SITE].filter(Boolean).join(" - ");
  meta("description", desc);

  // one URL per page: sort links (?C=N&O=A), ?view=grid|list and the #f= file selection are
  // display state, not pages
  const u = new URL(location.pathname, ORIGIN);
  if (bin) u.searchParams.set("bin", bin);
  else if (CD.vw) u.searchParams.set("view", CD.vw);
  let c = head.querySelector<HTMLLinkElement>("link[rel=canonical]");
  if (!c) {
    c = head.appendChild(d.createElement("link"));
    c.rel = "canonical";
  }
  c.href = u.href;

  // inside numbered patches every folder repeats latest's tree: crawl them, index latest/pbe
  if (/^\d/.test(ch) && folder) meta("robots", "noindex,follow");

  // breadcrumb trail, one entry per path segment (the raw, still-encoded ones for URLs)
  const raw = location.pathname.split("/").filter(Boolean);
  if (!raw.length) return;
  const items = [{ name: SITE, item: `${ORIGIN}/` }];
  let p = "/";
  raw.forEach((s, i) => {
    p += `${s}/`;
    items.push({ name: i ? seg[i] : name || seg[i], item: ORIGIN + p });
  });
  const ld = d.createElement("script");
  ld.type = "application/ld+json";
  ld.text = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((x, i) => ({
      "@type": "ListItem",
      position: i + 1,
      ...x,
    })),
  });
  head.appendChild(ld);
}
