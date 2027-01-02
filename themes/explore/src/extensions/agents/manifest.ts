// VALORANT's agents with their abilities, all weapon skins and everything else players collect: its view, and
// the button to it.
import type { Manifest } from "../../api";

/** ?view=agents on a version of VALORANT, &agent=wushu for an agent (lib/valorant.ts has the versions too) */
export default {
  name: "VALORANT agents and skins",
  description:
    "Every agent of VALORANT with their abilities, all weapon skins with their levels and colours, and everything players collect.",
  page: true,
  contributes: {
    routes: [
      { path: "agents", games: ["val"], thing: "agent" },
      { path: "skins", games: ["val"], query: "show=skins", thing: "skin" },
      { path: "weapons", games: ["val"], query: "show=weapons", thing: "weapon" },
      { path: "themes", games: ["val"], query: "show=themes", thing: "theme" },
      { path: "bundles", games: ["val"], query: "show=bundles", thing: "bundle" },
      { path: "passes", games: ["val"], query: "show=passes", thing: "pass" },
      { path: "cards", games: ["val"], query: "show=cards", thing: "card" },
      { path: "sprays", games: ["val"], query: "show=sprays", thing: "spray" },
      { path: "buddies", games: ["val"], query: "show=buddies", thing: "buddy" },
      { path: "titles", games: ["val"], query: "show=titles", thing: "title" },
      { path: "borders", games: ["val"], query: "show=borders", thing: "border" },
      { path: "flex", games: ["val"], query: "show=flex", thing: "flex" },
      { path: "maps", games: ["val"], query: "show=maps", thing: "map" },
      { path: "modes", games: ["val"], query: "show=modes", thing: "mode" },
      { path: "ranks", games: ["val"], query: "show=ranks", thing: "rank" },
      { path: "seasons", games: ["val"], query: "show=seasons", thing: "season" },
      { path: "events", games: ["val"], query: "show=events", thing: "event" },
      { path: "shields", games: ["val"], query: "show=shields", thing: "shield" },
      { path: "currencies", games: ["val"], query: "show=currencies", thing: "currency" },
      { path: "patches", games: ["val"], query: "show=patches", thing: "patch" },
      { path: "missions", games: ["val"], query: "show=missions" },
      { path: "rules", games: ["val"], query: "show=rules" },
      { path: "numbers", games: ["val"], query: "show=numbers" },
      { path: "collection", games: ["val"], query: "show=collection" },
      { path: "world", games: ["val"], query: "show=world" },
    ],
    places: { view: true, "view.bar": true },
    library: [
      {
        match: "^val/(?:latest|(?!11\\.00\\.00\\.3635925/)\\d+\\.\\d+\\.\\d+\\.\\d+)/$",
        group: "play",
        order: 10,
        links: [
          { label: "agents", href: "#/agents" },
          { label: "weapons", href: "#/weapons" },
          { label: "numbers", href: "#/numbers" },
          { label: "maps", href: "#/maps" },
          { label: "modes", href: "#/modes" },
          { label: "rules", href: "#/rules" },
          { label: "ranks", href: "#/ranks" },
          { label: "missions", href: "#/missions" },
        ],
      },
      {
        match: "^val/(?:latest|(?!11\\.00\\.00\\.3635925/)\\d+\\.\\d+\\.\\d+\\.\\d+)/$",
        group: "collect",
        order: 10,
        links: [
          { label: "skins", href: "#/skins" },
          { label: "themes", href: "#/themes" },
          { label: "bundles", href: "#/bundles" },
          { label: "passes", href: "#/passes" },
          { label: "cards", href: "#/cards" },
          { label: "sprays", href: "#/sprays" },
          { label: "buddies", href: "#/buddies" },
          { label: "titles", href: "#/titles" },
          { label: "borders", href: "#/borders" },
          { label: "flex", href: "#/flex" },
        ],
      },
    ],
  },
} satisfies Manifest;
