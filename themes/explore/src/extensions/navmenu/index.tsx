// Nav menus as one NavigationMenu, after shadcn's navigation-menu (Base UI): the three panels
// (#gpop, #ppop, #lpop) move into one shared popup under the nav. Opening scales it in from the
// trigger; moving to another trigger slides its width, height and position over, while the old
// panel slides out one way and the new one in from the other, by trigger order. Opens on hover
// (mouse) or click, closes on leave, outside press or Esc; arrows and Tab move through it.
// Plain DOM, no Preact: the panels are already in the page. The CSS is inlined into this chunk
// (one file fewer in core's preload map, which is on the critical path).
import type { Ctx } from "../../core/ext/api";
import css from "./navmenu.css?inline";
import { addExtraLinks } from "./state/extra-links";
import { desktopPanel } from "./state/panel";
import { panelInput } from "./state/panel-input";
import { phoneMenu } from "./state/phone-menu";
import { markCurrentGame, sharedPopup } from "./state/popup";
import { sheetHistory } from "./state/sheet-history";

export default function mount(ctx: Ctx) {
  const d = document;
  const nav = d.getElementById("nav");
  if (!nav || nav.dataset.nm) return;
  nav.dataset.nm = "1";
  const sty = d.createElement("style");
  sty.textContent = css;
  d.head.append(sty);

  const phone = matchMedia("(max-width:860px)");
  const full = matchMedia("(max-width:640px),(max-height:480px)"); // search's full-screen palette
  // the press that activated this was held by core and is replayed on its button once this returns,
  // so the button's own click handler (state/panel-input) opens the panel (or, on a phone, the
  // sheet)
  const pj = d.getElementById("projBtn");

  const popup = sharedPopup(nav, pj, phone);
  markCurrentGame();
  addExtraLinks();
  window.CD?.translateTree?.(popup.popup);

  const panel = desktopPanel(popup);
  // the sheet's toggle, bound once the menu below exists (popstate only runs it later)
  const entry = sheetHistory(phone, (on) => menu.toggle(on));
  const menu = phoneMenu({ ctx, nav, pj, phone, full, entry, hidePanel: () => panel.hide() });
  const openHovered = panelInput({ popup, panel, pj, phone, toggle: menu.toggle });

  if (popup.reopen >= 0) panel.show(popup.reopen);
  // on a phone, build the (hidden) sheet ahead, so the first tap only has to show it
  else if (phone.matches) menu.prebuild();
  else if (matchMedia("(hover:hover)").matches) openHovered();
}
