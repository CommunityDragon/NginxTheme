// The table of things with their numbers, a few of them side by side, and the address of both.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addTable, NO_TABLE, tableIn, toggled, withOne } from "../../src/lib/number-pages.ts";
import {
  BY_NAME,
  behindBest,
  bestOf,
  comparedIn,
  isDifferentIn,
  type NumberColumn,
  nextOrder,
  orderIn,
  sortedBy,
  sortOf,
  type TableThing,
  telling,
} from "../../src/lib/number-table.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });

interface Sword extends TableThing {
  price: number | null;
  damage: number | null;
  material?: string;
}

const COLUMNS: NumberColumn<Sword>[] = [
  { id: "price", name: "Price", isLessBetter: true, read: ({ price }) => price, write: String },
  {
    id: "damage",
    name: "Damage",
    read: ({ damage }) => damage,
    write: String,
    isAlike: (swords) => new Set(swords.map(({ material }) => material)).size === 1,
  },
];
const [PRICE, DAMAGE] = COLUMNS;

const sword = (key: string, price: number | null, damage: number | null): Sword => ({
  key,
  name: key,
  price,
  damage,
});
const ALL = [
  sword("broad", 900, 40),
  sword("long", 350, 10),
  sword("old", null, null),
  sword("short", 350, 8),
];

const keysBy = (sort: string) =>
  sortedBy(COLUMNS, ALL, orderIn(COLUMNS, sort, "price")).map(({ key }) => key);

test("the order the table starts with is not in the address, and an unknown one is that", () => {
  assert.deepEqual(orderIn(COLUMNS, "", "price"), { id: "price", isMostFirst: false });
  assert.deepEqual(orderIn(COLUMNS, "-colour", "price"), { id: "price", isMostFirst: false });
  assert.equal(sortOf({ id: "price", isMostFirst: false }, "price"), "");
});

test("every order comes back from the address", () => {
  for (const { id } of [BY_NAME, ...COLUMNS]) {
    for (const isMostFirst of [true, false]) {
      const order = { id, isMostFirst };
      assert.deepEqual(orderIn(COLUMNS, sortOf(order, "price"), "price"), order);
    }
  }
});

test("a press has the best first, and the next one turns it round", () => {
  const first = orderIn(COLUMNS, "", "price");
  const strong = nextOrder(first, DAMAGE);
  assert.deepEqual(strong, { id: "damage", isMostFirst: true });
  assert.deepEqual(nextOrder(strong, DAMAGE), { id: "damage", isMostFirst: false });
  assert.deepEqual(nextOrder(strong, PRICE), { id: "price", isMostFirst: false });
  assert.deepEqual(nextOrder(strong, BY_NAME), { id: "name", isMostFirst: false });
});

test("what has no number is last either way, and equal ones stay as they came", () => {
  assert.deepEqual(keysBy(""), ["long", "short", "broad", "old"]);
  assert.deepEqual(keysBy("-price"), ["broad", "long", "short", "old"]);
  assert.deepEqual(keysBy("-name"), ["short", "old", "long", "broad"]);
});

test("the best is the least of what costs, and nobody wins when all are the same", () => {
  assert.equal(bestOf(PRICE, ALL), 350);
  assert.equal(bestOf(DAMAGE, ALL), 40);
  assert.equal(bestOf(PRICE, [ALL[1], ALL[3]]), undefined);
  assert.equal(bestOf(PRICE, [ALL[1], ALL[2]]), undefined);
});

test("numbers that say nothing against each other have no best", () => {
  assert.equal(bestOf(DAMAGE, [ALL[0], { ...ALL[1], material: "wood" }]), undefined);
});

test("the others say how far they are from the best", () => {
  assert.equal(behindBest(DAMAGE, 10, 40), "−30");
  assert.equal(behindBest(PRICE, 900, 350), "+550");
});

test("a number that is the same for all but one or two is no column", () => {
  const five = [...ALL, sword("fifth", 350, 10)];
  const same = { ...PRICE, id: "same", read: () => 2 };
  const nearly = { ...PRICE, id: "nearly", read: ({ key }: Sword) => (key === "old" ? 3 : 2) };
  const rare = { ...PRICE, id: "rare", read: ({ key }: Sword) => (key === "old" ? null : 2) };
  const some = { ...PRICE, id: "some", read: ({ damage }: Sword) => (damage === 10 ? 1 : damage) };
  const { columns, rareColumns } = telling([same, nearly, rare, some], five);
  assert.deepEqual(columns, [some]);
  assert.deepEqual(rareColumns, [same, nearly, rare]);
  // the comparison has it where it says something
  const [old] = ALL.filter(({ key }) => key === "old");
  const [other] = ALL.filter(({ key }) => key !== "old");
  assert.deepEqual(
    [isDifferentIn(rare, [old, other]), isDifferentIn(same, [old, other])],
    [true, false],
  );
});

test("at most so many stand side by side, each once, without those that are not there", () => {
  const keys = (picked: string[]) => comparedIn(ALL, picked, 3).map(({ key }) => key);
  assert.deepEqual(keys(["short", "gone", "long", "short"]), ["short", "long"]);
  assert.deepEqual(keys(["short", "long", "old", "broad"]), ["short", "long", "old"]);
  assert.deepEqual(keys([]), []);
});

test("the address says how the list shows, and nothing for the tiles", () => {
  const addressOf = (picks: typeof NO_TABLE) => {
    const params = new URLSearchParams();
    addTable(params, picks);
    return params;
  };
  const picks = { form: "side", sort: "-armor", compare: ["ahri", "syndra"] } as const;
  assert.deepEqual(tableIn(addressOf({ ...picks, compare: [...picks.compare] })), picks);
  assert.equal(String(addressOf({ ...NO_TABLE, sort: "armor", compare: ["ahri"] })), "");
  assert.deepEqual(tableIn(new URLSearchParams("as=circle&compare=,Ahri")), {
    form: "",
    sort: "",
    compare: ["ahri"],
  });
});

test("a second press takes one away again", () => {
  assert.deepEqual(toggled(["ahri"], "vi"), ["ahri", "vi"]);
  assert.deepEqual(toggled(["ahri", "vi"], "ahri"), ["vi"]);
});

test("one more beside a full page takes the last one's place", () => {
  assert.deepEqual(withOne(["a", "b"], "c"), ["a", "b", "c"]);
  assert.deepEqual(withOne(["a", "b"], "a"), ["b", "a"]);
  assert.deepEqual(withOne(["a", "b", "c", "d"], "e"), ["a", "b", "c", "e"]);
});
