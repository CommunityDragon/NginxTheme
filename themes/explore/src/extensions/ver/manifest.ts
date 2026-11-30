// The Versions extension's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** version cache for the pills (cd.ver): refreshed on idle when older than 6 hours, or at once on
 *  a game it has no version for yet (one that went live since) */
export default {
  name: "Versions",
  description: "Keeps the latest version numbers on the pills up to date.",
  activate: [{ stale: { key: "cd.ver", ms: 216e5, root: true }, at: "idle" }],
} satisfies Manifest;
