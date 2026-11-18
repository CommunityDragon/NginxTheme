import type { IslandMeta } from "../../core/islands";

// the left column only exists on wide screens, and only on plain folder pages
export default {
  idle: (CD) =>
    CD.pt === "dir" && !CD.vw && matchMedia("(min-width:1241px)").matches,
} satisfies IslandMeta;
