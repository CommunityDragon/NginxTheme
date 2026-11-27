import type { IslandMeta } from "../../core/islands";

// not found (404.html): the requested address, the closest folder that exists, search for it
export default {
  when: (CD) => CD.pt === "nf",
} satisfies IslandMeta;
