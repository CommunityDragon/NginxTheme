// What the compare page's worker finds: lines that moved, entries told apart by their id, numbers of ranks.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { align } from "../../src/workers/compare/align.ts";
import { compareJson } from "../../src/workers/compare/json.ts";
import { compareText, linesOf } from "../../src/workers/compare/text.ts";

/** the pairs as text: "a b c" and "a c" give "ac" */
const common = (before: string, after: string) => {
  const old = before.split(" ");
  return align(old, after.split(" "))
    .map(([i]) => old[i])
    .join("");
};

describe("align", () => {
  it("pairs what both lists have, in order", () => {
    assert.equal(common("a b c d", "a c d"), "acd");
    assert.equal(common("a b c", "x y z"), "");
    assert.equal(common("a b c d e", "e a b c d"), "abcd");
    assert.equal(common("} a } b } c }", "} a } x } c } }"), "}a}}c}");
  });

  it("gives every item one partner at most, in lists with many that are the same", () => {
    // the same numbers in every run
    let seed = 7;
    const next = () => {
      seed = (seed * 48271) % 2147483647;
      return String(seed % 9);
    };
    const old = Array.from({ length: 400 }, next);
    const now = old
      .filter((_, index) => index % 7 > 0)
      .flatMap((one, index) => (index % 11 ? [one] : [one, next()]));
    const pairs = align(old, now);
    assert.ok(pairs.length > 300);
    for (const [index, [i, j]] of pairs.entries()) {
      assert.equal(old[i], now[j]);
      assert.ok(index === 0 || (pairs[index - 1][0] < i && pairs[index - 1][1] < j));
    }
  });
});

describe("compareText", () => {
  const text = (...lines: string[]) => lines.join("\n");
  const far = Array.from({ length: 30 }, (_, index) => `line ${index}`);

  it("shows changed lines with three around them, and counts them", () => {
    const { hunks, total } = compareText(
      text("first", ...far, "last"),
      text("first!", ...far, "last", "more"),
    );
    assert.equal(total, 3);
    assert.deepEqual(
      hunks.map(({ lines }) => lines.map(({ fate }) => fate[0]).join("")),
      ["rasss", "sssa"],
    );
    assert.deepEqual(hunks[1].lines.at(-1), { fate: "added", text: "more", after: 33 });
  });

  it("lays out a script made small", () => {
    const small = `a(){b;c}${"d;".repeat(2000)}`;
    assert.deepEqual(linesOf(small).slice(0, 4), ["a(){", "b;", "c}", "d;"]);
    assert.equal(compareText(small, small.replace("b;", "x;")).total, 2);
  });
});

describe("the pieces of a changed line", () => {
  it("marks only the version in a long path", () => {
    const { hunks } = compareText(
      'a\npath="T:/mount-16.22/clash.hbs"\nb',
      'a\npath="T:/mount-16.23/clash.hbs"\nb',
    );
    const marked = hunks[0].lines.map(({ pieces }) =>
      pieces?.filter(({ isMarked }) => isMarked).map(({ text }) => text),
    );
    assert.deepEqual(marked, [undefined, ["16.22"], ["16.23"], undefined]);
  });

  it("marks nothing in lines that have little in common", () => {
    const { hunks } = compareText("one two three", "something else altogether");
    assert.equal(hunks[0].lines[0].pieces, undefined);
  });
});

