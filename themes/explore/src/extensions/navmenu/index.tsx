// Nav menus as one NavigationMenu, after shadcn's navigation-menu (Base UI): the panels
// (#gpop, #tpop, #ppop, #lpop) move into one shared popup under the nav. Opening scales it in from the
// trigger; moving to another trigger slides its width, height and position over, while the old
// panel slides out one way and the new one in from the other, by trigger order. Opens on hover
// (mouse) or click, closes on leave, outside press or Esc; arrows and Tab move through it.
// Plain DOM, no Preact: the panels are already in the page. The CSS is inlined into this chunk
// (one file fewer in core's preload map, which is on the critical path).
//
// The setup does, in order:
// 1. the CSS (ext.page.style) and the nav (claimed: this owns it while on);
// 2. the shared popup (overlay) with the panels moved into it, the current game marked in it, and
//    the tools and the extra links;
// 3. the desktop panel, the sheet's history entry and the phone menu;
// 4. the panel's input: hover, clicks and keys;
// 5. the first open: the panel a native popover had open, else the phone's sheet built ahead, or
//    the panel of a trigger already under the pointer.
// Turned off, the menus are native popovers again, as the page loaded them (state/popup.ts,
// state/phone-menu.ts and the listeners undo themselves on ext.signal).
import { defineExtension } from "../../api";
import type manifest from "./manifest";
import css from "./navmenu.css?inline";
import { addExtraLinks } from "./state/extra-links";
import { desktopPanel } from "./state/panel";
import { panelInput } from "./state/panel-input";
import { phoneMenu } from "./state/phone-menu";
import { markCurrentGame, sharedPopup } from "./state/popup";
import { sheetHistory } from "./state/sheet-history";
import { addTools } from "./state/tools";

/** turns the nav's menus into one animated panel, and the phone's sheet */
export default defineExtension<typeof manifest>((ext) => {
  const doc = document;
  ext.page.style(css);
  const nav = ext.page.claim("nav");

  const phone = matchMedia("(max-width:860px)");
  // search's full-screen palette
  const fullScreenSearch = matchMedia("(max-width:640px),(max-height:480px)");
  // the press that activated this was held by core and is replayed on its button once this returns,
  // so the button's own click handler (state/panel-input) opens the panel (or, on a phone, the
  // sheet)
  const menuButton = doc.getElementById("projBtn");

  const popup = sharedPopup(ext, nav, menuButton, phone);
  markCurrentGame(ext.signal);
  addTools(ext.signal);
  addExtraLinks(ext.signal);
  window.CD?.translateTree?.(popup.popup);

  const panel = desktopPanel(popup);
  // the sheet's toggle, bound once the menu below exists (popstate only runs it later)
  const entry = sheetHistory(phone, (open) => menu.toggle(open), ext.signal);
  const menu = phoneMenu({
    ext,
    menuButton,
    phone,
    fullScreenSearch,
    entry,
    hidePanel: () => panel.hide(),
  });
  const openHovered = panelInput({
    popup,
    panel,
    menuButton,
    phone,
    toggle: menu.toggle,
    signal: ext.signal,
  });
  ext.signal.addEventListener("abort", panel.dispose, { once: true });

  if (popup.reopen >= 0) {
    panel.show(popup.reopen);
  }
  // on a phone, build the (hidden) sheet ahead, so the first tap only has to show it
  else if (phone.matches) {
    menu.prebuild();
  } else if (matchMedia("(hover:hover)").matches) {
    openHovered();
  }
});
