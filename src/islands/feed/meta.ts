import type { IslandMeta } from "../../core/islands";

// home: "Recent updates" + archive facts, right after core (they are near the fold);
// LoL landing: "Updated 2 hours ago" on the channel rows, whenever the browser is idle
export default {
  when: (CD) => CD.pt === "home",
  idle: (CD) => CD.pt === "game" && !CD.gr,
} satisfies IslandMeta;
