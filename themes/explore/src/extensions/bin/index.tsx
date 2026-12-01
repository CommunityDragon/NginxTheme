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
import { LoadError } from "./components/LoadError";
import { ObjectDetails } from "./components/ObjectDetails";
import { PathActions } from "./components/PathActions";
import { SideIndex } from "./components/SideIndex";
import { Toolbar } from "./components/Toolbar";
import en from "./i18n/en.json";
import { type BinFile, readFile } from "./state/data";
import { fetchJson } from "./state/fetch";
import { createList } from "./state/list";
import { createSearch } from "./state/search";
import { createTree } from "./state/tree";
import { type ViewState, viewState } from "./state/view";
import "./bin.css";

const lazyDictionaries = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

/** how long typing in the filter pauses before it searches */
const FILTER_PAUSE_MS = 120;
/** the status a missing file answers with */
const NOT_FOUND = 404;

type Renderer = ReturnType<typeof freshRenderer>;
type ObjectList = ReturnType<typeof createList>;

/** the file ?bin= names, and the .bin.json the exporter wrote next to it */
interface BinSource {
  jsonUrl: URL;
  binUrl: string;
  /** the .bin's file name */
  file: string;
}

/** where the viewer draws */
interface Frame {
  /** the toolbar: the tabs, the expand button, the filter and the count */
  bar: HTMLElement;
  /** the tree (#btree) */
  box: HTMLElement;
  /** the side index's box in #side */
  side: HTMLElement;
  toSide: Renderer;
  /** #details, the selected object's card */
  detailsPane: HTMLElement;
  toDetails: Renderer;
}

/** the loaded file and what its panes are drawn with */
interface Viewer {
  t: Translate;
  source: BinSource;
  rawOf: (path: string) => string;
  bin: BinFile;
  state: ViewState;
}

let mounted = false;

/** shows the .bin named by ?bin= as a tree, once per page load */
export default async function mount(ctx: Ctx) {
  if (mounted) {
    return;
  }
  mounted = true;
  const t: Translate = await loadStrings(en, lazyDictionaries);
  const source = binSource();
  const rawOf = rawUrlOf(ctx.CD);
  const frame = buildFrame(ctx, t, source.jsonUrl.href);

  showLoading(frame.box, t, source.file);
  const result = await fetchBinJson(source.jsonUrl);
  if (typeof result === "number") {
    frame.bar.hidden = true;
    await showLoadError(frame.box, t, { status: result, file: source.file, binUrl: source.binUrl });
    return;
  }
  const bin = readFile(result);
  const hashKey = decodeURIComponent(location.hash.slice(1));
  const state = viewState(bin, hashKey);
  const viewer: Viewer = { t, source, rawOf, bin, state };

  const drawSide = sideDrawer(ctx.CD, frame.toSide, viewer);
  const drawDetails = () => drawDetailsCard(frame, viewer);
  const tree = createTree({ t, rawOf, query: () => state.query.trim() });
  const list = createList({
    t,
    box: frame.box,
    state,
    bin,
    tree,
    onCount: (rows) => showCount(frame.bar, viewer, rows),
    onSelect: drawDetails,
  });
  const find = createSearch(bin.all);
  const search = () => find(state.query, state.type, list.show);

  listenSideIndex(frame.side, state, { select: list.select, drawSide, search });
  const filterInput = listenFilter(state, search);
  listenToolbar(frame.bar, state, list);
  focusFilterOnSlash(filterInput);

  drawSide();
  document.getElementById("layout")?.classList.remove("no-details");
  drawDetails();
  list.draw();
  if (hashKey && bin.byKey.has(hashKey)) {
    list.reveal(hashKey)?.scrollIntoView({ block: "start" });
  }
}

function binSource(): BinSource {
  const name = new URLSearchParams(location.search).get("bin") || "";
  const jsonUrl = new URL(name.endsWith(".json") ? name : `${name}.json`, location.href);
  const binUrl = jsonUrl.href.replace(/\.json$/, "");
  const file = decodeURIComponent(binUrl.split("/").pop() || "");
  return { jsonUrl, binUrl, file };
}

/** an asset path's raw URL, a texture's as the PNG it was exported to */
function rawUrlOf(CD: Ctx["CD"]) {
  const root = patchRoot(CD);
  return (path: string) => `${root}game/${path.toLowerCase().replace(/\.(dds|tex)$/, ".png")}`;
}

/** copy-link and open-JSON in the core pathbar, the toolbar and the tree in #center, the side
 *  index in #side, the details card in #details */
function buildFrame(ctx: Ctx, t: Translate, jsonUrl: string): Frame {
  addPathActions(ctx, t, jsonUrl);
  const bar = viewContainer("div", "toolbar");
  render(<Toolbar t={t} />, bar);
  const box = viewContainer("div", "bin-tree");
  box.id = "btree";
  document.getElementById("center")?.append(bar, box);
  const side = viewContainer("div");
  document.getElementById("side")?.append(side);
  const toSide = freshRenderer(side);
  const detailsPane = document.getElementById("details") as HTMLElement;
  detailsPane.textContent = "";
  const toDetails = freshRenderer(detailsPane);
  connectCopyButtons(ctx, detailsPane);
  return { bar, box, side, toSide, detailsPane, toDetails };
}

