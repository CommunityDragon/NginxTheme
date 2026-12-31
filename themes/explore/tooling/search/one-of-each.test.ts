import assert from "node:assert/strict";
import { test } from "node:test";
import { oneOfEach } from "../../src/lib/search/one-of-each.ts";

test("a word for several things becomes the word for one", () => {
  assert.equal(oneOfEach("rank emblems"), "rank emblem");
  assert.equal(oneOfEach("ability boxes  Classes"), "ability box  Class");
  assert.equal(oneOfEach("Abilities"), "Ability");
  assert.equal(oneOfEach("ranked-emblems"), "ranked-emblem");
});

test("paths, patterns, codes and other words stay as they are", () => {
  for (const text of ["assets/items", "*.dds", "sfx", "gas", "class", "皮肤s", ""]) {
    assert.equal(oneOfEach(text), text);
  }
});
