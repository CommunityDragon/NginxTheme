// What the page of a Teamfight Tactics set works out: a champion's stats for its stars, what an item
// gives, the groups of the overviews, the filter and the addresses (src/extensions/tftset/state).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Augment, Champion, Item, Trait } from "../../src/extensions/tftset/state/files.ts";
import type { SetState } from "../../src/extensions/tftset/state/tftset.ts";
import { known } from "../list-library.ts";

const address = { search: "" };
Object.assign(globalThis, { location: address });
const { givenBy, statsOf } = await import("../../src/extensions/tftset/state/amounts.ts");
const lists = await import("../../src/extensions/tftset/state/lists.ts");
const { addressOf, isList, onlyInAddress, picksInAddress, starsInAddress } = await import(
  "../../src/extensions/tftset/state/address.ts"
);
const { costColor } = await import("../../src/lib/tft-costs.ts");
const { teamKey, teamUrl } = await import("../../src/lib/tft-team.ts");

/** a name stands for itself */
const t = (key: string) => key;

const elise = {
  key: "elise",
  id: "DA_Elise19",
  name: "Elise",
  icon: "elise.png",
  cost: 1,
  traits: ["ionicspark"],
  stats: {
    health: [700, 1260, 2268],
    attackDamage: [50, 75, 113],
    attackSpeed: 0.6,
    armor: 40,
    magicResist: 40,
    mana: 120,
    startingMana: 60,
    range: 1,
    critChance: 0.25,
    critDamage: 1.4,
  },
} as unknown as Champion;

const tibbers = {
  ...elise,
  key: "tibbers",
  name: "Tibbers",
  cost: 5,
  traits: [],
  stats: { ...elise.stats, health: null, attackDamage: [null, null, null], mana: null },
} as unknown as Champion;

const akali = { ...elise, key: "akali", name: "Akali", cost: 5, traits: [] } as Champion;

const spark = {
  key: "ionicspark",
  name: "Ionic Spark",
  icon: "spark.png",
  isUnique: false,
  levels: [{ units: 2 }, { units: 4 }, { units: 4 }],
  champions: ["akali", "elise", "gone"],
} as unknown as Trait;

const byKey = <T extends { key: string }>(things: T[]) => ({
  value: new Map(things.map((thing) => [thing.key, thing])),
});

const stateWith = (text: string) =>
  ({
    text: { value: text },
    list: { value: "champions" },
    searchWords: (kind: string, key: string) =>
      kind === "champion" && key === "elise" ? ["yilisi"] : undefined,
    byKey: { champions: byKey([elise, akali]), traits: byKey([spark]) },
  }) as unknown as SetState;

const shown = (champion: Champion, stars: number) =>
  Object.fromEntries(
    statsOf(champion.stats, stars, t).map(({ id, value, aside }) => [
      id,
      aside ? `${value} (${aside})` : value,
    ]),
  );

test("a champion's stats follow its stars", () => {
  assert.deepEqual(shown(elise, 2), {
    health: "1260 (700/1260/2268)",
    mana: "60 / 120",
    attackDamage: "75 (50/75/113)",
    attackSpeed: "0.60",
    armor: "40",
    magicResist: "40",
    critChance: "25% (× 140%)",
    range: "1",
  });
  assert.equal(shown(elise, 3).health, "2268 (700/1260/2268)");
});

test("a stat the game does not say is left out", () => {
  const stats = shown(tibbers, 1);
  assert.equal("health" in stats, false);
  assert.equal("attackDamage" in stats, false);
  assert.equal("mana" in stats, false);
  assert.equal(stats.armor, "40");
});

test("an item gives shares in percent, and the rest as it is", () => {
  const item = { stats: { attackDamage: 0.1, health: 150, critChance: 0.35, manaRegen: 1 } };
  assert.deepEqual(
    givenBy(item as unknown as Item, t).map(({ id, amount }) => `${id} ${amount}`),
    ["attackDamage +10%", "health +150", "critChance +35%", "manaRegen +1"],
  );
});

