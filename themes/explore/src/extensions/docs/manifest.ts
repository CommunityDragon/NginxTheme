// The docs' manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** ?view=docs */
export default {
  name: "Docs",
  description: "How to use CommunityDragon's files and links.",
  activate: [{ view: "docs" }],
} satisfies Manifest;
