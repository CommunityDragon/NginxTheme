// The BIN viewer's manifest: when its code loads and the file action it adds.
import type { Manifest } from "../../core/ext/api";

/** ?bin=<file>.bin on a folder URL; the details panel offers it for .bin files */
export default {
  name: "BIN viewer",
  description: "Reads League's .bin property files in the browser.",
  activate: [{ view: "bin" }],
  contributes: {
    places: { "view.center": 0, "view.side": 0, "view.actions": 0, details: 0 },
    fileActions: [
      {
        match: "^(.+\\.bin)(?:\\.json)?$",
        label: "details.bin",
        en: "Open in BIN viewer",
        icon: "braces",
        href: "?bin={1}",
      },
    ],
  },
} satisfies Manifest;
