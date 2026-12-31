// What the lines of VALORANT, 2XKO and Teamfight Tactics say on the page (src/extensions/sounds): their
// lists and files here are made of a few things.
import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import "../list-library.ts";

const { gameOf } = await import("../../src/extensions/sounds/state/games.ts");
const { boomKey, finderIn } = await import("../../src/extensions/sounds/state/tft.ts");
type Line = import("../../src/extensions/sounds/state/files.ts").Line;
type SoundKind = import("../../src/extensions/sounds/state/files.ts").SoundKind;

afterEach(() => mock.restoreAll());

/** the names of a version whose server has these files, by the end of their addresses. The page has no texts for
 *  `later`, what the game got after it was written */
async function namesFrom(
  version: string,
  lists: object[],
  files: Record<string, unknown>,
  later: string[] = [],
) {
  mock.method(globalThis, "fetch", async (url: string) => {
    const end = Object.keys(files).find((name) => url.includes(name));
    return end ? Response.json(files[end]) : new Response("", { status: 404 });
  });
  const commands = { "need-healing": { en_us: "Need healing" }, commend: { en_us: "Praise" } };
  const index = { version, languages: ["en_us"], commands, lists } as never;
  const names = await gameOf(version)?.loadNames({
    version,
    index,
    t: ((key: string) => (later.includes(key) ? key : `{${key}}`)) as never,
    translated: (words: string) => words,
    signal: new AbortController().signal,
  });
  assert.ok(names);

  /** "moment: title", with whom it is about */
  const say = (list: number, line: object, kind: SoundKind = "voice") => {
    const full = { id: "x", recordings: {}, ...line } as Line;
    const { moment, title, about, skin } = names.read(full, kind, lists[list] as never);
    return [`${moment}: ${title}`, about ?? skin].filter(Boolean).join(" @");
  };
  return { names, say };
}

test("a line of VALORANT says about whom, where and with which ability", async () => {
  const agent = (id: string, name: string) => ({
    id,
    name,
    portraits: { icon: null },
    abilities: [{ slot: "Q", name: `${name}'s Q` }],
  });
  const lists = [
    { id: "wushu", kind: "agent", agent: "wushu", voice: 3 },
    { id: "announcer", kind: "announcer", voice: 1 },
    { id: "map_ascent", kind: "map", map: "ascent", voice: 1 },
    { id: "protocol", kind: "weapon", theme: "theme_protocol", voice: 1 },
  ];
  const { names, say } = await namesFrom("val/latest", lists, {
    "/agents/": { version: "13.11", agents: [agent("wushu", "Jett"), agent("thorne", "Sage")] },
    "/maps/": { version: "13.11", maps: [{ id: "ascent", name: "Ascent", preview: null }] },
  });

  assert.deepEqual(
    names.entries.map(({ group, name }) => [group, name]),
    [
      ["agents", "Jett"],
      ["announcers", "{list_announcer}"],
      ["maps", "Ascent"],
      ["others", "Theme protocol"],
    ],
  );
  const cases: [object, string][] = [
    [{ moment: "matchstart", agent: "thorne", side: "ally" }, "matchstart: Sage · {ally} @thorne"],
    [{ moment: "ability", slot: "Q", detail: "cast" }, "ability: Jett's Q · Cast"],
    [{ moment: "command", detail: "need-healing" }, "command: Need healing"],
    [{ moment: "command", detail: "lets-rush", place: "a" }, "command: Lets rush · A"],
    [{ moment: "roundstart", detail: "commend" }, "roundstart: Praise"],
    [{ moment: "kill" }, "kill: {general}"],
    [
      { moment: "conversation", with: "thorne", text: { en_us: "Hey!" } },
      "conversation: Hey! @thorne",
    ],
    [{}, "other: {general}"],
  ];
  for (const [line, expected] of cases) {
    assert.equal(say(0, line), expected);
  }
});

