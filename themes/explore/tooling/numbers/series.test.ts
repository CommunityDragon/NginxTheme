// One number through the patches, and the line it makes (src/extensions/numbers/state/series.ts,
// chart.ts, story.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ability, Champion, Item } from "../../src/extensions/numbers/state/files.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { changesOf, championSeries, ranksOf, thingSeries } = await import(
  "../../src/extensions/numbers/state/series.ts"
);
const { heldAt, heldValues, lineOf, nextChange, patchesFrom, patchTicks, valueTicks } =
  await import("../../src/extensions/numbers/state/chart.ts");
const { mostChanged, versionsSince } = await import("../../src/extensions/numbers/state/story.ts");

const bolt = (damage: string, more: Partial<Ability> = {}): Ability => ({
  slot: "Q",
  spell: "BoltQ",
  name: "Bolt",
  ranks: 2,
  description: `Fires a bolt that deals ${damage} magic damage to all enemies it passes through.`,
  cooldown: [9, 8],
  ...more,
});
const champion = (health: number, abilities: Ability[]) =>
  ({ alias: "Test", name: "Test", stats: { health }, abilities }) as unknown as Champion;

const versions = [
  { patch: "12.2", data: champion(600, [bolt("50/90")]) },
  { patch: "12.1", data: champion(580, [bolt("45/80")]) },
  { patch: "11.3", data: champion(580, [bolt("40/70")]) },
  { patch: "11.1", data: champion(570, [bolt("45/80")]) },
];
const patches = ["11.1", "11.2", "11.3", "11.4", "12.1", "12.2", "12.3"];

const find = (id: string) => {
  const found = championSeries(versions).find((one) => one.id === id);
  assert.ok(found, id);
  return found;
};

test("a number of a text through the patches, and a stat that hardly moved", () => {
  const damage = find("q.text1");
  assert.equal(damage.words, "bolt that deals … magic damage to all");
  assert.deepEqual(
    damage.points.map(({ patch, values }) => [patch, values]),
    [
      ["11.1", [45, 80]],
      ["11.3", [40, 70]],
      ["12.1", [45, 80]],
      ["12.2", [50, 90]],
    ],
  );
  assert.deepEqual([ranksOf(damage), changesOf(damage, 1)], [2, 3]);
  assert.equal(changesOf(find("stats.health"), 1), 2);
  assert.equal(changesOf(find("q.cooldown"), 1), 0);
  assert.equal(mostChanged(championSeries(versions)).id, "q.text1");
});

test("a time is known from the first patch whose files have it", () => {
  const cast = (castTime?: number) => champion(600, [bolt("50/90", { castTime })]);
  const seriesOf = (...times: (number | undefined)[]) =>
    championSeries(
      times.map((time, index) => ({ patch: `14.${times.length - index}`, data: cast(time) })),
    ).find(({ id }) => id === "q.castTime");

  // 14.3 was not made again yet
  const slower = seriesOf(0.25, 0.25, undefined, 0.4, undefined);
  assert.deepEqual(slower?.points, [
    { patch: "14.2", values: [0.4] },
    { patch: "14.4", values: [0.25] },
  ]);
  assert.equal(seriesOf(0, 0), undefined);
  assert.equal(seriesOf(undefined), undefined);
});

test("an ability that was another one has no line from before that", () => {
  const old = bolt("300/400", {
    spell: "OldQ",
    name: "Stone Skin",
    description: "Turns to stone, which takes 30/40 less damage from every attack for 4 seconds.",
    cooldown: [20, 18],
  });
  const all = championSeries([...versions, { patch: "10.1", data: champion(570, [old]) }]);
  const cooldown = all.find(({ id }) => id === "q.cooldown");
  assert.equal(cooldown?.start, "rebuilt");
  assert.equal(cooldown?.points[0].patch, "11.1");
  assert.equal(all.find(({ id }) => id === "stats.health")?.start, undefined);
});

test("a price has a gap while the item was gone", () => {
  const sword = (priceTotal: number) =>
    ({
      id: 1,
      name: "Sword",
      description: "",
      parts: [],
      stats: {},
      priceTotal,
    }) as unknown as Item;
  const [price] = thingSeries([
    { patch: "12.2", data: sword(400) },
    { patch: "11.3", data: null },
    { patch: "11.1", data: sword(350) },
  ]);
  const held = heldValues(price, patches, 1);
  assert.deepEqual(held, [
    { from: 0, to: 1, value: 350 },
    { from: 5, to: 6, value: 400 },
  ]);
  assert.equal(heldAt(held, 3), undefined);
  assert.equal(lineOf(held, [350, 400], 7), "M0 100H16.67M83.33 0H100");
});

test("a value holds until a patch changes it", () => {
  const held = heldValues(find("q.text1"), patches, 2);
  assert.deepEqual(held, [
    { from: 0, to: 1, value: 80 },
    { from: 2, to: 3, value: 70 },
    { from: 4, to: 4, value: 80 },
    { from: 5, to: 6, value: 90 },
  ]);
  assert.deepEqual(valueTicks(held), [70, 75, 80, 85, 90]);
  assert.equal(lineOf(held, [70, 90], 5), "M0 50H50V100H100V50H125V0H150");
  assert.deepEqual(
    [nextChange(held, 6, 7, -1), nextChange(held, 5, 7, -1), nextChange(held, 2, 7, 1)],
    [5, 4, 4],
  );
});

test("round values around one that is always the same, and around small ones", () => {
  assert.deepEqual(valueTicks([{ from: 0, to: 1, value: 0.625 }]), [0.6, 0.8]);
  assert.deepEqual(
    valueTicks([
      { from: 0, to: 1, value: 0.2 },
      { from: 2, to: 3, value: 0.35 },
    ]),
    [0.2, 0.25, 0.3, 0.35],
  );
});

test("the patches of the line, and the first of each year below it", () => {
  assert.deepEqual(patchesFrom("11.2", "12.1", ["pbe", ...[...patches].reverse()], []), [
    "11.2",
    "11.3",
    "11.4",
    "12.1",
  ]);
  const long = [11, 12, 13].flatMap((season) =>
    Array.from({ length: 24 }, (_, index) => `${season}.${index + 1}`),
  );
  assert.deepEqual(
    patchTicks([...long, "pbe"]).map((index) => long[index]),
    ["11.1", "12.1", "13.1"],
  );
});

test("only since a patch, which has what the one before it had", () => {
  const { versions: some, first } = versionsSince(versions, "11.1", "11.4");
  assert.deepEqual([some.map(({ patch }) => patch), first], [["12.2", "12.1", "11.4"], "11.4"]);
  assert.equal(some[2].data, versions[2].data);
  assert.equal(versionsSince(versions, "11.1", "").versions, versions);
});
