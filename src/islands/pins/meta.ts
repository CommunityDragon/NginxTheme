import type { IslandMeta } from "../../core/islands";

// the sidebar's "Pinned" list: wide screens only, like the side island
export default {
  idle: (CD) => CD.pt === "dir" && matchMedia("(min-width:1241px)").matches,
} satisfies IslandMeta;
