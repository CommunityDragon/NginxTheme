// Settings sheet: theme, language, row density, header art, and the extension switches. Everything
// is stored in localStorage (cd.theme, cd.lang, cd.prefs, cd.ext) and read by the inline boot
// script, so the next page load paints with it from the first frame. Changes apply live by toggling
// the same <html> classes; an extension switch applies at once only if the extension can undo
// itself.
// @preact/signals: a component that reads a signal redraws when it changes (the extension list).
//
// mount() sets up, in order:
// 1. the <dialog id=sheet>, appended to the body;
// 2. its slide in and out (state/slide.ts) and, on phones, its drag down (state/drag.ts);
// 3. a click on any gear (a bare data-set) draws the sheet afresh and opens it.
import "@preact/signals";
import { render } from "preact";
import type { Ctx } from "../../core/ext/api";
import { SettingsSheet } from "./components/SettingsSheet";
import "./sheet.css";
import { sheetDrag } from "./state/drag";
import { sheetSlide } from "./state/slide";

/** the settings sheet, opened by the gear buttons */
export default function mount(ctx: Ctx) {
  const doc = document;
  const dialog = doc.createElement("dialog");
  dialog.id = "sheet";
  dialog.className = "glass";
  // focus lands on the sheet itself, not on its X (which would show a ring after a tap)
  dialog.tabIndex = -1;
  dialog.setAttribute("aria-labelledby", "sheetT");
  doc.body.append(dialog);

  const slide = sheetSlide(dialog);
  sheetDrag(dialog, slide);

  let drawCount = 0;
  // drawn afresh each time, from what is stored now
  const open = () =>
    slide.open(() => {
      drawCount += 1;
      render(<SettingsSheet key={drawCount} ctx={ctx} close={slide.close} />, dialog);
    });
  // the press that activated this is replayed on its button (core/ext/host.ts) and opens it
  for (const button of doc.querySelectorAll('[data-set=""]')) {
    button.addEventListener("click", open);
  }
}
