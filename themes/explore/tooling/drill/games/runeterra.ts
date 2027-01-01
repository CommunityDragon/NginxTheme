// Legends of Runeterra 8.1.5: a region with a set of its own, cards of a new type, of a new rarity and with a new
// keyword, a champion who is played in a new way and speaks at a new moment, a power of a new source, an adventure with
// a new kind of meeting, and sounds of a new kind.
import {
  added,
  CHANGED_WORDS,
  type Change,
  filesOf,
  type Game,
  historyAdded,
  historyMove,
  inChanges,
  patchMoves,
  versionAdded,
} from "../game.ts";

const VERSION = "8.1.5";
/** the real patch that its changes are a copy of */
const LIKE = "7.11.16";
const CHAMPION = "Vexora";
const REGION = "Paper Lands";
const CARD = "Paper Golem";
const ARTIST = "Paper Painter";
const KEYWORD = "Foldable";
const RELIC = "The Folded Blade";
const POWER = "Paper Might";
const ADVENTURE = "THE PAPER ROAD";
const GUARDIAN = "Paper Poro";
const SET = "Folded Worlds";

const file = filesOf("lor", VERSION);

const LISTS: Change[] = [
  added(file("regions"), "regions", [["Demacia", { id: "PaperLands", name: REGION }]]),
  added(file("sets"), "sets", [["Set3", { id: "Set19", name: SET, code: "19" }]]),
  added(file("words"), "words", [
    ["epic", { id: "fabled", name: "FABLED" }],
    ["spell", { id: "relay", name: "Relay" }],
  ]),
  added(file("keywords"), "keywords", [["DoubleStrike", { id: "Foldable", name: KEYWORD }]]),
  added(file("cards"), "cards", [
    [
      "01DE001",
      {
        id: "19PL001",
        name: CARD,
        type: "relay",
        rarity: "fabled",
        regions: ["PaperLands"],
        keywords: ["Foldable"],
        speed: "echo",
        set: "Set19",
        artist: ARTIST,
      },
    ],
    ["01DE012", { id: "19PL002", name: CHAMPION, regions: ["PaperLands"], set: "Set19" }],
  ]),
  added(file("champions"), "champions", [
    [
      "Garen",
      {
        id: "Vexora",
        name: CHAMPION,
        title: "THE UNWRITTEN",
        card: "19PL002",
        regions: ["PaperLands"],
        playStyle: "patient",
      },
    ],
  ]),
  added(file("relics"), "relics", [["R0000", { id: "R0990", name: RELIC, rarity: "fabled" }]]),
  added(file("powers"), "powers", [
    ["P0008", { id: "P0990", name: POWER, kind: "lantern", rarity: "fabled", champions: [] }],
  ]),
  added(file("adventures"), "adventures", [
    [
      "bbd4b91e-2c1c-4c64-a6b8-d5386c7f9a87",
      { id: "drill-road", name: ADVENTURE, kind: "seasonal", region: "PaperLands" },
    ],
  ]),
  added(file("encounters"), "encounters", [
    [
      "dc1ade53-d0c6-454c-9046-c5bf5f8bfb48",
      { id: "drill-duel", name: "Paper Duelist", type: "paperDuel", adventures: ["drill-road"] },
    ],
  ]),
  added(file("guardians"), "guardians", [
    [
      "bed79b4f-7521-48bf-a3ac-348767935101",
      { id: "drill-poro", name: GUARDIAN, rarity: "fabled", collection: "PAPER LANDS" },
    ],
  ]),
  added(file("names"), "names", [
    ["01DE001", { key: "19PL001", name: CARD }],
    ["Garen", { key: "Vexora", name: CHAMPION, about: "THE UNWRITTEN" }],
    ["R0000", { key: "R0990", name: RELIC, tier: "fabled" }],
    ["R0000", { kind: "charm", key: "C0990", name: "Paper Charm" }],
  ]),
];

const MODELS = added(/^\/lor\/(?:latest|8\.1\.5)\/cdragon\/models\/models\.json$/, "models", [
  ["guardian_anivia", { key: "guardian_paper", id: "drill-poro", name: GUARDIAN }],
  [
    "guardian_anivia",
    { key: "stand_paper", id: "drill-stand", name: "Paper Stand", kind: "stand" },
  ],
]);

const SOUNDS = "^/lor/(?:latest|8\\.1\\.5)/cdragon/sounds";

const VOICES: Change[] = [
  added(new RegExp(`${SOUNDS}/index\\.json$`), "lists", [
    ["01DE012", { id: "19PL002", cards: ["19PL002"] }],
    ["duplicatedsoundsbank", { id: "paperrain", kind: "weather" }],
  ]),
  {
    path: new RegExp(`${SOUNDS}/19PL002\\.json$`),
    change: (list) => ({
      ...list,
      id: "19PL002",
      cards: ["19PL002"],
      voice: list.voice.map((line: { moment: string }) => ({
        ...line,
        cards: ["19PL002"],
        moment: line.moment === "attack" ? "lanternlit" : line.moment,
      })),
    }),
  },
];

