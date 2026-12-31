// The addresses of the VALORANT agents page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { address } from "../list-library.ts";

const { addressOf, KINDS, PARAMETERS, placeInAddress, tabOf } = await import(
  "../../src/extensions/agents/state/address.ts"
);
const { partOf } = await import("../../src/lib/list-address.ts");

const placeAt = (search: string) => {
  address.search = search;
  return placeInAddress();
};

type ThingKind = keyof typeof PARAMETERS;

test("the plain page shows the agents", () => {
  assert.deepEqual(placeAt("?view=agents"), {
    kind: "agents",
    key: "",
    filters: {},
    text: "",
    part: "",
  });
  assert.equal(addressOf({ kind: "agents", key: "" }), "?view=agents");
});

test("every list and every thing comes back from its address", () => {
  for (const kind of KINDS) {
    const place = { kind, key: "", filters: {}, text: "", part: "" };
    assert.deepEqual(placeAt(addressOf(place)), place);
  }
  for (const kind of Object.keys(PARAMETERS) as ThingKind[]) {
    const place = { kind, key: "13-0", filters: {}, text: "", part: "" };
    assert.deepEqual(placeAt(addressOf(place)), place);
  }
});

test("the filters of the skins stand beside the page of a weapon, not in its place", () => {
  const search = "?view=agents&show=skins&of=ak&line=theme_oni,theme_oni2&q=kumo";
  const place = placeAt(search);
  assert.deepEqual(place, {
    kind: "skins",
    key: "",
    filters: { of: ["ak"], line: ["theme_oni", "theme_oni2"] },
    text: "kumo",
    part: "",
  });
  assert.equal(addressOf(place), search);
  assert.equal(placeAt("?view=agents&weapon=ak").kind, "weapons");
  assert.deepEqual(placeAt("?view=agents&show=cards&of=ak").filters, {});
});

test("a skin keeps its colour, an agent the ability that is looked for", () => {
  const colour = placeAt("?view=agents&skin=ak_oni2&colour=ak_oni2_v1");
  assert.equal(colour.part, partOf("colour", "ak_oni2_v1"));
  assert.equal(addressOf(colour), "?view=agents&skin=ak_oni2&colour=ak_oni2_v1");

  const ability = placeAt("?view=agents&agent=wushu&ability=Q");
  assert.equal(ability.part, partOf("ability", "Q"));
  assert.equal(placeAt("?view=agents&card=one&colour=two").part, "");
});

test("every list is under a name on top", () => {
  assert.equal(tabOf("agents"), "agents");
  assert.equal(tabOf("themes"), "skins");
  assert.equal(tabOf("titles"), "collection");
  assert.equal(tabOf("ranks"), "world");
  assert.equal(tabOf("bundles"), "skins");
  assert.equal(tabOf("passes"), "collection");
  assert.equal(tabOf("seasons"), "world");
});

test("the pages about numbers are under the names on top, and keep what is picked", () => {
  assert.equal(tabOf("numbers"), "skins");
  assert.equal(tabOf("rules"), "world");
  assert.equal(tabOf("patches"), "world");
  assert.equal(tabOf("missions"), "world");
  const search = "?view=agents&show=numbers&sort=-fireRate&as=side&compare=ak,carbine";
  const place = placeAt(search);
  assert.deepEqual(place.filters, {
    sort: ["-fireRate"],
    as: ["side"],
    compare: ["ak", "carbine"],
  });
  assert.equal(addressOf(place), search);
  assert.deepEqual(placeAt("?view=agents&show=skins&sort=price").filters, {});
});

test("what a version changed has an address of its own", () => {
  const place = placeAt("?view=agents&patch=13.06.00.5590001");
  assert.deepEqual([place.kind, place.key], ["patches", "13.06.00.5590001"]);
  assert.equal(addressOf(place), "?view=agents&patch=13.06.00.5590001");
});
