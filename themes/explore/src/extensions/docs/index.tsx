// Docs (?view=docs): the "How raw is organised" article, translated, with a side index whose
// table of contents follows the section in view. Pages that are not written yet stay plain text.
import { render } from "preact";
import { Icon } from "../../components/icon";
import { patchRoot } from "../../core/route";
import { copies } from "../../lib/clipboard";
import { type Dict, dict, type Tr } from "../../lib/dict";
import { brk, raw } from "../../lib/markup";
import { vx } from "../../lib/render";
import "../../styles/tool-views.css";
import type { Ctx } from "../../core/ext/api";
import { scroller } from "../../core/scroll";
import en from "./i18n/en.json";
import "./docs.css";

const lazy = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

const GH = "https://github.com/CommunityDragon/";
const HASHES = `${GH}Data/tree/master/hashes/lol`;
// shown with a break chance after "https://" and each folder's "/": a narrow column folds the URL
// between folders ("…/ahri/" then "ahri.bin.json"), never inside the host or a name
const SAMPLE = "https://raw.communitydragon.org/16.23/game/data/characters/ahri/ahri.bin.json";
const TOC = ["channels", "folders", "hashed", "bins"];
const EXT = { target: "_blank", rel: "noopener" };

let mounted = false;
export default async function mount(ctx: Ctx) {
  if (mounted) return;
  mounted = true;
  const { CD } = ctx;
  const t: Tr = await dict(en, lazy);
  const d = document;
  const binv = `${patchRoot(CD)}game/data/characters/ahri/?bin=ahri.bin`;
  const ext = ' target="_blank" rel="noopener"';
  // {a}text{/a} -> a link (the strings are ours, so their markup is trusted)
  const ln = (k: string, href: string, x = "") =>
    raw(t(k).replace("{a}", `<a class="inl" href="${href}"${x}>`).replace("{/a}", "</a>"));
  const si = (label: string, href?: string, x?: typeof EXT) =>
    href ? (
      <a class="si" href={href} {...x}>
        <span class="t">{label}</span>
      </a>
    ) : (
      <span class="si">
        <span class="t">{label}</span>
      </span>
    );
  const toc = (k: string) => (k === "bins" ? "bins" : k === "hashed" ? "hashes" : `h_${k}`);

  // ---- side index
  // the picker's games, less those the user turned off (CD.xo)
  const games = [...d.querySelectorAll<HTMLAnchorElement>("#gpop a[data-g]")]
    .filter((a) => !CD.xo[a.dataset.g || ""])
    .map((a) => {
      const img = a.querySelector("img")?.getAttribute("src") || "";
      const name = a.querySelector(".tx>span")?.textContent || "";
      const soon = a.querySelector('[data-i="games.soon"]');
      return (
        <a class="si" href={a.getAttribute("href") || "/"}>
          <img loading="lazy" class="gi sm" src={img} alt="" />
          <span class="t">{name}</span>
          {soon ? <small>{t("soon")}</small> : null}
        </a>
      );
    });
  const side = vx("div");
  render(
    <>
      <div class="sh">{t("start")}</div>
      {/* biome-ignore lint/a11y/useValidAnchor: the page's own entry, a link like its siblings; a click scrolls to the top */}
      <a class="si on" href="#" aria-current="page">
        <span class="t">{t("layout")}</span>
      </a>
      <nav class="dtoc" aria-label={t("toc")}>
        {TOC.map((id, i) => (
          <a href={`#${id}`} class={i ? undefined : "on"}>
            {t(toc(id))}
          </a>
        ))}
      </nav>
      {si(t("linking"))}
      <div class="sh">{t("formats")}</div>
      {si(t("hashes"), HASHES, EXT)}
      {si(t("bins"), "#bins")}
      {si(t("textures"))}
      <div class="sh">{t("tools")}</div>
      {si(t("cdn"), "?view=cdn")}
      {si(t("binviewer"), binv)}
      {games.length ? (
        <>
          <div class="sh">{t("games")}</div>
          {games}
        </>
      ) : null}
    </>,
    side,
  );

  // ---- article (rendered once: the table of contents below marks its links in place)
  const art = vx("article", "doc");
  render(
    <>
      <div class="kicker">{t("start")}</div>
      <h1>{t("layout")}</h1>
      <p>{t("lead")}</p>
      <h2 id="channels">{t("h_channels")}</h2>
      <p>{t("channels")}</p>
      <table>
        <thead>
          <tr>
            <th>{t("th_folder")}</th>
            <th>{t("th_what")}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <code>latest/</code>
            </td>
            <td>{t("latest")}</td>
          </tr>
          <tr>
            <td>
              <code>pbe/</code>
            </td>
            <td>{t("pbe")}</td>
          </tr>
          <tr>
            <td>
              <code>16.23/</code>
            </td>
            <td>{t("fixed")}</td>
          </tr>
        </tbody>
      </table>
      <pre>
        <code>{brk(SAMPLE, /\/(?!\/)/g)}</code>
        <button type="button" class="iconbtn" data-copy={SAMPLE} aria-label={t("copy")}>
          <Icon name="copy" class="sm" />
        </button>
      </pre>
      <h2 id="folders">{t("h_folders")}</h2>
      <ul>
        <li {...raw(t("game"))} />
        <li {...raw(t("plugins"))} />
        <li {...raw(t("cdragon"))} />
      </ul>
      <h2 id="hashed">{t("hashes")}</h2>
      <p {...raw(t("hashed"))} />
      <blockquote>
        <p class="at">
          <Icon name="info" />
          {t("tip")}
        </p>
        <p {...ln("tipP", HASHES, ext)} />
      </blockquote>
      <h2 id="bins">{t("bins")}</h2>
      <p {...ln("binsP", binv)} />
      <div class="docfoot">
        <a href={`${GH}Docs`} {...EXT}>
          <Icon name="ext" class="sm" />
          {t("edit")}
        </a>
      </div>
      <nav class="pager" aria-label={t("pages")}>
        <a href={binv}>
          <span>{t("prev")}</span>
          <b>{t("binviewer")}</b>
        </a>
        <a href="?view=cdn">
          <span>{t("next")}</span>
          <b>{t("cdn")}</b>
        </a>
      </nav>
    </>,
    art,
  );
  d.getElementById("side")?.append(side);
  d.getElementById("center")?.append(art);
  copies(ctx, art);

  // ---- the table of contents follows the section nearest the top of the viewport
  const links = [...side.querySelectorAll<HTMLAnchorElement>(".dtoc a")];
  const hs = TOC.map((id) => d.getElementById(id)).filter(Boolean) as HTMLElement[];
  const mark = (id: string) => {
    for (const a of links) a.classList.toggle("on", a.hash === `#${id}`);
  };
  const seen = new Set<string>();
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id);
      const first = TOC.find((id) => seen.has(id));
      if (first) mark(first);
    },
    { rootMargin: "-90px 0px -55% 0px" },
  );
  for (const h of hs) io.observe(h);
  side.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('.dtoc a,a.si[href="#"]');
    if (!a) return;
    if (a.hash.length > 1) mark(a.hash.slice(1));
    else {
      e.preventDefault();
      scroller().scrollTo({ top: 0, behavior: "smooth" });
    }
  });
}