test("an item of an older set can give attack damage as a plain number", () => {
  const item = { stats: { attackDamageFlat: 10, dodgeChance: 0.15 } } as unknown as Item;
  assert.deepEqual(
    givenBy(item, t).map(({ name, amount }) => `${name} ${amount}`),
    ["Attack damage +10", "Dodge chance +15%"],
  );
});

test("a stat that came later has a name, and says whether it is a share", () => {
  const item = { stats: { armor: 20, tenacity: 0.2, extraRange: 1 } } as unknown as Item;
  assert.deepEqual(
    givenBy(item, known("stat_tenacity", "stat_extraRange")).map(
      ({ name, amount }) => `${name} ${amount}`,
    ),
    ["text: stat_armor +20", "Tenacity +20%", "Extra range +1"],
  );
});

test("a kind of item and a tier that came later have a heading, after the others", () => {
  const item = (name: string, kind: string) => ({ name, kind }) as Item;
  const items = [item("a", "relic"), item("b", "special"), item("c", "craftable")];
  const ids = (groups: { id: string }[]) => groups.map(({ id }) => id);
  assert.deepEqual(ids(lists.byItemKind(items)), ["craftable", "special", "relic"]);
  // the files' own order counts more
  const words = ["relic", "craftable", "special"].map((id) => ({ kind: "kind", id, name: "" }));
  assert.deepEqual(ids(lists.byItemKind(items, words)), ["relic", "craftable", "special"]);

  const augment = (name: string, tier: string | null) => ({ name, tier }) as Augment;
  const augments = [augment("a", "cosmic"), augment("b", null), augment("c", "gold")];
  assert.deepEqual(ids(lists.byTier(augments)), ["gold", "cosmic"]);
  assert.deepEqual(ids(lists.byTier(augments, { isOld: true })), ["gold", "cosmic", lists.NO_TIER]);
});

test("a champion that costs more than any before has a colour", () => {
  assert.equal(costColor(9), costColor(6));
  assert.notEqual(costColor(5), costColor(6));
  assert.equal(costColor(0), undefined);
});

test("champions stand by cost, then by name", () => {
  const groups = lists.byCost([tibbers, akali, elise]);
  assert.deepEqual(
    groups.map(({ id, things }) => [id, things.map(({ name }) => name)]),
    [
      ["1", ["Elise"]],
      ["5", ["Akali", "Tibbers"]],
    ],
  );
});

test("an augment without a tier is not offered", () => {
  const augment = (name: string, tier: string | null) => ({ name, tier }) as Augment;
  const groups = lists.byTier([augment("b", "gold"), augment("a", "silver"), augment("c", null)]);
  assert.deepEqual(
    groups.map(({ id }) => id),
    ["silver", "gold"],
  );
});

test("the augments of the champions of set 8, which had no tier, stand after the others", () => {
  const augment = (name: string, tier: string | null) => ({ name, tier }) as Augment;
  const groups = lists.byTier([augment("hero", null), augment("b", "gold")], {
    isOld: true,
  });
  assert.deepEqual(
    groups.map(({ id }) => id),
    ["gold", lists.NO_TIER],
  );
});

test("a trait has each of its steps once, and its champions from the cheapest on", () => {
  assert.equal(lists.stepsOf(spark), "2 / 4");
  assert.deepEqual(
    lists.championsOf(stateWith(""), spark).map(({ name }) => name),
    ["Elise", "Akali"],
  );
});

test("the filter looks in names, in a champion's traits and in a trait's champions", () => {
  assert.equal(lists.isFound(stateWith(" ELI "), elise), true);
  assert.equal(lists.isFound(stateWith("yi lisi"), elise), true);
  assert.equal(lists.isFound(stateWith("ionic"), elise), true);
  assert.equal(lists.isFound(stateWith("ionic"), akali), false);
  assert.equal(lists.isFound(stateWith("akali"), spark), true);
});

