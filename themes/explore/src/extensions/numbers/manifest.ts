// Champions, items, runes and augments with their real numbers: its view, and the button to it.
import type { Manifest } from "../../api";

/** ?view=numbers on the test server and every patch since 11.1, &champion=ahri for a champion */
export default {
  name: "Champions and items",
  description:
    "Every champion, item, rune and augment of League of Legends with its numbers, worked out for any level and items.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    library: [
      {
        match: "^lol/(?:latest|pbe|1[1-9]\\.\\d+|[2-9]\\d\\.\\d+)/$",
        group: "play",
        order: 10,
        links: [
          { label: "champions", href: "?view=numbers" },
          { label: "items", href: "?view=numbers&show=items" },
          { label: "runes", href: "?view=numbers&show=runes" },
          { label: "augments", href: "?view=numbers&show=augments" },
          { label: "units", href: "?view=numbers&show=units" },
        ],
      },
    ],
  },
} satisfies Manifest;
