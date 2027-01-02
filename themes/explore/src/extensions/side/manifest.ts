// The Sidebar extension's manifest: its place, which says when it starts.
import type { Manifest } from "../../api";

/** the left column only exists on wide screens, on folder pages */
export default {
  name: "Sidebar",
  description: "Location and recently visited folders, on wide screens.",
  page: true,
  contributes: { places: { "side.panel": true } },
} satisfies Manifest;
