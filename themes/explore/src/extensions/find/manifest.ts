// The search for a picture: its view and where it puts things.
import type { Manifest } from "../../api";

/** #/find?q=<words> or ?like=<one of our pictures> (state/address.ts), on every page. Something else can have a
 *  picture for it (the service find:picture) */
export default {
  name: "Find a picture",
  description: "Finds a file by a picture of it or by some words about it.",
  page: true,
  contributes: {
    routes: [{ path: "find" }],
    places: { view: true },
    library: [
      {
        match: "^(?:lol|tft|val|2xko|lor)/[^/]+/$",
        group: "files",
        order: 20,
        links: [{ label: "tools.find", href: "#/find" }],
      },
    ],
    provides: ["find:picture"],
    fileActions: [
      {
        match: "\\.(?:png|jpe?g|webp|gif)$",
        label: "pictures.similar",
        en: "Similar pictures",
        icon: "scan",
        href: "#/find?like={folder}{name}",
        isExtra: true,
      },
    ],
  },
} satisfies Manifest;
