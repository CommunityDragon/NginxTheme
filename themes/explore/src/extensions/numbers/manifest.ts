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
    folderActions: [
      {
        match: "^lol/(?:latest|pbe|1[1-9]\\.\\d+|[2-9]\\d\\.\\d+)/$",
        label: "tools.numbers",
        en: "Champions and items",
        icon: "sword",
        href: "?view=numbers",
      },
    ],
  },
} satisfies Manifest;
