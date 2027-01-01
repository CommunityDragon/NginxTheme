// Settings sheet: theme, language, row density, header art, and the extension switches. Everything
// is stored in localStorage (cd.theme, cd.lang, cd.prefs, cd.ext) and read by the inline boot
// script, so the next page load paints with it from the first frame. Changes apply live by toggling
// the same <html> classes; turning an extension off applies at once, turning one on with the next
// page. A click on any gear (the settings.button trigger) opens it.
import { defineExtension } from "../../api";
import { createSheetSwitch, forgetSheet } from "../../lib/sheet-switch";
import { SettingsSheet } from "./components/SettingsSheet";
import type manifest from "./manifest";
import "../../styles/tearsheet.css";
import "../../styles/toggle-switch.css";
import "./sheet.css";

/** the settings sheet, opened by the gear buttons */
export default defineExtension<typeof manifest>((ext) => {
  forgetSheet("settings");
  const sheet = createSheetSwitch("settings", ext.signal);
  ext.page.render("overlay", <SettingsSheet ext={ext} sheet={sheet} />);
  return { triggers: { "settings.button": sheet.open } };
});
