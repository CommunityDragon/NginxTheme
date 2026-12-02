// The Pinned extension's manifest: its place, which says when it starts.
import type { Manifest } from "../../api";

/** the sidebar's "Pinned" list: wide screens only, like the side extension */
export default {
  name: "Pinned",
  description: "Folders and files you pinned, in the sidebar.",
  page: true,
  contributes: { places: { side: true } },
} satisfies Manifest;
