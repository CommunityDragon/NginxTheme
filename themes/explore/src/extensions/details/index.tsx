// Details panel (aside#details) for plain folder pages: "This folder" when nothing is selected, a
// file's preview, links and facts when one is. The bar and body are Preact markup; selection, keys
// and the phone sheet are plain DOM.
//
// Selection: a plain left click on a file in the list or grid selects it (folders navigate; any
// modifier or middle click keeps normal link behaviour). It lives in the URL hash (#f=<name>), so
// Back clears it and a link to it opens with it selected. Arrow keys move it, Enter opens the raw
// file, Esc closes. At <=860px a selection turns the panel into a bottom sheet (html.sel).
//
// For other extensions (documented in ARCHITECTURE.md):
//   - `cd:sel` on document, detail {name, href, url, kb} | null, after each selection change
//   - #details #dw: an empty slot above the panel body for page widgets; this extension never
//     touches it
//   - `cd:pins` on document after the pin button changed localStorage cd.pins (pins extension)
//
// mount() sets up, in order:
// 1. the panel's bar and body in aside#details;
// 2. drawing: "This folder" or the selected file, and its text preview once it is loaded;
// 3. selection: the row's highlight, the URL hash, `cd:sel` and the phone's sheet;
// 4. the events: panel buttons and file links (clicks), Back / Forward, and the keys;
// 5. the phone's sticky folder toolbar;
// 6. the first panel: the file a #f= link names, or "This folder".

import { Fragment, render } from "preact";
import type { Ctx } from "../../core/ext/api";
import { t } from "../../core/i18n";
import { fit } from "../../lib/fit";
import { kindOf, type Row, readyRows, settle } from "../../lib/rows";
import { FileBody } from "./components/file-body";
import { FilePreview } from "./components/file-preview";
import { FolderBody } from "./components/folder-body";
import { LinkBlock } from "./components/link-block";
import { PanelBar } from "./components/panel-bar";
import { cdnFor } from "./state/cdn-link";
import { fileActions } from "./state/file-actions";
import { selectedRule, selectionHash } from "./state/hash";
import { listenKeys } from "./state/keys";
import type { Preview } from "./state/preview";
import { reveal } from "./state/reveal";
import { sheet } from "./state/sheet";
import { stickToolbar } from "./state/sticky-toolbar";
import { currentVersion, readPins, showPanel, togglePin } from "./state/storage";
import { fileSummary, folderSummary } from "./state/summary";
import "./details.css";

const doc = document;
const html = doc.documentElement;

