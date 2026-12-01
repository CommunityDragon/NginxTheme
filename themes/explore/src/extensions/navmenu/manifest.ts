// The menus' manifest: when their code loads.
import type { Manifest } from "../../core/ext/api";

/** Games / Projects / Links menus: one shared animated panel (the shadcn / Base UI NavigationMenu
 *  behaviour), and on phones the menu button's full-screen sheet. Activates on the first press of,
 *  or the pointer over, a menu button; until then (or when it is off) the menus are plain native
 *  popovers, so a click always works */
export default {
  name: "Menus",
  description: "The animated Games, Projects and Links menus, and the phone menu.",
  activate: [{ press: "#nav [popovertarget]" }, { hover: "#nav [popovertarget]" }],
  contributes: { places: { nav: 0, overlay: 0, "nav.after": 0 } },
} satisfies Manifest;
