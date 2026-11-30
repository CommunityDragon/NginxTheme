// BIN viewer (?bin=<file>.bin on a folder URL): reads the .bin.json the exporter writes next to
// every .bin and shows it as a typed, collapsible tree. Only what is expanded is in the DOM: object
// rows are appended a page at a time as you scroll, an object's fields are built when it opens,
// and nested lists/maps past a small size stay folded until clicked. Search and bulk rendering run
// in idle-time slices. The parsed file is cached in IndexedDB and revalidated with its ETag.
//
// mount() sets up, in order:
// 1. the frame: copy-link and open-JSON in the core pathbar, the toolbar and the tree in #center,
//    the side index in #side, the details card in #details;
// 2. loads the .bin.json (cached) and, when it fails, says why and stops;
// 3. the view state, from the object in the URL's hash;
// 4. the side index, the details card, the tree, the object list and the search;
// 5. the events: side index clicks, the filter, the toolbar's tabs and expand button, and "/";
// 6. draws the side index, the details card and the first page of objects, and scrolls to the
//    object in the hash.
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

const lazyDictionaries = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

let mounted = false;
/** shows the .bin named by ?bin= as a tree, once per page load */
export default async function mount(ctx: Ctx) {
  if (mounted) return;
  mounted = true;
  const { CD } = ctx;
  const t: Translate = await loadStrings(en, lazyDictionaries);
  const doc = document;
  const byId = (id: string) => doc.getElementById(id);

  const name = new URLSearchParams(location.search).get("bin") || "";
  const jsonUrl = new URL(name.endsWith(".json") ? name : `${name}.json`, location.href);
  const binUrl = jsonUrl.href.replace(/\.json$/, "");
  const file = decodeURIComponent(binUrl.split("/").pop() || "");
  const root = patchRoot(CD);
  const rawOf = (path: string) =>
    `${root}game/${path.toLowerCase().replace(/\.(dds|tex)$/, ".png")}`;

  // ---- frame: actions in the core pathbar, toolbar + tree in #center, panes in #side/#details
  const pathbar = doc.querySelector("#center>.pathbar");
  // the crumbs (file name last) stay on one line by themselves: core folds the middle to fit
  const actions = viewContainer("div", "pathbar__actions");
  render(<PathActions t={t} jsonUrl={jsonUrl.href} />, actions);
  pathbar?.append(actions);
  const bar = viewContainer("div", "toolbar");
  render(<Toolbar t={t} />, bar);
  const box = viewContainer("div", "bin-tree");
  box.id = "btree";
  byId("center")?.append(bar, box);
  const side = viewContainer("div");
  byId("side")?.append(side);
  const toSide = freshRenderer(side);
  const detailsPane = byId("details") as HTMLElement;
  detailsPane.textContent = "";
  const toDetails = freshRenderer(detailsPane);
  connectCopyButtons(ctx, detailsPane);
  pathbar?.addEventListener("click", (e) => {
    if ((e.target as Element).closest("[data-link]")) {
      copyText(ctx, location.href);
    }
  });

  box.replaceChildren(fragment(<div class="empty">{t("loading", { f: `${file}.json` })}</div>));
  const result = jsonUrl.origin === location.origin ? await fetchJson(jsonUrl.href) : 0;
  if (typeof result === "number") {
    bar.hidden = true;
    const gone =
      result === 404 &&
      (await fetch(binUrl, { method: "HEAD" }).then(
        (response) => response.status === 404,
        () => false,
      ));
    box.replaceChildren(
      fragment(<LoadError t={t} status={result} gone={gone} file={file} bin={binUrl} />),
    );
    return;
  }
  const bin = readFile(result);
  const hashKey = decodeURIComponent(location.hash.slice(1));
  const state = viewState(bin, hashKey);

  // ---- side: file, then objects grouped by type
  const folder = CD.segments.slice(-2).join("/");
  const fileSize =
    doc
      .querySelector(`#list a[href="${CSS.escape(encodeURIComponent(file))}"]`)
      ?.closest("tr")
      ?.querySelector(".size")?.textContent || "";
  const drawSide = () =>
    toSide(
      <SideIndex
        t={t}
        file={file}
        bin={binUrl}
        size={fileSize}
        folder={folder}
        total={bin.all.length}
        types={bin.types}
        type={state.type}
      />,
    );

  // ---- details: the selected object
  const drawDetails = () => {
    const object = bin.byKey.get(state.selected);
    if (!object) {
      detailsPane.hidden = true;
      return;
    }
    detailsPane.hidden = false;
    toDetails(
      <ObjectDetails
        t={t}
        name={state.selected}
        object={object}
        bin={bin}
        file={file}
        binUrl={binUrl}
        jsonUrl={jsonUrl.href}
        rawOf={rawOf}
      />,
    );
  };

  // ---- the tree
  const tree = createTree({ t, rawOf, query: () => state.query.trim() });
  const list = createList({
    t,
    box,
    state,
    bin,
    tree,
    onCount: (rows) => {
      const counter = byId("bcnt");
      const total = bin.all.length;
      if (counter)
        counter.textContent =
          state.query.trim() || state.type
            ? t("of", { n: rows, total }, total)
            : t("obj", { n: total });
      const expandLabel = bar.querySelector("[data-all] span");
      if (expandLabel) expandLabel.textContent = t(state.open.size > 1 ? "collapse" : "expand");
    },
    onSelect: drawDetails,
  });
  const find = createSearch(bin.all);
  const search = () => find(state.query, state.type, list.show);

  // ---- events
  side.addEventListener("click", (e) => {
    const button = (e.target as Element).closest<HTMLElement>("button[data-t],button[data-k]");
    if (!button) return;
    if (button.dataset.k) {
      return list.select(button.dataset.k, true, true);
    }
    state.type = button.dataset.t === state.type ? "" : button.dataset.t || "";
    drawSide();
    search();
  });
  let searchTimer = 0;
  const filterInput = byId("binq") as HTMLInputElement;
  filterInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      state.query = filterInput.value;
      search();
    }, 120);
  });
  bar.addEventListener("click", (e) => {
    const button = (e.target as Element).closest<HTMLElement>("button");
    if (!button) return;
    if (button.dataset.tab) {
      state.tab = button.dataset.tab;
      for (const tabButton of bar.querySelectorAll("[data-tab]"))
        tabButton.classList.toggle("on", tabButton === button);
      list.draw();
    } else if (button.hasAttribute("data-all")) list.toggleAll();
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
      filterInput.focus();
    },
    true,
  );

  drawSide();
  doc.getElementById("layout")?.classList.remove("no-details");
  drawDetails();
  list.draw();
  if (hashKey && bin.byKey.has(hashKey)) list.reveal(hashKey)?.scrollIntoView({ block: "start" });
}
