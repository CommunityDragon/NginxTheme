// The menus' manifest: their trigger and where they put things.
import type { Manifest } from "../../api";

/** Games / Tools / Projects / Links menus: one shared animated panel (the shadcn / Base UI NavigationMenu
 *  behaviour), and on phones the menu button's full-screen sheet. Starts on the first press of, or
 *  the pointer over, a menu button (the nav.menu trigger); until then (or when it is off) the
 *  menus are plain native popovers, so a click always works */
export default {
  name: "Menus",
  description: "The animated Games, Tools, Projects and Links menus, and the phone menu.",
  page: true,
  contributes: {
    triggers: { "nav.menu": true },
    places: { nav: true, overlay: true, "nav.after": true },
  },
} satisfies Manifest;
