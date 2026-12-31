// VALORANT 14.01: an agent of a role of their own, a weapon of a new class with a skin of a new edition, a mode, a
// currency, an act, a festival with a pass of a new type that gives something of a new kind, and new sounds.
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

const VERSION = "14.01.00.7000001";
/** the real patch that its changes are a copy of */
const LIKE = "13.11.00.6022148";
const AGENT = "Vexora";
const WEAPON = "Halberd";
const SKIN = "Cinder Halberd";
const EDITION = "Mythic Edition";
const MODE = "Paper Chase";
const CURRENCY = "Ember Coins";
const ACT = "V28 // ACT I";
const FESTIVAL = "Fire Drill Festival";
const PASS = "Fire Drill Pass";
const REWARD = "Paper Banner";
const MAP = "Paper Harbour";
const MISSION = "Carry lanterns";

const file = filesOf("val", VERSION);
const CDRAGON = `/val/${VERSION}/cdragon`;

const ROLE = {
  id: "warden",
  uuid: "00000000-0000-4000-8000-000000000990",
  name: "Warden",
  description: "Wardens keep what they are given.",
  icon: "shootergame/content/ui/shared/icons/roles/tx_ui_roleicon_duelist.png",
};

const LISTS: Change[] = [
  added(file("agents"), "agents", [["wushu", { id: "vexora", name: AGENT, role: ROLE }]]),
  added(file("weapons"), "weapons", [
    ["ak", { id: "halberd", name: WEAPON, class: { id: "polearm", name: "POLEARMS" } }],
  ]),
  added(file("tiers"), "tiers", [
    ["ultra", { id: "mythic", name: EDITION, rank: 5, colour: "#7af0d533" }],
  ]),
  added(file("skins"), "skins", [
    ["ak_abstractheroes", { id: "halberd_cinder", name: SKIN, weapon: "halberd", tier: "mythic" }],
  ]),
  added(file("modes"), "modes", [["aros", { id: "paperchase", name: MODE }]]),
  added(file("currencies"), "currencies", [["agent_tokens", { id: "embercoins", name: CURRENCY }]]),
  added(file("seasons"), "seasons", [
    [
      "season_episodev27-2_act6",
      {
        id: "season_episodev28-1_act1",
        name: "ACT I",
        title: ACT,
        order: 46,
        start: "2028-01-05T00:00:00Z",
        end: "2028-03-15T00:00:00Z",
      },
    ],
  ]),
  added(file("events"), "events", [
    [
      "event_champs2026",
      {
        id: "event_firedrill",
        name: FESTIVAL,
        shortName: FESTIVAL,
        start: "2026-12-20T21:00:00Z",
        end: "2027-01-20T21:00:00Z",
      },
    ],
  ]),
  {
    path: file("missions"),
    change: ({ missions, ...rest }) => {
      const now = new Date().toISOString();
      const [last] = (missions as Thing[])
        .filter(({ type, start }) => type === "weekly" && String(start) <= now)
        .sort((a, b) => String(b.start).localeCompare(String(a.start)));
      const goals = [{ id: "lanternobjective", uuid: "", amount: 7 }];
      const mission = { ...last, id: "carrylanterns", name: MISSION, goals };
      return { ...rest, missions: [...missions, mission] };
    },
  },
  {
    path: file("passes"),
    change: ({ passes, ...rest }) => {
      const pass = twinOf(passes, "contract_2023horizons", {
        id: "contract_firedrill",
        name: PASS,
        type: "festival",
        of: { kind: "events", id: "event_firedrill" },
      });
      const [first] = pass.chapters as { levels: { reward: Thing }[] }[];
      first.levels[0].reward = {
        ...first.levels[1].reward,
        kind: "banners",
        id: "banner_paper",
        name: REWARD,
        picture: "shootergame/content/currencies/currencytextures/tx_ui_recruitmentsmall.png",
      };
      return { ...rest, passes: [...passes, pass] };
    },
  },
  added(file("names"), "names", [
    ["wushu", { key: "vexora", name: AGENT, about: ROLE.name }],
    ["ak", { key: "halberd", name: WEAPON, about: "POLEARMS" }],
    ["ak_abstractheroes", { key: "halberd_cinder", name: SKIN, about: WEAPON }],
    ["agent_tokens", { kind: "banner", key: "banner_paper", name: REWARD }],
  ]),
];

