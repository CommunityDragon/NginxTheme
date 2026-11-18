import type { IslandMeta } from "../../core/islands";

// the patch crumb's popover: filled on first press (pointerdown lands before the click opens it)
export default { on: ".crumbs .patch" } satisfies IslandMeta;
