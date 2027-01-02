// League of Legends 17.2: a champion for a lane of its own, a skin of a new rarity in a new line, an item, a rune of a
// new tree, an augment of a new rarity, a new mode, a banner of a kind nobody knows, and a tier above all others. The
// mode has a shop of its own, with a picture and a button that are of kinds nobody knows.
import { FIND_AT_HOME } from "../find.ts";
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

const VERSION = "17.2";
/** the real patch that its changes are a copy of */
const LIKE = "16.24";

const CHAMPION = { id: 990, name: "Vexora", title: "the Unwritten" };
const LINE = "Starfall Court";
const SKIN = `${LINE} Vexora`;
const ITEM = "Cinderglass Crown";
const RUNE = "Echo of Dawn";
const TREE = "Harmony";
const AUGMENT = "Borrowed Lightning";
const BANNER = "Drill Season Pennant";
const TROPHY = "Drill Season Chalice";
const ICON = "First Fire Drill Icon";

/** what the skin has that its champion has not without it; nobody knows the last one */
const OWN = ["voice", "recall", "animations", "afterglow"];

/** the makers' word for the mode is "paperfold" */
const MODE = "Paper Storm";
const FOLDS = "Fold Shop";
const CRANE = "Paper Crane";
const CRANE_ID = "assets/ux/paperfold/crane";

const file = filesOf("lol", VERSION);
/** a file of the interface, which is not there once for each language */
const drawn = (name: string) =>
  new RegExp(`^/lol/(?:latest|17\\.2)/cdragon/interface/${name}\\.json$`);
const client = (name: string) =>
  new RegExp(`^/lol/(?:latest|17\\.2)/plugins/.*/v1/${name}\\.json$`);

const MONSTER = "Frost Fox";
const MOUNTAIN = "White Peak";
const NUMBERS: Change[] = [
  {
    path: file("units"),
    change: () => ({
      maps: { "77": MOUNTAIN },
      units: [
        {
          id: "peak_fox",
          key: "Peak_Fox",
          name: MONSTER,
          kind: "monster",
          maps: [77],
          camps: [{ map: 77, id: "camp/den", version: "snow", position: [17, 32] }],
          square: "plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/103.png",
          stats: { health: 711, healthPerLevel: 13 },
        },
      ],
    }),
  },
  added(file("champions/summary"), "champions", [
    [
      103,
      {
        ...CHAMPION,
        alias: "Vexora",
        roles: ["mage", "warden"],
        positions: [{ position: "ROAMING", share: 0.09 }],
      },
    ],
  ]),
  {
    path: /^\/lol\/(?:latest|17\.2)\/cdragon\/champions\/\w+\/vexora\.json$/,
    change: (champion) => ({
      ...champion,
      ...CHAMPION,
      alias: "Vexora",
      roles: ["mage", "warden"],
      positions: [{ position: "ROAMING", share: 0.09 }],
    }),
  },
  added(file("items"), "items", [
    [
      3089,
      {
        id: 9917,
        name: ITEM,
        tier: "ascended",
        playedIn: ["CLASSIC", "SNOW_FIGHT"],
        stats: { abilityPower: 90, soulPower: 25, soulLinkPercent: 0.1 },
        categories: ["SoulPower"],
      },
    ],
  ]),
  added(file("runes"), "runes", [
    [8369, { id: 9990, name: RUNE, tree: 9900, treeName: TREE }],
    [8369, { id: 9991, name: "Second Wind Chime", tree: 9900, treeName: TREE, row: "4" }],
  ]),
  added(file("augments"), "augments", [
    [
      1322,
      {
        id: 9905,
        alias: "SNOW_Bolt",
        name: AUGMENT,
        rarity: "celestial",
        playedIn: ["SNOW_FIGHT"],
      },
    ],
  ]),
  added(file("names"), "names", [
    ["ahri", { key: "vexora", name: CHAMPION.name, about: CHAMPION.title }],
    ["3089", { key: "9917", name: ITEM }],
    ["8369", { key: "9990", name: RUNE, about: TREE }],
  ]),
];

