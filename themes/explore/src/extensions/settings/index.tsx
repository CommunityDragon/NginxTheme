// Settings sheet: theme, language, row density, header art, and the extension switches. Everything
// is stored in localStorage (cd.theme, cd.lang, cd.prefs, cd.ext) and read by the inline boot
// script, so the next page load paints with it from the first frame. Changes apply live by toggling
// the same <html> classes; an extension switch applies at once only if the extension can undo
// itself.
// @preact/signals: a component that reads a signal redraws when it changes (the extension list).
import "@preact/signals";
import { render } from "preact";
import type { Ctx } from "../../core/ext/api";
import { SettingsSheet } from "./components/settings-sheet";
import "./sheet.css";
import { sheetDrag } from "./state/drag";
import { sheetSlide } from "./state/slide";

export default function mount(ctx: Ctx) {
  const d = document;
  const dlg = d.createElement("dialog");
  dlg.id = "sheet";
  dlg.className = "glass";
  // focus lands on the sheet itself, not on its X (which would show a ring after a tap)
  dlg.tabIndex = -1;
  dlg.setAttribute("aria-labelledby", "sheetT");
  d.body.append(dlg);
  const slide = sheetSlide(dlg);
  sheetDrag(dlg, slide);
  let n = 0;
  // drawn afresh each time, from what is stored now
  const open = () =>
    slide.open(() => render(<SettingsSheet key={++n} ctx={ctx} close={slide.close} />, dlg));
  // the press that activated this is replayed on its button (core/ext/host.ts) and opens it
  for (const b of d.querySelectorAll('[data-set=""]')) b.addEventListener("click", open);
}
