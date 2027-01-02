// Legends of Runeterra's cards, everything of The Path of Champions and what players collect besides: its
// view, and the button to it.
import type { Manifest } from "../../api";

/** the versions the server writes them for: all from 1.11.18 on (lib/runeterra.ts has them too) */
const VERSIONS = "(?:latest|1\\.1[1-9]\\.\\d+|[2-9]\\.\\d+\\.\\d+|\\d{2,}\\.\\d+\\.\\d+)";

/** ?view=cards on a version of Legends of Runeterra, &card=01DE012 for a card */
export default {
  name: "Runeterra cards",
  description:
    "Every card of Legends of Runeterra, the champions, relics, powers, items and adventures of The Path of Champions, and all guardians, boards, card backs, emotes and icons.",
  page: true,
  contributes: {
    routes: [
      { path: "cards", games: ["lor"], thing: "card" },
      { path: "champions", games: ["lor"], query: "show=champions", thing: "champion" },
      { path: "relics", games: ["lor"], query: "show=relics", thing: "relic" },
      { path: "powers", games: ["lor"], query: "show=powers", thing: "power" },
      { path: "items", games: ["lor"], query: "show=items", thing: "item" },
      { path: "adventures", games: ["lor"], query: "show=adventures", thing: "adventure" },
      { path: "collection", games: ["lor"], query: "show=collection" },
      { path: "guardians", games: ["lor"], query: "show=guardians", thing: "guardian" },
      { path: "boards", games: ["lor"], query: "show=boards", thing: "board" },
      { path: "cardbacks", games: ["lor"], query: "show=cardbacks", thing: "cardback" },
      { path: "emotes", games: ["lor"], query: "show=emotes", thing: "emote" },
      { path: "icons", games: ["lor"], query: "show=icons", thing: "icon" },
    ],
    places: { view: true, "view.bar": true },
    library: [
      {
        match: `^lor/${VERSIONS}/$`,
        group: "play",
        order: 10,
        links: [
          { label: "cards", href: "#/cards" },
          { label: "champions", href: "#/champions" },
          { label: "relics", href: "#/relics" },
          { label: "powers", href: "#/powers" },
          { label: "items", href: "#/items" },
          { label: "adventures", href: "#/adventures" },
        ],
      },
      {
        match: `^lor/${VERSIONS}/$`,
        group: "collect",
        order: 10,
        links: [
          { label: "guardians", href: "#/guardians" },
          { label: "boards", href: "#/boards" },
          { label: "cardbacks", href: "#/cardbacks" },
          { label: "emotes", href: "#/emotes" },
          { label: "icons", href: "#/icons" },
        ],
      },
    ],
  },
} satisfies Manifest;