/** a map to look at in 3D, which is the file of another one */
const WORLDS = added(new RegExp(`^${CDRAGON}/models/maps\\.json$`), "models", [
  ["ascent", { key: "paperharbour", id: "paperharbour", name: MAP }],
]);

const RULES: Change = {
  path: new RegExp(`^${CDRAGON}/rules\\.json$`),
  change: ({ modes, ...rules }) => ({
    ...rules,
    modes: [...modes, twinOf(modes, "swiftplay", { id: "paperchase" })],
  }),
};

/** what the versions changed is in the folder of the newest one, for all of them */
const HISTORY: Change = {
  path: file("history/changes"),
  change: ({ versions, ...rest }) => ({
    ...rest,
    versions: [
      {
        ...versions[0],
        version: VERSION,
        weapons: [
          {
            id: "halberd",
            name: WEAPON,
            what: "changed",
            changes: [
              { mode: "thrown", key: "arc", name: "Arc", unit: "turns", from: 1, to: 1.5 },
              {
                mode: "primary",
                key: "fireRate",
                name: "Fire rate",
                unit: "shotsPerSecond",
                from: 1,
                to: 2,
              },
            ],
          },
        ],
        rules: [
          { of: "paperchase", key: "lanterns", name: "Lanterns", unit: "beats", from: 3, to: 4 },
        ],
      },
      ...versions,
    ],
  }),
};

const MOVING: Change[] = [
  added(new RegExp(`^${CDRAGON}/models/models\\.json$`), "models", [
    ["wushu", { key: "vexora", id: "vexora", name: AGENT }],
    ["ak_abstractheroes", { key: "halberd_cinder", id: "halberd_cinder", weapon: "halberd" }],
    ["wushu", { key: "banner_paper", id: "banner_paper", name: REWARD, kind: "banner" }],
  ]),
  added(new RegExp(`^${CDRAGON}/sounds/effects\\.json$`), "lists", [
    ["effects_agent_wushu", { id: "effects_agent_vexora", agent: "vexora" }],
    ["effects_weapon_ak", { id: "effects_weapon_halberd", weapon: "halberd" }],
  ]),
  {
    path: new RegExp(`^${CDRAGON}/sounds/effects_weapon_halberd\\.json$`),
    change: (list) => ({
      ...list,
      id: "effects_weapon_halberd",
      weapon: "halberd",
      effects: list.effects.slice(0, 3).map((line: Thing) => ({
        ...line,
        weapon: "halberd",
        skin: "halberd_cinder",
        action: "light_spark",
      })),
    }),
  },
  added(new RegExp(`^${CDRAGON}/sounds/index\\.json$`), "lists", [
    ["wushu", { id: "vexora", agent: "vexora" }],
    ["training", { id: "paperparade", kind: "paperparade" }],
  ]),
  {
    path: new RegExp(`^${CDRAGON}/sounds/vexora\\.json$`),
    change: (list) => ({
      ...list,
      id: "vexora",
      agent: "vexora",
      voice: list.voice.map((line: Thing, i: number) =>
        i === 0 ? { ...line, moment: "lanternlit" } : line,
      ),
    }),
  },
];

const PICTURE =
  "shootergame/content/ui/shared/icons/character/thumbnails/tx_character_thumb_wushu.png";

const PATCH = versionAdded("val", VERSION, {
  like: LIKE,
  fresh: [
    { kind: "agents", list: [inChanges(1401, AGENT, PICTURE)] },
    { kind: "banners", list: [inChanges(1402, REWARD, PICTURE)] },
  ],
  changed: [
    {
      kind: "gadgets",
      entries: [
        {
          ...inChanges(1403, "Paper Kite", PICTURE),
          parts: [
            {
              slot: "tail",
              name: { en: "Ribbon" },
              changes: [{ what: "value.foldTime", from: [3], to: [4] }],
            },
          ],
        },
      ],
    },
  ],
});

const HISTORIES = [historyAdded("val", VERSION, "agents/vexora")];