test("a sound of 2XKO says its move, its fighter and its skin", async () => {
  const lists = [
    { id: "ahri", fighter: "ahri", voice: 1, effects: 1 },
    { id: "announcer", voice: 1 },
  ];
  const moves = [{ name: "Foxfire", input: "S1" }];
  const skin = (id: string, isBase: boolean) => ({
    id,
    name: id,
    fighter: "ahri",
    isBase,
    picture: null,
  });
  const { names, say } = await namesFrom("2xko/latest", lists, {
    "/fighters/": {
      version: "1.3.3",
      fighters: [
        { id: "ahri", name: "Ahri", portraits: { small: null }, moves },
        { id: "yasuo", name: "Yasuo", portraits: { small: null }, moves: [] },
      ],
    },
    "/skins/": {
      version: "1.3.3",
      skins: [skin("ahriarcade", false), skin("ahribase", true)],
    },
  });

  assert.deepEqual(
    names.skinsOf?.("ahri").map(({ id }) => id),
    ["ahribase", "ahriarcade"],
  );
  assert.equal(
    say(0, {
      id: "ahri_base_vo_intro_with_yasuo_a_01",
      with: "yasuo",
      moment: "intro",
      skin: "ahribase",
    }),
    "conversation: Yasuo @yasuo",
  );
  assert.equal(
    say(0, { id: "ahri_base_vo_special_s1", moment: "special", input: "S1", skin: "ahribase" }),
    "special: Foxfire @ahribase",
  );
  assert.equal(
    say(0, { id: "ahri_base_vo_taunt_01", moment: "taunt", mood: "salty", skin: "ahribase" }),
    "taunt: {mood_salty} @ahribase",
  );
  assert.equal(
    say(0, { id: "ahri_arcade_a1_crc_cast" }, "effects"),
    "any: A1 crouching cast @ahriarcade",
  );
  assert.equal(say(1, { id: "vo_announcer_menu_ahriselectcallout" }), "any: Ahri @ahri");
});

test("a sound of Teamfight Tactics says its champion's ability, its song or its moment", async () => {
  const lists = [
    { id: "ahri", kind: "champion", champions: ["ahri"], voice: 1 },
    { id: "set_19", kind: "set", music: 1 },
    { id: "tactician_umbra", kind: "tactician", name: "Umbra", itemIds: [7, 8], effects: 1 },
    { id: "tactician_new", kind: "tactician", name: "New One", effects: 1 },
  ];
  const { names, say } = await namesFrom("tft/latest", lists, {
    "/champions/": {
      version: "19.2",
      champions: [{ id: "TFT19_Ahri", key: "ahri", name: "Ahri", icon: "ahri.png" }],
    },
    "/traits/": { version: "19.2", traits: [] },
    companions: [{ itemId: 7, name: "Umbra the Dark", loadoutsIcon: "/umbra.png" }],
  });

  assert.deepEqual(
    names.entries.map(({ group, name, aliases }) => [group, name, aliases?.join()]),
    [
      ["champions", "Ahri", "ahri"],
      ["sets", "{set}", undefined],
      ["companions", "Umbra the Dark", "7,8"],
      ["companions", "New One", undefined],
    ],
  );
  const cases: [string, string, string][] = [
    ["a_ahriskin04_spell3dqcast01", "ability", "ability: Q · Cast"],
    ["a_ahriskin04_move2dstandard02", "move", "move: {general}"],
    ["a_ahriskin04_move2dfirst01", "move", "move: First"],
    ["a_ahriskin04_buy01", "buy", "shop: Buy"],
  ];
  for (const [id, moment, expected] of cases) {
    assert.equal(say(0, { id, moment }), expected);
  }
  assert.equal(
    say(1, { id: "a_music_me_set19_disco_top_act2_prep_gold_a" }, "music"),
    "song:disco: Top act 2 prep gold a",
  );
  assert.equal(names.titleOf?.("song:disco"), "Disco");
});

test("what VALORANT and 2XKO got later is said in the makers' words", async () => {
  const words = ["m_robot", "spectators", "a_rooftop", "list_crowds", "mood_smug"];
  const valorant = await namesFrom("val/latest", [{ id: "robot", kind: "robot" }], {}, words);
  assert.equal(valorant.names.entries[0].name, "Robot");
  assert.equal(
    valorant.say(0, { moment: "rescue", team: "spectators", place: "a_rooftop" }),
    "rescue: A rooftop · Spectators",
  );
  assert.equal(valorant.say(0, { moment: "rescue", side: "attackers" }), "rescue: {attackers}");

  const lists = [{ id: "crowds" }, { id: "ahri", fighter: "ahri" }];
  const twoXko = await namesFrom("2xko/latest", lists, {}, words);
  assert.deepEqual(
    twoXko.names.entries.map(({ name }) => name),
    ["Crowds", "Ahri"],
  );
  assert.equal(twoXko.say(1, { moment: "taunt", mood: "smug", skin: "base" }), "taunt: Smug @base");
});