test("an address leads back to what it was made from", () => {
  const pages = [
    { kind: "champions", key: "" },
    { kind: "champions", key: "elise" },
    { kind: "traits", key: "" },
    { kind: "augments", key: "worththewait" },
  ] as const;
  for (const page of pages) {
    address.search = addressOf(page);
    assert.deepEqual(picksInAddress(), page);
    assert.equal(starsInAddress(), 1);
  }
  address.search = addressOf({ kind: "champions", key: "elise" }, { stars: 3 });
  assert.equal(starsInAddress(), 3);
  address.search = "?view=tftset&show=nothing&stars=9";
  assert.deepEqual(picksInAddress(), { kind: "champions", key: "" });
  assert.equal(starsInAddress(), 1);
});

test("the items have a stat in their address and the augments a tier, other lists neither", () => {
  const all = { items: "&stat=health", augments: "&tier=health", traits: "" } as const;
  for (const [kind, filter] of Object.entries(all)) {
    const picks = { kind: kind as keyof typeof all, key: "" };
    address.search = addressOf(picks, { only: "health" });
    assert.equal(address.search, `?view=tftset&show=${kind}${filter}`);
    assert.equal(onlyInAddress(picks.kind), filter && "health");
  }
});

test("things come up over the lists and the shop, which is a page with a champion too", () => {
  assert.equal(isList({ kind: "traits", key: "" }), true);
  assert.equal(isList({ kind: "shop", key: "elise" }), true);
  assert.equal(isList({ kind: "champions", key: "elise" }), false);
});

test("the text and the picked stat have to fit an item both", () => {
  const item = (name: string, stats: object) => ({ key: name, name, stats, kind: "craftable" });
  const items = [item("Blade", { attackDamageFlat: 10 }), item("Belt", { health: 150 })];
  const left = (text: string, only: string) => {
    const state = { ...stateWith(text), only: { value: only }, items: { value: items } };
    const groups = lists.groupsIn.items({ ...state, words: { value: [] } } as unknown as SetState);
    return groups.flatMap(({ things }) => things.map(({ name }) => name));
  };
  assert.deepEqual(left("", ""), ["Belt", "Blade"]);
  assert.deepEqual(left("b", "attackDamage"), ["Blade"]);
  assert.deepEqual(left("belt", "attackDamage"), []);
});

test("the table of all champions keeps its stars, and a champion's page says nothing of it", () => {
  const table = { form: "side", sort: "-health", compare: ["elise", "vi"] } as const;
  const settings = { stars: 2, table: { ...table, compare: [...table.compare] } };
  assert.equal(
    addressOf({ kind: "champions", key: "" }, settings),
    "?view=tftset&as=side&sort=-health&compare=elise,vi&stars=2",
  );
  assert.equal(
    addressOf({ kind: "champions", key: "vi" }, settings),
    "?view=tftset&champion=vi&stars=2",
  );
  assert.equal(addressOf({ kind: "traits", key: "" }, settings), "?view=tftset&show=traits");
  assert.equal(addressOf({ kind: "champions", key: "" }, { stars: 2 }), "?view=tftset");
});

test("a unit has the same name on the planner in every set", () => {
  assert.deepEqual(
    ["TFT18_Ornn", "DA_18_Ornn", "DA_Ornn19"].map((id, index) => teamKey(id, [18, 18, 19][index])),
    ["Ornn", "Ornn", "Ornn"],
  );
  assert.equal(teamUrl("tft/latest", ["Ornn", "Xayah"]), "/tft/?view=tftplan#team=Ornn.Xayah");
  assert.equal(
    teamUrl("tft/latest", ["Ornn", "Xayah"], "Collab"),
    "/tft/?view=tftplan#team=Ornn.Xayah&group=Collab",
  );
});
