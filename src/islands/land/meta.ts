import type { IslandMeta } from "../../core/islands";

// home and League's pages (/lol/, /lol/<channel>/): the blocks under the hero, right after core
export default {
  when: (CD) => CD.pt === "home" || (CD.pt === "game" && CD.r === "lol"),
} satisfies IslandMeta;
