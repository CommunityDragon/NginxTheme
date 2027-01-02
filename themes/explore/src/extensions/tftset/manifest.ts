// Teamfight Tactics' champions, traits, items and augments with their real numbers, and the odds of its
// shop: the view, and the button to it.
import type { Manifest } from "../../api";

/** the versions the server writes them for: 18.7, and all from 19.1 on (lib/tft-set.ts has them too) */
const VERSIONS = "(?:latest|pbe|18\\.7|(?:19|[2-9]\\d)\\.\\d+)";
/** and the patches of League it was a part of, 10.19 to 16.16 (lib/tft-old-sets.ts) */
const LEAGUE_PATCHES = "(?:10\\.(?:19|2\\d)|1[1-5]\\.\\d+|16\\.(?:\\d|1[0-6]))";

/** ?view=tftset on a version of Teamfight Tactics or an old patch of League, &champion=elise for a champion */
export default {
  name: "TFT champions and traits",
  description:
    "Every champion, trait, item and augment of the Teamfight Tactics set with its numbers for each star.",
  page: true,
  contributes: {
    routes: [
      { path: "champions", games: ["tft"], thing: "champion" },
      { path: "traits", games: ["tft"], query: "show=traits", thing: "trait" },
      { path: "items", games: ["tft"], query: "show=items", thing: "item" },
      { path: "augments", games: ["tft"], query: "show=augments", thing: "augment" },
      { path: "shop", games: ["tft"], query: "show=shop" },
      { path: "tft/champions", games: ["lol"], thing: "champion" },
      { path: "tft/traits", games: ["lol"], query: "show=traits", thing: "trait" },
      { path: "tft/items", games: ["lol"], query: "show=items", thing: "item" },
      { path: "tft/augments", games: ["lol"], query: "show=augments", thing: "augment" },
      { path: "tft/shop", games: ["lol"], query: "show=shop" },
    ],
    places: { view: true, "view.bar": true },
    library: [
      {
        match: `^tft/${VERSIONS}/$`,
        group: "play",
        order: 10,
        links: [
          { label: "champions", href: "#/champions" },
          { label: "traits", href: "#/traits" },
          { label: "items", href: "#/items" },
          { label: "augments", href: "#/augments" },
          { label: "shop", href: "#/shop" },
        ],
      },
      {
        match: `^lol/${LEAGUE_PATCHES}/$`,
        group: "play",
        order: 10,
        links: [
          { label: "champions", href: "#/tft/champions" },
          { label: "traits", href: "#/tft/traits" },
          { label: "items", href: "#/tft/items" },
          { label: "augments", href: "#/tft/augments" },
          { label: "shop", href: "#/tft/shop" },
        ],
      },
    ],
  },
} satisfies Manifest;
