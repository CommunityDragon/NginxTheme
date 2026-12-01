// The Pinned extension's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** the sidebar's "Pinned" list: wide screens only, like the side extension */
export default {
  name: "Pinned",
  description: "Folders and files you pinned, in the sidebar.",
  activate: [{ page: "dir", minWidth: 1241, at: "idle" }],
  live: true,
  contributes: { places: { side: 50 } },
} satisfies Manifest;
