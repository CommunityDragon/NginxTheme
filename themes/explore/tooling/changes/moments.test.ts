// Which patches the page of a thing tells (src/lib/changes/moments.ts), and where the pages of each game find the
// history of what they show.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Change, Moment, Part } from "../../src/lib/changes/files.ts";
import {
  countChanges,
  historyUpTo,
  momentsUpTo,
  newestFew,
} from "../../src/lib/changes/moments.ts";

Object.assign(globalThis, { window: { CD: { lang: "en", disabledExtensions: {} } } });
const cards = await import("../../src/extensions/cards/state/history-place.ts");
const tftset = await import("../../src/extensions/tftset/state/history-place.ts");

const change = (what: string): Change => ({ what, from: [1], to: [2] });
const numbers = (count: number): Part => ({
  changes: Array.from({ length: count }, (_, i) => change(`stats.${i}`)),
});
const moment = (patch: string, ...parts: Part[]): Moment => ({ patch, parts });

const patchesOf = (moments: Moment[]) => moments.map(({ patch }) => patch);

test("a page tells the patches up to its own version", () => {
  const history = ["pbe", "16.10", "16.9", "16.2"].map((patch) => moment(patch, numbers(1)));
  const upTo = (version: string) => patchesOf(momentsUpTo(version, history));
  assert.deepEqual(upTo("16.9"), ["16.9", "16.2"]);
  // a patch that changed nothing about it
  assert.deepEqual(upTo("16.5"), ["16.2"]);
  assert.deepEqual(upTo("16.1"), []);
  assert.deepEqual(upTo("latest"), ["16.10", "16.9", "16.2"]);
  assert.deepEqual(upTo("pbe"), ["pbe", "16.10", "16.9", "16.2"]);
});

test("a version with more numbers in it is as new as they say", () => {
  const history = ["11.10.00.3891478", "11.9.00.3800000"].map((patch) => moment(patch, numbers(1)));
  assert.deepEqual(patchesOf(momentsUpTo("11.9.00.3800000", history)), ["11.9.00.3800000"]);
});

test("a thing without a file has no history", async () => {
  const files: Record<string, Moment[]> = {
    "/changes/lor/history/champions/lee%20sin.json": [
      moment("4.1", numbers(1)),
      moment("3.9", numbers(1)),
    ],
  };
  globalThis.fetch = async (url) => {
    const file = files[new URL(String(url), "https://site.test").pathname];
    return new Response(JSON.stringify(file ?? {}), { status: file ? 200 : 404 });
  };
  const upTo = (place: string) =>
    historyUpTo({ game: "lor", version: "4.0", place }, new AbortController().signal);
  assert.deepEqual(await upTo("cards/01de001"), []);
  assert.deepEqual(patchesOf(await upTo("champions/lee sin")), ["3.9"]);
});

test("a short history is all there", () => {
  const history = [moment("3.1", numbers(8)), moment("3.0", numbers(5))];
  assert.equal(newestFew(history), history);
});

test("a long history begins with the newest patches that fit", () => {
  const history = ["3.4", "3.3", "3.2", "3.1"].map((patch) => moment(patch, numbers(4)));
  assert.deepEqual(patchesOf(newestFew(history)), ["3.4", "3.3"]);
  // one that would fit again after one that did not is not told before it
  const uneven = [moment("3.4", numbers(4)), moment("3.3", numbers(20)), moment("3.2", numbers(1))];
  assert.deepEqual(patchesOf(newestFew(uneven)), ["3.4"]);
});

test("a patch that is too long alone begins with its first changes", () => {
  const long = moment("3.4", numbers(6), numbers(30), numbers(2));
  const [first, ...others] = newestFew([long, moment("3.3", numbers(1))]);
  assert.deepEqual(others, []);
  assert.deepEqual(
    first.parts.map(({ changes }) => changes.length),
    [6, 4],
  );
  assert.equal(countChanges([first]), 10);
});

test("an ability that is new or gone counts, also when that is all there is to say", () => {
  const added: Part = { slot: "q", name: { en: "Fold" }, fate: "added", changes: [] };
  const removed: Part = { slot: "w", name: { en: "Tear" }, fate: "removed", changes: [] };
  const history = [moment("3.1", added, removed)];
  assert.equal(countChanges(history), 2);
  assert.equal(newestFew(history), history);

  const many = Array.from({ length: 14 }, () => added);
  assert.equal(newestFew([moment("3.1", ...many)])[0].parts.length, 10);
});

test("a set of Teamfight Tactics is in the names of its champions and traits", () => {
  for (const [version, kind, id, key, place] of [
    ["tft/latest", "champions", "elise19", "elise", "champions/elise19"],
    ["tft/latest", "items", "DA_BFSword", "bfsword", "items/bfsword"],
    // when it was a part of League's client the number stood in front
    ["lol/12.4", "champions", "TFT6_Camille", "camille", "champions/camille6"],
    ["lol/14.14", "champions", "TFT11_2_Kayle", "kayle", "champions/kayle11"],
    ["lol/12.4", "traits", "Set6_Mutant", "mutant", "traits/mutant6"],
    ["lol/12.18", "traits", "Set7b_Guild", "guild", "traits/guild7b"],
    // these stay for many sets
    ["lol/12.4", "items", "TFT_Item_BFSword", "bfsword", "items/bfsword"],
    [
      "lol/12.4",
      "augments",
      "TFT6_Augment_ForceOfNature",
      "forceofnature",
      "augments/forceofnature",
    ],
  ]) {
    assert.equal(tftset.historyPlace(version, kind, { id, key }), place);
  }
});

test("Runeterra has the cards that others make and the powers of the foes in lists of their own", () => {
  for (const [kind, thing, place] of [
    ["cards", { id: "06BC042", isCollectible: true }, "cards/06bc042"],
    ["cards", { id: "01BW001T1", isCollectible: false }, "created/01bw001t1"],
    ["powers", { id: "P2 Azir", kind: "foe" }, "foes/p2 azir"],
    ["powers", { id: "Fast Deal", kind: null }, "powers/fast deal"],
    ["champions", { id: "LeeSin" }, "champions/leesin"],
    ["adventures", { id: "a/b" }, "adventures/a_b"],
  ] as const) {
    assert.equal(cards.historyPlace(kind, thing), place);
  }
});
