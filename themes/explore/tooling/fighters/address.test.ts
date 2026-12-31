// The addresses of the 2XKO fighters page, and which version has it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { address } from "../list-library.ts";
import { forgetful } from "../no-lookups.ts";

const { addressOf, COLLECTIBLES, placeInAddress, tabOf } = await import(
  "../../src/extensions/fighters/state/address.ts"
);
const { partOf } = await import("../../src/lib/list-address.ts");
const { fightersLocale, fightersPageUrl, hasFighters } = await import("../../src/lib/two-xko.ts");

Object.assign(window.CD, forgetful);

const placeAt = (search: string) => {
  address.search = search;
  return placeInAddress();
};

test("the plain page shows the fighters", () => {
  assert.deepEqual(placeAt("?view=fighters"), {
    kind: "fighters",
    key: "",
    filters: {},
    text: "",
    part: "",
  });
  assert.equal(addressOf({ kind: "fighters", key: "" }), "?view=fighters");
});

test("every list and every thing comes back from its address", () => {
  const lists = ["skins", "collectibles", ...COLLECTIBLES] as const;
  for (const kind of lists) {
    const place = { kind, key: "", filters: {}, text: "", part: "" };
    assert.deepEqual(placeAt(addressOf(place)), place);
  }
  for (const kind of ["fighters", "skins", "fuses", ...COLLECTIBLES] as const) {
    const place = { kind, key: "arcade_vi", filters: {}, text: "", part: "" };
    assert.deepEqual(placeAt(addressOf(place)), place);
  }
});

test("an address keeps the filters and the typed text", () => {
  const search = "?view=fighters&show=avatar&of=ahri,vi&part=hat&rarity=epic&q=fox+ears";
  const place = placeAt(search);
  assert.deepEqual(place, {
    kind: "avatar",
    key: "",
    filters: { of: ["ahri", "vi"], part: ["hat"], rarity: ["epic"] },
    text: "fox ears",
    part: "",
  });
  assert.equal(addressOf(place), search);
});

test("a list has only its own filters", () => {
  const place = placeAt("?view=fighters&show=stages&of=ahri&rarity=legendary");
  assert.deepEqual(place.filters, { rarity: ["legendary"] });
});

test("a fighter's page keeps the open move or the picked video, no other page does", () => {
  const withMove = placeAt("?view=fighters&fighter=ahri&move=foxfire_blast");
  assert.equal(withMove.part, partOf("move", "foxfire_blast"));
  assert.equal(addressOf(withMove), "?view=fighters&fighter=ahri&move=foxfire_blast");

  const withVideo = placeAt("?view=fighters&fighter=ahri&video=dS1");
  assert.equal(withVideo.part, partOf("video", "dS1"));
  assert.equal(addressOf(withVideo), "?view=fighters&fighter=ahri&video=dS1");

  assert.equal(addressOf({ ...withVideo, key: "" }), "?view=fighters");
  assert.equal(placeAt("?view=fighters&skin=ahriarcade&move=foxfire_blast").part, "");
});

test("a list that does not exist is the fighters", () => {
  assert.equal(placeAt("?view=fighters&show=music").kind, "fighters");
  assert.equal(placeAt("?view=fighters&show=fuses").kind, "fighters");
});

test("every kind belongs to one of the three names on top", () => {
  assert.deepEqual(["fighters", "fuses", "skins", "collectibles", "stages"].map(tabOf as never), [
    "fighters",
    "fighters",
    "skins",
    "collectibles",
    "collectibles",
  ]);
});

test("a link to a move leads to its fighter, with the move open", () => {
  assert.equal(
    fightersPageUrl("2xko/latest", "move", "ahri/foxfire_blast"),
    "/2xko/latest/?view=fighters&fighter=ahri&move=foxfire_blast",
  );
  assert.equal(
    fightersPageUrl("2xko/1.0.1", "clothes", "hat_ahri"),
    "/2xko/1.0.1/?view=fighters&clothes=hat_ahri",
  );
});

test("every version of 2XKO has fighters, and no other game does", () => {
  assert.deepEqual(["2xko/latest", "2xko/0.5.1", "2xko/1.3.3"].map(hasFighters), [
    true,
    true,
    true,
  ]);
  assert.deepEqual(["2xko", "lol/latest", "lor/latest"].map(hasFighters), [false, false, false]);

  window.CD.disabledExtensions.fighters = true as never;
  assert.equal(hasFighters("2xko/latest"), false);
  window.CD.disabledExtensions = {};
});

test("the texts are in the visitor's language, where the game has it", () => {
  const localeIn = (lang: string) => {
    window.CD.lang = lang;
    return fightersLocale();
  };
  assert.deepEqual(["en", "de", "pt-BR", "zh-TW", "zh-CN", "pl", "nl"].map(localeIn), [
    "en_us",
    "de_de",
    "pt_br",
    "zh_tw",
    "zh_cn",
    "en_us",
    "en_us",
  ]);
  window.CD.lang = "en";
});
