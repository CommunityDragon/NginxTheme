// Champions, items, runes and augments with their real numbers: its view, and the button to it.
import type { Manifest } from "../../api";

/** ?view=numbers on the test server and every patch since 11.1, &champion=ahri for a champion */
export default {
  name: "Champions and items",
  description:
    "Every champion, item, rune and augment of League of Legends with its numbers, worked out for any level and items.",
  page: true,
  contributes: {
    routes: [
      { path: "champions", games: ["lol"], thing: "champion" },
      { path: "items", games: ["lol"], query: "show=items", thing: "item" },
      { path: "runes", games: ["lol"], query: "show=runes", thing: "rune" },
      { path: "augments", games: ["lol"], query: "show=augments", thing: "augment" },
      { path: "units", games: ["lol"], query: "show=units", thing: "unit" },
    ],
    places: { view: true, "view.bar": true },
    library: [
      {
        match: "^lol/(?:latest|pbe|1[1-9]\\.\\d+|[2-9]\\d\\.\\d+)/$",
        group: "play",
        order: 10,
        links: [
          { label: "champions", href: "#/champions" },
          { label: "items", href: "#/items" },
          { label: "runes", href: "#/runes" },
          { label: "augments", href: "#/augments" },
          { label: "units", href: "#/units" },
        ],
      },
    ],
  },
} satisfies Manifest;
