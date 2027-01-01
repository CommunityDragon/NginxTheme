// The search inside files: its view and where it puts things.
import type { Manifest } from "../../api";

/** ?view=inside&q=<text> */
export default {
  name: "Search inside files",
  description:
    "Finds text in files from each game’s latest patch and from the PBE for League and Teamfight Tactics.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    library: [
      {
        match: "^(?:(?:lol|tft)/(?:latest|pbe)|(?:val|2xko|lor)/latest)/$",
        group: "files",
        order: 10,
        links: [
          { label: "tools.inside", href: "?view=inside" },
        ],
      },
    ],
  },
} satisfies Manifest;
