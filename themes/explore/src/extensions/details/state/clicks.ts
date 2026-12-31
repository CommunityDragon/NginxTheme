// The clicks the panel takes: its own buttons (copy, pin, the latest/patch tabs, close, the panel
// toggle), the path bar's ZIP link, and a plain left click on a file in the list or grid, which
// selects it

import type { PageExt } from "../../../api";
import { t } from "../../../api";
import { PINS_EVENT, sendEvent } from "../../../lib/events";
import type { Row } from "../../../lib/rows";
import { downloadFolder } from "./folder-zip";
import { showPanel, togglePin } from "./storage";

const doc = document;

const PANEL_BUTTONS =
  "#details [data-cp],#details [data-pin],#details [data-x],#details [data-tab],.panelbtn";

const FILE_LINKS = "#list tbody a[href],#grid a[href]";

const ZIP_LINK = "#zipA";

/** what the clicks work on */
export interface ClickOptions {
  /** aborted when the extension turns off */
  signal: AbortSignal;
  CD: CDGlobal;
  toast: PageExt["toast"];
  /** the folder's rows */
  rows: Row[];
  /** the selected file, null for "This folder" */
  selected: () => Row | null;
  /** selects a file, null for "This folder" */
  select: (row: Row | null) => void;
  /** the latest/patch tab picked: a new panel */
  pickTab: (tab: string) => void;
  /** a pin changed: the panel is drawn again in place */
  redraw: () => void;
  /** clears the selection (and closes the phone's sheet) */
  close: () => void;
}

/** listens to the page's clicks: the panel's buttons, the path bar's ZIP link, and the files in the
 *  list and grid (folders, modified and middle clicks keep normal link behaviour) */
export function listenClicks(options: ClickOptions) {
  doc.addEventListener(
    "click",
    (e) => {
      const target = e.target as Element;
      const button = target.closest?.(PANEL_BUTTONS);
      const zipLink = target.closest?.(ZIP_LINK);
      if (button) {
        pressButton((button as HTMLElement).dataset, options);
      } else if (zipLink) {
        clickZip(e, zipLink, options);
      } else {
        clickFile(e, target, options);
      }
    },
    { signal: options.signal },
  );
}

/** a panel button: copy, pin, a tab, close, or else the panel's toggle (.panelbtn) */
function pressButton(data: DOMStringMap, options: ClickOptions) {
  const { CD, selected, close } = options;
  if (data.cp) {
    copy(data.cp, options.toast);
  } else if (data.pin) {
    pin(data.pin, options);
  } else if (data.tab) {
    options.pickTab(data.tab);
  } else if ("x" in data) {
    if (selected()) {
      close();
    } else {
      showPanel(CD, false);
    }
  } else {
    showPanel(CD, !doc.documentElement.classList.contains("dp"));
  }
}

function copy(text: string, toast: PageExt["toast"]) {
  navigator.clipboard?.writeText(text).then(
    () => toast(t("list.copied")),
    () => {},
  );
}

/** pins or unpins a path; the panel's pin button is drawn again in place */
function pin(path: string, { CD, toast, redraw }: ClickOptions) {
  const pinned = togglePin(CD, path);
  redraw();
  sendEvent(PINS_EVENT);
  toast(t(pinned ? "pins.on" : "pins.off"));
}

/** a plain left click on the path bar's ZIP link: says what is coming, or why it cannot be made */
async function clickZip(e: MouseEvent, link: Element, { CD, toast, signal }: ClickOptions) {
  if (!isPlainLeftClick(e)) {
    return;
  }
  e.preventDefault();
  if (link.ariaBusy === "true") {
    return;
  }

  link.ariaBusy = "true";
  toast(await downloadFolder(CD.pathname, signal));
  link.ariaBusy = null;
}

/** a plain left click on a file selects it, or clears it when it was the selected one */
function clickFile(e: MouseEvent, target: Element, { rows, selected, select }: ClickOptions) {
  if (e.defaultPrevented || !isPlainLeftClick(e)) {
    return;
  }
  const href = target.closest?.(FILE_LINKS)?.getAttribute("href");
  // folders (also "x/?C=M&O=A" on a sorted listing) navigate
  const row = href ? rows.find((candidate) => candidate.href === href) : undefined;
  if (!row || row.dir) {
    return;
  }
  e.preventDefault();
  select(selected() === row ? null : row);
}

function isPlainLeftClick(mouse: MouseEvent) {
  const isModified = mouse.metaKey || mouse.ctrlKey || mouse.shiftKey || mouse.altKey;
  return mouse.button === 0 && !isModified;
}
