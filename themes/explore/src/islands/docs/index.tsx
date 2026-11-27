// Docs (?view=docs): the "How raw is organised" article, translated, with a side index whose
// table of contents follows the section in view. Pages that are not written yet stay plain text.
import type { IslandCtx } from "../../core/islands";
import { scroller } from "../../core/scroll";
import {
  copies,
  type Dict,
  dict,
  esc,
  ic,
  patchRoot,
  type Tr,
  vx,
} from "../bin/kit";
import en from "./i18n/en.json";
import "./docs.css";

const lazy = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

const GH = "https://github.com/CommunityDragon/";
const HASHES = `${GH}Data/tree/master/hashes/lol`;
// shown with a break chance after "https://" and each folder's "/": a narrow column folds the URL
// between folders ("…/ahri/" then "ahri.bin.json"), never inside the host or a name
const SAMPLE =
  "https://raw.communitydragon.org/16.23/game/data/characters/ahri/ahri.bin.json";
const TOC = ["channels", "folders", "hashed", "bins"];

let mounted = false;
export default async function mount(ctx: IslandCtx) {
  if (mounted) return;
  mounted = true;
  const { CD } = ctx;
  const t: Tr = await dict(en, lazy);
  const d = document;
  const binv = `${patchRoot(CD)}game/data/characters/ahri/?bin=ahri.bin`;
  const ext = ' target="_blank" rel="noopener"';
  // {a}text{/a} -> a link (the strings are ours, so their markup is trusted)
  const ln = (k: string, href: string, x = "") =>
    t(k)
      .replace("{a}", `<a class="inl" href="${href}"${x}>`)
      .replace("{/a}", "</a>");
  const si = (label: string, href?: string, x = "") =>
    href
      ? `<a class="si" href="${href}"${x}><span class="t">${esc(label)}</span></a>`
      : `<span class="si"><span class="t">${esc(label)}</span></span>`;
  const toc = (k: string) =>
    k === "bins" ? "bins" : k === "hashed" ? "hashes" : `h_${k}`;

  // ---- side index
  const games = [...d.querySelectorAll<HTMLAnchorElement>("#gpop a[data-g]")]
    .map((a) => {
      const img = a.querySelector("img")?.getAttribute("src") || "";
      const name = a.querySelector(".tx>span")?.textContent || "";
      const soon = a.querySelector('[data-i="games.soon"]');
      return `<a class="si" href="${esc(a.getAttribute("href") || "/")}"><img class="gi sm" src="${esc(img)}" alt="" loading="lazy"><span class="t">${esc(name)}</span>${soon ? `<small>${esc(t("soon"))}</small>` : ""}</a>`;
    })
    .join("");
  const side = vx(
    "div",
    "",
    `<div class="sh">${esc(t("start"))}</div><a class="si on" href="#" aria-current="page"><span class="t">${esc(t("layout"))}</span></a><nav class="dtoc" aria-label="${esc(t("toc"))}">${TOC.map(
      (id, i) =>
        `<a href="#${id}"${i ? "" : ' class="on"'}>${esc(t(toc(id)))}</a>`,
    ).join("")}</nav>${si(t("linking"))}
<div class="sh">${esc(t("formats"))}</div>${si(t("hashes"), HASHES, ext)}${si(t("bins"), "#bins")}${si(t("textures"))}
<div class="sh">${esc(t("tools"))}</div>${si(t("cdn"), "?view=cdn")}${si(t("binviewer"), binv)}
${games ? `<div class="sh">${esc(t("games"))}</div>${games}` : ""}`,
  );

  // ---- article
  const art = vx(
    "article",
    "doc",
    `<div class="kicker">${esc(t("start"))}</div><h1>${esc(t("layout"))}</h1><p>${esc(t("lead"))}</p>
<h2 id="channels">${esc(t("h_channels"))}</h2><p>${esc(t("channels"))}</p>
<table><thead><tr><th>${esc(t("th_folder"))}</th><th>${esc(t("th_what"))}</th></tr></thead><tbody>
<tr><td><code>latest/</code></td><td>${esc(t("latest"))}</td></tr><tr><td><code>pbe/</code></td><td>${esc(t("pbe"))}</td></tr><tr><td><code>16.23/</code></td><td>${esc(t("fixed"))}</td></tr></tbody></table>
<pre><code>${SAMPLE.replace(/\/(?!\/)/g, "/<wbr>")}</code><button class="iconbtn" data-copy="${SAMPLE}" aria-label="${esc(t("copy"))}">${ic("copy", "sm")}</button></pre>
<h2 id="folders">${esc(t("h_folders"))}</h2><ul><li>${t("game")}</li><li>${t("plugins")}</li><li>${t("cdragon")}</li></ul>
<h2 id="hashed">${esc(t("hashes"))}</h2><p>${t("hashed")}</p>
<blockquote><p class="at">${ic("info")}${esc(t("tip"))}</p><p>${ln("tipP", HASHES, ext)}</p></blockquote>
<h2 id="bins">${esc(t("bins"))}</h2><p>${ln("binsP", binv)}</p>
<div class="docfoot"><a href="${GH}Docs"${ext}>${ic("ext", "sm")}${esc(t("edit"))}</a></div>
<nav class="pager" aria-label="${esc(t("pages"))}"><a href="${binv}"><span>${esc(t("prev"))}</span><b>${esc(t("binviewer"))}</b></a><a href="?view=cdn"><span>${esc(t("next"))}</span><b>${esc(t("cdn"))}</b></a></nav>`,
  );
  d.getElementById("side")?.append(side);
  d.getElementById("center")?.append(art);
  copies(ctx, art);

  // ---- the table of contents follows the section nearest the top of the viewport
  const links = [...side.querySelectorAll<HTMLAnchorElement>(".dtoc a")];
  const hs = TOC.map((id) => d.getElementById(id)).filter(
    Boolean,
  ) as HTMLElement[];
  const mark = (id: string) => {
    for (const a of links) a.classList.toggle("on", a.hash === `#${id}`);
  };
  const seen = new Set<string>();
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es)
        e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id);
      const first = TOC.find((id) => seen.has(id));
      if (first) mark(first);
    },
    { rootMargin: "-90px 0px -55% 0px" },
  );
  for (const h of hs) io.observe(h);
  side.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>(
      '.dtoc a,a.si[href="#"]',
    );
    if (!a) return;
    if (a.hash.length > 1) mark(a.hash.slice(1));
    else {
      e.preventDefault();
      scroller().scrollTo({ top: 0, behavior: "smooth" });
    }
  });
}
