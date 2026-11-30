// BIN viewer (?bin=<file>.bin on a folder URL): reads the .bin.json the exporter writes next to
// every .bin and shows it as a typed, collapsible tree. Only what is expanded is in the DOM: object
// rows are appended a page at a time as you scroll, an object's fields are built when it opens,
// and nested lists/maps past a small size stay folded until clicked. Search and bulk rendering run
// in idle-time slices. The parsed file is cached in IndexedDB and revalidated with its ETag.
import { render } from "preact";
import { patchRoot } from "../../core/route";
import { connectCopyButtons, copyText } from "../../lib/clipboard";
import { type Dict, loadStrings, type Translate } from "../../lib/dict";
import { fragment } from "../../lib/fragment";
import { freshRenderer, viewContainer } from "../../lib/render";
import "../../styles/tool-views.css";
import type { Ctx } from "../../core/ext/api";
import { LoadError } from "./components/load-error";
import { ObjectDetails } from "./components/object-details";
import { PathActions } from "./components/path-actions";
import { SideIndex } from "./components/side-index";
import { Toolbar } from "./components/toolbar";
import en from "./i18n/en.json";
import { readFile } from "./state/data";
import { fetchJson } from "./state/fetch";
import { createList } from "./state/list";
import { createSearch } from "./state/search";
import { createTree } from "./state/tree";
import { viewState } from "./state/view";
import "./bin.css";

const lazy = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

let mounted = false;
export default async function mount(ctx: Ctx) {
  if (mounted) return;
  mounted = true;
  const { CD } = ctx;
  const t: Translate = await loadStrings(en, lazy);
  const d = document;
  const $ = (id: string) => d.getElementById(id);

  const name = new URLSearchParams(location.search).get("bin") || "";
  const jurl = new URL(name.endsWith(".json") ? name : `${name}.json`, location.href);
  const burl = jurl.href.replace(/\.json$/, "");
  const file = decodeURIComponent(burl.split("/").pop() || "");
  const root = patchRoot(CD);
  const rawOf = (s: string) => `${root}game/${s.toLowerCase().replace(/\.(dds|tex)$/, ".png")}`;

  // ---- frame: actions in the core pathbar, toolbar + tree in #center, panes in #side/#details
  const pathbar = d.querySelector("#center>.pathbar");
  // the crumbs (file name last) stay on one line by themselves: core folds the middle to fit
  const acts = viewContainer("div", "acts");
  render(<PathActions t={t} json={jurl.href} />, acts);
  pathbar?.append(acts);
  const bar = viewContainer("div", "toolbar");
  render(<Toolbar t={t} />, bar);
  const box = viewContainer("div", "bin-tree");
  box.id = "btree";
  $("center")?.append(bar, box);
  const side = viewContainer("div");
  $("side")?.append(side);
  const toSide = freshRenderer(side);
  const det = $("details") as HTMLElement;
  det.textContent = "";
  const toDet = freshRenderer(det);
  connectCopyButtons(ctx, det);
  pathbar?.addEventListener("click", (e) => {
    if ((e.target as Element).closest("[data-link]")) {
      copyText(ctx, location.href);
    }
  });

  box.replaceChildren(fragment(<div class="empty">{t("loading", { f: `${file}.json` })}</div>));
  const res = jurl.origin === location.origin ? await fetchJson(jurl.href) : 0;
  if (typeof res === "number") {
    bar.hidden = true;
    const gone =
      res === 404 &&
      (await fetch(burl, { method: "HEAD" }).then(
        (r) => r.status === 404,
        () => false,
      ));
    box.replaceChildren(
      fragment(<LoadError t={t} status={res} gone={gone} file={file} bin={burl} />),
    );
    return;
  }
  const bin = readFile(res);
  const hk = decodeURIComponent(location.hash.slice(1));
  const S = viewState(bin, hk);

  // ---- side: file, then objects grouped by type
  const folder = CD.segments.slice(-2).join("/");
  const fsize =
    d
      .querySelector(`#list a[href="${CSS.escape(encodeURIComponent(file))}"]`)
      ?.closest("tr")
      ?.querySelector(".size")?.textContent || "";
  const drawSide = () =>
    toSide(
      <SideIndex
        t={t}
        file={file}
        bin={burl}
        size={fsize}
        folder={folder}
        total={bin.all.length}
        types={bin.types}
        type={S.type}
      />,
    );

  // ---- details: the selected object
  const details = () => {
    const o = bin.byKey.get(S.sel);
    if (!o) {
      det.hidden = true;
      return;
    }
    det.hidden = false;
    toDet(
      <ObjectDetails
        t={t}
        name={S.sel}
        object={o}
        bin={bin}
        file={file}
        binUrl={burl}
        jsonUrl={jurl.href}
        rawOf={rawOf}
      />,
    );
  };

  // ---- the tree
  const tree = createTree({ t, rawOf, query: () => S.q.trim() });
  const list = createList({
    t,
    box,
    state: S,
    bin,
    tree,
    onCount: (rows) => {
      const c = $("bcnt");
      const all = bin.all.length;
      if (c)
        c.textContent =
          S.q.trim() || S.type ? t("of", { n: rows, total: all }, all) : t("obj", { n: all });
      const a = bar.querySelector("[data-all] span");
      if (a) a.textContent = t(S.open.size > 1 ? "collapse" : "expand");
    },
    onSelect: details,
  });
  const find = createSearch(bin.all);
  const search = () => find(S.q, S.type, list.show);

  // ---- events
  side.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("button[data-t],button[data-k]");
    if (!b) return;
    if (b.dataset.k) {
      return list.select(b.dataset.k, true, true);
    }
    S.type = b.dataset.t === S.type ? "" : b.dataset.t || "";
    drawSide();
    search();
  });
  let tm = 0;
  const inp = $("binq") as HTMLInputElement;
  inp.addEventListener("input", () => {
    clearTimeout(tm);
    tm = window.setTimeout(() => {
      S.q = inp.value;
      search();
    }, 120);
  });
  bar.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("button");
    if (!b) return;
    if (b.dataset.tab) {
      S.tab = b.dataset.tab;
      for (const x of bar.querySelectorAll("[data-tab]")) x.classList.toggle("on", x === b);
      list.draw();
    } else if (b.hasAttribute("data-all")) list.toggleAll();
  });
  // "/" jumps to this filter instead of opening site search (Ctrl+K still opens it)
  addEventListener(
    "keydown",
    (e) => {
      if (
        e.key !== "/" ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target as Element).closest?.("input,textarea,select,[contenteditable]")
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      inp.focus();
    },
    true,
  );

  drawSide();
  d.getElementById("layout")?.classList.remove("no-details");
  details();
  list.draw();
  if (hk && bin.byKey.has(hk)) list.reveal(hk)?.scrollIntoView({ block: "start" });
}
