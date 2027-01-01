// Teamfight Tactics 20.1: a set of its own with a champion that costs more than any before, a trait of a style nobody
// has seen, an item of a new kind, an augment of a new tier, a round that is none of the known ones, and new sounds. For the
// collection a little legend of a new species, an arena without a group, a boom of a new group, and more, of a new rarity.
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

const LEGEND = "Folded Fox";
const ARENA = "Paper Yard";
const BOOM = "Confetti Storm";
const PORTAL = "Out of the Envelope";
const EMOTE = "Paper Cut";
const ICON = "Crane Icon";
const RARE = { rarity: "origamic", tags: [{ key: "foldsUp", name: "Folds up" }] };

/** a legend has three levels, with a model each */
const FOXES = [1, 2, 3].map((level): [string, Thing] => [
  `akalidragon_beatmaker_tier${level}`,
  {
    ...RARE,
    key: `paperfox_base_tier${level}`,
    name: LEGEND,
    species: { key: "species_paperfox", id: 9001, name: "Paper Fox" },
    model: `paperfox_base_tier${level}`,
  },
]);

const COLLECTION: Change[] = [
  added(file("legends"), "legends", FOXES),
  added(file("arenas"), "arenas", [
    ["ionicspark", { ...RARE, key: "paperyard", name: ARENA, group: null, model: null }],
  ]),
  added(file("booms"), "booms", [
    [
      "space_laser_tier2",
      {
        ...RARE,
        key: "confetti_tier1",
        name: BOOM,
        stars: 1,
        group: { key: "paperworks", id: 9002, name: "Paperworks" },
      },
    ],
  ]),
  added(file("portals"), "portals", [
    ["portal1_cyberpunk", { ...RARE, key: "portal1_envelope", name: PORTAL }],
  ]),
  added(file("emotes"), "emotes", [
    ["9", { ...RARE, key: "990001", itemId: 990_001, name: EMOTE }],
  ]),
  added(file("icons"), "icons", [["5", { ...RARE, key: "990002", itemId: 990_002, name: ICON }]]),
  added(file("collectibles"), "names", [
    ["akalidragon_beatmaker_tier1", { key: "paperfox_base_tier1", name: LEGEND }],
    ["ionicspark", { key: "paperyard", name: ARENA }],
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
      const foxes = FOXES.map(([like, { key }]) =>
        twinOf(models, like, { key, file: `${key}.glb` }),
      );
      return { ...rest, models: [...models, champion, lantern, ...foxes] };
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
        // one that no list has a name for but the collection's
        twinOf(index.lists, "arena_choncc", {
          id: "arena_paperyard",
          itemIds: [990_003],
          name: "",
        }),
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
    { kind: "companions", list: [{ ...inChanges(2004, LEGEND, PICTURE), rarity: "origamic" }] },
  ],
  changed: [
    {
      kind: "arenas",
      entries: [
        {
          ...inChanges(2005, ARENA, PICTURE),
          parts: [
            {
              changes: [
                { what: "rarity", from: { en: "Epic" }, to: { en: "Origamic" } },
                {
                  what: "features",
                  from: [],
                  to: [{ id: 0, key: "foldsUp", name: { en: "Folds up" } }],
                },
              ],
            },
          ],
        },
      ],
    },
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

const HISTORIES = [historyAdded("tft", VERSION, "champions/vexora20")];

export const TEAMFIGHT_TACTICS: Game = {
  id: "tft",
  version: VERSION,
  moves: [
    [/\/tft\/20\.1\//, "/tft/latest/"],
    ...patchMoves("tft", VERSION, LIKE),
    historyMove("champions/vexora20", "champions/karma12"),
    [/vexora20/, "elise19"],
    [/lantern_paper/, "minion_krug19"],
    // the page finds the pictures of a monster in its folder
    [/set_20\/content\/lanterns\/paperlantern/, "set_19/content/minions/minion_krug19"],
    [/vexora/, "elise"],
    [/paperfox_base/, "akalidragon_beatmaker"],
    [/weather_paperrain/, "vfx_shared"],
  ],
  changes: [...LISTS, ...COLLECTION, RULES, PLANNER, ...MOVING, ...PATCH, ...HISTORIES],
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
    "paperfox",
    "paperyard",
    "origamic",
    "foldsUp",
  ],
  pages: [
    { path: "/tft/", words: [VERSION] },
    { path: "?view=tftset", pictures: [CHAMPION], choices: [SET] },
    {
      path: "?view=tftset&champion=vexora",
      pictures: [CHAMPION, TRAIT, "Paper Storm"],
      words: ["cranes (", ...CHANGED_WORDS],
    },
    { path: "?view=tftset&as=table&stars=2", pictures: [CHAMPION], words: ["Effective health"] },
    { path: "?view=tftset&as=side&compare=vexora", pictures: [CHAMPION] },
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
    // the interface is tied to League's newest patch, and to no version with a number
    { path: "/tft/?view=interface", words: ["Teamfight Tactics"] },
    { path: `/tft/${LIKE}/?view=interface`, words: ["newest version", "See the newest one"] },
    { path: "?view=collection", pictures: [LEGEND], words: ["Origamic"], choices: ["Paper Fox"] },
    { path: "?view=collection&of=species_paperfox", pictures: [LEGEND], words: ["Origamic"] },
    {
      path: "?view=collection&legend=paperfox_base&stars=2",
      pictures: [LEGEND],
      words: ["Paper Fox", "Origamic", "Folds up"],
    },
    { path: "?view=collection&show=arenas", pictures: [ARENA], words: ["Others", "Origamic"] },
    { path: "?view=collection&arena=paperyard", pictures: [ARENA], words: ["Origamic"] },
    { path: "?view=collection&show=booms", pictures: [BOOM] },
    { path: "?view=collection&boom=confetti", pictures: [BOOM], words: ["Folds up"] },
    { path: "?view=collection&show=portals&rarity=origamic", pictures: [PORTAL] },
    { path: "?view=collection&show=emotes&rarity=origamic", pictures: [EMOTE] },
    { path: "?view=collection&icon=990002", pictures: [ICON], words: ["Folds up"] },
    { path: "?view=models&show=legends&q=fold", pictures: [LEGEND] },
    { path: "?view=models&model=paperfox_base_tier1", words: [LEGEND] },
    { path: "?view=models", pictures: [CHAMPION] },
    { path: "?view=models&model=vexora20", words: [CHAMPION] },
    { path: "?view=models&show=monsters", pictures: ["Paper Lantern"] },
    { path: "?view=models&model=vexora20&embed=1", words: [CHAMPION, "Next animation"] },
    { path: "?view=sounds&list=vexora", pictures: [CHAMPION], words: ["Lanternlit"] },
    { path: "?view=sounds&list=weather_paperrain", words: ["Paperrain"] },
    {
      path: "?view=changes",
      pictures: [CHAMPION, "Paper Lantern", "Rain of Paper", LEGEND, ARENA],
      words: [VERSION, "Lanterns", "Encounters", "Fold time", "Origamic", "Folds up"],
    },
    { path: "", search: "vexora", pictures: [CHAMPION] },
    { path: "", search: "cinder", pictures: [ITEM] },
    { path: "", search: "folded", pictures: [LEGEND] },
    { path: "", search: "paper yard", pictures: [ARENA] },
  ],
};
