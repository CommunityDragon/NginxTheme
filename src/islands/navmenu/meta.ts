import type { IslandMeta } from "../../core/islands";

// Games / Projects / Links menus: one shared animated panel (the shadcn / Base UI NavigationMenu
// behaviour). Until it loads (idle) the menus are plain native popovers, so a click always works;
// one already open then is moved into the panel.
export default { idle: () => true } satisfies IslandMeta;
