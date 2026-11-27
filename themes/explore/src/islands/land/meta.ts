import type { IslandMeta } from "../../core/islands";

// home and every game's root (/lol/, /tft/, /val/): the blocks under the hero, right after core.
// A channel folder (/lol/latest/) is hero, then the listing, in every game
export default {
  when: (CD) => CD.pt === "home" || (CD.pt === "game" && !CD.seg[1]),
} satisfies IslandMeta;
