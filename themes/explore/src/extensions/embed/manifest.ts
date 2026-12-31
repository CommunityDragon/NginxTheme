// The manifest of the sheet that hands out the line of HTML for a 3D view: the button that opens it.
import type { Manifest } from "../../api";

/** the Embed button of the 3D views (components/EmbedChip.tsx) */
export default {
  name: "Embed",
  description: "Gives the line of HTML that shows a 3D view on another page.",
  page: true,
  contributes: { triggers: { "embed.button": true }, places: { overlay: true } },
} satisfies Manifest;
