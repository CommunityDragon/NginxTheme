// Details panel (aside#details) for plain folder pages: "This folder" when nothing is selected, a
// file's preview, links and facts when one is. The bar and body are Preact markup; selection, keys
// and the phone sheet are plain DOM.
//
// Selection: a plain left click on a file in the list or grid selects it (folders navigate; any
// modifier or middle click keeps normal link behaviour). It lives in the URL hash (#f=<name>), so
// Back clears it and a link to it opens with it selected. Arrow keys move it, Enter opens the raw
// file, Esc closes. At <=860px a selection turns the panel into a bottom sheet
// (html.has-selection).
//
// For other extensions (documented in ARCHITECTURE.md):
//   - `cd:sel` on document, detail {name, href, url, kb} | null, after each selection change
//   - the details.top place (#dw): an empty slot above the panel body for other extensions' boxes;
//     this extension never touches it
//   - the preview place (#preview) under it: what the file's or the folder's button leads to, in small
//     (the actions with `preview`), which core shows there (core/ext/previews.ts)
//   - `cd:pins` on document after the pin button changed localStorage cd.pins (pins extension)
//
// mount() sets up, in order:
// 1. the panel's bar and body in aside#details (the details place);
// 2. drawing: "This folder" or the selected file, and its text preview and short link once they are
//    there;
// 3. selection: the row's highlight, the URL hash, `cd:sel` and the phone's sheet;
// 4. the events: panel buttons and file links (clicks), Back / Forward, and the keys;
// 5. the phone's sticky folder toolbar;
// 6. the first panel: the file a #f= link names, or "This folder".

import type { PageExt } from "../../api";
import { defineExtension } from "../../api";
import { addedRoomKey } from "../../lib/added-room";
import {
  ADDED_FILE_ACTIONS_EVENT,
  DETAILS_PANEL,
  onEvent,
  SELECTION_EVENT,
  sendEvent,
  VERSIONS_EVENT,
} from "../../lib/events";
import { fit } from "../../lib/fit";
import { carryListingUrl } from "../../lib/listing-url";
import { pageUrl } from "../../lib/page-url";
import { isRoute } from "../../lib/route-address";
import { kindOf, type Row, readyRows, settle } from "../../lib/rows";
import { currentVersion } from "../../lib/stored-versions";
import type manifest from "./manifest";
import { cdnLinks } from "./state/cdn-link";
import { listenClicks } from "./state/clicks";
import { fileActions } from "./state/file-actions";
import { selectedRule, selectionHash } from "./state/hash";
import { listenKeys } from "./state/keys";
import { type ContentOptions, panelContent } from "./state/panel-content";
import { panelPlace } from "./state/place";
import type { Preview } from "./state/preview";
import { reveal } from "./state/reveal";
import { sheet } from "./state/sheet";
import { stickToolbar } from "./state/sticky-toolbar";
import { showPanel } from "./state/storage";
import "./details.css";

const doc = document;
const html = doc.documentElement;

/** at this width and below a selection turns the panel into a bottom sheet over the list */
const SHEET_MAX_WIDTH = 860;

/** A model is up to a few MB: for who saves data the button is enough */
const wantsPreview = () =>
  !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

/** what made a selection: a click, a key, or Back/Forward (and a #f= link on load) */
type Cause = "click" | "kb" | "pop";

