import type { IslandMeta } from "../../core/islands";

// any listing: long file names are fitted (names.ts); over 3000 rows (html.big, set by CD.e) it is
// also windowed
export default { when: (CD) => CD.n > 0 } satisfies IslandMeta;
