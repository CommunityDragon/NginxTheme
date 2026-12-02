// The not-found page's manifest: its place, which says when it starts.
import type { Manifest } from "../../api";

/** not found (404.html): the requested address, the closest folder that exists, search for it. The
 *  500 is an "nf" page too, without the address (#nfPath), so it does not start there */
export default {
  name: "Not found page",
  description: "On a missing address, finds the closest folder that exists.",
  page: true,
  contributes: { places: { "nf.path": true } },
} satisfies Manifest;
