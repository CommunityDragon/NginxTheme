// The not-found page's manifest: when its code loads.
import type { Manifest } from "../../core/ext/api";

/** not found (404.html): the requested address, the closest folder that exists, search for it. The
 *  500 is an "nf" page too, without the address (#nfPath) */
export default {
  name: "Not found page",
  description: "On a missing address, finds the closest folder that exists.",
  activate: [{ page: "nf", exists: "#nfPath" }],
  contributes: { places: { "nf.path": 0 } },
} satisfies Manifest;
