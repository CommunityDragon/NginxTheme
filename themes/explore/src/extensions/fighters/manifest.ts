// 2XKO's fighters with their moves, their skins and everything players collect: its view, and the button to
// it.
import type { Manifest } from "../../api";

/** ?view=fighters on a version of 2XKO, &fighter=ahri for a fighter (lib/two-xko.ts has the versions too) */
export default {
  name: "2XKO fighters",
  description:
    "Every fighter of 2XKO with their moves and a video of each, their skins, and everything players collect.",
  page: true,
  contributes: {
    routes: [
      { path: "fighters", games: ["2xko"], thing: "fighter" },
      { path: "fuses", games: ["2xko"], query: "show=fuses", thing: "fuse" },
      { path: "skins", games: ["2xko"], query: "show=skins", thing: "skin" },
      { path: "collectibles", games: ["2xko"], query: "show=collectibles" },
      { path: "stickers", games: ["2xko"], query: "show=stickers", thing: "sticker" },
      { path: "cards", games: ["2xko"], query: "show=cards", thing: "card" },
      { path: "avatar", games: ["2xko"], query: "show=avatar", thing: "clothes" },
      { path: "titles", games: ["2xko"], query: "show=titles", thing: "title" },
      { path: "taunts", games: ["2xko"], query: "show=taunts", thing: "taunt" },
      { path: "emotes", games: ["2xko"], query: "show=emotes", thing: "emote" },
      { path: "finishers", games: ["2xko"], query: "show=finishers", thing: "finisher" },
      { path: "stages", games: ["2xko"], query: "show=stages", thing: "stage" },
    ],
    places: { view: true, "view.bar": true },
    library: [
      {
        match: "^2xko/(?:latest|\\d+\\.\\d+\\.\\d+)/$",
        group: "play",
        order: 10,
        links: [
          { label: "fighters", href: "#/fighters" },
          { label: "fuses", href: "#/fuses" },
        ],
      },
      {
        match: "^2xko/(?:latest|\\d+\\.\\d+\\.\\d+)/$",
        group: "collect",
        order: 10,
        links: [
          { label: "skins", href: "#/skins" },
          { label: "cards", href: "#/cards" },
          { label: "stickers", href: "#/stickers" },
          { label: "avatar", href: "#/avatar" },
          { label: "titles", href: "#/titles" },
          { label: "emotes", href: "#/emotes" },
          { label: "taunts", href: "#/taunts" },
          { label: "finishers", href: "#/finishers" },
          { label: "stages", href: "#/stages" },
        ],
      },
    ],
  },
} satisfies Manifest;
