// The BIN viewer's manifest: its view, where it puts things and the file action it adds.
import type { Manifest } from "../../api";

/** #/bin/<file>.bin on the file's folder; the details panel offers it for .bin files */
export default {
  name: "BIN viewer",
  description: "Reads League's .bin property files in the browser.",
  page: true,
  contributes: {
    routes: [{ path: "bin", thing: "bin", here: true }],
    places: { view: true, "view.side": true, "view.details": true },
    fileActions: [
      {
        match: "^(.+\\.bin)(?:\\.json)?$",
        label: "details.bin",
        en: "Open in BIN viewer",
        icon: "braces",
        href: "#/bin/{1}",
      },
    ],
  },
} satisfies Manifest;