const COLLECTED: Change[] = [
  added(file("skins"), "skins", [
    [103000, { id: 990000, name: CHAMPION.name, champion: "vexora", championName: CHAMPION.name }],
    [
      103015,
      {
        id: 990001,
        name: SKIN,
        champion: "vexora",
        championName: CHAMPION.name,
        lines: [990],
        rarity: "starforged",
        since: "17.2",
        own: OWN,
      },
    ],
  ]),
  {
    path: /^\/lol\/(?:latest|17\.2)\/cdragon\/skin-assets\/vexora\.json$/,
    change: ({ skins: [like] }) => ({
      champion: "vexora",
      skins: [
        {
          ...like,
          id: 990001,
          own: OWN,
          borrowed: [],
          animations: ["Recall", "Somersault_Loop"].map((name) => ({
            ...like.animations?.[0],
            name,
            file: `game/assets/characters/vexora/skins/skin01/animations/${name}.anm`,
            skin: 990001,
            playedBy: [],
          })),
        },
      ],
    }),
  },
  added(file("lines"), "lines", [[91, { id: 990, name: LINE, since: "17.2", skins: [990001] }]]),
  added(file("icons"), "icons", [[9, { id: 990009, name: ICON, since: "17.2" }]]),
  added(file("banners"), "banners", [
    ["3", { id: "990", type: "pennant", name: BANNER, since: "17.2" }],
  ]),
  added(file("trophies"), "trophies", [
    ["trophy-bandle_city-16", { id: "chalice-1", type: "chalice", name: TROPHY, since: "17.2" }],
  ]),
  added(file("collectibles"), "names", [
    ["103015", { key: "990001", name: SKIN, about: CHAMPION.name }],
    ["91", { key: "990", name: LINE }],
    ["9", { kind: "charm", key: "990", name: "Lucky Drill Charm" }],
  ]),
];

/** the real picture and the real screen that the invented ones are like */
const COIN_ID = "assets/ux/itemshop/itemshop_texture_atlas/itemshop_footer_goldicon";
const SHOP_ID = "itemshop";
const FOLDED = { mode: "paperfold" };
const FOLDED_SHOP = "paperfold/foldshop";
const CRANE_FILE = `cdragon/interface/${CRANE_ID}.png`;
const INTERFACE: Change[] = [
  {
    path: file("items"),
    change: (list) => ({
      ...list,
      words: [...list.words, { kind: "mode", id: "PAPERFOLD", name: MODE }],
    }),
  },
  added(drawn("pictures"), "pictures", [
    [COIN_ID, { ...FOLDED, id: CRANE_ID, name: CRANE, screens: [FOLDED_SHOP] }],
  ]),
  added(drawn("screens"), "screens", [
    [SHOP_ID, { ...FOLDED, id: FOLDED_SHOP, name: FOLDS, picture: CRANE_ID }],
  ]),
  {
    path: drawn("changes"),
    change: ({ pictures, screens, ...file }) => ({
      ...file,
      pictures: { ...pictures, new: [CRANE_ID] },
      screens: { ...screens, new: [FOLDED_SHOP] },
    }),
  },
  {
    path: drawn("screens/paperfold/foldshop"),
    change: ({ size }) => ({
      size,
      scenes: [
        {
          id: "foldshop_scene",
          layer: 1,
          elements: [
            {
              id: "fold_button",
              kind: "paperKite",
              layer: 1,
              parts: ["fold_crane"],
              state: "halfFolded",
              states: { halfFolded: ["fold_crane"], fullyFolded: ["fold_crane"] },
            },
            {
              id: "fold_crane",
              kind: "icon",
              layer: 2,
              rect: [100, 100, 300, 300],
              picture: CRANE_ID,
            },
          ],
        },
      ],
    }),
  },
];

const PICTURE = "plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/103.png";

const PATCH = versionAdded("lol", VERSION, {
  like: LIKE,
  fresh: [
    { kind: "champions", list: [inChanges(990, CHAMPION.name, PICTURE)] },
    { kind: "charms", list: [inChanges(991, "Lucky Drill Charm", PICTURE)] },
    {
      kind: "screens",
      list: [
        { id: 0, key: FOLDED_SHOP, name: { en: FOLDS }, picture: CRANE_FILE, modes: [FOLDED.mode] },
      ],
    },
    {
      kind: "interfacePictures",
      list: [{ id: 0, key: CRANE_ID, name: { en: CRANE }, picture: CRANE_FILE }],
    },
  ],
  changed: [
    {
      kind: "drakes",
      entries: [
        {
          ...inChanges(992, "Paper Drake", PICTURE),
          parts: [
            {
              slot: "aura",
              name: { en: "Rustling" },
              changes: [
                { what: "value.foldTime", from: [3], to: [4] },
                { what: "temper", from: { en: "Calm" }, to: { en: "Wild" } },
              ],
            },
          ],
        },
      ],
    },
  ],
});

const MAPS_FOLDER = "game/data/maps/mapgeometry";
const MAPS: Change[] = [
  {
    path: new RegExp(`^/json/lol/17\\.2/${MAPS_FOLDER}/$`),
    change: (folders: Thing[]) => [...folders, { name: "map77", type: "directory" }],
  },
  {
    path: client("maps"),
    change: (maps: Thing[]) => [...maps, twinOf(maps, 11, { id: 77, name: MOUNTAIN })],
  },
  added(file("maps"), "maps", [["map11", { id: 77, key: "map77" }]]),
];

