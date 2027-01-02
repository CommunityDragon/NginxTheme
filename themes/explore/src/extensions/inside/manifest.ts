// The search inside files: its view and where it puts things.
import type { Manifest } from "../../api";

/** #/inside?q=<text> */
export default {
  name: "Search inside files",
  description:
    "Finds text in files from each game’s latest patch and from the PBE for League and Teamfight Tactics.",
  page: true,
  contributes: {
    routes: [{ path: "inside" }],
    places: { view: true, "view.bar": true },
    library: [
      {
        match: "^(?:(?:lol|tft)/(?:latest|pbe)|(?:val|2xko|lor)/latest)/$",
        group: "files",
        order: 10,
        links: [{ label: "tools.inside", href: "#/inside" }],
      },
    ],
  },
} satisfies Manifest;
