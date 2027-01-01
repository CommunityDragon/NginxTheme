// The address of the "What changed" page (src/extensions/changes/state/address.ts).
import assert from "node:assert/strict";
import { test } from "node:test";

Object.assign(globalThis, { window: { CD: { lang: "en", disabledExtensions: {} } } });
const { addressOf, EVERY_TEXT, historyOf, picksInAddress, wordInAddress } = await import(
  "../../src/extensions/changes/state/address.ts"
);
const { placeOf } = await import("../../src/lib/changes/files.ts");
const { changesUrl } = await import("../../src/lib/changes-url.ts");

/** opens an address and writes it again from what was read */
function again(search: string, game = "lol") {
  Object.assign(globalThis, { location: { search } });
  return addressOf(picksInAddress(game), wordInAddress());
}

test("an address opens what it was made from", () => {
  for (const search of [
    "?view=changes",
    "?view=changes&champion=ahri",
    "?view=changes&build=2026-12-18&files=game/assets",
    "?view=changes&show=files",
    "?view=changes&show=champions",
    "?view=changes&part=new-skins",
    "?view=changes&texts=all",
    "?view=changes&texts=items&fate=changed&generated=1&find=boots",
  ]) {
    assert.equal(again(search), search);
  }
});

test("filters nobody knows are left out", () => {
  assert.equal(again("?view=changes&texts=nothing&fate=lost"), "?view=changes&texts=all");
});

test("a champion, a build and Teamfight Tactics have no texts", () => {
  assert.equal(again("?view=changes&texts=all", "tft"), "?view=changes");
  assert.equal(again("?view=changes&champion=ahri&texts=all"), "?view=changes&champion=ahri");
  assert.equal(again("?view=changes&build=2026-12-18&texts=all"), "?view=changes&build=2026-12-18");
});

test("the history of a thing has its own address, in every game", () => {
  for (const [game, of] of [
    ["lol", "items/3153"],
    ["tft", "traits/arcanist19"],
    ["val", "agents/rift"],
    ["lor", "adventures/9b1d1624-9bd3-41d7-ae0e-ebde278628dc"],
  ]) {
    assert.equal(again(`?view=changes&of=${of}`, game), `?view=changes&of=${of}`);
  }
  for (const nowhere of ["../../secret", "items/..", "items/3153/..", "items"]) {
    assert.equal(again(`?view=changes&of=${nowhere}`), "?view=changes");
  }
  assert.equal(again("?view=changes&champion=ahri&of=items/1"), "?view=changes&champion=ahri");
  assert.equal(again("?view=changes&of=items/1&texts=all"), "?view=changes&of=items/1");
});

test("the page of a thing links to its history", () => {
  const linked = (game: string, version: string, place: string) => {
    const { pathname, search } = new URL(changesUrl(game, version, place), "https://site.test");
    Object.assign(globalThis, { location: { search } });
    return [pathname, historyOf(picksInAddress(game))];
  };
  // both games were in this patch, and the names of Runeterra have more than letters in them
  for (const [game, version, place, folder] of [
    ["lol", "12.4", "items/3153", "/lol/12.4/"],
    ["tft", "12.4", "champions/camille6", "/lol/12.4/"],
    ["tft", "latest", "traits/arcanist19", "/tft/"],
    ["lor", "latest", "champions/lee sin", "/lor/"],
    ["lor", "7.11.16", "powers/dragon's rage", "/lor/7.11.16/"],
    ["lor", "7.11.16", "powers/50% + 1|a: b", "/lor/7.11.16/"],
  ]) {
    assert.deepEqual(linked(game, version, place), [folder, place]);
  }
  assert.match(changesUrl("tft", "12.4", "champions/camille6"), /&game=tft&champion=camille6$/);
});

test("a thing is where the server puts its history", () => {
  assert.equal(placeOf("items", { id: 3153 }), "items/3153");
  assert.equal(placeOf("champions", { key: "MonkeyKing", id: 62 }), "champions/monkeyking");
  assert.equal(placeOf("skins", { key: "a/B" }), "skins/a_b");
});

test("a search is only written with the texts", () => {
  assert.equal(addressOf({}, "boots"), "?view=changes");
  assert.equal(addressOf({ texts: EVERY_TEXT }, " a b "), "?view=changes&texts=all&find=a+b");
});

test("a game without champions, builds and texts opens its patch", () => {
  for (const game of ["val", "2xko", "lor"]) {
    assert.equal(
      again("?view=changes&champion=ahri&build=2026-12-18&texts=all", game),
      "?view=changes",
    );
  }
});
