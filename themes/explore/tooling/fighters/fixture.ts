// A small version of 2XKO for the tests of the fighters page (src/extensions/fighters/state): the library as
// it is once every file is there.
import type { Lists } from "../../src/extensions/fighters/state/files.ts";
import type { Library } from "../../src/extensions/fighters/state/library.ts";
import type { GameWord } from "../../src/lib/words.ts";
import { libraryOf } from "../list-library.ts";

/** two fighters with something of everything */
export const smallVersion = () =>
  libraryOf<Library>("2xko/latest", {
    fighters: [
      {
        id: "ahri",
        name: "Ahri",
        nickname: "The Nine-Tailed Fox",
        moves: [
          {
            id: "foxfire_blast",
            name: "Foxfire Blast",
            kind: "special",
            input: "S1",
            notation: "5S1",
          },
          { id: "tail_whip", name: "Tail Whip", kind: null, input: null },
          { id: "claw", name: "Claw", kind: "normal", input: "air down+L", notation: "j.2L" },
          { id: "help", name: "Help", kind: "superAssist", input: null },
        ],
      },
      { id: "vi", name: "Vi", nickname: "The Piltover Enforcer", moves: [] },
    ] as Partial<Lists["fighters"][number]>[],
    skins: [
      { id: "viarcade", name: "Arcade Vi", fighter: "vi", rarity: "legendary" },
      { id: "ahriarcade", name: "Arcade Ahri", fighter: "ahri", rarity: "mythic" },
      { id: "ahriacademy", name: "Academy Ahri", fighter: "ahri", rarity: "epic" },
      { id: "ahribase", name: "Ahri", fighter: "ahri", rarity: null, isBase: true },
    ] as Partial<Lists["skins"][number]>[],
    avatar: [
      { id: "feet_vi", name: "Boots", fighter: "vi", part: "feet", rarity: "epic" },
      { id: "hat_ahri", name: "Ears", fighter: "ahri", part: "hat", rarity: "rare" },
      { id: "hat_plain", name: "Cap", fighter: null, part: "hat", rarity: "common" },
    ] as Partial<Lists["avatar"][number]>[],
    stickers: [
      { id: "heart", name: "Heart", fighter: "ahri", rarity: "rare" },
      { id: "thumbs", name: "Thumbs up", fighter: null, rarity: null },
    ] as Partial<Lists["stickers"][number]>[],
    fuses: [
      { id: "old", name: "Double Down", isPlayable: false, description: "" },
      { id: "autocombo", name: "Pulse", isPlayable: true, description: "For the start" },
    ] as Partial<Lists["fuses"][number]>[],
  });

/** a version with a rarity and a piece of the avatar that nobody knew before */
export const laterVersion = (words: GameWord[] = []) =>
  libraryOf<Library>(
    "2xko/latest",
    {
      fighters: [{ id: "ahri", name: "Ahri", nickname: "", moves: [] }],
      skins: [
        { id: "ahriancient", name: "Ancient Ahri", fighter: "ahri", rarity: "ancient" },
        { id: "ahriarcade", name: "Arcade Ahri", fighter: "ahri", rarity: "mythic" },
        { id: "ahribase", name: "Ahri", fighter: "ahri", rarity: null, isBase: true },
      ],
      avatar: [
        { id: "cape_ahri", name: "Tails", fighter: "ahri", part: "cape", rarity: "ancient" },
        { id: "feet_ahri", name: "Boots", fighter: "ahri", part: "feet", rarity: "epic" },
      ],
    },
    "",
    words,
  );