function addPathActions(ctx: Ctx, t: Translate, jsonUrl: string) {
  const pathbar = document.querySelector("#center>.pathbar");
  // the crumbs (file name last) stay on one line by themselves: core folds the middle to fit
  const actions = viewContainer("div", "pathbar__actions");
  render(<PathActions t={t} jsonUrl={jsonUrl} />, actions);
  pathbar?.append(actions);
  pathbar?.addEventListener("click", (e) => {
    if ((e.target as Element).closest("[data-link]")) {
      copyText(ctx, location.href);
    }
  });
}

function showLoading(box: HTMLElement, t: Translate, file: string) {
  box.replaceChildren(fragment(<div class="empty">{t("loading", { f: `${file}.json` })}</div>));
}

/** the .bin.json, or the status it failed with (0 for another site's) */
function fetchBinJson(jsonUrl: URL) {
  return jsonUrl.origin === location.origin ? fetchJson(jsonUrl.href) : 0;
}

/** why the file could not be read */
interface LoadFailure {
  status: number;
  file: string;
  binUrl: string;
}

/** the tree says why the file could not be read: gone, when the .bin is missing too */
async function showLoadError(
  box: HTMLElement,
  t: Translate,
  { status, file, binUrl }: LoadFailure,
) {
  const gone = status === NOT_FOUND && (await isMissing(binUrl));
  box.replaceChildren(
    fragment(<LoadError t={t} status={status} gone={gone} file={file} bin={binUrl} />),
  );
}

function isMissing(url: string) {
  return fetch(url, { method: "HEAD" }).then(
    (response) => response.status === NOT_FOUND,
    () => false,
  );
}

/** draws the side index: the file, then its objects grouped by type */
function sideDrawer(CD: Ctx["CD"], toSide: Renderer, { t, source, bin, state }: Viewer) {
  const folder = CD.segments.slice(-2).join("/");
  const size = listedSize(source.file);
  return () =>
    toSide(
      <SideIndex
        t={t}
        file={source.file}
        bin={source.binUrl}
        size={size}
        folder={folder}
        total={bin.all.length}
        types={bin.types}
        type={state.type}
      />,
    );
}

/** the file's size as the folder's listing shows it */
function listedSize(file: string) {
  return (
    document
      .querySelector(`#list a[href="${CSS.escape(encodeURIComponent(file))}"]`)
      ?.closest("tr")
      ?.querySelector(".size")?.textContent || ""
  );
}

/** the details card: the selected object, hidden when none is */
function drawDetailsCard({ detailsPane, toDetails }: Frame, viewer: Viewer) {
  const { t, source, rawOf, bin, state } = viewer;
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
      file={source.file}
      binUrl={source.binUrl}
      jsonUrl={source.jsonUrl.href}
      rawOf={rawOf}
    />,
  );
}

/** the toolbar's count ("12 of 340" while filtered) and its expand / collapse label */
function showCount(bar: HTMLElement, { t, bin, state }: Viewer, rows: number) {
  const counter = document.getElementById("bcnt");
  const total = bin.all.length;
  if (counter) {
    const isFiltered = state.query.trim() !== "" || state.type !== "";
    counter.textContent = isFiltered ? t("of", { n: rows, total }, total) : t("obj", { n: total });
  }
  const expandLabel = bar.querySelector("[data-all] span");
  if (expandLabel) {
    expandLabel.textContent = t(state.open.size > 1 ? "collapse" : "expand");
  }
}

/** what the side index's buttons do */
interface SideActions {
  select: ObjectList["select"];
  drawSide: () => void;
  search: () => void;
}

/** an object's button selects it (and keeps it open); a type's button filters by that type, or
 *  pressed again by every type */
function listenSideIndex(side: HTMLElement, state: ViewState, actions: SideActions) {
  side.addEventListener("click", (e) => {
    const button = (e.target as Element).closest<HTMLElement>("button[data-t],button[data-k]");
    if (!button) {
      return;
    }
    if (button.dataset.k) {
      actions.select(button.dataset.k, true, true);
      return;
    }
    state.type = button.dataset.t === state.type ? "" : button.dataset.t || "";
    actions.drawSide();
    actions.search();
  });
}

/** the filter searches once typing pauses; returns its input */
function listenFilter(state: ViewState, search: () => void) {
  let searchTimer = 0;
  const filterInput = document.getElementById("binq") as HTMLInputElement;
  filterInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      state.query = filterInput.value;
      search();
    }, FILTER_PAUSE_MS);
  });
  return filterInput;
}

/** a tab switches between the tree and the JSON; the expand button opens or folds every row */
function listenToolbar(bar: HTMLElement, state: ViewState, list: ObjectList) {
  bar.addEventListener("click", (e) => {
    const button = (e.target as Element).closest<HTMLElement>("button");
    if (!button) {
      return;
    }
    if (button.dataset.tab) {
      state.tab = button.dataset.tab;
      for (const tabButton of bar.querySelectorAll("[data-tab]")) {
        tabButton.classList.toggle("on", tabButton === button);
      }
      list.draw();
    } else if (button.hasAttribute("data-all")) {
      list.toggleAll();
    }
  });
}

// "/" jumps to this filter instead of opening site search (Ctrl+K still opens it)
function focusFilterOnSlash(filterInput: HTMLInputElement) {
  addEventListener(
    "keydown",
    (e) => {
      if (!isSlashForFilter(e)) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      filterInput.focus();
    },
    true,
  );
}

/** a plain "/" pressed outside any field */
function isSlashForFilter(e: KeyboardEvent) {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) {
    return false;
  }
  return !(e.target as Element).closest?.("input,textarea,select,[contenteditable]");
}
