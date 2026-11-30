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
//   - #details #dw: an empty slot above the panel body for page widgets; this extension never touches it
//   - `cd:pins` on document after the pin button changed localStorage cd.pins (pins extension)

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

const d = document;
const h = d.documentElement;

export default async function mount(ctx: Ctx) {
  const { CD, route, toast } = ctx;
  const action = fileActions(ctx);
  const el = d.getElementById("details");
  if (!el) return;
  const panelEl = el;
  const base = location.pathname;
  const abs = (h: string) => location.origin + base + h;
  const all = await readyRows();
  const hash = selectionHash(all);
  let sel: Row | null = null;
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
    el,
  );
  el.hidden = false;
  const bar = el.firstElementChild as HTMLElement;
  const main = el.querySelector(".details-main") as HTMLElement;

  let token = 0;
  // the loaded preview of a text file (or its .bin's JSON), once it is in; null when it failed
  let loaded: Preview | null | undefined;
  const binJsonOf = (r: Row) =>
    kindOf(r.name) === "bin" ? all.find((x) => x.name === `${r.name}.json`) : undefined;
  const link = (url: string) => (
    <LinkBlock url={url} patch={route.patch} version={version} tab={tab} />
  );

  // "This folder": [bar, body]
  const folder = () => [
    <PanelBar title={t("details.folder")} pin={base} pinned={readPins().includes(base)} />,
    <FolderBody
      name={CD.segments[CD.segments.length - 1] || "/"}
      summary={folderSummary(CD, all)}
      url={location.origin + base}
      link={link(location.origin + base)}
    />,
  ];
  // one file: [bar, body]
  const file = (r: Row) => {
    const url = abs(r.href);
    const k = kindOf(r.name);
    return [
      <PanelBar
        title={t("details.file")}
        pin={base + r.href}
        pinned={readPins().includes(base + r.href)}
        open={url}
      />,
      <FileBody
        name={r.name}
        url={url}
        summary={fileSummary(CD, r, k)}
        size={CD.formatSize(r.size)}
        modified={CD.formatDate(r.date, 1)}
        action={action(r.name)}
        cdn={cdnFor(route.patch, route.prefix + r.name)}
        preview={
          <FilePreview
            kind={k}
            url={url}
            icons={/icons/i.test(route.prefix)}
            text={k === "text" || !!binJsonOf(r)}
            loaded={loaded}
            lang={CD.lang}
          />
        }
        link={link(url)}
      />,
    ];
  };
  function preview(r: Row) {
    const binJson = binJsonOf(r);
    if (kindOf(r.name) !== "text" && !binJson) return;
    const my = ++token;
    const src = binJson || r;
    const done = (v: Preview | null) => {
      if (my !== token) return;
      loaded = v;
      draw();
    };
    // the fetch, cache and highlighter are a chunk of their own: only text previews need them
    import("./state/preview")
      .then(({ preview }) => preview(abs(src.href), src.date, !!binJson))
      .then(done)
      .catch(() => done(null));
  }

  // each selection or tab is a new panel, its elements as fresh as innerHTML made them (focus does
  // not stay on the last file's buttons); a loaded preview or a pin only updates the one in place
  let gen = 0;
  const draw = () => {
    const [b, m] = sel ? file(sel) : folder();
    render(<Fragment key={gen}>{b}</Fragment>, bar);
    render(<Fragment key={gen}>{m}</Fragment>, main);
  };
  const show = () => {
    gen++;
    draw();
  };

  // ---- selection --------------------------------------------------------------------------------
  const st = d.createElement("style");
  d.head.append(st);
  function select(r: Row | null, how: "click" | "kb" | "pop" = "click") {
    if (r === sel) return;
    const had = !!sel;
    sel = r;
    token++;
    loaded = undefined;
    h.classList.toggle("sel", !!r);
    if (r && !h.classList.contains("dp")) showPanel(CD, true, false);
    if (how !== "pop") hash.write(r, had);
    st.textContent = r ? selectedRule(r.href) : "";
    show();
    if (r) preview(r);
    if (r && innerWidth <= 860) panelEl.scrollTop = 0;
    // keyboard moves anywhere; on a phone also taps and Back/Forward, since the sheet opens over
    // the lower part of the list (a #f= link on load is revealed once the page has settled, below)
    if (r && (how === "kb" || innerWidth <= 860)) reveal(r, how === "click");
    d.dispatchEvent(
      new CustomEvent("cd:sel", {
        detail: r ? { name: r.name, href: r.href, url: abs(r.href), kb: how === "kb" } : null,
      }),
    );
  }
  const close = sheet({ panel: panelEl, bar, selected: () => sel, clear: () => select(null) });

  // ---- events -----------------------------------------------------------------------------------
  d.addEventListener("click", (e) => {
    const tg = e.target as Element;
    // panel buttons
    const b = tg.closest?.(
      "#details [data-cp],#details [data-pin],#details [data-x],#details [data-tab],.panelbtn",
    );
    if (b) {
      const ds = (b as HTMLElement).dataset;
      if (ds.cp)
        navigator.clipboard?.writeText(ds.cp).then(
          () => toast(t("list.copied")),
          () => {},
        );
      else if (ds.pin) {
        const on = togglePin(CD, ds.pin);
        draw();
        d.dispatchEvent(new CustomEvent("cd:pins"));
        toast(t(on ? "pins.on" : "pins.off"));
      } else if (ds.tab) {
        tab = ds.tab;
        show();
      } else if ("x" in ds) {
        if (sel) close();
        else showPanel(CD, false);
      } else showPanel(CD, !h.classList.contains("dp"));
      return;
    }
    // file links in the list and grid
    const me = e as MouseEvent;
    if (e.defaultPrevented || me.button || me.metaKey || me.ctrlKey || me.shiftKey || me.altKey)
      return;
    const a = tg.closest?.("#list tbody a[href],#grid a[href]");
    const href = a?.getAttribute("href");
    // folders (also "x/?C=M&O=A" on a sorted listing) navigate
    const r = href ? all.find((x) => x.href === href) : undefined;
    if (!r || r.dir) return;
    e.preventDefault();
    select(sel === r ? null : r);
  });
  addEventListener("popstate", () => {
    hash.popped();
    select(hash.read(), "pop");
  });
  listenKeys({
    selected: () => sel,
    select: (r) => select(r, "kb"),
    close,
    open: (r) => {
      location.href = abs(r.href);
    },
  });
  // a filtered-out selection stays selected (it is still in the URL); nothing to do on cd:filter

  stickToolbar();

  const first = hash.read();
  if (first) {
    sel = null;
    // a shared #f= link: select without a new history entry, and keep it in view while the page
    // around it is still building (the grid extension brings its own card in)
    select(first, "pop");
    settle(() => sel === first && reveal(first));
  } else show();
  // boot.ts held the sheet spacer for a #f= link; html.sel carries it from here (or nothing matched)
  h.classList.remove("fsel");
  fit();
}
