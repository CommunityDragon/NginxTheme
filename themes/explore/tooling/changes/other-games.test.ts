// Versions, titles, pages and pictures of VALORANT, 2XKO and Runeterra, and the pages of League's collectibles
// (src/extensions/changes/state/other-games.ts).
import assert from "node:assert/strict";
import { test } from "node:test";

Object.assign(globalThis, { window: { CD: { lang: "en", disabledExtensions: {} } } });
const { isTopKind, oneOf, pageOf, pictureOf, signClass, titleKey, versionName } = await import(
  "../../src/extensions/changes/state/other-games.ts"
);

test("a version is written as its game writes it", () => {
  assert.equal(versionName("val", "13.11.00.6022148"), "13.11");
  assert.equal(versionName("val", "09.10.00.2953141"), "9.10");
  assert.equal(versionName("2xko", "1.3.3"), "1.3.3");
  assert.equal(versionName("lor", "7.11.16"), "7.11.16");
  assert.equal(versionName("lol", "16.24"), "16.24");
});

test("two builds of a patch are told apart", () => {
  const all = ["11.00.00.3635925", "11.00.00.3630000", "10.11.00.3500000"];
  assert.equal(versionName("val", all[0], all), "11.00 (3635925)");
  assert.equal(versionName("val", all[1], all), "11.00 (3630000)");
  assert.equal(versionName("val", all[2], all), "10.11");
});

test("cards that players show are not those of Runeterra", () => {
  assert.equal(titleKey("new", "val", "cards"), "new_playerCards");
  assert.equal(titleKey("changed", "2xko", "cards"), "changed_playerCards");
  assert.equal(titleKey("new", "lor", "cards"), "new_cards");
  assert.equal(titleKey("new", "lol", "skins"), "new_skins");
});

test("Runeterra's icons are not those of summoners", () => {
  assert.equal(titleKey("new", "lor", "icons"), "new_playerIcons");
  assert.equal(titleKey("changed", "lor", "icons"), "changed_playerIcons");
  assert.equal(titleKey("new", "lol", "icons"), "new_icons");
  assert.equal(titleKey("new", "lor", "cardbacks"), "new_cardbacks");
});

test("what people look for first is on top", () => {
  assert.ok(isTopKind("val", "agents"));
  assert.ok(isTopKind("lor", "cards"));
  assert.ok(isTopKind("lol", "champions"));
  assert.ok(!isTopKind("val", "cards"));
  assert.ok(!isTopKind("lol", "items"));
});

test("a thing leads to its page, in the versions that have one", () => {
  assert.equal(oneOf("colours"), "skin");
  assert.equal(oneOf("relics"), "relic");
  assert.match(
    pageOf("lor/7.11.16", "relics", "warmogs") ?? "",
    /^\/lor\/7\.11\.16\/\?view=cards&/,
  );
  assert.equal(
    pageOf("2xko/1.3.3", "stickers", "arcade_vi"),
    "/2xko/1.3.3/?view=fighters&sticker=arcade_vi",
  );
  assert.equal(
    pageOf("val/13.11.00.6022148", "currencies", "vp"),
    "/val/13.11.00.6022148/?view=agents&currency=vp",
  );
  assert.deepEqual(
    ["passes", "bundles", "seasons", "events"].map((kind) =>
      pageOf("val/13.11.00.6022148", kind, "a_b"),
    ),
    ["pass", "bundle", "season", "event"].map(
      (one) => `/val/13.11.00.6022148/?view=agents&${one}=a_b`,
    ),
  );
  assert.equal(pageOf("lol/16.24", "icons", "5001"), "/lol/16.24/?view=skins&icon=5001");
  const collected = ["guardians", "boards", "cardbacks", "emotes", "icons"];
  assert.deepEqual(
    collected.map((kind) => pageOf("lor/7.11.16", kind, "c96f2196")),
    ["guardian", "board", "cardback", "emote", "icon"].map(
      (one) => `/lor/7.11.16/?view=cards&${one}=c96f2196`,
    ),
  );
  assert.equal(pageOf("lol/pbe", "finishers", "3"), "/lol/pbe/?view=skins&finisher=3");
  assert.equal(pageOf("lol/16.24", "items", "3078"), undefined);
  assert.equal(pageOf("val/11.00.00.3635925", "agents", "terra"), undefined);
  assert.equal(pageOf("lor/7.11.16", "keywords", "augment"), undefined);
  assert.equal(pageOf("lor/7.11.16", "relics"), undefined);
});

test("a picture can be in another version than its thing", () => {
  assert.equal(pictureOf("lor/7.11.16", { picture: "a/b.png" }), "/lor/7.11.16/a/b.png");
  assert.equal(
    pictureOf("lor/7.11.16", { picture: "a/b.png", pictureOf: "7.10.15" }),
    "/lor/7.10.15/a/b.png",
  );
  assert.equal(pictureOf("lor/7.11.16", {}), "");
});

test("only what the game drew in white gets something dark behind it", () => {
  assert.equal(
    signClass("shootergame/content/characters/terra/s0/icons/tx_ui_terra_c.png"),
    "changes-sign",
  );
  assert.equal(signClass("lion/content/ui/hud/images/icons/fuses/a.png"), "changes-sign");
  const traits = "tft/plugins/gamefeatures/set_19/content/traits/_traiticons/";
  assert.equal(signClass(`${traits}t_arcanist19.png`), "changes-sign");
  assert.equal(signClass(`${traits}iconitem/t_arcanist19_emblem.png`), undefined);
  assert.equal(signClass("game/assets/characters/ahri/hud/icons2d/ahri_q.png"), undefined);
  assert.equal(signClass(), undefined);
});
