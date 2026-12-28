// Settings sheet: theme, language, row density, header art, and the extension switches. Everything
// is stored in localStorage (cd.theme, cd.lang, cd.prefs, cd.ext) and read by the inline boot
// script, so the next page load paints with it from the first frame. Changes apply live by toggling
// the same <html> classes; turning an extension off applies at once, turning one on with the next
// page.
// @preact/signals: a component that reads a signal redraws when it changes (the extension list).
//
// The setup, in order:
// 1. the <dialog id=sheet>, an overlay box;
// 2. its slide in and out (state/slide.ts) and, on phones, its drag down (state/drag.ts);
// 3. a click on any gear (the settings.button trigger) draws the sheet afresh and opens it.
import "@preact/signals";
import { defineExtension } from "../../api";
import { SettingsSheet } from "./components/SettingsSheet";
import type manifest from "./manifest";
import "../../styles/toggle-switch.css";
import "./sheet.css";
import { sheetDrag } from "./state/drag";
import { sheetSlide } from "./state/slide";

/** the settings sheet, opened by the gear buttons */
export default defineExtension<typeof manifest>((ext) => {
  const dialog = ext.page.mount("overlay", { tag: "dialog", id: "sheet", class: "glass" });
  // focus lands on the sheet itself, not on its X (which would show a ring after a tap)
  dialog.tabIndex = -1;
  dialog.setAttribute("aria-labelledby", "sheetT");

  const slide = sheetSlide(dialog);
  sheetDrag(dialog, slide);

  // drawn afresh each time, from what is stored now; the press that started this is replayed on
  // its button (core/ext/host.ts) and opens it too
  const open = () =>
    slide.open(() =>
      ext.page.render(dialog, <SettingsSheet ext={ext} close={slide.close} />, { fresh: true }),
    );
  return { triggers: { "settings.button": open } };
});
