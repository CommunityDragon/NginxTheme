import type { Manifest } from "../../core/ext/api";

// not found (404.html): the requested address, the closest folder that exists, search for it
export default {
  name: "Not found page",
  description: "On a missing address, finds the closest folder that exists.",
  activate: [{ page: "nf" }],
} satisfies Manifest;
