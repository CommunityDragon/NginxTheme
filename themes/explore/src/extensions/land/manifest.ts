// The landing pages' manifest: when their code loads and the class boot.ts sets for them.
import type { Manifest } from "../../core/ext/api";

/** home and every game's root (/lol/, /tft/, /val/): the blocks under the hero, right after core. A
 *  channel folder (/lol/latest/) is hero, then the listing, in every game. lroot (boot.ts) hides a
 *  game root's plain listing */
export default {
  name: "Landing pages",
  description: "The home page's games and each game's versions.",
  activate: [{ page: "home" }, { root: true }],
  contributes: { reserve: ["lroot"], places: { land: 0 } },
} satisfies Manifest;