/** fills the details panel and follows the selection */
export default async function mount(ctx: Ctx) {
  const { CD, route, toast } = ctx;
  const action = fileActions(ctx);
  const detailsElement = doc.getElementById("details");
  if (!detailsElement) return;
  const panel = detailsElement;
  const base = location.pathname;
  const absoluteUrl = (href: string) => location.origin + base + href;
  const rows = await readyRows();
  const hash = selectionHash(rows);
  let selected: Row | null = null;
  let tab = "latest";
  const version = currentVersion(CD, route.patch);

  render(
    <>
      <div class="details-bar" />
      <div class="details-body">
        <div id="dw" />
        <div class="details-main" />
      </div>
    </>,
    detailsElement,
  );
  detailsElement.hidden = false;
  const bar = detailsElement.firstElementChild as HTMLElement;
  const main = detailsElement.querySelector(".details-main") as HTMLElement;

  let token = 0;
  // the loaded preview of a text file (or its .bin's JSON), once it is in; null when it failed
  let loaded: Preview | null | undefined;
  const binJsonOf = (row: Row) =>
    kindOf(row.name) === "bin"
      ? rows.find((candidate) => candidate.name === `${row.name}.json`)
      : undefined;
  const linkBlock = (url: string) => (
    <LinkBlock url={url} patch={route.patch} version={version} tab={tab} />
  );

  // "This folder": [bar, body]
  const folder = () => [
    <PanelBar title={t("details.folder")} pin={base} pinned={readPins().includes(base)} />,
    <FolderBody
      name={CD.segments[CD.segments.length - 1] || "/"}
      summary={folderSummary(CD, rows)}
      url={location.origin + base}
      link={linkBlock(location.origin + base)}
    />,
  ];
  // one file: [bar, body]
  const file = (row: Row) => {
    const url = absoluteUrl(row.href);
    const kind = kindOf(row.name);
    return [
      <PanelBar
        title={t("details.file")}
        pin={base + row.href}
        pinned={readPins().includes(base + row.href)}
        open={url}
      />,
      <FileBody
        name={row.name}
        url={url}
        summary={fileSummary(CD, row, kind)}
        size={CD.formatSize(row.size)}
        modified={CD.formatDate(row.date, 1)}
        action={action(row.name)}
        cdn={cdnFor(route.patch, route.prefix + row.name)}
        preview={
          <FilePreview
            kind={kind}
            url={url}
            icons={/icons/i.test(route.prefix)}
            text={kind === "text" || !!binJsonOf(row)}
            loaded={loaded}
            lang={CD.lang}
          />
        }
        link={linkBlock(url)}
      />,
    ];
  };
  function preview(row: Row) {
    const binJson = binJsonOf(row);
    if (kindOf(row.name) !== "text" && !binJson) return;
    const thisToken = ++token;
    const src = binJson || row;
    const done = (result: Preview | null) => {
      if (thisToken !== token) return;
      loaded = result;
      draw();
    };
    // the fetch, cache and highlighter are a chunk of their own: only text previews need them
    import("./state/preview")
      .then(({ preview }) => preview(absoluteUrl(src.href), src.date, !!binJson))
      .then(done)
      .catch(() => done(null));
  }

  // each selection or tab is a new panel, its elements as fresh as innerHTML made them (focus does
  // not stay on the last file's buttons); a loaded preview or a pin only updates the one in place
  let generation = 0;
  const draw = () => {
    const [barContent, bodyContent] = selected ? file(selected) : folder();
    render(<Fragment key={generation}>{barContent}</Fragment>, bar);
    render(<Fragment key={generation}>{bodyContent}</Fragment>, main);
  };
  const show = () => {
    generation++;
    draw();
  };

  // ---- selection --------------------------------------------------------------------------------
  const selectionStyle = doc.createElement("style");
  doc.head.append(selectionStyle);
  function select(row: Row | null, cause: "click" | "kb" | "pop" = "click") {
    if (row === selected) return;
    const hadSelection = !!selected;
    selected = row;
    token++;
    loaded = undefined;
    html.classList.toggle("sel", !!row);
    if (row && !html.classList.contains("dp")) showPanel(CD, true, false);
    if (cause !== "pop") hash.write(row, hadSelection);
    selectionStyle.textContent = row ? selectedRule(row.href) : "";
    show();
    if (row) preview(row);
    if (row && innerWidth <= 860) panel.scrollTop = 0;
    // keyboard moves anywhere; on a phone also taps and Back/Forward, since the sheet opens over
    // the lower part of the list (a #f= link on load is revealed once the page has settled, below)
    if (row && (cause === "kb" || innerWidth <= 860)) reveal(row, cause === "click");
    doc.dispatchEvent(
      new CustomEvent("cd:sel", {
        detail: row
          ? { name: row.name, href: row.href, url: absoluteUrl(row.href), kb: cause === "kb" }
          : null,
      }),
    );
  }
  const close = sheet({ panel: panel, bar, selected: () => selected, clear: () => select(null) });

  // ---- events -----------------------------------------------------------------------------------
  doc.addEventListener("click", (e) => {
    const target = e.target as Element;
    // panel buttons
    const button = target.closest?.(
      "#details [data-cp],#details [data-pin],#details [data-x],#details [data-tab],.panelbtn",
    );
    if (button) {
      const data = (button as HTMLElement).dataset;
      if (data.cp)
        navigator.clipboard?.writeText(data.cp).then(
          () => toast(t("list.copied")),
          () => {},
        );
      else if (data.pin) {
        const pinned = togglePin(CD, data.pin);
        draw();
        doc.dispatchEvent(new CustomEvent("cd:pins"));
        toast(t(pinned ? "pins.on" : "pins.off"));
      } else if (data.tab) {
        tab = data.tab;
        show();
      } else if ("x" in data) {
        if (selected) close();
        else showPanel(CD, false);
      } else showPanel(CD, !html.classList.contains("dp"));
      return;
    }
    // file links in the list and grid
    const mouse = e as MouseEvent;
    if (
      e.defaultPrevented ||
      mouse.button ||
      mouse.metaKey ||
      mouse.ctrlKey ||
      mouse.shiftKey ||
      mouse.altKey
    )
      return;
    const anchor = target.closest?.("#list tbody a[href],#grid a[href]");
    const href = anchor?.getAttribute("href");
    // folders (also "x/?C=M&O=A" on a sorted listing) navigate
    const row = href ? rows.find((candidate) => candidate.href === href) : undefined;
    if (!row || row.dir) return;
    e.preventDefault();
    select(selected === row ? null : row);
  });
  addEventListener("popstate", () => {
    hash.popped();
    select(hash.read(), "pop");
  });
  listenKeys({
    selected: () => selected,
    select: (row) => select(row, "kb"),
    close,
    open: (row) => {
      location.href = absoluteUrl(row.href);
    },
  });
  // a filtered-out selection stays selected (it is still in the URL); nothing to do on cd:filter

  stickToolbar();

  const first = hash.read();
  if (first) {
    selected = null;
    // a shared #f= link: select without a new history entry, and keep it in view while the page
    // around it is still building (the grid extension brings its own card in)
    select(first, "pop");
    settle(() => selected === first && reveal(first));
  } else show();
  // boot.ts held the sheet spacer for a #f= link; html.sel carries it from here (or nothing
  // matched)
  html.classList.remove("fsel");
  fit();
}
