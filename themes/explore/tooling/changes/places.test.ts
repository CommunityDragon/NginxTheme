// Where the changes of Teamfight Tactics are up to the patch in which it left League's client, and which page
// of a set a thing leads to (src/lib/changes-url.ts, src/extensions/changes/state/places.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { forgetful } from "../no-lookups.ts";

Object.assign(globalThis, {
  window: { CD: { lang: "vi", disabledExtensions: {}, ...forgetful } },
  location: { search: "" },
});
const { folderOf, isGuestIn } = await import("../../src/lib/changes-url.ts");
const { gameIn, setPageOf } = await import("../../src/extensions/changes/state/places.ts");
const { addressOf, pageAt, picksInAddress } = await import(
  "../../src/extensions/changes/state/address.ts"
);
const { localeOfNames } = await import("../../src/lib/changes/own-names.ts");
const { signClass } = await import("../../src/lib/changes/signs.ts");
const { pageOf } = await import("../../src/extensions/changes/state/other-games.ts");

test("a patch of League's client is in League's folder, for both games", () => {
  assert.equal(folderOf("lol", "12.4"), "lol/12.4");
  assert.equal(folderOf("tft", "12.4"), "lol/12.4");
  assert.equal(folderOf("tft", "19.2"), "tft/19.2");
  assert.equal(folderOf("tft", "latest"), "tft/latest");
  assert.equal(folderOf("val", "13.11.00.6022148"), "val/13.11.00.6022148");
});

test("the address says which game, only where the folder is another one's", () => {
  assert.equal(pageAt("lol", "12.4"), "/lol/12.4/?view=changes");
  assert.equal(pageAt("tft", "12.4"), "/lol/12.4/?view=changes&game=tft");
  assert.equal(pageAt("tft", "19.2"), "/tft/19.2/?view=changes");
  assert.ok(isGuestIn("lol/12.4", "tft"));
  assert.ok(!isGuestIn("tft/pbe", "tft"));
});

test("a page is about the game its address asks for, if the patch had it", () => {
  location.search = "?view=changes&game=tft&champion=ahri6";
  assert.equal(gameIn("lol/12.4"), "tft");
  assert.equal(gameIn("tft/19.2"), "tft");
  // these have no Teamfight Tactics
  for (const folder of ["lol/16.17", "lol/latest", "lol/10.18"]) {
    assert.equal(gameIn(folder), "lol", folder);
  }
  assert.equal(addressOf(picksInAddress("tft"), "", "tft"), location.search);

  location.search = "?view=changes&game=val";
  assert.equal(gameIn("lol/12.4"), "lol");
  location.search = "?view=changes";
  assert.equal(gameIn("lol/12.4"), "lol");
});

test("a thing leads to its page in its set", () => {
  const page = (folder: string, kind: string, key: string) =>
    setPageOf(folder, kind, key)?.replace("?view=tftset&", "");
  assert.equal(page("lol/12.4", "champions", "ahri6"), "/lol/12.4/champion=ahri");
  assert.equal(page("lol/12.4", "champions", "vi6b"), "/lol/12.4/champion=vi");
  assert.equal(page("lol/12.4", "traits", "bodyguard6"), "/lol/12.4/trait=bodyguard");
  // a number is a part of these names
  assert.equal(page("lol/12.4", "augments", "battlemage1"), "/lol/12.4/augment=battlemage1");
  assert.equal(page("lol/12.4", "items", "trapclawradiant"), "/lol/12.4/item=trapclawradiant");

  assert.equal(page("tft/19.2", "champions", "19_aimhigh"), "/tft/19.2/champion=aimhigh");
  assert.equal(
    page("tft/19.2", "champions", "akali_truedamage19"),
    "/tft/19.2/champion=akali_truedamage",
  );
  assert.equal(
    page("tft/19.2", "augments", "kennen19_heroaugment"),
    "/tft/19.2/augment=kennen_heroaugment",
  );
  assert.equal(page("tft/19.2", "items", "arcanist19_emblem"), "/tft/19.2/item=arcanist_emblem");
});

test("what players of Teamfight Tactics collect leads to its page, since the version that lists it", () => {
  const collection = "/tft/19.2/?view=collection";
  assert.equal(setPageOf("tft/19.2", "companions", "fox_red"), `${collection}&legend=fox_red`);
  assert.equal(setPageOf("tft/19.2", "arenas", "ionicspark"), `${collection}&arena=ionicspark`);
  assert.equal(pageOf("tft/19.2", "icons", "7"), `${collection}&icon=7`);
  assert.equal(setPageOf("tft/18.6", "arenas", "ionicspark"), undefined);
});

test("what has no page leads to none", () => {
  assert.equal(setPageOf("lol/12.4", "rules", "rules"), undefined);
  assert.equal(setPageOf("lol/16.17", "champions", "ahri17"), undefined);
  // the champions of League in the same folder
  assert.equal(pageOf("lol/12.4", "champions", "Ahri"), undefined);
  assert.equal(
    pageOf("lol/12.4", "champions", "ahri6", "tft"),
    "/lol/12.4/?view=tftset&champion=ahri",
  );
});

test("Vietnamese has one name in the words, whatever the patch called it", () => {
  assert.equal(localeOfNames("tft", "12.4"), "vi_vn");
  assert.equal(localeOfNames("tft", "19.2"), "vi_vn");
});

test("Greek is there up to 16.16 only", () => {
  window.CD.lang = "el";
  assert.equal(localeOfNames("tft", "12.4"), "el_gr");
  assert.equal(localeOfNames("tft", "19.2"), "");
  assert.equal(localeOfNames("lol", "12.4"), "el_gr");
  window.CD.lang = "vi";
});

test("the signs of the old traits are white too", () => {
  assert.equal(signClass("game/assets/ux/traiticons/trait_icon_6_hero.png"), "changes-sign");
  assert.equal(
    signClass("game/assets/maps/particles/tft/item_icons/standard/bf_sword.png"),
    undefined,
  );
});
