import type { IslandMeta } from "../../core/islands";

// the patch crumb's popover: fetched at idle (about 1 KB) so it is filled before it first opens
// (core places it by its real height), or on a press that comes first (pointerdown lands before
// the click opens it; mount fills it if it is open already)
export default {
  on: ".crumbs .patch",
  idle: () => !!document.querySelector(".crumbs .patch"),
} satisfies IslandMeta;
