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
    view: true,
    places: { "view.center": true },
    library: [
      {
        match: `^lor/${VERSIONS}/$`,
        group: "play",
        order: 10,
        links: [
          { label: "cards", href: "?view=cards" },
          { label: "champions", href: "?view=cards&show=champions" },
          { label: "relics", href: "?view=cards&show=relics" },
          { label: "powers", href: "?view=cards&show=powers" },
          { label: "items", href: "?view=cards&show=items" },
          { label: "adventures", href: "?view=cards&show=adventures" },
        ],
      },
      {
        match: `^lor/${VERSIONS}/$`,
        group: "collect",
        order: 10,
        links: [
          { label: "guardians", href: "?view=cards&show=guardians" },
          { label: "boards", href: "?view=cards&show=boards" },
          { label: "cardbacks", href: "?view=cards&show=cardbacks" },
          { label: "emotes", href: "?view=cards&show=emotes" },
          { label: "icons", href: "?view=cards&show=icons" },
        ],
      },
    ],
  },
} satisfies Manifest;
