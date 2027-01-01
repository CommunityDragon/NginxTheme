// The Sorting extension's manifest: its trigger, and when it starts without one.
import type { Manifest } from "../../api";

/** the listing's column heads (the list.sort trigger) sort in place; until this starts (or when it
 *  is off) they are nginx's plain sort links */
export default {
  name: "Sorting",
  description: "Sorts a folder by name, size or date without reloading.",
  page: true,
  // boot/listing.ts: the address has an order that nginx did not give the rows
  start: { when: { html: "is-unordered" } },
  contributes: { triggers: { "list.sort": true } },
} satisfies Manifest;
