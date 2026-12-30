// Where a thing leads that a search finds by name (src/extensions/search/state/pages.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Thing } from "../../src/extensions/search/state/things.ts";

Object.assign(globalThis, { window: { CD: { lang: "en", disabledExtensions: {} } } });
const { isShown, urlOf } = await import("../../src/extensions/search/state/pages.ts");
const { readNames, thingsFor } = await import("../../src/extensions/search/state/things.ts");

const thing = (kind: string, more: Partial<Thing> = {}): Thing => ({
  kind,
  key: "one",
  name: "One",
  icon: "a/one.png",
  ...more,
});

test("a thing leads to its page, an ability to that of its champion", () => {
  assert.equal(urlOf("lol/latest", thing("champion")), "/lol/latest/?view=numbers&champion=one");
  assert.equal(
    urlOf("lol/latest", thing("ability", { slot: "Q" })),
    "/lol/latest/?view=numbers&champion=one#ability-q",
  );
  assert.equal(urlOf("tft/latest", thing("ability")), "/tft/latest/?view=tftset&champion=one");
  assert.equal(
    urlOf("lol/latest", thing("icon", { isCollected: true })),
    "/lol/latest/?view=skins&icon=one",
  );
});

test("in every game one of a kind that is new leads to its picture", () => {
  for (const patch of ["lol/latest", "tft/latest", "val/latest", "2xko/latest", "lor/latest"]) {
    for (const isCollected of [false, true]) {
      const later = thing("charm", { isCollected });
      assert.ok(isShown(patch, later), patch);
      assert.equal(urlOf(patch, later), `/${patch}/a/one.png`);
      assert.ok(!isShown(patch, thing("charm", { icon: undefined })), patch);
    }
  }
});

test("what is only a word of a game does not show", () => {
  assert.ok(!isShown("lor/latest", thing("keyword")));
  assert.ok(!isShown("val/latest", thing("tier")));
});

test("a kind that is new comes after the others", () => {
  const names = readNames([thing("charm"), thing("currency"), thing("agent")]);
  assert.deepEqual(
    thingsFor(names, "one").map((match) => match.thing.kind),
    ["agent", "currency", "charm"],
  );
});