test("what players own is found by its number, or by the folder of its picture", async () => {
  const thing = (key: string, itemId: number, folder: string, more = {}) => ({
    key,
    itemId,
    name: key.toUpperCase(),
    rarity: "standard",
    stars: null,
    picture: `tft/plugins/gamefeatures/${folder}/content/t_${key}.png`,
    tags: [],
    ...more,
  });
  const lists = [
    { id: "tactician_fox_a", kind: "tactician", name: "Makers' fox", itemIds: [7, 8] },
    { id: "arena_den", kind: "arena", itemIds: [7] },
    { id: "boom_donuts", kind: "boom", effects: 3 },
    { id: "portal_sun", kind: "portal", effects: 1 },
    { id: "boom_shared", kind: "boom", effects: 1 },
    { id: "boom_nameless", kind: "boom", effects: 1 },
  ];
  const { names } = await namesFrom("tft/latest", lists, {
    "/legends/": { version: "20.1", legends: [thing("fox_a_tier1", 7, "tactician_fox")] },
    "/arenas/": { version: "20.1", arenas: [thing("den", 7, "arena_den")] },
    "/booms/": {
      version: "20.1",
      booms: [
        thing("donuts_tier3", 1, "boom_donuts", { stars: 3 }),
        thing("donuts_tier1", 2, "boom_donuts", { stars: 1 }),
        thing("star_tier3", 3, "boom_nameless", { name: null }),
      ],
    },
    "/portals/": { version: "20.1", portals: [thing("sun", 9, "portal_sun")] },
  });
  assert.deepEqual(
    names.entries.map(({ name, page }) => [name, page]),
    [
      ["FOX_A_TIER1", "/tft/latest/?view=collection&legend=fox_a_tier1"],
      ["DEN", "/tft/latest/?view=collection&arena=den"],
      ["DONUTS_TIER1", "/tft/latest/?view=collection&boom=donuts_tier1"],
      ["SUN", "/tft/latest/?view=collection&portal=sun"],
      ["Shared", undefined],
      ["Nameless", "/tft/latest/?view=collection&boom=star_tier3"],
    ],
  );
});

test("a boom of League's client is found by the name of its picture", () => {
  const cases: [string, string][] = [
    ["boom_ahri_prestige_spiritblossom", "/x/Boom_AhriPrestigeSpiritBlossom.png"],
    ["boom_donuts", "/x/BP_Boom_DonutsT3.png"],
    ["boom_abyssal_chasm", "/x/boom_abyssal_chasm_3.png"],
  ];
  for (const [id, picture] of cases) {
    assert.equal(boomKey(id), boomKey(picture));
    const boom = { key: "", itemId: 1, name: "Boom", family: "", rarity: "", stars: 0, picture };
    assert.equal(finderIn({ things: [boom] })({ id, kind: "boom" })?.name, "Boom");
  }
});

test("VALORANT joins the indexes without replacing the voices or loading other weapons", async () => {
  const { withEffects } = await import("../../src/extensions/sounds/state/files.ts");
  const index = {
    version: "13.11",
    languages: ["en_us"],
    lists: [{ id: "wushu", agent: "wushu", voice: 2 }],
  };
  const joined = withEffects(index, [
    { id: "effects_agent_wushu", agent: "wushu", effects: 5 },
    { id: "effects_weapon_halberd", weapon: "halberd", effects: 3 },
    { id: "effects_map_harbour", map: "harbour", effects: 1 },
  ]);
  assert.equal(joined.lists.length, 3);
  assert.equal(joined.lists[2].id, "map_harbour");
  assert.equal(joined.lists[2].effectsFile, "effects_map_harbour");
  assert.deepEqual(joined.lists[0], {
    ...index.lists[0],
    effects: 5,
    effectsFile: "effects_agent_wushu",
  });

  const { names, say } = await namesFrom(
    "val/latest",
    joined.lists,
    {
      "/agents/": {
        agents: [
          {
            id: "wushu",
            name: "Jett",
            portraits: {},
            abilities: [{ slot: "X", name: "Blade Storm" }],
          },
        ],
      },
      "/weapons/zh_cn": { weapons: [{ id: "halberd", name: "长戟" }] },
      "/weapons/": { weapons: [{ id: "halberd", name: "Halberd" }] },
      "/skins/": {
        skins: [
          { id: "cinder", name: "Cinder", weapon: "halberd", isStandard: false },
          { id: "plain", name: "Standard", weapon: "halberd", isStandard: true },
        ],
      },
    },
    ["action_light_spark"],
  );
  assert.equal(names.entries[1].name, "Halberd");
  assert.deepEqual(names.entries[1].search, ["长戟"]);
  assert.equal(names.titleOf?.("slot_X", joined.lists[0]), "Blade Storm");
  assert.equal(say(0, { action: "cast", slot: "X" }, "effects"), "slot_X: {action_cast}");
  assert.equal(
    say(1, { weapon: "halberd", skin: "cinder", action: "magout", perspective: "fp" }, "effects"),
    "reload: {action_magout} · {heard_fp} @cinder",
  );
  assert.equal(say(1, { action: "light_spark" }, "effects"), "light_spark: Light spark");
  assert.equal(say(1, { detail: "loose_spring" }, "effects"), "other: Loose spring");
  const skins = () => names.skinsOf?.("effects_weapon_halberd").map((skin) => skin.id);
  assert.deepEqual(skins(), ["other"]);
  await names.prepare?.("effects_weapon_halberd");
  assert.deepEqual(skins(), ["plain", "cinder", "other"]);
});
