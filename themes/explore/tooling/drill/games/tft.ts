// Teamfight Tactics 20.1: a set of its own with a champion that costs more than any before, a trait of a style nobody
// has seen, an item of a new kind, an augment of a new tier, a round that is none of the known ones, and new sounds.
import {
  added,
  type Change,
  filesOf,
  type Game,
  inChanges,
  patchMoves,
  type Thing,
  twinOf,
  versionAdded,
} from "../game.ts";

const VERSION = "20.1";
/** the real patch that its changes are a copy of */
const LIKE = "19.2";
const SET = "Paper Lanterns";
const CHAMPION = "Vexora";
const TRAIT = "Ember Choir";
const ITEM = "Cinder Relay";
const AUGMENT = "Drill Dividend";

const ABILITY_ICON =
  "tft/plugins/gamefeatures/set_19/content/champions/elise/textures/t_elise19_ability.png";

const file = filesOf("tft", VERSION);

const LISTS: Change[] = [
  {
    path: /^\/tft\/pbe\/cdragon\/sets\/\w+\.json$/,
    change: ({ sets, ...rest }) => ({ ...rest, sets: [{ set: 20, name: SET }, ...sets] }),
  },
  added(file("champions"), "champions", [
    [
      "elise",
      {
        key: "vexora",
        id: "DA_Vexora20",
        name: CHAMPION,
        cost: 6,
        price: 6,
        copies: 6,
        role: "HWeaver",
        traits: ["emberchoir", "frontman"],
        ability: {
          name: "Paper Storm",
          icon: ABILITY_ICON,
          description: "Folds 12 cranes (FP).",
          markup:
            '<foldedText>Folds <number of="Cranes">12</number> cranes (<stat of="foldPower">FP</stat>).</foldedText>',
          values: { Cranes: [12, 12, 12] },
        },
      },
    ],
  ]),
  {
    path: file("traits"),
    change: (all) => {
      const real = twinOf(all.traits, "arcanist", {});
      const levels = (real.levels as Thing[]).map((level, i) =>
        i === 2 ? { ...level, style: "opalescent" } : level,
      );
      const trait = {
        ...real,
        key: "emberchoir",
        id: "DA_EmberChoir20",
        name: TRAIT,
        champions: ["vexora"],
        levels,
      };
      return { ...all, traits: [...all.traits, trait] };
    },
  },
  added(file("items"), "items", [
    [
      "deathblade",
      { key: "cinderrelay", id: "DA_CinderRelay", name: ITEM, kind: "heirloom", from: [], to: [] },
    ],
  ]),
  added(file("augments"), "augments", [
    ["levelup", { key: "drilldividend", id: "DA_DrillDividend", name: AUGMENT, tier: "celestial" }],
  ]),
  added(file("names"), "names", [
    ["elise", { key: "vexora", name: CHAMPION, about: TRAIT }],
    ["arcanist", { key: "emberchoir", name: TRAIT }],
    ["component_bfsword", { key: "cinderrelay", name: ITEM }],
    ["levelup", { key: "drilldividend", name: AUGMENT, tier: "celestial" }],
  ]),
];

/** the shop has champions for 6 gold, and the second stage a round of a new kind */
const RULES: Change = {
  path: /^\/tft\/20\.1\/cdragon\/rules\.json$/,
  change: (rules) => ({
    ...rules,
    set: 20,
    costs: [...rules.costs, { cost: 6, copies: 6, sellsFor: [6, 17, 53] }],
    levels: rules.levels.map((level: { level: number; odds: number[] }) => ({
      ...level,
      odds: level.level > 8 ? [...level.odds.with(0, 0), level.odds[0]] : [...level.odds, 0],
    })),
    stages: rules.stages.map((stage: { stage: number; rounds: string[] }) =>
      stage.stage === 2 ? { ...stage, rounds: [...stage.rounds, "paperDuel"] } : stage,
    ),
    roundIcons: { ...rules.roundIcons, paperDuel: rules.roundIcons.augment },
  }),
};

const PLANNER: Change = {
  path: file("tft"),
  change: ({ sets, ...rest }) => {
    const { champions, traits, ...set } = sets["19"];
    const vexora = { apiName: "DA_Vexora20", name: CHAMPION, cost: 6, traits: [TRAIT] };
    const choir = {
      apiName: "DA_EmberChoir20",
      name: TRAIT,
      effects: [{ minUnits: 1, maxUnits: 25000, style: 9, variables: {} }],
    };
    const next = {
      ...set,
      champions: [...champions, twinOf(champions, "DA_Elise19", vexora)],
      traits: [...traits, twinOf(traits, "DA_Arcanist19", choir)],
    };
    return { ...rest, sets: { ...sets, 20: next } };
  },
};

