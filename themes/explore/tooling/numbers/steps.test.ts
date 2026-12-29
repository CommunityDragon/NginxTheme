// What each patch changed (src/extensions/numbers/state/steps.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ability, Item } from "../../src/extensions/numbers/state/files.ts";
import { shortened, wordDiff } from "../../src/lib/word-diff.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { championSteps, STATS_STEPS, THING_STEPS, thingSteps } = await import(
  "../../src/extensions/numbers/state/steps.ts"
);

const ability = (spell: string, change: Partial<Ability> = {}): Ability => ({
  slot: "Q",
  spell,
  name: spell,
  ranks: 5,
  description: `${spell} hurts whoever it hits.`,
  ...change,
});

test("a champion", () => {
  const versions = [
    { patch: "16.2", data: { stats: { armor: 30 }, abilities: [ability("Orb")] } },
    { patch: "16.1", data: { stats: { armor: 28 }, abilities: [ability("Orb")] } },
    {
      patch: "15.9",
      data: { stats: { armor: 28 }, abilities: [ability("Orb", { cooldown: [9] })] },
    },
    {
      patch: "14.1",
      data: { stats: { armor: 28 }, abilities: [ability("Old", { cooldown: [9] })] },
    },
    {
      patch: "13.1",
      data: { stats: { armor: 28 }, abilities: [ability("Old", { cooldown: [8] })] },
    },
  ];
  const steps = championSteps(versions, "11.1");
  const patchesOf = (of: string) => steps.get(of)?.map(({ patch }) => patch);

  assert.deepEqual(patchesOf(STATS_STEPS), ["16.2", "13.1"]);
  assert.deepEqual(patchesOf("Orb"), ["16.1", "15.9", "14.1", "13.1"]);
  assert.deepEqual(steps.get("Orb")?.[0].since.rows, [{ what: "cooldown", from: "9", to: "" }]);
  assert.equal(steps.get("Orb")?.[1].since.rows[0].from, "Old");
  assert.deepEqual(steps.get("Orb")?.[2].since.rows, [{ what: "cooldown", from: "8", to: "9" }]);
  assert.equal(steps.get("Orb")?.[3].since.isNew, true);
  assert.equal(championSteps(versions, "13.1").get("Orb")?.length, 3);
  assert.equal(championSteps([{ patch: "16.2", data: null }], "11.1").size, 0);
});

test("an item that was gone for a while", () => {
  const sword = (change: Partial<Item>) =>
    ({
      name: "Sword",
      description: "",
      price: 5,
      priceTotal: 5,
      inStore: true,
      stats: {},
      ...change,
    }) as Item;
  const steps = thingSteps(
    [
      { patch: "16.3", data: sword({ inStore: false }) },
      { patch: "16.2", data: sword({ parts: ["Dagger", "Belt"], description: "Cuts." }) },
      { patch: "16.1", data: sword({ parts: ["Belt", "Dagger"] }) },
      { patch: "14.2", data: null },
      { patch: "14.1", data: sword({}) },
    ],
    "14.1",
  ).get(THING_STEPS);

  assert.deepEqual(
    steps?.map(({ patch }) => patch),
    ["16.3", "16.2", "16.1", "14.2"],
  );
  assert.equal(steps?.[0].since.shop, "out");
  assert.deepEqual(steps?.[0].since.rows, [{ what: "parts", from: "Belt, Dagger", to: "" }]);
  assert.deepEqual(steps?.[1].since.rows, []);
  assert.deepEqual(steps?.[1].since.text, { from: "", to: "Cuts." });
  assert.equal(steps?.[2].since.isNew, true);
  assert.equal(steps?.[3].since.isGone, true);
});

test("the words around what is different", () => {
  const long = "one two three four five six seven eight nine ten eleven twelve";
  const texts = (from: string, to: string) => shortened(wordDiff(from, to)).map(({ text }) => text);

  assert.deepEqual(texts(`${long} 40 ${long}`, `${long} 50 ${long}`), [
    "… six seven eight nine ten eleven twelve ",
    "40",
    "50",
    " one two three four five six seven …",
  ]);
  assert.deepEqual(texts(`1 ${long} ${long} 3`, `2 ${long} ${long} 4`).slice(2, 3), [
    " one two three four five six seven … six seven eight nine ten eleven twelve ",
  ]);
  assert.deepEqual(texts("deals 40 damage", "deals 50 damage"), ["deals ", "40", "50", " damage"]);
});
