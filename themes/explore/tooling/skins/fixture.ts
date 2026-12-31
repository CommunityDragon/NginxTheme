// A small patch of League for the tests of the skins page (src/extensions/skins/state): the library as it is
// once every file is there.
import type { Lists } from "../../src/extensions/skins/state/files.ts";
import type { Library } from "../../src/extensions/skins/state/library.ts";
import { libraryOf } from "../list-library.ts";

type Some<K extends keyof Lists> = Partial<Lists[K][number]>[];

const AHRI = { champion: "ahri", championName: "Ahri" };
const WUKONG = { champion: "monkeyking", championName: "Wukong" };

/** what every skin has */
const skin = (id: string, name: string, more: Partial<Lists["skins"][number]>) => ({
  id,
  name,
  isBase: false,
  rarity: null,
  since: null,
  lines: [],
  chromas: [],
  tiers: [],
  ...more,
});

const part = (id: string) => ({ id }) as never;

/** 16.24, with two champions */
export const smallPatch = (version = "lol/latest") =>
  libraryOf<Library>(
    version,
    {
      skins: [
        skin("103000", "Ahri", { ...AHRI, isBase: true }),
        skin("103001", "Dynasty Ahri", AHRI),
        skin("103015", "Star Guardian Ahri", {
          ...AHRI,
          rarity: "legendary",
          since: "9.18",
          lines: ["91"],
          chromas: [part("103016")],
          own: ["voice", "sounds", "recall", "animations"],
        }),
        skin("103086", "Risen Legend Ahri", {
          ...AHRI,
          rarity: "transcendent",
          since: "16.1",
          tiers: [part("103086"), part("103087")],
        }),
        skin("62000", "Wukong", { ...WUKONG, isBase: true }),
        skin("62001", "Volcanic Wukong", WUKONG),
        skin("62010", "Zoo Wukong", { ...WUKONG, since: "16.24", own: ["sounds"] }),
        skin("62011", "Arcade Wukong", { ...WUKONG, rarity: "epic", since: "16.24", lines: ["7"] }),
        skin("62012", "Bee Wukong", { ...WUKONG, rarity: "epic", since: "16.24" }),
      ] as Some<"skins">,
      lines: [
        { id: "91", name: "Star Guardian", since: "7.20", universes: [], skins: ["103015"] },
        { id: "7", name: "Arcade", since: "7.20", universes: [], skins: ["62011", "62999"] },
        { id: "12", name: "Blood Moon", since: "7.20", universes: [], skins: [] },
      ],
      icons: [
        { id: "9", name: "Poro", since: null, sets: [], esports: null, year: null },
        { id: "3000", name: "Bee", since: "15.3", sets: ["Hive"], esports: null, year: 2025 },
        { id: "5000", name: "Bee Queen", since: "16.2", sets: ["Hive"], esports: null, year: 2026 },
        { id: "5001", name: "Cup", since: "16.24", sets: [], esports: { event: "Worlds" } },
      ] as Some<"icons">,
      emotes: [
        { id: "1", name: "Yes", since: "7.17", champions: [{ id: "ahri", name: "Ahri" }] },
        { id: "2", name: "No", since: "16.24", champions: [] },
      ],
      wards: [
        { id: "1", name: "Totem", since: "16.24", sets: [] },
        { id: "2", name: "Cactus", since: "16.18", sets: [] },
        { id: "3", name: "Lantern", since: "16.15", sets: [] },
        { id: "4", name: "Gong", since: "15.9", sets: [] },
      ],
      banners: [
        { id: "b2", type: "banner", name: "Second", since: "8.1" },
        { id: "f1", type: "flag", name: "First", since: "16.24" },
        { id: "b1", type: "banner", name: "Another", since: null },
      ] as Some<"banners">,
    },
    "16.24",
  );
