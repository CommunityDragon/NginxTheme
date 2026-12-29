// A small version of 2XKO for the tests of the fighters page (src/extensions/fighters/state): the library as
// it is once every file is there.
import { signal } from "@preact/signals";
import type { Lists } from "../../src/extensions/fighters/state/files.ts";
import type { Library } from "../../src/extensions/fighters/state/library.ts";

export const address = { search: "" };
Object.assign(globalThis, {
  window: { CD: { lang: "en", disabledExtensions: {} } },
  location: address,
});

type ThingKind = keyof Lists;

/** a library with these lists; the others are empty */
export function libraryOf(lists: { [K in ThingKind]?: Partial<Lists[K][number]>[] }) {
  const list = (kind: ThingKind) => (lists[kind] ?? []) as { id: string }[];
  const perKind = <T>(make: (kind: ThingKind) => T) =>
    new Proxy({} as Record<string, T>, { get: (_, kind) => make(kind as ThingKind) });
  return {
    version: "2xko/latest",
    lang: signal(undefined),
    lists: perKind((kind) => signal(list(kind))),
    byId: perKind((kind) => signal(new Map(list(kind).map((one) => [one.id.toLowerCase(), one])))),
  } as unknown as Library;
}

/** two fighters with something of everything */
export const smallVersion = () =>
  libraryOf({
    fighters: [
      {
        id: "ahri",
        name: "Ahri",
        nickname: "The Nine-Tailed Fox",
        moves: [
          { id: "foxfire_blast", name: "Foxfire Blast", kind: "special", input: "S1" },
          { id: "tail_whip", name: "Tail Whip", kind: null, input: null },
          { id: "claw", name: "Claw", kind: "normal", input: "L" },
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
