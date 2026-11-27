// Per-page search metadata. nginx sends the same <head> for every folder (shell/before.html: the
// site-wide title, description and link preview, which is all a link unfurler sees, since none
// run JS). Search engines render the page, so this fills in what makes each URL its own: title,
// description, canonical URL, robots and a BreadcrumbList.
// Title and description follow the UI language: each is one whole-sentence seo.* template (t / tn
// below, English inline, the same text as en.json; game names, folders, PBE and patch numbers go
// into placeholders). Crawlers render in English, and the English templates give exactly the text
// this always wrote (counts unformatted, "5157 files and folders"), so their copy does not change.
// seo.* ships in the lazy dictionary, so both are set again once that is merged. home.html and
// 404.html carry their own static English head (scripts/theme-plugin.ts); other languages get
// their title and description from here.
import { lazyDict } from "./islands";
import type { Route } from "./route";

const ORIGIN = "https://explore.communitydragon.org";
const SITE = "CommunityDragon";
const GAME: Record<string, string> = {
  lol: "League of Legends",
  tft: "Teamfight Tactics",
  val: "VALORANT",
  "2xko": "2XKO",
  lor: "Legends of Runeterra",
};
/** the tools are the same for every game; the other views are about one game's data */
const TOOL = new Set(["bin", "cdn", "docs"]);
/** view -> [title key, title]; its description is seo.v.<view> (DESC) */
const VIEW: Record<string, [string, string]> = {
  bin: ["tools.bin", "BIN viewer"],
  cdn: ["seo.cdn", "CDN links"],
  docs: ["tools.docs", "Docs"],
  champion: ["seo.champion", "Champions"],
  runes: ["seo.runes", "Runes"],
  emblem: ["seo.emblem", "Emblems"],
  tftplan: ["seo.tftplan", "TFT set data"],
};
const DESC: Record<string, string> = {
  "seo.v.bin":
    "Read League's .bin property files in the browser and jump to the assets they use.",
  "seo.v.cdn": "Short, stable URLs for champion art, icons and game data.",
  "seo.v.docs":
    "How raw game files are organised: folders, patches, hashed names and how to link to them.",
  "seo.v.champion":
    "Every champion's abilities, stats and art, read straight from the game data.",
  "seo.v.runes":
    "Every rune with its icon and description, read straight from the game data.",
  "seo.v.emblem":
    "Every emblem icon in this folder, ready to preview and link.",
  "seo.v.tftplan":
    "Teamfight Tactics champions, traits and items from the game data.",
};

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
  const en = CD.lang === "en";
  /** a whole-sentence template with its placeholders filled */
  const t = (k: string, e: string, v: Record<string, string>) =>
    CD.f(CD.t(k, e), v);
  const pr = new Intl.PluralRules(CD.lang);
  /** CD.tn with more placeholders than {n}; English writes the count as is (see the top) */
  const tn = (
    k: string,
    n: number,
    one: string,
    other: string,
    v: Record<string, string>,
  ) => {
    const L = CD.L || {};
    return CD.f(
      L[`${k}.${pr.select(n)}`] || L[`${k}.other`] || (n === 1 ? one : other),
      { ...v, n: en ? n : n.toLocaleString(CD.lang) },
    );
  };
  /** run now, and again once the lazy dictionary (seo.*) is merged */
  const both = (f: () => void) => {
    f();
    lazyDict(CD)?.then(f);
  };
  // tab title "a - b - CommunityDragon" from parts in the UI language (home puts the site name first)
  const title = (parts: () => string[]) =>
    both(() => {
      const p = parts();
      d.title = (p[0] === SITE ? p : [...p, SITE]).filter(Boolean).join(" - ");
    });
  const desc = (f: () => string) => both(() => meta("description", f()));

  if (pt === "home" || pt === "nf") {
    if (!en) {
      title(() =>
        pt === "nf"
          ? [CD.t("seo.nf", "Not found")]
          : [
              SITE,
              CD.t(
                "seo.home",
                "League of Legends, TFT, VALORANT, 2XKO and LoR files",
              ),
            ],
      );
      // the static head's description (shell/before.html), for both pages
      desc(() =>
        CD.t(
          "seo.dHome",
          "Every file from every patch of League of Legends, Teamfight Tactics, VALORANT, 2XKO and Legends of Runeterra, unpacked from the game clients, converted to open formats and linkable.",
        ),
      );
    }
    return;
  }
  if (pt === "soon") {
    const n = GAME[CD.g] || CD.g;
    const g = () => CD.t(`games.${CD.g}`, n);
    title(() => [g()]);
    desc(() =>
      t(
        "seo.dSoon",
        "{g} files are coming to CommunityDragon, with the same folders and links as League of Legends.",
        { g: g() },
      ),
    );
    return;
  }

  const seg = CD.seg;
  const name = GAME[CD.r] || CD.r.toUpperCase();
  const gName = () => (CD.r ? CD.t(`games.${CD.r}`, name) : "");
  const ch = r.patch ? seg[1] : "";
  // the channel as the menus label it: PBE in capitals, patch numbers as is
  const cn = ch === "pbe" ? "PBE" : ch;
  // the game and its channel, for descriptions: "League of Legends (patch 14.10)"
  const inG = () => {
    const v = { g: gName(), v: ch };
    return ch === "pbe"
      ? t("seo.inPbe", "{g} (PBE)", v)
      : ch === "latest"
        ? t("seo.inLatest", "{g} (latest)", v)
        : ch
          ? t("seo.inPatch", "{g} (patch {v})", v)
          : v.g;
  };
  const folder = r.patch ? r.prefix : seg.length ? `${seg.join("/")}/` : "";
  const vw = r.view;
  const bin =
    vw === "bin" ? new URLSearchParams(location.search).get("bin") : "";
  const v = VIEW[vw];
  // Titles name the page, not the path: "ahri - League of Legends - CommunityDragon". The
  // folder path is in the description and the breadcrumbs. latest is the default channel, so
  // only PBE and past patches are marked: "ahri (PBE)", "ahri (14.10)".
  if (v) {
    title(() => [
      bin?.split("/").pop() || "",
      CD.t(v[0], v[1]),
      TOOL.has(vw) ? "" : gName(),
    ]);
    // a file in the BIN viewer: its name and game, then seo.v.bin's sentence (one key)
    desc(() =>
      bin
        ? t(
            "seo.dBin",
            "{file} in {game}. Read League's .bin property files in the browser and jump to the assets they use.",
            { file: bin, game: inG() },
          )
        : CD.t(`seo.v.${vw}`, DESC[`seo.v.${vw}`]),
    );
  } else if (pt === "game") {
    // the channel as the menus label it: latest is "Live", PBE and patch numbers as is. A
    // language without seo.gameLive (before the lazy merge, or not translated yet) keeps the
    // menus' translated games.live as a title part of its own, never the English template
    title(() =>
      ch === "latest"
        ? CD.L && !CD.L["seo.gameLive"]
          ? [gName(), CD.t("games.live", "Live")]
          : [t("seo.gameLive", "{g} Live", { g: gName() })]
        : [ch ? t("seo.gameCh", "{g} {ch}", { g: gName(), ch: cn }) : gName()],
    );
    desc(() =>
      ch
        ? t(
            "seo.dGame",
            "Every file in {game}, unpacked from the game client, converted to open formats and linkable.",
            { game: inG() },
          )
        : t(
            "seo.dRoot",
            "Every {g} file from every patch, unpacked from the game client, converted to open formats and linkable. Browse latest, PBE or any past patch.",
            { g: gName() },
          ),
    );
  } else {
    const last = folder.split("/").filter(Boolean).pop() || "";
    title(() => [
      ch && ch !== "latest"
        ? t("seo.dirCh", "{dir} ({ch})", { dir: last, ch: cn })
        : last,
      gName(),
    ]);
    // inside a game: "game/ in League of Legends (latest): 659 files and folders, …"
    desc(() => {
      const n = CD.n;
      const p = { dir: folder, game: inG() };
      return name
        ? n > 0
          ? tn(
              "seo.dDir",
              n,
              "{dir} in {game}: {n} file or folder, unpacked from the game client, converted to open formats and linkable.",
              "{dir} in {game}: {n} files and folders, unpacked from the game client, converted to open formats and linkable.",
              p,
            )
          : t(
              "seo.dDir0",
              "{dir} in {game}: unpacked from the game client, converted to open formats and linkable.",
              p,
            )
        : n > 0
          ? tn(
              "seo.dPath",
              n,
              "{dir}: {n} file or folder, unpacked from the game client, converted to open formats and linkable.",
              "{dir}: {n} files and folders, unpacked from the game client, converted to open formats and linkable.",
              p,
            )
          : t(
              "seo.dPath0",
              "{dir}: unpacked from the game client, converted to open formats and linkable.",
              p,
            );
    });
  }

  // one URL per page: sort links (?C=N&O=A), ?view=grid|list and the #f= file selection are
  // display state, not pages
  const u = new URL(location.pathname, ORIGIN);
  if (bin) u.searchParams.set("bin", bin);
  // a path view (champions/, cdragon/tft/...) is the folder's own page: ?view= only when it is in the URL
  else if (CD.vw && new URLSearchParams(location.search).get("view") === CD.vw)
    u.searchParams.set("view", CD.vw);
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
