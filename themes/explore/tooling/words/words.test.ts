// Names and places for what a game got after the page was written (src/lib/words).
import assert from "node:assert/strict";
import { test } from "node:test";
import { inOrder, orderIn, placeIn, spelledOut, wordFor, wordIn } from "../../src/lib/words.ts";

const texts: Record<string, string> = { rarity_epic: "Epic" };
const t = (key: string) => texts[key] ?? key;
const WORDS = [
  { kind: "rarity", id: "ancient", name: "Ancient One" },
  { kind: "rarity", id: "epic", name: "EPIC" },
  { kind: "part", id: "cape", name: "Cape" },
];

test("the makers' words are written as a person writes them", () => {
  const written = {
    firstBuyTime: "First buy time",
    BaseDamagePerTick: "Base damage per tick",
    APRatio: "AP ratio",
    DoTDamage: "DOT damage",
    "last-of-half": "Last of half",
    super_assist: "Super assist",
    cape: "Cape",
    MVP: "MVP",
    level2: "Level 2",
    "": "",
  };
  for (const [word, spelled] of Object.entries(written)) {
    assert.equal(spelledOut(word), spelled);
  }
});

test("a name is the page's own, or that of the files, or the makers' word", () => {
  assert.equal(wordFor(t, "rarity", "epic", "EPIC"), "Epic");
  assert.equal(
    wordFor(t, "rarity", "ancient", wordIn(WORDS, "rarity", "ancient")?.name),
    "Ancient One",
  );
  assert.equal(
    wordFor(t, "rarity", "ancientOne", wordIn(WORDS, "part", "ancientOne")?.name),
    "Ancient one",
  );
  assert.equal(wordFor(t, "rarity", "ancient", ""), "Ancient");
});

test("the order of the files counts more than the one the page knows", () => {
  assert.deepEqual(orderIn(WORDS, "rarity", ["epic"]), ["ancient", "epic"]);
  assert.deepEqual(orderIn(WORDS, "class", ["rifle"]), ["rifle"]);
});

test("what is new comes after what is known, once", () => {
  const order = ["common", "rare", "epic"];
  assert.deepEqual(inOrder(order, ["ancient", "epic", "common", "ancient"]), [
    "common",
    "epic",
    "ancient",
  ]);
  assert.ok(placeIn(order, "ancient") > placeIn(order, "epic"));
});
