// The addresses of the skins page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { address } from "../list-library.ts";

const { addressOf, KINDS, PARAMETERS, placeInAddress } = await import(
  "../../src/extensions/skins/state/address.ts"
);
const { partOf } = await import("../../src/lib/list-address.ts");
const { championSkinsUrl, hasSkins, skinPageOf, skinsPageUrl } = await import(
  "../../src/lib/skins.ts"
);

const placeAt = (search: string) => {
  address.search = search;
  return placeInAddress();
};

test("the plain page shows the skins", () => {
  const place = { kind: "skins", key: "", filters: {}, text: "", part: "" };
  assert.deepEqual(placeAt("?view=skins"), place);
  assert.equal(addressOf({ kind: "skins", key: "" }), "?view=skins");
});

test("every list and every thing comes back from its address", () => {
  for (const kind of KINDS) {
    for (const key of ["", "103015"]) {
      const place = { kind, key, filters: {}, text: "", part: "" };
      assert.deepEqual(placeAt(addressOf(place)), place);
    }
  }
});

test("the filters are in the address, those of another list are not read", () => {
  const search = "?view=skins&of=ahri&theme=91&rarity=legendary,mythic&patch=16.24&q=star";
  const place = placeAt(search);
  assert.deepEqual(place.filters, {
    of: ["ahri"],
    theme: ["91"],
    rarity: ["legendary", "mythic"],
    patch: ["16.24"],
  });
  assert.equal(place.text, "star");
  assert.equal(addressOf(place), search);
  assert.deepEqual(placeAt("?view=skins&show=icons&of=ahri&patch=16.24").filters, {
    patch: ["16.24"],
  });
});

test("skins with a recall of their own have one address", () => {
  assert.deepEqual(placeAt("?view=skins&own=recall").filters, { own: ["recall"] });
  assert.equal(
    addressOf({ kind: "skins", key: "", filters: { own: ["recall"] } }),
    "?view=skins&own=recall",
  );
});

test("a skin keeps its chroma, and what it looks like later in a game", () => {
  const chroma = placeAt("?view=skins&skin=103015&chroma=103016");
  assert.equal(chroma.part, partOf("chroma", "103016"));
  assert.equal(addressOf(chroma), "?view=skins&skin=103015&chroma=103016");
  assert.equal(placeAt("?view=skins&skin=147001&form=147002").part, partOf("form", "147002"));
  assert.equal(placeAt("?view=skins&icon=9&chroma=1").part, "");
});

test("the addresses that other pages link to are read", () => {
  const [, plain] = skinsPageUrl("lol/latest", "line", "91").split("/latest/");
  assert.equal(placeAt(plain).kind, "lines");
  for (const one of Object.values(PARAMETERS)) {
    assert.equal(placeAt(skinsPageUrl("lol/pbe", one, "5").slice(9)).key, "5");
  }
  const [, ofChampion] = championSkinsUrl("lol/16.24", "MonkeyKing").split("/16.24/");
  assert.deepEqual(placeAt(ofChampion).filters, { of: ["monkeyking"] });
});

test("every patch of League has the page, and what a game mode copied has none", () => {
  for (const patch of ["lol/latest", "lol/pbe", "lol/7.1", "lol/16.24"]) {
    assert.ok(hasSkins(patch), patch);
  }
  for (const patch of ["lol", "lol/6.24", "tft/latest", "val/latest", "lol/16.24/game"]) {
    assert.ok(!hasSkins(patch), patch);
  }
  assert.equal(skinPageOf("lol/latest", 103015), "/lol/latest/?view=skins&skin=103015");
  assert.equal(skinPageOf("lol/latest", 3103015), undefined);
  assert.equal(skinPageOf("tft/latest", 103015), undefined);
});
