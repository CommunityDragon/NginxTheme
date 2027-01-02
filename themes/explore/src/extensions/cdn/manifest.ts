// The short links of cdn.communitydragon.org: its view.
import type { Manifest } from "../../api";

/** ?view=cdn on a version of a game (lib/short-links-url.ts has the versions that have links) */
export default {
  name: "Short links",
  description:
    "Find a champion, a skin, an agent or an item by its name, and copy a short link to its pictures, sounds, 3D model or data.",
  page: true,
  contributes: {
    routes: [
      { path: "cdn", kinds: true },
      { path: "cdn/docs", query: "show=patterns" },
    ],
    places: { view: true, "view.bar": true },
    library: [
      {
        match: "^(?:(?:lol|tft)/(?:latest|pbe)|(?:val|2xko|lor)/latest)/$",
        group: "files",
        order: 30,
        links: [{ label: "tools.cdn", href: "#/cdn" }],
      },
    ],
  },
} satisfies Manifest;
