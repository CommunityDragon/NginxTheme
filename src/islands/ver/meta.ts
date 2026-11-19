import type { IslandMeta } from "../../core/islands";

// version cache for the pills (cd.ver): refreshed on idle when older than 6 hours
export default {
  idle: (CD) =>
    Date.now() - Number(/"at":(\d+)/.exec(CD.get("cd.ver") || "")?.[1] || 0) >
    6 * 36e5,
} satisfies IslandMeta;
