// The interface of League and of Teamfight Tactics: its view, and the buttons to it.
import type { Manifest } from "../../api";

/** ?view=interface on a patch of League and on a version of Teamfight Tactics, &screen=itemshop for a screen
 *  (lib/interface-url.ts has the versions too) */
export default {
  name: "Game interface",
  description:
    "Every icon, frame and button of the interface of League and Teamfight Tactics, and its screens drawn live.",
  page: true,
  contributes: {
    view: true,
    places: { "view.center": true, "view.side": true },
    folderActions: [
      {
        match: "^lol/(?:latest|pbe|12\\.(?:1[2-9]|2\\d)|1[3-9]\\.\\d+|[2-9]\\d\\.\\d+)/$",
        label: "tools.interface",
        en: "Game interface",
        icon: "panels",
        href: "?view=interface",
      },
      {
        match: "^tft/(?:latest|pbe)/$",
        label: "tools.interface",
        en: "Game interface",
        icon: "panels",
        href: "?view=interface",
      },
    ],
  },
} satisfies Manifest;