describe("compareJson", () => {
  it("finds an entry by its id wherever it is, and names it", () => {
    const { groups, total } = compareJson(
      [
        { id: 1, name: "Boots", price: 300 },
        { id: 2, name: "Hat", price: 3500 },
        { id: 3, name: "Gone" },
      ],
      [
        { id: 2, name: "Hat", price: 3400 },
        { id: 1, name: "Boots", price: 300 },
        { id: 4, name: "Ring", from: [1] },
      ],
    );
    assert.equal(total, 3);
    assert.deepEqual(
      groups.map(({ name, fate }) => [name, fate]),
      [
        ["Hat (2)", "changed"],
        ["Ring (4)", "added"],
        ["Gone (3)", "removed"],
      ],
    );
    assert.deepEqual(groups[0].differences, [
      {
        fate: "changed",
        path: ["price"],
        before: { text: "3500", shape: "value" },
        after: { text: "3400", shape: "value" },
      },
    ]);
  });

  it("tells the numbers of all ranks as one, with the game's word for the entry", () => {
    const spell = (damage: number[]) => ({
      "Characters/Ahri/Q": {
        __type: "SpellObject",
        mSpell: { DataValues: [{ mName: "BaseDamage", mValues: damage }] },
      },
      other: 1,
    });
    const { groups } = compareJson(spell([40, 65]), { ...spell([35, 60]), other: 2 });
    assert.deepEqual(groups, [
      {
        name: "Characters/Ahri/Q",
        type: "SpellObject",
        fate: "changed",
        differences: [
          {
            fate: "changed",
            path: ["mSpell", "DataValues", "BaseDamage", "mValues"],
            before: { text: "40, 65", shape: "value" },
            after: { text: "35, 60", shape: "value" },
          },
        ],
      },
      {
        name: "",
        fate: "changed",
        differences: [
          {
            fate: "changed",
            path: ["other"],
            before: { text: "1", shape: "value" },
            after: { text: "2", shape: "value" },
          },
        ],
      },
    ]);
  });

  it("goes into the only part that changed: the texts of a string table", () => {
    const { groups } = compareJson(
      { version: 5, entries: { a: "one", b: "two", c: "Deals 10 damage to everyone" } },
      { version: 5, entries: { a: "one", b: "2", c: "Deals 20 damage to everyone" } },
    );
    assert.equal(groups.length, 1);
    assert.deepEqual(
      groups[0].differences.map(({ path, after }) => [path, after?.shape]),
      [
        [["b"], "value"],
        [["c"], "words"],
      ],
    );
  });

  it("keeps a list without ids in order", () => {
    const { groups } = compareJson(
      { list: [{ x: 1 }, { x: 2 }, { x: 3 }] },
      { list: [{ x: 1 }, { x: 9 }, { x: 3 }, { x: 4, y: 5 }] },
    );
    assert.deepEqual(
      groups.map(({ name, fate, differences }) => [name, fate, differences[0].path]),
      [
        ["[1]", "changed", ["x"]],
        ["[3]", "added", []],
      ],
    );
  });

  it("sees through new names for the same thing, and the game's rounding", () => {
    const { groups, total } = compareJson(
      {
        DataValues: [{ mName: "Damage", mValues: [Math.fround(0.4)] }],
        "{0ae80f79}": { __type: "Spell", script: "Ahri" },
        "{11111111}": 1,
      },
      {
        DataValues: [{ name: "Damage", values: [Math.fround(0.5)] }],
        "Characters/Ahri": { __type: "Spell", script: "Ahri" },
        other: 1,
      },
    );
    assert.equal(total, 3);
    assert.deepEqual(groups[1].differences[0], {
      fate: "changed",
      path: ["Damage", "values"],
      before: { text: "0.4", shape: "value" },
      after: { text: "0.5", shape: "value" },
    });
  });

  it("names an entry whose id is not its own", () => {
    const spells = (price: number) => [
      { id: 0, name: "Ghost", price },
      { id: 0, name: "Heal", price: 1 },
      { id: 0, name: "", price: price * 10 },
    ];
    const { groups } = compareJson(spells(1), spells(2));
    assert.deepEqual(
      groups.map(({ name }) => name),
      ["Ghost [0]", "[2]"],
    );
  });

  it("puts entries that changed in the same way together", () => {
    const events = (track: number, last: number) => ({
      "{1a}": { __type: "Stone", track },
      "{2b}": { __type: "Stone", track },
      "{3c}": { __type: "Stone", track: last },
    });
    const { groups, total } = compareJson(events(249, 1), events(250, 2));
    assert.equal(total, 3);
    assert.deepEqual(
      groups.map(({ name, alike }) => [name, alike]),
      [
        ["{1a}", ["{2b}"]],
        ["{3c}", undefined],
      ],
    );
  });

  it("finds nothing where only the order of the fields changed", () => {
    assert.equal(compareJson({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 }).total, 0);
  });
});
