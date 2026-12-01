// The clicks the panel takes: its own buttons (copy, pin, the latest/patch tabs, close, the panel
// toggle), and a plain left click on a file in the list or grid, which selects it

import type { Ctx } from "../../../core/ext/api";
import { t } from "../../../core/i18n";
import { PINS_EVENT, sendEvent } from "../../../lib/events";
import type { Row } from "../../../lib/rows";
import { showPanel, togglePin } from "./storage";

const doc = document;

/** what the clicks work on */
export interface ClickOptions {
  CD: CDGlobal;
  toast: Ctx["toast"];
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

/** listens to the page's clicks: the panel's buttons, and the files in the list and grid (folders,
 *  modified and middle clicks keep normal link behaviour) */
export function listenClicks({
  CD,
  toast,
  rows,
  selected,
  select,
  pickTab,
  redraw,
  close,
}: ClickOptions) {
  const html = doc.documentElement;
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
        redraw();
        sendEvent(PINS_EVENT);
        toast(t(pinned ? "pins.on" : "pins.off"));
      } else if (data.tab) pickTab(data.tab);
      else if ("x" in data) {
        if (selected()) close();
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
    select(selected() === row ? null : row);
  });
}