const REST: Change[] = [
  {
    path: client("champion-summary"),
    change: (champions: Thing[]) => [
      ...champions,
      twinOf(champions, "Ahri", { ...CHAMPION, alias: "Vexora", roles: ["mage", "warden"] }),
    ],
  },
  {
    path: client("champions/990"),
    change: (champion) => ({ ...champion, ...CHAMPION, roles: ["mage", "stormWarden"] }),
  },
  {
    path: client("perkstyles"),
    change: ({ styles, ...rest }) => {
      const real = twinOf(styles, 8300, {});
      const slots = (real.slots as { perks: number[] }[]).map((slot, i) =>
        i === 0 ? { ...slot, perks: [9990, ...slot.perks] } : slot,
      );
      return { ...rest, styles: [...styles, { ...real, id: 9900, name: TREE, slots }] };
    },
  },
  {
    path: client("perks"),
    change: (perks: Thing[]) => [...perks, twinOf(perks, 8369, { id: 9990, name: RUNE })],
  },
  {
    path: /^\/sounds\/$/,
    change: ({ patches }) => ({
      patches: [...patches, { name: "17.2", version: "17.2", release: "1800000000" }],
    }),
  },
  {
    path: /^\/sounds\/17\.2\/$/,
    change: (patch) => ({ ...patch, name: "17.2", champions: [...patch.champions, "vexora"] }),
  },
  {
    path: /^\/lol\/latest\/content-metadata\.json$/,
    change: (metadata) => ({
      ...metadata,
      version: "17.2.8800000+branch.releases-17-2.content.release",
    }),
  },
  {
    // a folder's page: its files are rows of a table
    path: /^\/lol\/17\.2\/.*\/ranked-emblem\/$/,
    change: (page: string) =>
      page.replace(/<tr>(?:(?!<\/tr>).)*emblem-gold\.png.*?<\/tr>/s, (row) =>
        [row, row.replaceAll("emblem-gold", "emblem-stardust")].join("\n"),
      ),
  },
];

const STATIC = "/lol/17.2/plugins/rcp-fe-lol-static-assets/global/default";
const CLIENT = "/lol/17.2/plugins/rcp-be-lol-game-data/global/default/v1";