/** fills the details panel and follows the selection */
export default defineExtension<typeof manifest>(async (ext) => {
  const { CD, route, toast, signal } = ext;
  const { render } = ext.page;
  const actions = fileActions(ext);
  const base = CD.pathname;
  const absoluteUrl = (href: string) => location.origin + base + href;
  const rows = await readyRows(ext);
  if (signal.aborted) {
    return;
  }
  const hash = selectionHash(rows, signal);
  let selected: Row | null = null;
  const panel = ext.page.claim("details");
  const wasHidden = panel.hidden;
  const { bar, slot, main } = renderFrame(panel, render);
  ext.provide(DETAILS_PANEL, true);

  const view = panelView({
    content: {
      CD,
      route,
      rows,
      base,
      absoluteUrl,
      toast,
      signal,
      actions,
      cdn: cdnLinks({ route, edition: CD.edition, signal }),
      version: () => currentVersion(CD, route.patch),
    },
    bar,
    slot,
    main,
    page: ext.page,
    selected: () => selected,
    signal,
  });

  const selectionStyle = ext.page.style();
  const place = panelPlace(panel, signal);
  const close = sheet({ panel, bar, signal, selected: () => selected, clear: () => select(null) });

  listenClicks({
    signal,
    CD,
    toast,
    rows,
    selected: () => selected,
    select,
    pickTab: view.pickTab,
    redraw: view.draw,
    close,
  });
  addEventListener(
    "popstate",
    () => {
      hash.popped();
      if (isRoute(location.hash)) {
        // a page over this one (core/router.ts): what is selected here stays
        return;
      }
      carryListingUrl();
      select(hash.read(), "pop");
    },
    { signal },
  );
  listenKeys({
    signal,
    selected: () => selected,
    select: (row) => select(row, "kb"),
    close,
    open: (row) => {
      location.href = row.dir ? pageUrl(base + row.href) : absoluteUrl(row.href);
    },
  });
  // a filtered-out selection stays selected (it is still in the URL); nothing to do on cd:filter

  signal.addEventListener(
    "abort",
    onEvent(ADDED_FILE_ACTIONS_EVENT, (added) => {
      actions.setAdded(added);
      view.draw();
    }),
  );
  // a first visit: the version comes after the panel
  signal.addEventListener("abort", onEvent(VERSIONS_EVENT, view.draw));

  stickToolbar(signal);

  showFirst();
  // boot.ts held the sheet spacer for a #f= link; html.has-selection carries it from here (or
  // nothing matched)
  html.classList.remove("has-shared-file");
  fit();

  // turned off: the page as it is without this extension (the panel's own elements go with the
  // claimed place)
  signal.addEventListener(
    "abort",
    () => {
      html.classList.remove("has-selection", "has-shared-file", "dp");
      if (selected && !isRoute(location.hash)) {
        history.replaceState(history.state, "", location.pathname + location.search);
      }
      panel.hidden = wasHidden;
      panel.style.transition = panel.style.transform = "";
    },
    { once: true },
  );

  /** selects a file, or "This folder" for null: the page marks it and the panel draws it */
  function select(row: Row | null, cause: Cause = "click") {
    if (row === selected) {
      return;
    }
    const hadSelection = selected !== null;
    selected = row;
    view.forgetPreview();

    markSelection(row, CD);
    place(row !== null);
    if (cause !== "pop") {
      hash.write(row, hadSelection);
    }
    selectionStyle.set(row ? selectedRule(row.href) : "");

    view.show();
    if (row) {
      view.preview(row);
      view.shortLink(row);
      bringIntoView(row, cause, panel);
    }
    sendEvent(SELECTION_EVENT, selectionDetail(row, cause, absoluteUrl));
  }

  /** the first panel: the file a shared #f= link names, or "This folder" */
  function showFirst() {
    const first = hash.read();
    if (!first) {
      view.show();
      return;
    }
    // a shared #f= link: select without a new history entry, and keep it in view while the page
    // around it is still building (the grid extension brings its own card in)
    select(first, "pop");
    settle(() => {
      if (selected === first && !signal.aborted) {
        reveal(first);
      }
    });
  }
});

/** the panel's frame: its bar, and its body with an empty slot (#dw, the details.top place)
 *  above the main part */
function renderFrame(panel: HTMLElement, render: PageExt["page"]["render"]) {
  render(
    panel,
    <>
      <div class="details-bar" />
      <div class="details-body">
        <div id="dw" style={reservedRoom()} />
        <div id="preview" hidden />
        <div class="details-main" />
      </div>
    </>,
  );
  panel.hidden = false;
  return {
    bar: panel.firstElementChild as HTMLElement,
    slot: panel.querySelector("#preview") as HTMLElement,
    main: panel.querySelector(".details-main") as HTMLElement,
  };
}

/** The room the extensions a visitor added took last time in the details.top place (store), kept
 *  free until they are there (details.css #dw:empty), so the panel does not move under the reader */
