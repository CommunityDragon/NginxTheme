import type { IslandMeta } from "../../core/islands";

// over 3000 rows (html.big, set by CD.e) the listing is windowed
export default { when: (CD) => CD.big } satisfies IslandMeta;
