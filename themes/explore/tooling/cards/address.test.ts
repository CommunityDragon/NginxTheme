// The addresses of the Runeterra cards page, and which version has what.
import assert from "node:assert/strict";
import { test } from "node:test";
import { address } from "./fixture.ts";

const { addressOf, areAlike, placeInAddress } = await import(
  "../../src/extensions/cards/state/address.ts"
);
const { hasFile } = await import("../../src/extensions/cards/state/files.ts");
const { cardsLocale, cardsPageUrl, hasCards } = await import("../../src/lib/runeterra.ts");

const placeAt = (search: string) => {
  address.search = search;
  return placeInAddress();
};

test("the plain page shows all cards", () => {
  assert.deepEqual(placeAt("?view=cards"), {
    kind: "cards",
    key: "",
    filters: {},
    text: "",
    star: 0,
  });
  assert.equal(addressOf({ kind: "cards", key: "" }), "?view=cards");
});

test("an address keeps the thing, its filters and the typed text", () => {
  const search = "?view=cards&card=01DE012&region=Demacia,Ionia&cost=1&q=elite+guard";
  const place = placeAt(search);
  assert.deepEqual(place, {
    kind: "cards",
    key: "01DE012",
    filters: { region: ["Demacia", "Ionia"], cost: ["1"] },
    text: "elite guard",
    star: 0,
  });
  assert.equal(addressOf(place), search);
});

test("a list has only its own filters", () => {
  const place = placeAt("?view=cards&show=relics&region=Demacia&rarity=epic");
  assert.deepEqual(place.filters, { rarity: ["epic"] });
  assert.equal(addressOf(place), "?view=cards&show=relics&rarity=epic");
});

test("a champion's page keeps the picked star, a list does not", () => {
  const place = placeAt("?view=cards&champion=Garen&star=7");
  assert.equal(place.star, 7);
  assert.equal(addressOf(place), "?view=cards&champion=Garen&star=7");
  assert.equal(addressOf({ ...place, key: "" }), "?view=cards&show=champions");
});

test("an id with a slash comes back as it was", () => {
  const place = { kind: "powers", key: "A/B Tier 2", filters: {}, text: "", star: 0 } as const;
  assert.deepEqual(placeAt(addressOf(place)), place);
});

test("guardians, boards, card backs, emotes and icons have lists and pages", () => {
  const lists = ["collection", "guardians", "boards", "cardbacks", "emotes", "icons"];
  for (const kind of lists) {
    assert.equal(placeAt(`?view=cards&show=${kind}`).kind, kind);
  }

  const pages = ["guardian", "board", "cardback", "emote", "icon"].map((one) => {
    const { kind, key } = placeAt(`?view=cards&${one}=c96f2196`);
    return [kind, key, addressOf({ kind, key })];
  });
  assert.deepEqual(pages, [
    ["guardians", "c96f2196", "?view=cards&guardian=c96f2196"],
    ["boards", "c96f2196", "?view=cards&board=c96f2196"],
    ["cardbacks", "c96f2196", "?view=cards&cardback=c96f2196"],
    ["emotes", "c96f2196", "?view=cards&emote=c96f2196"],
    ["icons", "c96f2196", "?view=cards&icon=c96f2196"],
  ]);
});

test("the filters of the collection stay from one of its lists to the next", () => {
  const search = "?view=cards&show=guardians&rarity=epic&collection=c96f2196&store=1&legacy=1";
  const place = placeAt(search);
  assert.equal(addressOf(place), search);
  assert.equal(
    addressOf({ ...place, kind: "icons" }),
    "?view=cards&show=icons&legacy=1",
    "icons have no rarity, and no list of collections",
  );

  assert.ok(areAlike("collection", "guardians"));
  assert.ok(areAlike("boards", "icons"));
  assert.ok(!areAlike("cards", "guardians"));
  assert.ok(!areAlike("relics", "powers"));
});

test("a list that does not exist is the cards", () => {
  assert.equal(placeAt("?view=cards&show=runes").kind, "cards");
});

test("cards are there from 1.11 on, the rest came later", () => {
  assert.deepEqual(["lor/latest", "lor/1.11.18", "lor/3.00.17", "lor/10.01.2"].map(hasCards), [
    true,
    true,
    true,
    true,
  ]);
  assert.deepEqual(["lor/1.10.21", "lor/0.9.1.21", "lol/latest"].map(hasCards), [
    false,
    false,
    false,
  ]);
  assert.equal(hasFile("lor/2.12.14", "champions"), false);
  assert.equal(hasFile("lor/2.13.29", "champions"), true);
  assert.equal(hasFile("lor/3.07.13", "relics"), false);
  assert.equal(hasFile("lor/3.08.42", "relics"), true);
  assert.equal(hasFile("lor/latest", "relics"), true);
  assert.equal(hasFile("lor/1.11.18", "cards"), true);
});

test("a language without texts reads English", () => {
  window.CD.lang = "nl";
  assert.equal(cardsLocale(), "en_us");
  window.CD.lang = "es-MX";
  assert.equal(cardsLocale(), "es_mx");
  window.CD.lang = "en";
  assert.equal(cardsPageUrl("lor/latest", "power", "A/B"), "/lor/latest/?view=cards&power=A%2FB");
});
