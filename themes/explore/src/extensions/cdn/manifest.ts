// The short links of cdn.communitydragon.org: its view.
import type { Manifest } from "../../api";

/** ?view=cdn on a version of a game (lib/short-links-url.ts has the versions that have links) */
export default {
  name: "Short links",
  description:
    "Find a champion, a skin, an agent or an item by its name, and copy a short link to its pictures, sounds, 3D model or data.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
  },
} satisfies Manifest;