const PICTURE = "assets/assetlibrary/labs/items/relics/icon_relic_grandduelistsblade.png";

const PATCH = versionAdded("lor", VERSION, {
  like: LIKE,
  fresh: [
    { kind: "champions", list: [inChanges(801, CHAMPION, PICTURE)] },
    { kind: "charms", list: [inChanges(802, "Paper Charm", PICTURE)] },
  ],
  changed: [
    {
      kind: "shrines",
      entries: [
        {
          ...inChanges(803, "Paper Shrine", PICTURE),
          parts: [
            {
              slot: "roof",
              name: { en: "Roof" },
              changes: [{ what: "value.foldTime", from: [3], to: [4] }],
            },
          ],
        },
      ],
    },
  ],
});

const HISTORIES = [
  historyAdded("lor", VERSION, "cards/19pl001"),
  historyAdded("lor", VERSION, "champions/vexora"),
];

export const RUNETERRA: Game = {
  id: "lor",
  version: VERSION,
  moves: [
    [/\/lor\/8\.1\.5\//, "/lor/latest/"],
    ...patchMoves("lor", VERSION, LIKE),
    historyMove("cards/19pl001", "cards/06bc042"),
    historyMove("champions/vexora", "champions/aatrox"),
    [/guardian_paper|stand_paper/, "guardian_anivia"],
    [/(?<=\/sounds\/)19PL002/, "01DE012"],
    [/(?<=\/sounds\/)paperrain/, "duplicatedsoundsbank"],
  ],
  changes: [...LISTS, MODELS, ...VOICES, ...PATCH, ...HISTORIES],
  raw: ["PaperLands", "fabled", "relay", "lantern", "paperDuel", "seasonal", "patient", "Set19"],
  pages: [
    { path: "/lor/", words: [VERSION] },
    { path: "/lor/?view=cards&region=PaperLands", pictures: [CARD, CHAMPION] },
    { path: "?view=cards&region=PaperLands", pictures: [CARD, CHAMPION] },
    { path: "?view=cards&type=relay", pictures: [CARD] },
    {
      path: "?view=cards&card=19PL001",
      pictures: [CARD],
      words: [REGION, "Relay", "Fabled", KEYWORD, ARTIST, ...CHANGED_WORDS],
    },
    { path: "?view=cards&show=champions", pictures: [CHAMPION] },
    {
      path: "?view=cards&champion=Vexora",
      pictures: [CHAMPION],
      words: ["Patient", REGION, "Sounds", ...CHANGED_WORDS],
    },
    { path: "?view=cards&show=relics", pictures: [RELIC], words: ["Fabled"] },
    { path: "?view=cards&relic=R0990", pictures: [RELIC], words: ["Fabled"] },
    { path: "?view=cards&show=powers&q=paper", pictures: [POWER] },
    { path: "?view=cards&power=P0990", pictures: [POWER], words: ["Fabled"] },
    { path: "?view=cards&show=adventures", words: [ADVENTURE, "Seasonal"] },
    { path: "?view=cards&adventure=drill-road", words: [ADVENTURE, REGION, "Paper duel"] },
    { path: "?view=cards&show=guardians", pictures: [GUARDIAN] },
    { path: "?view=cards&guardian=drill-poro", pictures: [GUARDIAN], words: ["Fabled"] },
    { path: "?view=sounds&list=19PL002", pictures: [CHAMPION], words: ["Lanternlit"] },
    { path: "?view=sounds&list=paperrain", words: ["Paperrain"] },
    { path: "?view=models", pictures: [GUARDIAN] },
    { path: "?view=models&model=guardian_paper", words: [GUARDIAN] },
    { path: "?view=models&model=guardian_paper&embed=1", words: [GUARDIAN, "Next animation"] },
    {
      path: "?view=changes",
      pictures: [CHAMPION, "Paper Charm", "Paper Shrine"],
      words: [VERSION, "Charms", "Shrines", "Fold time"],
    },
    { path: "?view=cdn&show=card&q=paper", pictures: [CARD] },
    { path: "", search: "vexora", pictures: [CHAMPION] },
    // mistyped
    { path: "?view=cards&show=champions&q=vexroa", words: [`Did you mean ${CHAMPION}?`] },
    { path: "", search: "vexroa", words: [`Did you mean ${CHAMPION}?`] },
    { path: "", search: "paper charm", pictures: ["Paper Charm"] },
  ],
};
