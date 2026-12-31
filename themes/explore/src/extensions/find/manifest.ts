// The search for a picture: its view and where it puts things.
import type { Manifest } from "../../api";

/** ?view=find&q=<words> or &like=<one of our pictures> (state/address.ts); on every game's folders and on the home page */
export default {
  name: "Find a picture",
  description: "Finds a file by a picture of it or by some words about it.",
  page: true,
  contributes: { view: true, places: { "view.center": true, "view.side": true } },
} satisfies Manifest;
