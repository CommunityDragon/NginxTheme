// The patches the palette offers and the parts the search inside files lists.
import assert from "node:assert/strict";
import { test } from "node:test";
import { insideUrl } from "../../src/lib/inside-url.ts";

const site = { lang: "en", disabledExtensions: { inside: false } };
Object.assign(globalThis, { window: { CD: site } });

const { channelsOf } = await import("../../src/extensions/inside/state/places.ts");

test("only League and Teamfight Tactics can search the PBE", () => {
  for (const game of ["lol", "tft"]) {
    assert.deepEqual(channelsOf(game), ["latest", "pbe"]);
    assert.equal(insideUrl(`${game}/pbe`), `/${game}/pbe/?view=inside`);
  }

  for (const game of ["val", "2xko", "lor"]) {
    assert.deepEqual(channelsOf(game), ["latest"]);
    assert.equal(insideUrl(`${game}/pbe`), "");
    assert.equal(insideUrl(`${game}/latest`, " A&B "), `/${game}/latest/?view=inside&q=A%26B`);
  }
});

test("the palette skips older patches and respects the visitor's switch", () => {
  assert.equal(insideUrl("2xko/1.3.3"), "");
  site.disabledExtensions.inside = true;
  assert.equal(insideUrl("val/latest"), "");
  site.disabledExtensions.inside = false;
});
