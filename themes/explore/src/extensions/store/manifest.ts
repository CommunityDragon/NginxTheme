// The Extensions page and the sandbox of the extensions a visitor added: its two views, when it
// starts and its places.
import type { Manifest } from "../../api";

/** #/extensions is the page where a visitor finds, adds and removes extensions; #/ext/<id> a page that an added
 *  extension draws. What runs the added ones starts when something was added (cd.added, state/added.ts), once the page
 *  is idle, or else with one of these two pages */
export default {
  name: "Extensions",
  description: "Finds and runs more extensions. Off stops every one you added.",
  page: true,
  start: [{ when: { saved: "cd.added" }, at: "idle" }, { on: "store:needed" }],
  contributes: {
    routes: [
      { path: "extensions", view: "extensions", thing: "id" },
      { path: "ext", view: "ext", thing: "id", here: true },
    ],
    places: {
      view: true,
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
        links: [{ label: "tools.extensions", href: "#/extensions" }],
      },
    ],
  },
} satisfies Manifest;
