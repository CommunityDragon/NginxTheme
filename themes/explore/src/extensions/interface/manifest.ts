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
    places: { "view.center": true },
    library: [
      {
        match:
          "^(?:lol/(?:latest|pbe|12\\.(?:1[2-9]|2\\d)|1[3-9]\\.\\d+|[2-9]\\d\\.\\d+)|tft/(?:latest|pbe))/$",
        group: "watch",
        order: 30,
        links: [
          { label: "library.interface", href: "?view=interface" },
          { label: "library.screens", href: "?view=interface&show=screens" },
        ],
      },
    ],
  },
} satisfies Manifest;
