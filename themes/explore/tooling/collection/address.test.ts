// The addresses of the collection of Teamfight Tactics.
import assert from "node:assert/strict";
import { test } from "node:test";
import { address } from "../list-library.ts";

const { addressOf, KINDS, placeInAddress } = await import(
  "../../src/extensions/collection/state/address.ts"
);
const { partOf } = await import("../../src/lib/list-address.ts");
const { collectionPageUrl, hasCollection } = await import("../../src/lib/tft-collection.ts");

const placeAt = (search: string) => {
  address.search = search;
  return placeInAddress();
};

test("the plain page shows the little legends", () => {
  const place = { kind: "legends", key: "", filters: {}, text: "", part: "" };
  assert.deepEqual(placeAt("?view=collection"), place);
  assert.equal(addressOf({ kind: "legends", key: "" }), "?view=collection");
});

test("every list and every thing comes back from its address", () => {
  for (const kind of KINDS) {
    for (const key of ["", "ionicspark"]) {
      const place = { kind, key, filters: {}, text: "", part: "" };
      assert.deepEqual(placeAt(addressOf(place)), place);
    }
  }
});

test("the filters and the picked level are in the address", () => {
  const search = "?view=collection&show=arenas&of=remix&rarity=mythic&feature=soundtrack&q=ahri";
  const place = placeAt(search);
  assert.deepEqual(place.filters, { of: ["remix"], rarity: ["mythic"], feature: ["soundtrack"] });
  assert.equal(place.text, "ahri");
  assert.equal(addressOf(place), search);

  const level = "?view=collection&legend=ghosty_spooky&stars=2";
  assert.equal(placeAt(level).part, partOf("stars", "2"));
  assert.equal(addressOf(placeAt(level)), level);
});

test("other pages lead to a thing by its key, in the versions that have the lists", () => {
  const url = collectionPageUrl("tft/latest", "booms", "donuts_tier1");
  assert.equal(url, "/tft/latest/?view=collection&boom=donuts_tier1");
  assert.equal(placeAt(url.slice(url.indexOf("?"))).key, "donuts_tier1");

  for (const version of ["tft/latest", "tft/pbe", "tft/18.7", "tft/19.1", "tft/24.3"]) {
    assert.ok(hasCollection(version), version);
  }
  for (const version of ["tft/18.6", "tft/18.1", "lol/latest", "tft"]) {
    assert.ok(!hasCollection(version), version);
  }
});
