// The landing pages' manifest: their place (which says when they start) and the class boot.ts
// sets for them.
import type { Manifest } from "../../api";

/** home and every game's root (/lol/, /tft/, /val/): the blocks under the hero, right after core. A
 *  channel folder (/lol/latest/) is hero, then the listing, in every game. lroot (boot.ts) hides a
 *  game root's plain listing */
export default {
  name: "Landing pages",
  description: "The home page's games and each game's versions.",
  page: true,
  contributes: { reserve: ["lroot"], places: { land: true } },
} satisfies Manifest;
