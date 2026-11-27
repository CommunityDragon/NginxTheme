import type { IslandMeta } from "../../core/islands";

// the left column only exists on wide screens, on folder pages; its Location and Recent stay under
// every view (CD.vw: ?view=, ?bin= or a path view), which only drops the details panel (details/meta)
export default {
  idle: (CD) => CD.pt === "dir" && matchMedia("(min-width:1241px)").matches,
} satisfies IslandMeta;
