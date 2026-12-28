// The compare page: its view, and the button to it for the files it can read.
import type { Manifest } from "../../api";

/** ?view=compare&file=<name>&with=<patch> on the file's folder */
export default {
  name: "Compare patches",
  description: "Shows what is different in a file between two patches, value by value.",
  page: true,
  contributes: {
    view: true,
    places: { "view.root": true },
    fileActions: [
      {
        // COMPARABLE in lib/compare-url.ts
        match:
          "\\.(?:json|bin|stringtable|js|css|txt|xml|html|ya?ml|lua|ini|csv|md|png|jpe?g|webp|gif|svg|ogg|wav|webm)$",
        label: "details.compare",
        en: "Compare patches",
        icon: "compare",
        href: "?view=compare&file={name}",
        isExtra: true,
      },
    ],
  },
} satisfies Manifest;
