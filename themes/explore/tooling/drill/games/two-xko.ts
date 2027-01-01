// 2XKO 1.4.0: a fighter with a move of a new kind on a button nobody has and two attacks for it, a fuse, a skin of a new
// rarity, something for the avatar that goes where nothing went before, and new sounds.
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

const VERSION = "1.4.0";
/** the real patch that its changes are a copy of */
const LIKE = "1.3.3";
const FIGHTER = "Vexora";
const MOVE = "Paper Fold";
const FUSE = "Lantern Pair";
const SKIN = "Paperfold Vexora";
const WINGS = "Paper Wings";

const file = filesOf("2xko", VERSION);
const CDRAGON = "^/2xko/(?:latest|1\\.4\\.0)/cdragon";

const LISTS: Change[] = [
  {
    path: file("fighters"),
    change: ({ fighters, ...rest }) => {
      const [real] = fighters;
      const move = {
        ...real.moves[0],
        id: "paper_fold",
        name: MOVE,
        kind: "stance",
        input: "down+F1",
        notation: "2F1",
        frames: ["atk_fld_paper", "atk_fld_paper_crumple"],
      };
      const fighter = {
        ...real,
        id: "vexora",
        name: FIGHTER,
        nickname: "The Unwritten",
        skin: "vexorabase",
        moves: [move, ...real.moves],
      };
      return { ...rest, fighters: [...fighters, fighter] };
    },
  },
  {
    path: new RegExp(`${CDRAGON}/frames/vexora\\.json$`),
    change: ({ attacks, ...rest }) => {
      const [real] = attacks.filter(({ hits }: { hits: unknown[] }) => hits.length > 0);
      const paper = { ...real, id: "atk_fld_paper", move: "paper_fold", notation: "2F1" };
      const crumple = { ...paper, id: "atk_fld_paper_crumple", startup: 41 };
      return { ...rest, fighter: "vexora", attacks: [paper, crumple, ...attacks] };
    },
  },
  added(file("fuses"), "fuses", [["autocombo", { id: "lantern", name: FUSE, isPlayable: true }]]),
  added(file("skins"), "skins", [
    ["ahribase", { id: "vexorabase", name: FIGHTER, fighter: "vexora" }],
    ["ahriarcade", { id: "vexorapaper", name: SKIN, fighter: "vexora", rarity: "prismatic" }],
  ]),
  added(file("avatar"), "avatar", [
    [
      "head_blitzcrank_arcade",
      { id: "wings_paper", name: WINGS, part: "wings", rarity: "prismatic" },
    ],
  ]),
  added(file("names"), "names", [
    ["ahri", { key: "vexora", name: FIGHTER, about: "The Unwritten" }],
    ["ahriarcade", { key: "vexorapaper", name: SKIN, about: FIGHTER, tier: "prismatic" }],
    ["head_blitzcrank_arcade", { key: "wings_paper", name: WINGS, tier: "prismatic" }],
    ["ahriarcade", { kind: "banner", key: "banner_paper", name: "Paper Banner" }],
  ]),
];

const MOVING: Change[] = [
  added(new RegExp(`${CDRAGON}/models/models\\.json$`), "models", [
    ["ahribase", { key: "vexorabase", id: "vexorabase", name: FIGHTER, fighter: "vexora" }],
    ["ahriarcade", { key: "vexorapaper", id: "vexorapaper", name: SKIN, fighter: "vexora" }],
    ["ahriarcade", { key: "paperkite", id: "paperkite", name: "Paper Kite", kind: "vehicle" }],
  ]),
  added(new RegExp(`${CDRAGON}/sounds/index\\.json$`), "lists", [
    ["ahri", { id: "vexora", fighter: "vexora" }],
    ["stages", { id: "paperrain" }],
  ]),
  {
    path: new RegExp(`${CDRAGON}/sounds/vexora\\.json$`),
    change: ({ voice, ...list }) => ({
      ...list,
      id: "vexora",
      fighter: "vexora",
      voice: voice.map((line: { skin?: string }, i: number) => ({
        ...line,
        skin: line.skin?.replace("ahri", "vexora"),
        ...(i === 0 ? { moment: "lanternlit" } : {}),
      })),
    }),
  },
];

const PICTURE =
  "lion/plugins/gamefeatures/champions/ahri/champ_ahri/content/base/textures/ui/ahri_pointportrait.png";

const PATCH = versionAdded("2xko", VERSION, {
  like: LIKE,
  fresh: [
    { kind: "fighters", list: [inChanges(141, FIGHTER, PICTURE)] },
    { kind: "banners", list: [inChanges(142, "Paper Banner", PICTURE)] },
  ],
  changed: [
    {
      kind: "rings",
      entries: [
        {
          ...inChanges(143, "Paper Ring", PICTURE),
          parts: [
            {
              slot: "rope",
              name: { en: "Rope" },
              changes: [{ what: "value.foldTime", from: [3], to: [4] }],
            },
          ],
        },
      ],
    },
  ],
});

const HISTORIES = [historyAdded("2xko", VERSION, "fighters/vexora")];

export const TWO_XKO: Game = {
  id: "2xko",
  version: VERSION,
  moves: [
    [/\/2xko\/1\.4\.0\//, "/2xko/latest/"],
    ...patchMoves("2xko", VERSION, LIKE),
    historyMove("fighters/vexora", "fighters/ahri"),
    [/vexorapaper|paperkite/, "ahriarcade"],
    [/vexora/, "ahri"],
    [/paperrain/, "stages"],
  ],
  changes: [...LISTS, ...MOVING, ...PATCH, ...HISTORIES],
  raw: [
    "vexora",
    "vexorapaper",
    "stance",
    "prismatic",
    "wings",
    "lanternlit",
    "paperrain",
    "vehicle",
  ],
  pages: [
    { path: "/2xko/", words: [VERSION] },
    { path: "/2xko/?view=fighters", pictures: [FIGHTER, FUSE] },
    { path: "?view=fighters", pictures: [FIGHTER, FUSE] },
    {
      path: "?view=fighters&fighter=vexora",
      pictures: [FIGHTER],
      words: [MOVE, "Stance", "F1", "Frame data", `${MOVE} · Crumple`, ...CHANGED_WORDS],
    },
    { path: "?view=fighters&show=skins", pictures: [SKIN] },
    { path: "?view=fighters&skin=vexorapaper", pictures: [SKIN], words: ["Prismatic"] },
    { path: "?view=fighters&show=avatar", choices: ["Wings"] },
    { path: "?view=fighters&show=avatar&part=wings", pictures: [WINGS], words: ["Wings"] },
    { path: "?view=fighters&clothes=wings_paper", pictures: [WINGS], words: ["Prismatic"] },
    { path: "?view=models", pictures: [FIGHTER] },
    { path: "?view=models&model=vexorapaper", words: [SKIN] },
    { path: "?view=models&model=vexorapaper&embed=1", words: [SKIN, "Next animation"] },
    { path: "?view=sounds&list=vexora", pictures: [FIGHTER], words: ["Lanternlit"] },
    { path: "?view=sounds&list=paperrain", words: ["Paperrain"] },
    {
      path: "?view=changes",
      pictures: [FIGHTER, "Paper Banner", "Paper Ring"],
      words: [VERSION, "Banners", "Rings", "Fold time"],
    },
    { path: "?view=cdn&show=fighter", pictures: [FIGHTER] },
    { path: "", search: "vexora", pictures: [FIGHTER, SKIN] },
    { path: "", search: "paper banner", pictures: ["Paper Banner"] },
  ],
};
