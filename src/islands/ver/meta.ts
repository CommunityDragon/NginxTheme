import type { IslandMeta } from "../../core/islands";

// version cache for the pills (cd.ver): refreshed on idle when older than 6 hours, or at once on a
// game it has no version for yet (one that went live since: /lor/)
export default {
  idle: (CD) => {
    const v = CD.get("cd.ver") || "";
    return (
      Date.now() - Number(/"at":(\d+)/.exec(v)?.[1] || 0) > 6 * 36e5 ||
      (!!CD.r && !v.includes(`"${CD.r}/`))
    );
  },
} satisfies IslandMeta;