export const LEAGUE: Game = {
  id: "lol",
  version: VERSION,
  moves: [
    [/\/cdragon\/units\//, "/cdragon/maps/"],
    [/\/history\/units\/peak_fox\.json/, "/history/units/sru_gromp.json"],
    [/\/lol\/17\.2\//, "/lol/latest/"],
    [/^\/sounds\/17\.2\//, "/sounds/latest/"],
    ...patchMoves("lol", VERSION, LIKE),
    [/emblem-stardust/, "emblem-gold"],
    [/ranked-mini-crests\/stardust/, "ranked-mini-crests/gold"],
    [/emblem-wings-magic-stardust/, "emblem-wings-magic-gold"],
    [/position-roaming/, "position-middle"],
    [/screens\/paperfold\/foldshop\.json/, `screens/${SHOP_ID}.json`],
    [new RegExp(CRANE_ID), COIN_ID],
    [/vexora/i, "ahri"],
    [/map77/, "map11"],
    [/(?<!\d)9917(?=\.json)/, "3089"],
    [/(?<!\d)9990(?=\.json)/, "8369"],
    [/(?<!\d)9905(?=\.json)/, "1322"],
    [/(?<!\d)990001(?=\D)/, "103015"],
    [/(?<!\d)990000(?=\D)/, "103000"],
    [/(?<!\d)990(?=\.json|\.png)/, "103"],
  ],
  changes: [...NUMBERS, ...COLLECTED, ...INTERFACE, ...PATCH, ...MAPS, ...REST],
  raw: [
    "vexora",
    "soulPower",
    "SNOW_FIGHT",
    "starforged",
    "afterglow",
    "celestial",
    "pennant",
    "warden",
    "stardust",
    "paperKite",
    "halfFolded",
  ],
  pages: [
    { path: "/lol/", words: ["17.2"] },
    { path: "", words: ["17.2"] },
    { path: "?view=numbers&show=units&map=77", pictures: [MONSTER], words: [MOUNTAIN] },
    { path: "?view=numbers&unit=peak_fox", words: [MONSTER, MOUNTAIN, "711"] },
    { path: "/lol/?view=numbers", pictures: [CHAMPION.name] },
    { path: "?view=numbers", pictures: [CHAMPION.name] },
    {
      path: "?view=numbers&only=warden&lane=ROAMING",
      pictures: [CHAMPION.name],
      words: ["Roaming", "Warden"],
    },
    { path: "?view=numbers&champion=vexora", pictures: [CHAMPION.name], words: ["Warden"] },
    { path: "?view=numbers&as=table&sort=-health", pictures: [CHAMPION.name], words: ["Armor"] },
    { path: "?view=numbers&as=side&compare=vexora,ahri", pictures: [CHAMPION.name] },
    { path: "?view=numbers&show=items", pictures: [ITEM], choices: ["Snow fight"] },
    { path: "?view=numbers&show=items&as=table", pictures: [ITEM], words: ["Gold value"] },
    { path: "?view=numbers&show=items&as=side&compare=9917,3089", words: [ITEM] },
    { path: "?view=numbers&item=9917", pictures: [ITEM], words: ["Soul power", "Snow fight"] },
    { path: "?view=numbers&show=runes", pictures: [RUNE, "Second Wind Chime"], words: [TREE] },
    { path: "?view=numbers&rune=9990", pictures: [RUNE], words: [TREE] },
    {
      path: "?view=numbers&show=augments&mode=SNOW_FIGHT",
      pictures: [AUGMENT],
      words: ["Celestial"],
    },
    { path: "?view=numbers&augment=9905", pictures: [AUGMENT], words: ["Celestial", "Snow fight"] },
    { path: "?view=skins", pictures: [SKIN], choices: ["Starforged", LINE] },
    { path: "?view=skins&rarity=starforged", pictures: [SKIN] },
    { path: "?view=skins&own=recall", pictures: [SKIN], words: ["Own recall"] },
    {
      path: "?view=skins&skin=990001",
      pictures: [SKIN],
      words: ["Starforged", LINE, "Its own", "Somersault loop", "3D model, all animations"],
    },
    { path: "?view=skins&show=lines", pictures: [LINE] },
    { path: "?view=skins&line=990", pictures: [SKIN], words: [LINE] },
    { path: "?view=skins&show=icons&q=drill", pictures: [ICON] },
    { path: "?view=skins&show=banners", pictures: [BANNER], words: ["Pennant"] },
    { path: "?view=skins&show=trophies", pictures: [TROPHY], words: ["Chalice"] },
    {
      path: "?view=changes",
      pictures: [CHAMPION.name, "Lucky Drill Charm", "Paper Drake", FOLDS, CRANE],
      words: ["17.2", "Charms", "Drakes", "Fold time", "Temper", MODE],
    },
    FIND_AT_HOME,
    { path: "?view=interface", choices: [MODE, FOLDS] },
    { path: "?view=interface&mode=paperfold", pictures: [CRANE], words: [MODE] },
    { path: "?view=interface&q=crane+paperfold", pictures: [CRANE] },
    { path: "?view=interface&patch=new", pictures: [CRANE], choices: ["New since "] },
    { path: `?view=interface&picture=${CRANE_ID}`, pictures: [FOLDS], words: [CRANE, MODE] },
    { path: "?view=interface&show=screens&mode=paperfold", pictures: [FOLDS] },
    {
      path: "?view=interface&screen=paperfold/foldshop&part=fold_button",
      pictures: [CRANE],
      words: [FOLDS, MODE, "Paper kite", "Half folded"],
    },
    // a phone has the champions in a menu
    { path: "?view=sounds", pictures: [CHAMPION.name] },
    { path: "?view=sounds&champion=vexora", pictures: [CHAMPION.name] },
    { path: "?view=cdn&show=champion", pictures: [CHAMPION.name] },
    { path: "?view=cdn&show=objective", words: ["Baron"] },
    { path: `${STATIC}/ranked-emblem/?view=emblem`, pictures: ["Stardust"] },
    { path: `${CLIENT}/champions/?view=champion`, pictures: [CHAMPION.name] },
    { path: `${CLIENT}/champions/#990`, pictures: [CHAMPION.name], words: ["storm warden"] },
    { path: `${CLIENT}/?view=runes#9900/9990`, pictures: [TREE, RUNE] },
    // alone in a frame on another page, whose controls come when the thing is there
    {
      path: "game/data/characters/vexora/?view=model&embed=1#skin=1",
      words: [CHAMPION.name, "Next animation"],
    },
    { path: `${MAPS_FOLDER}/map77/?view=map&embed=1`, words: [MOUNTAIN, "Zoom in"] },
    { path: "", search: "frost fox", pictures: [MONSTER] },
    { path: "", search: "vexora", pictures: [CHAMPION.name, SKIN] },
    { path: "", search: "lucky drill", pictures: ["Lucky Drill Charm"] },
    { path: "", search: "hud", words: ["Game interface"] },
  ],
};
