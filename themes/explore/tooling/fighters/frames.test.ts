// The frame data of a 2XKO fighter: which attacks have a row, in which order, and how their numbers are written.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Fighter } from "../../src/extensions/fighters/state/files.ts";
import type { Attack } from "../../src/extensions/fighters/state/frames.ts";
import { sortedBy } from "../../src/lib/number-table.ts";
import { tableText } from "../../src/lib/table-text.ts";
import { smallVersion } from "./fixture.ts";

const { activeText, damagesOf, damageText, frameRows, hasFrames, mostDamage } = await import(
  "../../src/extensions/fighters/state/frames.ts"
);
const { frameColumns, thingOf } = await import(
  "../../src/extensions/fighters/state/frame-table.ts"
);

const [ahri] = smallVersion().lists.fighters.value;

const attack = (id: string, notation: string | null, more: Partial<Attack> = {}): Attack => ({
  id,
  notation,
  move: null,
  startup: 7,
  active: [[7, 9]],
  recovery: 13,
  onBlock: -3,
  onHit: 2,
  isFollowUp: false,
  hits: [{ first: 7, damage: 30 }],
  ...more,
});

const idsOf = (attacks: Attack[]) => frameRows(ahri, attacks).map((row) => row.attack.id);

const TEXTS: Record<string, string> = { frame_level: "Level {n}", frame_charged: "Charged" };
const t = (key: string, values: Record<string, string | number> = {}) =>
  (TEXTS[key] ?? key).replace("{n}", String(values.n));
const thingsOf = (attacks: Attack[]) =>
  frameRows(ahri, attacks).map((row, place) => thingOf(t, row, place));

test("the normals are in the order of the game, then the moves of the list in theirs", () => {
  const attacks = ["j.2H", "j.L", "6(M+H)", "66H", "3H", "2L", "5H", "5M", "5L"].map((notation) =>
    attack(notation, notation),
  );
  const others = [
    attack("ultimate", "Ultimate"),
    attack("super", "Super1"),
    attack("nameless", "2S1"),
    attack("blast", "5S1", { move: "foxfire_blast" }),
  ];
  assert.deepEqual(idsOf([...others, ...attacks]), [
    ...["5L", "5M", "5H", "2L", "3H", "66H", "j.L", "j.2H", "6(M+H)"],
    ...["blast", "nameless", "super", "ultimate"],
  ]);
});

test("only attacks that hit have a row, and only where the page can say which they are", () => {
  assert.deepEqual(
    idsOf([
      attack("a", "5L"),
      attack("b", "5M", { hits: [] }),
      attack("c", null),
      attack("d", null, { move: "tail_whip" }),
    ]),
    ["a", "d"],
  );
});

test("attacks of the same buttons are told apart by what only their ids have", () => {
  const same = [
    attack("atk_std_a3_release_lvl1", "5H"),
    attack("atk_std_a3_release_lvl2", "5H", { onBlock: 3 }),
    attack("atk_std_a3_paper_fold", "5H", { onBlock: 4 }),
    attack("atk_std_a3_alt", "5H"),
  ];
  assert.deepEqual(
    thingsOf(same).map(({ move }) => move),
    ["Level 1", "Level 2", "Paper fold"],
  );
  assert.equal(thingsOf(same.slice(0, 1))[0].move, "");
  const [, charged] = thingsOf([
    attack("atk_s1", "5S1", { move: "foxfire_blast" }),
    attack("atk_s1_charged", "5S1", { move: "foxfire_blast", startup: 9 }),
  ]);
  assert.equal(charged.move, "Foxfire Blast · Charged");
});

test("the frames in between are in brackets, and a long row is short", () => {
  const active = (...spans: [number, number][]) => activeText(attack("a", "5L", { active: spans }));
  assert.equal(active([7, 9]), "3");
  assert.equal(active([19, 20], [23, 24], [41, 44]), "2 (2) 2 (16) 4");
  assert.equal(active([1, 1], [3, 3], [5, 5], [7, 7], [9, 10]), "1 … 2");
  assert.equal(active(), "");
});

test("damage is said for each time that it can hit", () => {
  const damage = (active: [number, number][], ...hits: [number, number | null][]) => {
    const its = hits.map(([first, taken]) => ({ first, damage: taken }));
    const damages = damagesOf(attack("a", "5L", { active, hits: its }));
    return [damageText(damages), mostDamage(damages)];
  };
  assert.deepEqual(damage([[7, 9]], [7, 30]), ["30", 30]);
  assert.deepEqual(damage([[7, 9]], [7, 60], [8, 50]), ["60 / 50", 60]);
  assert.deepEqual(
    damage(
      [
        [7, 8],
        [12, 13],
      ],
      [7, 40],
      [12, 40],
    ),
    ["40 × 2", 80],
  );
  assert.deepEqual(damage([[7, 9]], [7, 0], [8, 25]), ["25", 25]);
  assert.deepEqual(damage([[7, 9]], [7, 0]), ["", 0]);
  assert.deepEqual(damage([[7, 9]], [7, 20], [8, null]), ["", 0]);
  assert.deepEqual(damage([[1, 9]], [1, 5], [2, 10], [3, 15], [4, 20], [5, 90]), ["5–90", 90]);
});

test("the table and its copy say who acts first, and what does not count from the press", () => {
  const things = thingsOf([
    attack("slow", "5H", { startup: 6, isFollowUp: true, onHit: null }),
    attack("fast", "5L", { onBlock: 0 }),
  ]);
  const columns = frameColumns(t);
  const cells = (id: string) => {
    const column = columns.find((one) => one.id === id);
    return things.map((thing) => column?.write(column.read(thing) ?? 0, thing));
  };
  assert.deepEqual(cells("startup"), ["7", "6*"]);
  assert.deepEqual(cells("onBlock"), ["0", "−3"]);
  assert.deepEqual(cells("onHit").slice(0, 1), ["+2"]);
  assert.deepEqual(tableText("input", columns, things).split("\n")[2].split("\t"), [
    ...["5H", "slow", "–", "30", "6*", "3", "13", "-3", ""],
  ]);
  assert.deepEqual(
    sortedBy(columns, things, { id: "onBlock", isMostFirst: false }).map(({ name }) => name),
    ["5H", "5L"],
  );
});

test("a version without the files has no table", () => {
  assert.equal(hasFrames(ahri), false);
  const moves = [
    { id: "a", frames: [] },
    { id: "b", frames: ["atk_a"] },
  ];
  assert.equal(hasFrames({ moves } as unknown as Fighter), true);
});
