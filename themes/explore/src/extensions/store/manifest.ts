// The Extensions page and the sandbox of the extensions a visitor added: its two views, when it
// starts and its places.
import type { Manifest } from "../../api";

/** ?view=extensions is the page where a visitor finds, adds and removes extensions; ?view=ext&id=
 *  <id> a page an added extension draws. On other pages it starts only when something was added
 *  (cd.added, state/added.ts), once the page is idle, and shows what the added ones draw */
export default {
  name: "Extensions",
  description: "Finds and runs more extensions. Off stops every one you added.",
  page: true,
  start: [{ when: { view: ["extensions", "ext"] } }, { when: { saved: "cd.added" }, at: "idle" }],
  contributes: {
    view: ["extensions", "ext"],
    readsRows: true,
    places: {
      "view.center": true,
      "view.side": true,
      side: { stage: "last" },
      "view.actions": { stage: "last" },
      "details.top": true,
      "nav.actions": { stage: "last" },
      "footer.actions": { stage: "last" },
      "notice.actions": { stage: "last" },
      overlay: true,
    },
    library: [
      {
        match: "^(?:lol|tft|val|2xko|lor)/latest/$",
        group: "files",
        order: 40,
        links: [{ label: "tools.extensions", href: "?view=extensions" }],
      },
    ],
  },
} satisfies Manifest;