export const VALORANT: Game = {
  id: "val",
  version: VERSION,
  moves: [
    [new RegExp(`/val/${VERSION}/`), "/val/latest/"],
    ...patchMoves("val", VERSION, LIKE),
    historyMove("agents/vexora", "agents/wushu"),
    [/halberd_cinder/, "ak_abstractheroes"],
    [/halberd(?=\.json)/, "ak"],
    [/vexora|banner_paper/, "wushu"],
    [/paperparade/, "training"],
    [/paperharbour/, "ascent"],
  ],
  changes: [...LISTS, WORLDS, RULES, HISTORY, ...MOVING, ...PATCH, ...HISTORIES],
  raw: [
    "vexora",
    "warden",
    "polearm",
    "mythic",
    "paperchase",
    "embercoins",
    "festival",
    "banners?",
    "lanternlit",
    "paperparade",
  ],
  pages: [
    { path: "/val/", words: ["14.01"] },
    { path: "?view=agents", pictures: [AGENT], words: [ROLE.name] },
    { path: "?view=agents&agent=vexora", pictures: [AGENT], words: [ROLE.name, ...CHANGED_WORDS] },
    { path: "?view=agents&show=skins&q=cinder", pictures: [SKIN] },
    { path: "?view=agents&skin=halberd_cinder", pictures: [SKIN], words: [WEAPON] },
    { path: "?view=agents&show=weapons", pictures: [WEAPON], words: ["Polearms"] },
    { path: "?view=agents&weapon=halberd", pictures: [WEAPON, SKIN], words: ["Polearms"] },
    { path: "?view=agents&show=numbers", words: [WEAPON] },
    { path: "?view=agents&show=numbers&compare=halberd", words: [`${WEAPON}Side by side`] },
    { path: "?view=agents&show=numbers&as=side&compare=halberd", words: [WEAPON] },
    { path: "?view=agents&show=passes", pictures: [PASS], words: ["Festival"] },
    { path: "?view=agents&pass=contract_firedrill", pictures: [REWARD], words: [PASS] },
    { path: "?view=agents&show=world", pictures: [CURRENCY], words: [FESTIVAL] },
    { path: "?view=agents&event=event_firedrill", words: [FESTIVAL, PASS] },
    { path: "?view=agents&show=currencies", pictures: [CURRENCY] },
    { path: "?view=agents&show=modes", pictures: [MODE] },
    { path: "?view=agents&show=seasons", words: [ACT] },
    { path: "?view=agents&season=season_episodev28-1_act1", words: [ACT] },
    { path: "?view=agents&show=rules", words: [MODE] },
    { path: "?view=agents&show=missions", words: [MISSION] },
    // the newest version has the changes of all
    { path: "/val/latest/?view=agents&show=patches", words: ["14.01", WEAPON] },
    { path: `/val/latest/?view=agents&patch=${VERSION}`, words: [WEAPON, "Arc", "Lanterns", MODE] },
    { path: "?view=models&show=agents", pictures: [AGENT], words: [ROLE.name] },
    { path: "?view=models&of=halberd", pictures: [SKIN] },
    { path: "?view=models&model=halberd_cinder", words: [SKIN] },
    { path: "?view=models&model=halberd_cinder&embed=1", words: [SKIN] },
    { path: "?view=map&map=paperharbour&embed=1", words: [MAP, "Zoom in"] },
    { path: "?view=sounds&list=vexora", pictures: [AGENT], words: ["Lanternlit"] },
    { path: "?view=sounds&list=vexora&kind=effects", pictures: [AGENT], words: ["Blade Storm"] },
    {
      path: "?view=sounds&list=effects_weapon_halberd&skin=halberd_cinder",
      pictures: [WEAPON],
      words: [SKIN, "Light spark"],
    },
    { path: "?view=sounds&list=paperparade", words: ["Paperparade"] },
    {
      path: "?view=changes",
      pictures: [AGENT, REWARD, "Paper Kite"],
      words: ["14.01", "Banners", "Gadgets", "Fold time"],
    },
    { path: "?view=cdn&show=agent", pictures: [AGENT] },
    { path: "", search: "vexora", pictures: [AGENT] },
    { path: "", search: "paper banner", pictures: [REWARD] },
  ],
};
