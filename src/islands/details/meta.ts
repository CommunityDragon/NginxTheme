import type { IslandMeta } from "../../core/islands";

// every plain folder listing: the "This folder" / file panel in aside#details
export default { when: (CD) => CD.pt === "dir" && !CD.vw } satisfies IslandMeta;
