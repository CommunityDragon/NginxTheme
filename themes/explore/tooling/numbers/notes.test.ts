// What every patch changed, as the history page lists it (src/extensions/numbers/state/notes.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ability, Champion, Item } from "../../src/extensions/numbers/state/files.ts";
import type { PatchNotes } from "../../src/extensions/numbers/state/notes.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { championNotes, notesAbout, thingNotes, WHOLE, yearOf } = await import(
  "../../src/extensions/numbers/state/notes.ts"
);

const orb = (damage: string, more: Partial<Ability> = {}): Ability => ({
  slot: "Q",
  spell: "AhriQ",
  name: "Orb of Deception",
  ranks: 2,
  description: `Throws an orb that deals ${damage} magic damage.`,
  cooldown: [7, 7],
  ...more,
});
const ahri = (health: number, abilities: Ability[]) =>
  ({ alias: "Ahri", name: "Ahri", stats: { health }, abilities }) as unknown as Champion;

/** "16.6 q: 40/65 -> 35/60" for each number */
const lines = (all: PatchNotes[]) =>
  all.flatMap(({ patch, notes }) =>
    notes.flatMap(({ part, since }) =>
      since.rows.map(({ from, to }) => `${patch} ${part}: ${from} -> ${to}`),
    ),
  );

const versions = [
  { patch: "16.6", data: ahri(590, [orb("35/60")]) },
  { patch: "16.1", data: ahri(590, [orb("40/65", { cooldown: [8, 8] })]) },
  { patch: "15.2", data: ahri(570, [orb("40/65")]) },
];

test("the newest patch is first, with the numbers of the texts among the others", () => {
  const all = championNotes(versions, "15.2");
  assert.deepEqual(lines(all), [
    "16.6 q: 8 -> 7",
    "16.6 q: 40/65 -> 35/60",
    "16.1 stats: 570 -> 590",
    "16.1 q: 7 -> 8",
  ]);
  const [, inText] = all[0].notes[0].since.rows;
  assert.equal(inText.words, "orb that deals … magic damage");
  assert.equal(all[0].notes[0].since.text, undefined);
});

test("only one ability, or only the stats", () => {
  const all = championNotes(versions, "15.2");
  assert.deepEqual(lines(notesAbout(all, "stats")), ["16.1 stats: 570 -> 590"]);
  assert.deepEqual(notesAbout(all, "w"), []);
});

test("a champion that came later begins with that", () => {
  const all = championNotes(versions, "11.1");
  const [{ patch, notes }] = all.slice(-1);
  assert.deepEqual([patch, notes[0].part, notes[0].since.isNew], ["15.2", WHOLE, true]);
  assert.equal(notesAbout(all, "q").at(-1)?.patch, "15.2");
});

test("the same numbers in other words are kept apart", () => {
  const reworded = orb("40/65", { description: "Sends out an orb, dealing 40/65 magic damage." });
  const [{ notes }] = championNotes(
    [
      { patch: "16.2", data: ahri(570, [reworded]) },
      { patch: "16.1", data: ahri(570, [orb("40/65")]) },
    ],
    "16.1",
  );
  assert.equal(notes[0].reworded.length, 1);
  assert.deepEqual([notes[0].since.rows, notes[0].since.text], [[], undefined]);
});

test("a thing that is gone, and one that came back", () => {
  const sword = { id: 1, name: "Sword", description: "", parts: [], stats: {} } as unknown as Item;
  const all = thingNotes(
    [
      { patch: "16.1", data: null },
      { patch: "15.1", data: sword },
      { patch: "14.1", data: null },
      { patch: "11.1", data: sword },
    ],
    "11.1",
  );
  assert.deepEqual(
    all.map(({ patch, notes: [{ since }] }) => [patch, since.isNew, since.isGone]),
    [
      ["16.1", undefined, true],
      ["15.1", true, undefined],
      ["14.1", undefined, true],
    ],
  );
});

test("a patch's year", () => {
  assert.deepEqual([yearOf("11.1"), yearOf("16.24"), yearOf("pbe")], [2021, 2026, undefined]);
});