function reservedRoom() {
  const { CD } = window;
  const key = addedRoomKey(/^#f=./.test(location.hash) ? "file" : "folder");
  const height = CD.disabledExtensions.store ? null : CD.getStored(key);
  return height ? { "--reserved": `${Number(height)}px` } : undefined;
}

/** what the panel is drawn from and into */
interface ViewOptions {
  /** what panelContent takes, but the tab and the previews, which the view keeps */
  content: Omit<ContentOptions, "tab" | "loaded" | "previewed">;
  bar: HTMLElement;
  /** for the preview of another extension */
  slot: HTMLElement;
  main: HTMLElement;
  page: PageExt["page"];
  /** the selected file, null for "This folder" */
  selected: () => Row | null;
  signal: AbortSignal;
}

/** draws the panel: "This folder" or the selected file, on the tab picked, with its text preview
 *  and its short link once they are there, or the preview that another extension has of it */
function panelView(options: ViewOptions) {
  const { content: contentOptions, bar, slot, main, page, selected, signal } = options;
  let tab = "latest";
  // the loaded preview of a text file (or its .bin's JSON), once it is in; null when it failed
  let loaded: Preview | null | undefined;
  // counts the previews asked for: one that comes in after a newer selection is dropped
  let token = 0;
  // where the preview of another extension leads to, while there is one
  let previewed: string | undefined;
  const content = panelContent({
    ...contentOptions,
    tab: () => tab,
    loaded: () => loaded,
    previewed: () => previewed,
  });

  return { draw: () => draw(), show, pickTab, forgetPreview, preview, shortLink };

  /** fresh: a new panel, its elements as fresh as innerHTML made them (focus does not stay on the
   *  last file's buttons); else (a loaded preview, a pin) the one in place is updated */
  function draw(fresh = false) {
    const row = selected();
    const [barContent, bodyContent] = row ? content.file(row) : content.folder();
    page.render(bar, barContent, { fresh });
    page.render(main, bodyContent, { fresh });
  }

  /** each selection or tab is a new panel */
  function show() {
    const { actions, rows } = contentOptions;
    const names = rows.map(({ name }) => name);
    const action = wantsPreview() ? actions.previewFor(selected()?.name, names) : undefined;
    previewed = action?.href;
    slot.hidden = action === undefined;
    slot.style.setProperty("--height", `${action?.preview ?? 0}px`);
    draw(true);
    page.preview(action, (href) => {
      previewed = href;
      slot.hidden = href === undefined;
      draw();
    });
  }

  function pickTab(picked: string) {
    tab = picked;
    show();
  }

  /** the selection changed: a preview still on its way is for the last one */
  function forgetPreview() {
    token += 1;
    loaded = undefined;
  }

  /** loads a text preview, and draws the panel again once it is in */
  function preview(row: Row) {
    const source = previewSource(row, content.binJsonOf(row));
    if (!source) {
      return;
    }
    token += 1;
    const thisToken = token;
    const done = (result: Preview | null) => {
      if (thisToken !== token || signal.aborted) {
        return;
      }
      loaded = result;
      draw();
    };
    loadPreview(source, contentOptions.absoluteUrl)
      .then(done)
      .catch(() => done(null));
  }

  /** asks the CDN for the file's short link, and shows it if the file is still selected by then */
  async function shortLink(row: Row) {
    const { cdn } = contentOptions;
    if (!cdn.canHave(row.name, kindOf(row.name)) || cdn.linkOf(row.name)) {
      return;
    }
    await cdn.ask(row.name);
    if (cdn.linkOf(row.name) && selected() === row && !signal.aborted) {
      draw();
    }
  }
}

/** the file a text preview reads */
interface PreviewSource {
  /** a text file itself, or a .bin's .bin.json */
  file: Row;
  /** the file is a .bin's .bin.json: its objects are counted */
  isBin: boolean;
}

/** a text file reads itself and a .bin its .bin.json; other files have no text preview */
function previewSource(row: Row, binJson: Row | undefined): PreviewSource | undefined {
  if (kindOf(row.name) !== "text" && !binJson) {
    return undefined;
  }
  return { file: binJson || row, isBin: binJson !== undefined };
}

// the fetch, cache and highlighter are a chunk of their own: only text previews need them
function loadPreview({ file, isBin }: PreviewSource, absoluteUrl: (href: string) => string) {
  return import("./state/preview").then(({ preview }) =>
    preview(absoluteUrl(file.href), file.date, isBin),
  );
}

/** html.has-selection, and a hidden panel shown for this page (the choice is not saved) */
function markSelection(row: Row | null, CD: CDGlobal) {
  html.classList.toggle("has-selection", row !== null);
  if (row && !html.classList.contains("dp")) {
    showPanel(CD, true, false);
  }
}

// keyboard moves anywhere; on a phone also taps and Back/Forward, since the sheet opens over the
// lower part of the list (a #f= link on load is revealed once the page has settled: showFirst)
function bringIntoView(row: Row, cause: Cause, panel: HTMLElement) {
  const isSheet = innerWidth <= SHEET_MAX_WIDTH;
  if (isSheet) {
    panel.scrollTop = 0;
  }
  if (cause === "kb" || isSheet) {
    reveal(row, cause === "click");
  }
}

/** `cd:sel`'s detail: the selected file, null for none */
function selectionDetail(row: Row | null, cause: Cause, absoluteUrl: (href: string) => string) {
  if (!row) {
    return null;
  }
  return { name: row.name, href: row.href, url: absoluteUrl(row.href), kb: cause === "kb" };
}
