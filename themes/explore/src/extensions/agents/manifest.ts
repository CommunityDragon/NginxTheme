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
    places: { "view.center": true, "view.side": true },
    folderActions: [
      {
        match: "^val/(?:latest|(?!11\\.00\\.00\\.3635925/)\\d+\\.\\d+\\.\\d+\\.\\d+)/$",
        label: "tools.agents",
        en: "VALORANT agents and skins",
        icon: "sword",
        href: "?view=agents",
      },
    ],
  },
} satisfies Manifest;
