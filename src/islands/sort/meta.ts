import type { IslandMeta } from "../../core/islands";

// the listing's column heads sort in place; until this loads they are nginx's plain sort links
export default { idle: (CD) => CD.pt === "dir" } satisfies IslandMeta;
