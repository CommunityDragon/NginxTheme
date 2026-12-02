// The docs' manifest: its view and where it puts things.
import type { Manifest } from "../../api";

/** ?view=docs */
export default {
  name: "Docs",
  description: "How to use CommunityDragon's files and links.",
  page: true,
  contributes: { view: true, places: { "view.center": true, "view.side": true } },
} satisfies Manifest;
