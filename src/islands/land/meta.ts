import type { IslandMeta } from "../../core/islands";

// home, League's pages (/lol/, /lol/<channel>/) and the other games' roots (/tft/, /val/):
// the blocks under the hero, right after core
export default {
  when: (CD) =>
    CD.pt === "home" || (CD.pt === "game" && (CD.r === "lol" || !CD.seg[1])),
} satisfies IslandMeta;
