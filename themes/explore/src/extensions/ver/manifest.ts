// The Versions extension's manifest: when it starts.
import type { Manifest } from "../../api";

/** version cache for the pills (cd.ver): refreshed on idle when older than 6 hours, or at once on
 *  a game it has no version for yet (one that went live since) */
export default {
  name: "Versions",
  description: "Keeps the latest version numbers on the pills up to date.",
  page: true,
  start: { when: { stale: { key: "cd.ver", ms: 216e5, root: true } }, at: "idle" },
} satisfies Manifest;