const MOVING: Change[] = [
  {
    path: /^\/tft\/20\.1\/cdragon\/models\/models\.json$/,
    change: ({ models, ...rest }) => {
      const real = twinOf(models, "elise19", {});
      const animations = (real.animations as Thing[]).map((one, i) =>
        i === 2 ? { ...one, role: "encore" } : one,
      );
      const champion = {
        ...real,
        key: "vexora20",
        name: CHAMPION,
        champion: "vexora",
        file: "vexora20.glb",
        package: "/Set_20/Champions/Vexora/DA_Vexora20",
        animations,
      };
      const lantern = twinOf(models, "minion_krug19", {
        key: "lantern_paper",
        kind: "lantern",
        package: "/Set_20/Lanterns/PaperLantern/DA_PaperLantern",
      });
      return { ...rest, models: [...models, champion, lantern] };
    },
  },
  {
    path: /^\/tft\/20\.1\/cdragon\/sounds\/index\.json$/,
    change: (index) => ({
      ...index,
      lists: [
        ...index.lists,
        twinOf(index.lists, "elise", { id: "vexora", champions: ["vexora"] }),
        { id: "weather_paperrain", kind: "weather", voice: 0, effects: 5 },
      ],
    }),
  },
  {
    path: /^\/tft\/20\.1\/cdragon\/sounds\/vexora\.json$/,
    change: (list) => ({
      ...list,
      id: "vexora",
      champions: ["vexora"],
      voice: list.voice.map((line: { id: string }, i: number) => ({
        ...line,
        id: line.id.replace("elise", "vexora"),
        ...(i === 0 ? { moment: "lanternlit" } : {}),
      })),
    }),
  },
];

const PICTURE = "tft/plugins/gamefeatures/set_19/content/champions/elise/ui/t_19_elise_mobile.png";

const PATCH = versionAdded("tft", VERSION, {
  like: LIKE,
  fresh: [
    { kind: "champions", list: [inChanges(2001, CHAMPION, PICTURE)] },
    { kind: "lanterns", list: [inChanges(2002, "Paper Lantern", PICTURE)] },
  ],
  changed: [
    {
      kind: "encounters",
      entries: [
        {
          ...inChanges(2003, "Rain of Paper", PICTURE),
          parts: [
            {
              slot: "omen",
              name: { en: "Drizzle" },
              changes: [{ what: "value.FoldTime", per: "star", from: [3, 4, 5], to: [4, 5, 6] }],
            },
          ],
        },
      ],
    },
  ],
});

export const TEAMFIGHT_TACTICS: Game = {
  id: "tft",
  version: VERSION,
  moves: [
    [/\/tft\/20\.1\//, "/tft/latest/"],
    ...patchMoves("tft", VERSION, LIKE),
    [/vexora20/, "elise19"],
    [/lantern_paper/, "minion_krug19"],
    [/vexora/, "elise"],
    [/weather_paperrain/, "vfx_shared"],
  ],
  changes: [...LISTS, RULES, PLANNER, ...MOVING, ...PATCH],
  raw: [
    "vexora",
    "emberchoir",
    "cinderrelay",
    "drilldividend",
    "HWeaver",
    "opalescent",
    "heirloom",
    "celestial",
    "paperDuel",
    "lanternlit",
  ],
  pages: [
    { path: "/tft/", words: [VERSION] },
    { path: "?view=tftset", pictures: [CHAMPION], choices: [SET] },
    {
      path: "?view=tftset&champion=vexora",
      pictures: [CHAMPION, TRAIT, "Paper Storm"],
      words: ["cranes ("],
    },
    { path: "?view=tftset&show=traits", pictures: [TRAIT] },
    { path: "?view=tftset&trait=emberchoir", pictures: [TRAIT, CHAMPION] },
    { path: "?view=tftset&show=items", pictures: [ITEM], words: ["Heirloom"] },
    { path: "?view=tftset&item=cinderrelay", pictures: [ITEM], words: ["Heirloom"] },
    { path: "?view=tftset&show=augments", pictures: [AUGMENT], words: ["Celestial"] },
    { path: "?view=tftset&augment=drilldividend", pictures: [AUGMENT], words: ["Celestial"] },
    { path: "?view=tftset&show=shop", pictures: ["Paper duel"] },
    { path: "?view=tftset&show=shop&champion=vexora", pictures: [CHAMPION] },
    { path: "?view=tftplan", pictures: [CHAMPION] },
    { path: "?view=tftplan#team=Vexora", pictures: [CHAMPION, TRAIT] },
    { path: "?view=models", pictures: [CHAMPION] },
    { path: "?view=models&model=vexora20", words: [CHAMPION] },
    { path: "?view=models&show=monsters", words: ["Paper Lantern"] },
    { path: "?view=sounds&list=vexora", pictures: [CHAMPION], words: ["Lanternlit"] },
    { path: "?view=sounds&list=weather_paperrain", words: ["Paperrain"] },
    {
      path: "?view=changes",
      pictures: [CHAMPION, "Paper Lantern", "Rain of Paper"],
      words: [VERSION, "Lanterns", "Encounters", "Fold time"],
    },
    { path: "", search: "vexora", pictures: [CHAMPION] },
    { path: "", search: "cinder", pictures: [ITEM] },
  ],
};
