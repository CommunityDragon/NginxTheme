import type { IslandMeta } from "../../core/islands";

// Games / Projects / Links menus: one shared animated panel (the shadcn / Base UI NavigationMenu
// behaviour), and on phones the menu button's full-screen sheet. Loads at idle, or on the first
// press of the menu button (core/main.ts). Until then the menus are plain native popovers, so a
// click always works; one already open then is moved into the panel (a held phone tap opens the
// sheet instead).
export default { idle: () => true } satisfies IslandMeta;
