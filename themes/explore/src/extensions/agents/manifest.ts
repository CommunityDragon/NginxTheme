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
    view: true,
    places: { "view.center": true },
    library: [
      {
        match: "^val/(?:latest|(?!11\\.00\\.00\\.3635925/)\\d+\\.\\d+\\.\\d+\\.\\d+)/$",
        group: "play",
        order: 10,
        links: [
          { label: "agents", href: "?view=agents" },
          { label: "weapons", href: "?view=agents&show=weapons" },
          { label: "numbers", href: "?view=agents&show=numbers" },
          { label: "maps", href: "?view=agents&show=maps" },
          { label: "modes", href: "?view=agents&show=modes" },
          { label: "rules", href: "?view=agents&show=rules" },
          { label: "ranks", href: "?view=agents&show=ranks" },
          { label: "missions", href: "?view=agents&show=missions" },
        ],
      },
      {
        match: "^val/(?:latest|(?!11\\.00\\.00\\.3635925/)\\d+\\.\\d+\\.\\d+\\.\\d+)/$",
        group: "collect",
        order: 10,
        links: [
          { label: "skins", href: "?view=agents&show=skins" },
          { label: "themes", href: "?view=agents&show=themes" },
          { label: "bundles", href: "?view=agents&show=bundles" },
          { label: "passes", href: "?view=agents&show=passes" },
          { label: "cards", href: "?view=agents&show=cards" },
          { label: "sprays", href: "?view=agents&show=sprays" },
          { label: "buddies", href: "?view=agents&show=buddies" },
          { label: "titles", href: "?view=agents&show=titles" },
          { label: "borders", href: "?view=agents&show=borders" },
          { label: "flex", href: "?view=agents&show=flex" },
        ],
      },
    ],
  },
} satisfies Manifest;
